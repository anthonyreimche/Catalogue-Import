// What a catalogue must hold before any of it is read. The layout isn't
// published by its maker: these are the tables and columns the open source
// readers name for catalogue versions 4 to 15, all of them needed here. A
// catalogue without one is refused rather than read around.

import type { ReadOnlyDatabase } from "./sqlite";
import { CatalogueError } from "./types";

const OLDEST_VERSION = 4;
const NEWEST_VERSION = 15;

const NEEDED: Readonly<Record<string, readonly string[]>> = {
  Adobe_images: ["id_local", "rootFile", "masterImage", "rating", "pick", "colorLabels", "orientation", "fileFormat"],
  AgLibraryFile: ["id_local", "folder", "idx_filename"],
  AgLibraryFolder: ["id_local", "rootFolder", "pathFromRoot"],
  AgLibraryRootFolder: ["id_local", "absolutePath"],
  Adobe_imageDevelopSettings: ["image", "text"],
  AgLibraryKeyword: ["id_local", "name"],
  AgLibraryKeywordImage: ["image", "tag"],
  AgLibraryCollection: ["id_local", "creationId", "name", "parent", "systemOnly"],
  AgLibraryCollectionImage: ["collection", "image"],
};

const columnsOf = (db: ReadOnlyDatabase, table: string): string[] =>
  db.rows<"name">("SELECT name FROM pragma_table_info(?)", [table]).map((row) => String(row.name));

/** Seven digits, the first two the major version. It is text in every catalogue
 *  described; as a number it has lost its leading zero. */
function storedVersion(db: ReadOnlyDatabase): string {
  if (!columnsOf(db, "Adobe_variablesTable").includes("value")) throw new CatalogueError({ code: "not-a-catalogue" });
  const [row] = db.rows<"value">("SELECT value FROM Adobe_variablesTable WHERE name = 'Adobe_DBVersion'");
  if (!row) throw new CatalogueError({ code: "not-a-catalogue" });
  return typeof row.value === "number" ? String(row.value).padStart(7, "0") : String(row.value ?? "");
}

/** The catalogue's version, once it is one this can read whole. */
export function checkLayout(db: ReadOnlyDatabase): string {
  const version = storedVersion(db);
  const major = /^\d{7}$/.test(version) ? Number(version.slice(0, 2)) : 0;
  if (major < OLDEST_VERSION || major > NEWEST_VERSION) throw new CatalogueError({ code: "unknown-version", version });

  const missing = Object.entries(NEEDED).flatMap(([table, columns]) => {
    const held = columnsOf(db, table);
    if (held.length === 0) return [table];
    return columns.filter((column) => !held.includes(column)).map((column) => `${table}.${column}`);
  });
  if (missing.length > 0) throw new CatalogueError({ code: "unknown-layout", version, missing });
  return version;
}
