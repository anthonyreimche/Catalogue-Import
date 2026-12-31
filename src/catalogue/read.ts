// Reads a catalogue: which photos it lists and what was set on them. It stops
// at a catalogue it doesn't know (layout.ts), and counts whatever it leaves
// out, so nothing goes missing without the person hearing of it.

import type { FlagStatus } from "../safelight";
import { labelNamed } from "./labels";
import { checkLayout } from "./layout";
import type { ReadOnlyDatabase, RowOf, Value } from "./sqlite";
import {
  CatalogueError,
  type Catalogue,
  type CatalogueCollection,
  type CataloguePhoto,
  type CatalogueRoot,
  type CatalogueLeftOut,
  type StoredSettings,
} from "./types";

const COLLECTION = "com.adobe.ag.library.collection";
const COLLECTION_SET = "com.adobe.ag.library.group";
const SMART_COLLECTION = "com.adobe.ag.library.smart_collection";

const SETTINGS_BATCH = 500;

const idOf = (value: Value): number | null => (typeof value === "number" && Number.isInteger(value) ? value : null);
const textOf = (value: Value): string => (typeof value === "string" ? value : "");
const FLAGS = new Map<Value, FlagStatus>([[1, "pick"], [0, "none"], [-1, "reject"]]);

function ratingOf(value: Value): number | null {
  if (value === null) return 0;
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 5 ? value : null;
}

/** Runs `read`, telling a file SQLite can't make sense of from any other failure. */
function guarded<T>(read: () => T, version?: string): T {
  try {
    return read();
  } catch (error) {
    if (error instanceof CatalogueError) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    if (/SQLITE_NOTADB/.test(reason)) throw new CatalogueError({ code: "not-a-catalogue" });
    if (/SQLITE_(CORRUPT|IOERR)/.test(reason)) throw new CatalogueError({ code: "damaged", version });
    throw error;
  }
}

function keywordsByPhoto(db: ReadOnlyDatabase): Map<number, string[]> {
  const names = new Map<Value, string>();
  for (const { id, name } of db.rows<"id" | "name">("SELECT id_local AS id, name FROM AgLibraryKeyword")) {
    const keyword = textOf(name).trim();
    if (keyword !== "") names.set(id, keyword);
  }
  const found = new Map<number, string[]>();
  for (const { image, tag } of db.rows<"image" | "tag">("SELECT image, tag FROM AgLibraryKeywordImage ORDER BY rowid")) {
    const photo = idOf(image);
    const keyword = names.get(tag);
    if (photo === null || keyword === undefined) continue;
    const held = found.get(photo);
    if (!held) found.set(photo, [keyword]);
    else if (!held.includes(keyword)) held.push(keyword);
  }
  return found;
}

const PHOTOS = `
  SELECT i.id_local AS id, i.masterImage AS master, i.rating, i.pick, i.colorLabels AS label, i.orientation,
         i.fileFormat AS format, f.idx_filename AS file, d.pathFromRoot AS folder, r.id_local AS root
  FROM Adobe_images i
  LEFT JOIN AgLibraryFile f ON f.id_local = i.rootFile
  LEFT JOIN AgLibraryFolder d ON d.id_local = f.folder
  LEFT JOIN AgLibraryRootFolder r ON r.id_local = d.rootFolder
  ORDER BY i.id_local`;
type PhotoRow = RowOf<"id" | "master" | "rating" | "pick" | "label" | "orientation" | "format" | "file" | "folder" | "root">;

function readPhotos(db: ReadOnlyDatabase, leftOut: CatalogueLeftOut): CataloguePhoto[] {
  const keywords = keywordsByPhoto(db);
  const photos: CataloguePhoto[] = [];
  for (const row of db.rows(PHOTOS) as PhotoRow[]) {
    const id = idOf(row.id);
    const root = idOf(row.root);
    const file = textOf(row.file);
    if (row.master !== null && row.master !== 0) leftOut.virtualCopies++;
    else if (textOf(row.format).toUpperCase() === "VIDEO") leftOut.videos++;
    else if (id === null || root === null || file === "") leftOut.incomplete++;
    else {
      const rating = ratingOf(row.rating);
      const flag = FLAGS.get(row.pick) ?? null;
      const label = labelNamed(textOf(row.label));
      if (rating === null) leftOut.unreadable++;
      if (flag === null) leftOut.unreadable++;
      if (label === null) leftOut.namedLabels++;
      photos.push({
        id,
        root,
        path: textOf(row.folder) + file,
        rating: rating ?? 0,
        flag: flag ?? "none",
        label: label ?? "none",
        orientation: textOf(row.orientation),
        keywords: keywords.get(id) ?? [],
      });
    }
  }
  return photos;
}

function readRoots(db: ReadOnlyDatabase, photos: CataloguePhoto[]): CatalogueRoot[] {
  const counts = new Map<number, number>();
  for (const { root } of photos) counts.set(root, (counts.get(root) ?? 0) + 1);
  return db.rows<"id" | "path">("SELECT id_local AS id, absolutePath AS path FROM AgLibraryRootFolder ORDER BY id_local").flatMap((row) => {
    const id = idOf(row.id);
    const count = id === null ? undefined : counts.get(id);
    return id === null || count === undefined ? [] : [{ id, path: textOf(row.path), photos: count }];
  });
}

type CollectionRow = RowOf<"id" | "kind" | "name" | "parent" | "system">;

/** A collection's name after the sets it is in, outermost first. */
function nameWithSets(row: CollectionRow, byId: ReadonlyMap<Value, CollectionRow>): string {
  const names: string[] = [];
  const seen = new Set<Value>();
  for (let at: CollectionRow | undefined = row; at && !seen.has(at.id); at = byId.get(at.parent)) {
    seen.add(at.id);
    if (at === row || at.kind === COLLECTION_SET) names.unshift(textOf(at.name).trim());
  }
  return names.filter((name) => name !== "").join(" / ");
}

function readCollections(db: ReadOnlyDatabase, photos: CataloguePhoto[], leftOut: CatalogueLeftOut): CatalogueCollection[] {
  const rows = db.rows(
    "SELECT id_local AS id, creationId AS kind, name, parent, systemOnly AS system FROM AgLibraryCollection ORDER BY id_local",
  ) as CollectionRow[];
  const byId = new Map(rows.map((row) => [row.id, row]));
  const found = new Map<Value, CatalogueCollection>();
  const others = new Set<Value>();
  for (const row of rows) {
    const name = nameWithSets(row, byId);
    if (row.kind === SMART_COLLECTION) leftOut.smartCollections++;
    else if (row.kind === COLLECTION && Number(row.system) === 0 && name !== "") found.set(row.id, { name, photos: [] });
    else if (row.kind !== COLLECTION_SET) others.add(row.id);
  }
  const known = new Set(photos.map((p) => p.id));
  // Every catalogue has a quick collection, which mostly holds nothing.
  const inUse = new Set<Value>();
  for (const { collection, image } of db.rows<"collection" | "image">("SELECT collection, image FROM AgLibraryCollectionImage ORDER BY rowid")) {
    if (others.has(collection)) inUse.add(collection);
    const photo = idOf(image);
    if (photo !== null && known.has(photo)) found.get(collection)?.photos.push(photo);
  }
  leftOut.otherCollections = inUse.size;
  return [...found.values()];
}

export function readCatalogue(db: ReadOnlyDatabase): Catalogue {
  const version = guarded(() => checkLayout(db));
  return guarded(() => {
    const leftOut: CatalogueLeftOut = {
      virtualCopies: 0,
      videos: 0,
      incomplete: 0,
      smartCollections: 0,
      otherCollections: 0,
      namedLabels: 0,
      unreadable: 0,
    };
    const photos = readPhotos(db, leftOut);
    return { source: "catalogue", version, roots: readRoots(db, photos), photos, collections: readCollections(db, photos, leftOut), leftOut };
  }, version);
}

/** The develop settings of the photos asked for. One without any isn't in the answer. */
export function developSettings(db: ReadOnlyDatabase, ids: readonly number[]): StoredSettings[] {
  const found = new Map<number, StoredSettings>();
  for (let from = 0; from < ids.length; from += SETTINGS_BATCH) {
    const batch = ids.slice(from, from + SETTINGS_BATCH);
    const rows = guarded(() =>
      db.rows<"image" | "text">(
        `SELECT image, text FROM Adobe_imageDevelopSettings WHERE image IN (${batch.map(() => "?").join(",")}) ORDER BY rowid`,
        batch,
      ),
    );
    for (const { image, text } of rows) {
      const id = idOf(image);
      if (id === null || text === null || text === "") continue;
      found.set(id, { id, text: typeof text === "string" ? text : null });
    }
  }
  return [...found.values()];
}
