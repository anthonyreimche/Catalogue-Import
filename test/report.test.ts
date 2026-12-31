import { describe, expect, it } from "vitest";
import { readCatalogue } from "../src/catalogue/read";
import { openReadOnly } from "../src/catalogue/sqlite";
import { matchPhotos } from "../src/import/match";
import { tally, type Survey } from "../src/import/plan";
import { problemReport, reportFor } from "../src/import/report";
import type { CatalogPhoto } from "../src/safelight";
import { bytesOf, catalogueFile, loadSqlite, smallLibrary } from "./support/catalogue-file";

const PRIVATE = ["Photos", "iceland", "Iceland", "waterfall", "Places", "a.NEF", "b.CR3", "Best of", "Travel", "Loose", "Five stars", "D:", "Copy 1", "For Anna"];

async function sample() {
  const tables = smallLibrary();
  tables.Adobe_images![2].colorLabels = "For Anna";
  const catalogue = readCatalogue(openReadOnly(await loadSqlite(), bytesOf(await catalogueFile(tables))));
  const photos = ["a.NEF", "2024/iceland/b.CR3"].map((relPath) => ({ id: relPath, relPath, rating: 0, flag: "none", colorLabel: "none", keywords: [] })) as unknown as CatalogPhoto[];
  const match = matchPhotos(catalogue, "D:/Photos", photos);
  const surveys = new Map<number, Survey>([[30, { id: 30, edited: true, features: ["masks"], unreadable: false }]]);
  return { catalogue, match, tally: tally(match.pairs, surveys, catalogue.collections, () => false) };
}

describe("the report", () => {
  it("tells the version, the counts, and what couldn't be mapped or read", async () => {
    const report = reportFor({ ...(await sample()), unknown: new Map([["FancyNewTool", 3]]), extensionVersion: "1.0.0" });
    expect(report).toBe(`Catalogue Import 1.0.0 report
Catalogue version: 1300000

In the catalogue
  photos: 3
  root folders: 1
  collections: 2
  with a rating: 2, a flag: 2, a colour label: 1, keywords: 1
  orientations: AB 2, BC 1
Left out
  virtual copies: 1
  smart collections: 1
  other collections: 1
  colour labels named after no colour: 1

In the open folder
  photos listed there: 3, found: 2
  root folders with photos there: 1
To bring across (new, already set in Safelight)
  develop: 1, 0
  ratings: 1, 0
  flags: 2, 0
  labels: 1, 0
  keywords: 1, 0
  collections: 2, 0
Can't be mapped (photos)
  masks: 1
Settings not recognized (photos)
  FancyNewTool: 3
`);
  });

  it("holds no path, file, keyword, collection or label name", async () => {
    const report = reportFor({ ...(await sample()), unknown: new Map(), extensionVersion: "1.0.0" });
    for (const word of PRIVATE) expect(report, word).not.toContain(word);
  });

  it("never passes on an orientation that isn't a code", async () => {
    const parts = await sample();
    parts.catalogue.photos[0].orientation = "D:/Photos/secret";
    expect(reportFor({ ...parts, unknown: new Map(), extensionVersion: "1.0.0" })).toContain("orientations: BC 1, AB 1, other 1");
  });
});

describe("the report on a catalogue that couldn't be read", () => {
  it("names the version and what is missing", () => {
    expect(problemReport({ code: "unknown-layout", version: "1500000", missing: ["Adobe_images.rating"] }, "1.0.0")).toBe(`Catalogue Import 1.0.0 report
Catalogue version: 1500000
Not read: unknown-layout
Missing: Adobe_images.rating
`);
  });

  it("passes on a version only if it looks like one", () => {
    expect(problemReport({ code: "unknown-version", version: "C:/Users/me" }, "1.0.0")).toContain("Catalogue version: not a number");
    expect(problemReport({ code: "not-a-catalogue" }, "1.0.0")).toContain("Catalogue version: none");
  });
});
