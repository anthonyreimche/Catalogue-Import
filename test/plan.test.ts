import { describe, expect, it } from "vitest";
import type { CataloguePhoto } from "../src/catalogue/types";
import { EVERYTHING, metadataFor, tally, type Survey } from "../src/import/plan";
import type { Pair } from "../src/import/match";
import type { CatalogPhoto } from "../src/safelight";

const pair = (id: number, listed: Partial<CataloguePhoto>, photo: Partial<CatalogPhoto> = {}): Pair => ({
  listed: { id, root: 1, path: `${id}.NEF`, rating: 0, flag: "none", label: "none", orientation: "AB", keywords: [], ...listed },
  photo: { id: `p${id}`, rating: 0, flag: "none", colorLabel: "none", keywords: [], ...photo } as CatalogPhoto,
});

describe("a photo's rating, flag, label and keywords", () => {
  it("fill in what Safelight doesn't have", () => {
    const from = pair(1, { rating: 4, flag: "pick", label: "red", keywords: ["bird"] });
    expect(metadataFor(from, EVERYTHING, "keep")).toEqual({ rating: 4, flag: "pick", colorLabel: "red", keywords: ["bird"] });
  });

  it("leave what Safelight has, unless told to replace it", () => {
    const from = pair(1, { rating: 4, flag: "pick", label: "red" }, { rating: 2, flag: "reject", colorLabel: "blue" });
    expect(metadataFor(from, EVERYTHING, "keep")).toBeNull();
    expect(metadataFor(from, EVERYTHING, "replace")).toEqual({ rating: 4, flag: "pick", colorLabel: "red" });
  });

  it("never clear a value the catalogue doesn't have", () => {
    expect(metadataFor(pair(1, {}, { rating: 3, flag: "pick", colorLabel: "green", keywords: ["mine"] }), EVERYTHING, "replace")).toBeNull();
  });

  it("add keywords to the photo's own, once each", () => {
    const from = pair(1, { keywords: ["bird", "sea"] }, { keywords: ["sea", "mine"] });
    expect(metadataFor(from, EVERYTHING, "keep")).toEqual({ keywords: ["sea", "mine", "bird"] });
    expect(metadataFor(pair(1, { keywords: ["sea"] }, { keywords: ["sea"] }), EVERYTHING, "replace")).toBeNull();
  });

  it("come across only as far as they are ticked", () => {
    const from = pair(1, { rating: 4, flag: "pick", label: "red", keywords: ["bird"] });
    expect(metadataFor(from, { ...EVERYTHING, ratings: false, keywords: false }, "keep")).toEqual({ flag: "pick", colorLabel: "red" });
  });
});

describe("what the import offers", () => {
  const surveys = new Map<number, Survey>([
    [1, { id: 1, edited: true, features: ["masks", "lens"], unreadable: false }],
    [2, { id: 2, edited: true, features: ["lens"], unreadable: false }],
    [3, { id: 3, edited: false, features: [], unreadable: true }],
  ]);
  const pairs = [
    pair(1, { rating: 5, keywords: ["a"] }),
    pair(2, { rating: 5, flag: "pick" }, { rating: 3, flag: "pick" }),
    pair(3, { rating: 2 }, { rating: 2 }),
  ];

  it("counts the photos each kind changes, and those that have their own already", () => {
    const { kinds } = tally(pairs, surveys, [], (id) => id === "p2");
    expect(kinds.ratings).toEqual({ fresh: 1, taken: 1 });
    expect(kinds.flags).toEqual({ fresh: 0, taken: 0 });
    expect(kinds.keywords).toEqual({ fresh: 1, taken: 0 });
    expect(kinds.develop).toEqual({ fresh: 1, taken: 1 });
  });

  it("counts the photos with settings that can't come across", () => {
    const { features, unreadableSettings } = tally(pairs, surveys, [], () => false);
    expect([...features]).toEqual([["masks", 1], ["lens", 2]]);
    expect(unreadableSettings).toBe(1);
  });

  it("offers the collections that hold a photo found here, with those photos alone", () => {
    const { collections, kinds } = tally(
      pairs,
      surveys,
      [{ name: "Best", photos: [2, 9, 1] }, { name: "Elsewhere", photos: [9] }, { name: "Empty", photos: [] }],
      () => false,
    );
    expect(collections.map((c) => [c.name, c.photos.map((p) => p.id)])).toEqual([["Best", ["p2", "p1"]]]);
    expect(kinds.collections).toEqual({ fresh: 2, taken: 0 });
  });
});
