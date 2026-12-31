import { describe, expect, it } from "vitest";
import { developSettings, readCatalogue } from "../src/catalogue/read";
import { openReadOnly } from "../src/catalogue/sqlite";
import { CatalogueError, type CatalogueProblem } from "../src/catalogue/types";
import { bytesOf, catalogueFile, loadSqlite, smallLibrary, type FileOptions, type Tables } from "./support/catalogue-file";

async function open(tables: Tables = smallLibrary(), options?: FileOptions) {
  return openReadOnly(await loadSqlite(), bytesOf(await catalogueFile(tables, options)));
}
async function read(tables?: Tables, options?: FileOptions) {
  const db = await open(tables, options);
  try {
    return readCatalogue(db);
  } finally {
    db.close();
  }
}
async function problemOf(run: () => Promise<unknown>): Promise<CatalogueProblem> {
  const error = await run().then(
    () => new Error("it was read"),
    (e: unknown) => e,
  );
  if (!(error instanceof CatalogueError)) throw error;
  return error.problem;
}

describe("a catalogue's photos", () => {
  it("come with their file, rating, flag, label and keywords", async () => {
    const { photos, roots, version } = await read();
    expect(version).toBe("1300000");
    expect(roots).toEqual([{ id: 1, path: "D:/Photos/", photos: 3 }]);
    expect(photos).toEqual([
      { id: 30, root: 1, path: "a.NEF", rating: 5, flag: "pick", label: "red", orientation: "AB", keywords: [] },
      { id: 31, root: 1, path: "2024/iceland/b.CR3", rating: 0, flag: "reject", label: "none", orientation: "BC", keywords: ["Iceland", "waterfall"] },
      { id: 32, root: 1, path: "2024/iceland/c.jpg", rating: 3, flag: "none", label: "blue", orientation: "AB", keywords: [] },
    ]);
  });

  it("leave out virtual copies, videos and photos without a file record, counted", async () => {
    const tables = smallLibrary();
    tables.AgLibraryFile!.push({ id_local: 23, folder: 10, idx_filename: "clip.mp4" });
    tables.AgLibraryFile!.push({ id_local: 24, folder: 99, idx_filename: "lost.NEF" });
    tables.Adobe_images!.push({ id_local: 34, rootFile: 23, fileFormat: "VIDEO" }, { id_local: 35, rootFile: 24, fileFormat: "RAW" }, { id_local: 36, rootFile: 77, fileFormat: "RAW" });
    const { photos, leftOut } = await read(tables);
    expect(photos.map((p) => p.id)).toEqual([30, 31, 32]);
    expect(leftOut).toMatchObject({ virtualCopies: 1, videos: 1, incomplete: 2 });
  });

  it("read a folder path left NULL as the root itself", async () => {
    const tables = smallLibrary();
    tables.AgLibraryFolder![0].pathFromRoot = null;
    expect((await read(tables)).photos[0].path).toBe("a.NEF");
  });

  it("keep a label only when its name is a colour, in Safelight's languages", async () => {
    const tables = smallLibrary();
    const names = ["Grün", "黄色", "To print"];
    names.forEach((colorLabels, i) => (tables.Adobe_images![i].colorLabels = colorLabels));
    const { photos, leftOut } = await read(tables);
    expect(photos.map((p) => p.label)).toEqual(["green", "yellow", "none"]);
    expect(leftOut.namedLabels).toBe(1);
  });

  it("never guess at a rating or flag they don't know", async () => {
    const tables = smallLibrary();
    tables.Adobe_images![0].rating = 7;
    tables.Adobe_images![1].pick = 0.5;
    tables.Adobe_images![2].rating = "three";
    const { photos, leftOut } = await read(tables);
    expect(photos.map((p) => [p.rating, p.flag])).toEqual([[0, "pick"], [0, "none"], [0, "none"]]);
    expect(leftOut.unreadable).toBe(3);
  });
});

describe("a catalogue's collections", () => {
  it("are named with their sets and hold the photos that come across", async () => {
    const { collections, leftOut } = await read();
    expect(collections).toEqual([
      { name: "Travel / Best of", photos: [31, 30] },
      { name: "Loose", photos: [] },
    ]);
    expect(leftOut).toMatchObject({ smartCollections: 1, otherCollections: 1 });
  });

  it("don't count the quick collection every catalogue has while it is empty", async () => {
    const tables = smallLibrary();
    tables.AgLibraryCollectionImage!.pop();
    expect((await read(tables)).leftOut.otherCollections).toBe(0);
  });

  it("survive a set that contains itself", async () => {
    const tables = smallLibrary();
    tables.AgLibraryCollection![0].parent = 71;
    expect((await read(tables)).collections[0].name).toBe("Travel / Best of");
  });
});

describe("a catalogue it can't be sure of", () => {
  it.each(["0400020", "0600008", "1200001", "1300000", "1400000", "1500000", "1504001"])("reads version %s", async (version) => {
    expect((await read(smallLibrary(), { version })).version).toBe(version);
  });

  it("reads a version stored as a number", async () => {
    expect((await read(smallLibrary(), { version: 600008 })).version).toBe("0600008");
  });

  it.each(["0200022", "0300025", "1600000", "13", "1300000b", ""])("stops at version %j", async (version) => {
    expect(await problemOf(() => read(smallLibrary(), { version }))).toEqual({ code: "unknown-version", version });
  });

  it("stops at a database that names no version", async () => {
    expect(await problemOf(() => read({}, { version: null }))).toEqual({ code: "not-a-catalogue" });
    expect(await problemOf(() => read({}, { version: null, without: ["Adobe_variablesTable"] }))).toEqual({ code: "not-a-catalogue" });
  });

  it("stops at a file that is no database", async () => {
    const text = new TextEncoder().encode("not a catalogue, just some words ".repeat(64));
    const db = openReadOnly(await loadSqlite(), bytesOf(text));
    expect(await problemOf(async () => readCatalogue(db))).toEqual({ code: "not-a-catalogue" });
    db.close();
  });

  it("stops at a missing table or column, naming every one", async () => {
    const tables = smallLibrary();
    delete tables.AgLibraryCollectionImage;
    for (const image of tables.Adobe_images!) delete image.rating;
    const options = { without: ["AgLibraryCollectionImage", "Adobe_images.rating"] };
    expect(await problemOf(() => read(tables, options))).toEqual({
      code: "unknown-layout",
      version: "1300000",
      missing: ["Adobe_images.rating", "AgLibraryCollectionImage"],
    });
  });

  it("stops at a damaged one", async () => {
    const bytes = await catalogueFile(smallLibrary());
    bytes.fill(0xff, 4096 * 2);
    const db = openReadOnly(await loadSqlite(), bytesOf(bytes));
    expect(await problemOf(async () => readCatalogue(db))).toMatchObject({ code: "damaged" });
  });
});

describe("develop settings", () => {
  it("are read for the photos asked for, as the catalogue wrote them", async () => {
    const db = await open();
    expect(developSettings(db, [30, 31, 32])).toEqual([{ id: 30, text: "s = { Exposure2012 = 0.5 }" }]);
    expect(developSettings(db, [32])).toEqual([]);
    db.close();
  });

  it("say when a record isn't text", async () => {
    const tables = smallLibrary();
    tables.Adobe_imageDevelopSettings![0].text = new Uint8Array([0, 0, 0, 9, 120, 156]);
    const db = await open(tables);
    expect(developSettings(db, [30])).toEqual([{ id: 30, text: null }]);
    db.close();
  });
});

describe("the file", () => {
  it("is read in write-ahead-log mode without a log", async () => {
    const bytes = await catalogueFile(smallLibrary());
    bytes[18] = bytes[19] = 2;
    const db = openReadOnly(await loadSqlite(), bytesOf(bytes));
    expect(readCatalogue(db).photos).toHaveLength(3);
    db.close();
  });

  it("can't be written", async () => {
    const db = await open();
    expect(() => db.rows("UPDATE Adobe_images SET rating = 1")).toThrow(/readonly/i);
    db.close();
  });
});
