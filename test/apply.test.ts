import { describe, expect, it, vi } from "vitest";
import type { CataloguePhoto } from "../src/catalogue/types";
import { NEUTRAL, type Edit } from "../src/develop/changes";
import { runImport, type ImportHost, type ImportJob } from "../src/import/apply";
import type { Pair } from "../src/import/match";
import { EVERYTHING } from "../src/import/plan";
import type { CatalogPhoto, DevelopParams, RestorableFields } from "../src/safelight";

// Core's defaults as api.develop.normalizeParams gives them, shortened.
const DEFAULTS = {
  ...NEUTRAL,
  crop: { x: 0, y: 0, width: 1, height: 1 },
  temperature: 6500,
  tint: 0,
  masks: [],
  retouch: [],
  processVersion: 1,
} as unknown as DevelopParams;

const photo = (n: number, more: Partial<CatalogPhoto> = {}) =>
  ({ id: `p${n}`, rating: 0, flag: "none", colorLabel: "none", keywords: [], exif: { colorTemperature: 5200 }, ...more }) as CatalogPhoto;
const pair = (n: number, listed: Partial<CataloguePhoto> = {}, held = photo(n)): Pair => ({
  listed: { id: n, root: 1, path: `${n}.NEF`, rating: 0, flag: "none", label: "none", orientation: "AB", keywords: [], ...listed },
  photo: held,
});

function setUp(job: Partial<ImportJob>, edits: Record<number, Edit | null> = {}, edited: string[] = []) {
  const pairs = job.pairs ?? [];
  const calls: string[] = [];
  const held = new Map(pairs.map((p) => [p.photo.id, p.photo]));
  const host = {
    photo: (id: string) => held.get(id),
    defaults: () => DEFAULTS,
    isEdited: (id: string) => edited.includes(id),
    beforeBatch: vi.fn(async () => void calls.push("snapshot")),
    setFields: vi.fn(async (_fields: ReadonlyMap<string, RestorableFields>) => void calls.push("fields")),
    applyEdits: vi.fn(async (patches: { photoId: string; params: Edit }[]) => {
      calls.push("edits");
      return patches.length;
    }),
    addToCollection: vi.fn(async (_name: string, _photos: CatalogPhoto[]) => void calls.push("collection")),
    edits: vi.fn(async (batch: Pair[]) => new Map(batch.flatMap((p) => (edits[p.listed.id] ? [[p.listed.id, edits[p.listed.id]!] as const] : [])))),
  } satisfies ImportHost;
  const run = (signal = new AbortController().signal, onProgress = vi.fn()) =>
    runImport(host, { pairs, collections: [], picked: EVERYTHING, own: "keep", ...job }, signal, onProgress);
  return { host, run, calls, held };
}

describe("importing", () => {
  it("snapshots first, then sets the metadata in one go, the edits and the collections", async () => {
    const pairs = [pair(1, { rating: 5 }), pair(2, { keywords: ["sea"] })];
    const { host, run, calls } = setUp({ pairs, collections: [{ name: "Best", photos: [pairs[0].photo] }] }, { 1: { exposure: 1 } });
    expect(await run()).toEqual({ metadata: 2, developed: 1, kept: 0, collections: 1, refused: [], stopped: false });
    expect(calls).toEqual(["snapshot", "fields", "edits", "collection"]);
    expect(host.setFields).toHaveBeenCalledExactlyOnceWith(new Map([["p1", { rating: 5 }], ["p2", { keywords: ["sea"] }]]));
    expect(host.applyEdits).toHaveBeenCalledExactlyOnceWith([{ photoId: "p1", params: { exposure: 1 } }]);
    expect(host.addToCollection).toHaveBeenCalledExactlyOnceWith("Best", [pairs[0].photo]);
  });

  it("leaves a photo edited in Safelight alone, even one edited since the preview", async () => {
    const { host, run } = setUp({ pairs: [pair(1), pair(2)] }, { 1: { exposure: 1 }, 2: { exposure: 2 } }, ["p2"]);
    expect(await run()).toMatchObject({ developed: 1, kept: 1 });
    expect(host.applyEdits.mock.calls[0][0].map((p) => p.photoId)).toEqual(["p1"]);
  });

  it("goes by a photo's rating as it is now, not as it was in the preview", async () => {
    const { host, run, held } = setUp({ pairs: [pair(1, { rating: 5 })] });
    held.set("p1", photo(1, { rating: 2 }));
    expect(await run()).toMatchObject({ metadata: 0 });
    expect(host.setFields).not.toHaveBeenCalled();
  });

  it("skips a photo that has left the folder since", async () => {
    const { host, run, held } = setUp({ pairs: [pair(1, { rating: 5 })] }, { 1: { exposure: 1 } });
    held.clear();
    expect(await run()).toMatchObject({ metadata: 0, developed: 0 });
    expect(host.applyEdits).not.toHaveBeenCalled();
  });

  it("replaces an edit whole when told to: what the catalogue leaves alone goes back to neutral", async () => {
    const { host, run } = setUp({ pairs: [pair(1)], own: "replace" }, { 1: { exposure: 1 } }, ["p1"]);
    expect(await run()).toMatchObject({ developed: 1, kept: 0 });
    const { params } = host.applyEdits.mock.calls[0][0][0];
    expect(params).toMatchObject({ exposure: 1, contrast: 0, sharpening: 25, temperature: 5200, tint: 0, straighten: 0, crop: { x: 0, y: 0, width: 1, height: 1 } });
    expect(params).not.toHaveProperty("masks");
    expect(params).not.toHaveProperty("retouch");
    expect(params).not.toHaveProperty("processVersion");
  });

  it("does only what is ticked", async () => {
    const pairs = [pair(1, { rating: 5 })];
    const { host, run } = setUp(
      { pairs, collections: [{ name: "Best", photos: [pairs[0].photo] }], picked: { ...EVERYTHING, develop: false, collections: false } },
      { 1: { exposure: 1 } },
    );
    expect(await run()).toMatchObject({ metadata: 1, developed: 0, collections: 0 });
    expect(host.edits).not.toHaveBeenCalled();
    expect(host.addToCollection).not.toHaveBeenCalled();
  });

  it("goes on past a collection that is refused, and says why", async () => {
    const pairs = [pair(1)];
    const { host, run } = setUp({ pairs, collections: ["Smart", "Best"].map((name) => ({ name, photos: [pairs[0].photo] })) });
    host.addToCollection.mockRejectedValueOnce(new Error("it is a smart collection"));
    expect(await run()).toMatchObject({ collections: 1, refused: [{ name: "Smart", reason: "it is a smart collection" }] });
  });

  it("stops between batches when asked, with what is done told", async () => {
    const pairs = Array.from({ length: 450 }, (_, i) => pair(i + 1));
    const edits = Object.fromEntries(pairs.map((p) => [p.listed.id, { exposure: 1 }]));
    const { run, host } = setUp({ pairs }, edits);
    const stop = new AbortController();
    host.applyEdits.mockImplementation(async (patches) => {
      stop.abort();
      return patches.length;
    });
    const result = await run(stop.signal);
    expect(result.stopped).toBe(true);
    expect(result.developed).toBe(200);
    expect(host.applyEdits).toHaveBeenCalledTimes(1);
  });

  it("tells how far along it is", async () => {
    const progress = vi.fn();
    const { run } = setUp({ pairs: [pair(1, { rating: 1 })] }, { 1: { exposure: 1 } });
    await run(undefined, progress);
    expect(progress.mock.calls.map(([fraction]) => fraction as number)).toEqual([...progress.mock.calls.map(([f]) => f as number)].sort((a, b) => a - b));
    expect(progress).toHaveBeenLastCalledWith(1);
  });
});
