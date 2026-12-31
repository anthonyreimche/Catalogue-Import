// The sidecars beside a folder's photos. Only the names in each photo's own
// folder are looked at, and only files named after a photo are opened.

import type { CatalogPhoto } from "../safelight";
import type { SidecarKind } from "./types";

export interface FoundSidecar {
  photo: CatalogPhoto;
  file: FileSystemFileHandle;
  /** The version in the folder's name, "" if there is none. */
  version: string;
}

export interface FoundSidecars {
  sidecars: FoundSidecar[];
  /** Sidecars of a further version of a photo, which has a file of its own. */
  duplicates: number;
}

const SETTINGS_FOLDER = /^settings(\d*)$/i;

async function namesIn(dir: FileSystemDirectoryHandle): Promise<string[]> {
  const names: string[] = [];
  for await (const name of dir.keys()) names.push(name);
  return names;
}

/** "IMG_1.CR3" as the sidecar of its second version names it: "IMG_1_01.CR3.xmp". */
const DUPLICATE = /^(.*)_\d{2,4}(\.[^.]+)\.xmp$/i;

async function besidePhotos(dir: FileSystemDirectoryHandle, photos: readonly CatalogPhoto[]): Promise<FoundSidecars> {
  const names = await namesIn(dir);
  const byName = new Map(names.map((name) => [name.toLowerCase(), name]));
  const sidecars: FoundSidecar[] = [];
  const own = new Set<string>();
  for (const photo of photos) {
    const name = byName.get(`${photo.filename}.xmp`.toLowerCase());
    if (!name) continue;
    own.add(name);
    sidecars.push({ photo, file: await dir.getFileHandle(name), version: "" });
  }
  const filenames = new Set(photos.map(({ filename }) => filename.toLowerCase()));
  const duplicates = names.filter((name) => {
    const [, stem, extension] = DUPLICATE.exec(name) ?? [];
    return stem !== undefined && !own.has(name) && filenames.has(`${stem}${extension}`.toLowerCase());
  });
  return { sidecars, duplicates: duplicates.length };
}

/** Each version of the program keeps a settings folder of its own; a photo's
 *  latest settings are in the highest that holds it. */
async function inSettingsFolders(dir: FileSystemDirectoryHandle, photos: readonly CatalogPhoto[]): Promise<FoundSidecars> {
  const container = (await namesIn(dir)).find((name) => name.toLowerCase() === "captureone");
  if (!container) return { sidecars: [], duplicates: 0 };
  const home = await dir.getDirectoryHandle(container);
  const folders = (await namesIn(home))
    .flatMap((name) => {
      const version = SETTINGS_FOLDER.exec(name)?.[1];
      return version === undefined ? [] : [{ name, version }];
    })
    .sort((a, b) => Number(b.version) - Number(a.version));

  const waiting = new Map(photos.map((photo) => [`${photo.filename}.cos`.toLowerCase(), photo]));
  const sidecars: FoundSidecar[] = [];
  for (const { name: folder, version } of folders) {
    if (waiting.size === 0) break;
    const settings = await home.getDirectoryHandle(folder);
    for (const name of await namesIn(settings)) {
      const photo = waiting.get(name.toLowerCase());
      if (!photo) continue;
      waiting.delete(name.toLowerCase());
      sidecars.push({ photo, file: await settings.getFileHandle(name), version });
    }
  }
  return { sidecars, duplicates: 0 };
}

const LOOK_IN = { darktable: besidePhotos, captureOne: inSettingsFolders } as const satisfies Record<SidecarKind, unknown>;

export async function findSidecars(kind: SidecarKind, photos: readonly CatalogPhoto[], signal: AbortSignal): Promise<FoundSidecars> {
  const byFolder = new Map<string, CatalogPhoto[]>();
  for (const photo of photos) {
    if (photo.copyOf !== undefined || !photo.directoryHandle) continue;
    byFolder.set(photo.folder, [...(byFolder.get(photo.folder) ?? []), photo]);
  }
  const all: FoundSidecars = { sidecars: [], duplicates: 0 };
  for (const inFolder of byFolder.values()) {
    signal.throwIfAborted();
    const { directoryHandle } = inFolder[0];
    if (!directoryHandle) continue;
    const { sidecars, duplicates } = await LOOK_IN[kind](directoryHandle, inFolder);
    all.sidecars.push(...sidecars);
    all.duplicates += duplicates;
  }
  return all;
}
