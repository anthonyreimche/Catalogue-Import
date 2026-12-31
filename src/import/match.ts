// Which photo of the open folder each photo of the catalogue is. The catalogue
// writes a file as a root folder's absolute path, a folder under it and a
// name; the open project has its own absolute path and each photo's under it.

import type { Catalogue, CataloguePhoto, CatalogueRoot } from "../catalogue/types";
import type { CatalogPhoto } from "../safelight";

export interface Pair {
  listed: CataloguePhoto;
  photo: CatalogPhoto;
}

export interface PlacedRoot extends CatalogueRoot {
  /** Its photos whose path is in the open folder. */
  inFolder: number;
  /** Of those, the ones Safelight has. */
  found: number;
}

export interface Match {
  pairs: Pair[];
  roots: PlacedRoot[];
}

const cleaned = (path: string) => path.replaceAll("\\", "/").replace(/\/+$/, "").normalize("NFC");

/** Names that differ in case alone are one file on Windows and macOS. */
const folded = (path: string) => path.toLowerCase();

function photosByPath(photos: readonly CatalogPhoto[]): (path: string) => CatalogPhoto | undefined {
  const byPath = new Map<string, CatalogPhoto[]>();
  for (const photo of photos) {
    if (photo.copyOf !== undefined) continue;
    const key = folded(cleaned(photo.relPath));
    const alike = byPath.get(key);
    if (alike) alike.push(photo);
    else byPath.set(key, [photo]);
  }
  return (path) => {
    const alike = byPath.get(folded(path));
    if (!alike || alike.length === 1) return alike?.[0];
    return alike.find((photo) => cleaned(photo.relPath) === path);
  };
}

/** `places` gives the new path of root folders that moved, by id. */
export function matchPhotos(
  catalogue: Pick<Catalogue, "photos" | "roots">,
  projectPath: string,
  photos: readonly CatalogPhoto[],
  places: ReadonlyMap<number, string> = new Map(),
): Match {
  const project = `${cleaned(projectPath)}/`;
  const photoAt = photosByPath(photos);
  const roots = new Map(
    catalogue.roots.map((root): [number, PlacedRoot] => [root.id, { ...root, path: places.get(root.id) ?? root.path, inFolder: 0, found: 0 }]),
  );
  const pairs: Pair[] = [];
  for (const listed of catalogue.photos) {
    const root = roots.get(listed.root);
    if (!root) continue;
    const path = `${cleaned(root.path)}/${cleaned(listed.path)}`;
    if (!folded(path).startsWith(folded(project))) continue;
    root.inFolder++;
    const photo = photoAt(path.slice(project.length));
    if (!photo) continue;
    root.found++;
    pairs.push({ listed, photo });
  }
  return { pairs, roots: [...roots.values()] };
}
