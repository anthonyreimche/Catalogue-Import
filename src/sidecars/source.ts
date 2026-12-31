// The sidecars of the open folder's photos, as a source of the import beside
// the catalogue.

import { CatalogueError, type Catalogue, type CataloguePhoto, type LeftOut } from "../catalogue/types";
import { editsOf, surveyOf, type DevelopedPhotos } from "../develop/answers";
import type { CatalogPhoto } from "../safelight";
import type { Source } from "../import/source";
import { readCaptureOneSidecar } from "./capture-one-cos";
import { readDarktableSidecar } from "./darktable-xmp";
import { findSidecars, type FoundSidecar } from "./find";
import type { Sidecar, SidecarKind } from "./types";

/** How many files are read at once. */
const AT_ONCE = 8;
const ROOT = 1;

interface Read {
  catalogue: Catalogue;
  byId: ReadonlyMap<number, Sidecar>;
}

const textOf = async (file: FileSystemFileHandle) => (await file.getFile()).text();

async function readSidecar(kind: SidecarKind, { file, version }: FoundSidecar): Promise<Sidecar | "foreign" | "unreadable"> {
  let text: string;
  try {
    text = await textOf(file);
  } catch {
    return "unreadable";
  }
  if (kind === "captureOne") {
    const sidecar = readCaptureOneSidecar(text);
    return sidecar ? { ...sidecar, version } : "unreadable";
  }
  // Other programs name their XMP files the same way.
  if (!text.includes("darktable.sf.net")) return "foreign";
  return readDarktableSidecar(text) ?? "unreadable";
}

const byNumber = (a: string, b: string) => Number(a) - Number(b);

export async function readSidecars(
  kind: SidecarKind,
  root: string,
  photos: readonly CatalogPhoto[],
  signal: AbortSignal,
  onProgress: (fraction: number) => void,
): Promise<Read> {
  const { sidecars, duplicates } = await findSidecars(kind, photos, signal);
  const byId = new Map<number, Sidecar>();
  const listed: CataloguePhoto[] = [];
  const leftOut: Partial<LeftOut> & Pick<LeftOut, "virtualCopies" | "otherLabels" | "moreLabels" | "unreadableSidecars"> = {
    virtualCopies: duplicates, otherLabels: 0, moreLabels: 0, unreadableSidecars: 0,
  };
  for (let from = 0; from < sidecars.length; from += AT_ONCE) {
    signal.throwIfAborted();
    onProgress(from / sidecars.length);
    const batch = sidecars.slice(from, from + AT_ONCE);
    const read = await Promise.all(batch.map((found) => readSidecar(kind, found)));
    read.forEach((sidecar, i) => {
      if (sidecar === "foreign") return;
      if (sidecar === "unreadable") {
        leftOut.unreadableSidecars++;
        return;
      }
      const id = byId.size + 1;
      byId.set(id, sidecar);
      const { rating, flag, label, keywords } = sidecar;
      listed.push({ id, root: ROOT, path: batch[i].photo.relPath, rating, flag, label, orientation: "", keywords });
      leftOut.virtualCopies += sidecar.variants;
      if (sidecar.otherLabel) leftOut.otherLabels++;
      if (sidecar.moreLabels > 0) leftOut.moreLabels++;
    });
  }
  signal.throwIfAborted();
  if (listed.length === 0 && leftOut.unreadableSidecars === 0) throw new CatalogueError({ code: kind === "darktable" ? "no-darktable-sidecars" : "no-capture-one-settings" });
  const versions = [...new Set([...byId.values()].map(({ version }) => version))].filter((version) => version !== "").sort(byNumber);
  return {
    byId,
    catalogue: { source: kind, version: versions.join(", "), roots: [{ id: ROOT, path: root, photos: listed.length }], photos: listed, collections: [], leftOut },
  };
}

export function sidecarSource(kind: SidecarKind, project: () => { root: string; photos: readonly CatalogPhoto[] } | null): Source {
  let read: Read | null = null;
  async function* developed(photos: Parameters<Source["survey"]>[0]): DevelopedPhotos {
    for (const photo of photos) {
      const sidecar = read?.byId.get(photo.id);
      if (sidecar) yield [photo, await sidecar.develop(photo)];
    }
  }
  return {
    work: "sidecars",
    async load(signal, onProgress) {
      const open = project();
      if (!open) throw new CatalogueError({ code: "no-folder" });
      read = await readSidecars(kind, open.root, open.photos, signal, onProgress);
      return read.catalogue;
    },
    survey: (photos) => surveyOf(developed(photos)),
    edits: (photos) => editsOf(developed(photos)),
  };
}
