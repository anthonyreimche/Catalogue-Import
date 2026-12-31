import { describe, expect, it } from "vitest";
import type { Catalogue, CataloguePhoto } from "../src/catalogue/types";
import { matchPhotos } from "../src/import/match";
import type { CatalogPhoto } from "../src/safelight";

const listed = (id: number, path: string, root = 1): CataloguePhoto => ({
  id, root, path, rating: 0, flag: "none", label: "none", orientation: "AB", keywords: [],
});
const catalogue = (photos: CataloguePhoto[], roots: [number, string][] = [[1, "D:/Photos/"]]): Pick<Catalogue, "photos" | "roots"> => ({
  photos,
  roots: roots.map(([id, path]) => ({ id, path, photos: photos.filter((p) => p.root === id).length })),
});
const held = (relPath: string, more: Partial<CatalogPhoto> = {}) => ({ id: relPath, relPath, ...more }) as CatalogPhoto;
const pairs = (result: ReturnType<typeof matchPhotos>) => result.pairs.map(({ listed: l, photo }) => [l.id, photo.id]);

describe("finding the catalogue's photos in the open folder", () => {
  it("goes by the file's path, whatever the slashes", () => {
    const result = matchPhotos(catalogue([listed(1, "a.NEF"), listed(2, "2024/trip/b.CR3")]), "D:\\Photos", [held("a.NEF"), held("2024/trip/b.CR3")]);
    expect(pairs(result)).toEqual([[1, "a.NEF"], [2, "2024/trip/b.CR3"]]);
    expect(result.roots).toEqual([{ id: 1, path: "D:/Photos/", photos: 2, inFolder: 2, found: 2 }]);
  });

  it("works for a folder inside the root, and for one above it", () => {
    const photos = catalogue([listed(1, "2024/trip/b.CR3"), listed(2, "2023/c.CR3")]);
    const inside = matchPhotos(photos, "D:/Photos/2024/", [held("trip/b.CR3")]);
    expect(pairs(inside)).toEqual([[1, "trip/b.CR3"]]);
    expect(inside.roots[0]).toMatchObject({ photos: 2, inFolder: 1, found: 1 });
    expect(pairs(matchPhotos(photos, "D:/", [held("Photos/2023/c.CR3")]))).toEqual([[2, "Photos/2023/c.CR3"]]);
  });

  it("doesn't take a folder whose name only starts the same", () => {
    const result = matchPhotos(catalogue([listed(1, "a.NEF")], [[1, "D:/Photos old/"]]), "D:/Photos", [held("a.NEF")]);
    expect(result.roots[0]).toMatchObject({ inFolder: 0, found: 0 });
  });

  it("reads a name in another case or accent encoding as the same file", () => {
    const result = matchPhotos(catalogue([listed(1, "E\u0301te\u0301/IMG_1.JPG")], [[1, "d:/photos/"]]), "D:/Photos", [held("\u00c9t\u00e9/img_1.jpg")]);
    expect(pairs(result)).toHaveLength(1);
  });

  it("takes the exact name where two files differ only in case, and neither if none is exact", () => {
    const both = [held("a.NEF"), held("A.nef")];
    expect(pairs(matchPhotos(catalogue([listed(1, "A.nef")]), "D:/Photos", both))).toEqual([[1, "A.nef"]]);
    expect(pairs(matchPhotos(catalogue([listed(1, "A.NEF")]), "D:/Photos", both))).toEqual([]);
  });

  it("leaves out Safelight's virtual copies, which share their master's file", () => {
    const result = matchPhotos(catalogue([listed(1, "a.NEF")]), "D:/Photos", [held("a.NEF", { id: "copy", copyOf: "m" }), held("a.NEF", { id: "m" })]);
    expect(pairs(result)).toEqual([[1, "m"]]);
  });

  it("follows a root folder to its new place", () => {
    const photos = catalogue([listed(1, "2024/a.NEF"), listed(2, "b.NEF", 2)], [[1, "/Volumes/Old/Photos/"], [2, "/Volumes/Old/Scans/"]]);
    const open = [held("2024/a.NEF")];
    expect(pairs(matchPhotos(photos, "E:\\Archive", open))).toEqual([]);
    const moved = matchPhotos(photos, "E:\\Archive", open, new Map([[1, "E:\\Archive"]]));
    expect(pairs(moved)).toEqual([[1, "2024/a.NEF"]]);
    expect(moved.roots.map((r) => [r.path, r.found])).toEqual([["E:\\Archive", 1], ["/Volumes/Old/Scans/", 0]]);
  });
});
