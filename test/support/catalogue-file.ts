// Catalogues made for the tests, in the layout other open source catalogue
// readers publish (lrcat-extractor's lrcat_format.md, and the columns
// chromaforge and lrclean read). No test here has seen a file Lightroom wrote.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Sqlite3Static } from "@sqlite.org/sqlite-wasm";
import { loadSqlite as load, type ByteSource } from "../../src/catalogue/sqlite";

const WASM = createRequire(import.meta.url).resolve("@sqlite.org/sqlite-wasm/sqlite3.wasm");

let loaded: Promise<Sqlite3Static> | null = null;
export const loadSqlite = (): Promise<Sqlite3Static> =>
  (loaded ??= load(readFileSync(WASM)));

export type Cell = string | number | null | Uint8Array;
type Row = Record<string, Cell>;

export const LAYOUT: Record<string, string> = {
  Adobe_variablesTable: "id_local INTEGER PRIMARY KEY, id_global UNIQUE, name UNIQUE, type, value NOT NULL DEFAULT ''",
  AgLibraryRootFolder:
    "id_local INTEGER PRIMARY KEY, id_global UNIQUE, absolutePath UNIQUE NOT NULL DEFAULT '', name NOT NULL DEFAULT '', relativePathFromCatalog",
  AgLibraryFolder: "id_local INTEGER PRIMARY KEY, id_global UNIQUE, pathFromRoot DEFAULT '', rootFolder INTEGER NOT NULL DEFAULT 0",
  AgLibraryFile:
    "id_local INTEGER PRIMARY KEY, id_global UNIQUE, baseName NOT NULL DEFAULT '', extension NOT NULL DEFAULT '', folder INTEGER NOT NULL DEFAULT 0, idx_filename NOT NULL DEFAULT '', originalFilename, sidecarExtensions",
  Adobe_images:
    "id_local INTEGER PRIMARY KEY, id_global UNIQUE, captureTime, colorLabels NOT NULL DEFAULT '', copyName, fileFormat NOT NULL DEFAULT 'unset', masterImage INTEGER, orientation, pick NOT NULL DEFAULT 0, rating, rootFile INTEGER NOT NULL DEFAULT 0, touchCount NOT NULL DEFAULT 0, touchTime NOT NULL DEFAULT 0",
  Adobe_imageDevelopSettings: "id_local INTEGER PRIMARY KEY, hasDevelopAdjustments, image INTEGER, processVersion, text",
  AgLibraryKeyword:
    "id_local INTEGER PRIMARY KEY, id_global UNIQUE, genealogy NOT NULL DEFAULT '', includeOnExport NOT NULL DEFAULT 1, keywordType, lc_name, name, parent INTEGER",
  AgLibraryKeywordImage: "id_local INTEGER PRIMARY KEY, image INTEGER NOT NULL DEFAULT 0, tag INTEGER NOT NULL DEFAULT 0",
  AgLibraryCollection:
    "id_local INTEGER PRIMARY KEY, creationId NOT NULL DEFAULT '', genealogy NOT NULL DEFAULT '', imageCount, name NOT NULL DEFAULT '', parent INTEGER, systemOnly NOT NULL DEFAULT ''",
  AgLibraryCollectionImage: "id_local INTEGER PRIMARY KEY, collection INTEGER NOT NULL DEFAULT 0, image INTEGER NOT NULL DEFAULT 0, pick, positionInCollection",
};

export type Tables = Partial<Record<keyof typeof LAYOUT, Row[]>>;

export interface FileOptions {
  version?: Cell;
  /** Tables to leave out, or columns as "Adobe_images.rating". */
  without?: string[];
}

function columnsOf(table: string, without: string[]): string {
  const dropped = without.filter((w) => w.startsWith(`${table}.`)).map((w) => w.slice(table.length + 1));
  return LAYOUT[table]
    .split(", ")
    .filter((column) => !dropped.includes(column.split(" ")[0]))
    .join(", ");
}

/** The bytes of a catalogue holding `tables`. */
export async function catalogueFile(tables: Tables, { version = "1300000", without = [] }: FileOptions = {}): Promise<Uint8Array> {
  const sqlite3 = await loadSqlite();
  const db = new sqlite3.oo1.DB(":memory:");
  try {
    for (const table of Object.keys(LAYOUT)) {
      if (!without.includes(table)) db.exec(`CREATE TABLE ${table} (${columnsOf(table, without)})`);
    }
    const all: Tables = version === null ? tables : { ...tables, Adobe_variablesTable: [{ name: "Adobe_DBVersion", value: version }] };
    for (const [table, rows] of Object.entries(all)) {
      for (const row of rows ?? []) {
        const names = Object.keys(row);
        db.exec({ sql: `INSERT INTO ${table} (${names.join(", ")}) VALUES (${names.map(() => "?").join(", ")})`, bind: Object.values(row) });
      }
    }
    return sqlite3.capi.sqlite3_js_db_export(db.pointer!);
  } finally {
    db.close();
  }
}

export const bytesOf = (bytes: Uint8Array): ByteSource => ({
  size: bytes.length,
  read: (offset, length) => bytes.subarray(offset, offset + length),
});

/** A small library: one root, two folders, three photos and a virtual copy. */
export function smallLibrary(): Tables {
  return {
    AgLibraryRootFolder: [{ id_local: 1, absolutePath: "D:/Photos/", name: "Photos" }],
    AgLibraryFolder: [
      { id_local: 10, rootFolder: 1, pathFromRoot: "" },
      { id_local: 11, rootFolder: 1, pathFromRoot: "2024/iceland/" },
    ],
    AgLibraryFile: [
      { id_local: 20, folder: 10, baseName: "a", extension: "NEF", idx_filename: "a.NEF" },
      { id_local: 21, folder: 11, baseName: "b", extension: "CR3", idx_filename: "b.CR3" },
      { id_local: 22, folder: 11, baseName: "c", extension: "jpg", idx_filename: "c.jpg" },
    ],
    Adobe_images: [
      { id_local: 30, rootFile: 20, rating: 5, pick: 1, colorLabels: "Red", orientation: "AB", fileFormat: "RAW" },
      { id_local: 31, rootFile: 21, rating: null, pick: -1, colorLabels: "", orientation: "BC", fileFormat: "RAW" },
      { id_local: 32, rootFile: 22, rating: 3, pick: 0, colorLabels: "Bleu", orientation: "AB", fileFormat: "JPG" },
      { id_local: 33, rootFile: 20, masterImage: 30, copyName: "Copy 1", rating: 1, orientation: "AB", fileFormat: "RAW" },
    ],
    Adobe_imageDevelopSettings: [
      { id_local: 40, image: 30, text: "s = { Exposure2012 = 0.5 }" },
      { id_local: 41, image: 31, text: null },
    ],
    AgLibraryKeyword: [
      { id_local: 50, name: null, parent: null },
      { id_local: 51, name: "Places", parent: 50 },
      { id_local: 52, name: "Iceland", parent: 51 },
      { id_local: 53, name: "waterfall", parent: 50 },
    ],
    AgLibraryKeywordImage: [
      { id_local: 60, image: 31, tag: 52 },
      { id_local: 61, image: 31, tag: 53 },
      { id_local: 62, image: 33, tag: 53 },
    ],
    AgLibraryCollection: [
      { id_local: 70, name: "Travel", creationId: "com.adobe.ag.library.group" },
      { id_local: 71, name: "Best of", creationId: "com.adobe.ag.library.collection", parent: 70 },
      { id_local: 72, name: "Five stars", creationId: "com.adobe.ag.library.smart_collection" },
      { id_local: 73, name: "quick collection", creationId: "com.adobe.ag.library.collection", systemOnly: 1 },
      { id_local: 74, name: "Loose", creationId: "com.adobe.ag.library.collection" },
    ],
    AgLibraryCollectionImage: [
      { id_local: 80, collection: 71, image: 31 },
      { id_local: 81, collection: 71, image: 30 },
      { id_local: 82, collection: 71, image: 33 },
      { id_local: 83, collection: 73, image: 30 },
    ],
  };
}
