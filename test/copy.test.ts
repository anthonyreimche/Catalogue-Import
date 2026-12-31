import { describe, expect, it, vi } from "vitest";
import { cataloguesIn, copyCatalogue, type ReadRange } from "../src/catalogue/copy";
import { blockSource } from "../src/catalogue/blob-source";
import { CatalogueError } from "../src/catalogue/types";

/** A folder that lists and reads, and fails the test on anything else. */
function folder(files: Record<string, Uint8Array>) {
  const forbidden = () => {
    throw new Error("the folder was written to");
  };
  const dir = {
    kind: "directory",
    name: "Catalogue",
    async *keys() {
      yield* Object.keys(files);
    },
    async getFileHandle(name: string, options?: { create?: boolean }) {
      if (options?.create) forbidden();
      if (!files[name]) throw new DOMException("missing", "NotFoundError");
      return { kind: "file", name, createWritable: forbidden, getFile: forbidden };
    },
    getDirectoryHandle: forbidden,
    removeEntry: forbidden,
  } as unknown as FileSystemDirectoryHandle;
  let lastModified = 1;
  const read = vi.fn<ReadRange>(async (handle, start, end) => {
    const bytes = files[handle.name];
    return { data: bytes.slice(start, end), size: bytes.length, lastModified, type: "" };
  });
  return { dir, read, files, touch: () => lastModified++ };
}
const bytes = (length: number) => Uint8Array.from({ length }, (_, i) => i % 251);
const problem = (run: Promise<unknown>) =>
  run.then(
    () => "copied",
    (e: unknown) => (e instanceof CatalogueError ? e.problem.code : e),
  );

describe("the folder", () => {
  it("lists its catalogues, by name", async () => {
    const { dir } = folder({ "Work.lrcat": bytes(1), "Home.LRCAT": bytes(1), "Work Previews.lrdata": bytes(1), "Work.lrcat-data": bytes(1) });
    expect(await cataloguesIn(dir)).toEqual(["Home.LRCAT", "Work.lrcat"]);
  });
});

describe("the copy", () => {
  it("is the whole file, read in ranges", async () => {
    const whole = bytes(1000);
    const { dir, read } = folder({ "a.lrcat": whole });
    const progress = vi.fn();
    const copy = await copyCatalogue(dir, "a.lrcat", read, { rangeBytes: 300, onProgress: progress });
    expect(new Uint8Array(await copy.arrayBuffer())).toEqual(whole);
    expect(read.mock.calls.map(([, start, end]) => [start, end])).toEqual([[0, 300], [300, 600], [600, 900], [900, 1000]]);
    expect(progress).toHaveBeenLastCalledWith(1);
  });

  it.each(["a.lrcat.lock", "a.lrcat-lock", "A.LRCAT-wal", "a.lrcat-shm", "a.lrcat-journal"])("isn't made while %s says it is open", async (name) => {
    const { dir, read } = folder({ "a.lrcat": bytes(10), [name]: bytes(1) });
    expect(await problem(copyCatalogue(dir, "a.lrcat", read))).toBe("in-use");
    expect(read).not.toHaveBeenCalled();
  });

  it("isn't held up by another catalogue's lock", async () => {
    const { dir, read } = folder({ "a.lrcat": bytes(10), "b.lrcat.lock": bytes(1) });
    expect(await problem(copyCatalogue(dir, "a.lrcat", read))).toBe("copied");
  });

  it("is thrown away when the catalogue is opened or saved meanwhile", async () => {
    const opened = folder({ "a.lrcat": bytes(10) });
    opened.read.mockImplementationOnce(async () => {
      opened.files["a.lrcat.lock"] = bytes(1);
      return { data: bytes(10), size: 10, lastModified: 1, type: "" };
    });
    expect(await problem(copyCatalogue(opened.dir, "a.lrcat", opened.read))).toBe("in-use");

    const saved = folder({ "a.lrcat": bytes(1000) });
    const run = copyCatalogue(saved.dir, "a.lrcat", saved.read, { rangeBytes: 300, onProgress: () => void saved.touch() });
    expect(await problem(run)).toBe("changed");
  });

  it("stops when asked", async () => {
    const { dir, read } = folder({ "a.lrcat": bytes(1000) });
    const stop = new AbortController();
    const run = copyCatalogue(dir, "a.lrcat", read, { rangeBytes: 300, signal: stop.signal, onProgress: () => stop.abort() });
    await expect(run).rejects.toMatchObject({ name: "AbortError" });
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe("reading the copy in blocks", () => {
  const whole = bytes(1000);
  it("gives the bytes asked for across blocks and at the end", () => {
    const source = blockSource(1000, (start, end) => whole.slice(start, end), { blockBytes: 128, held: 2 });
    for (const [offset, length] of [[0, 10], [120, 300], [990, 50], [1000, 10], [500, 128]]) {
      expect(source.read(offset, length)).toEqual(whole.slice(offset, offset + length));
    }
  });

  it("reads a block once while it is held", () => {
    const load = vi.fn((start: number, end: number) => whole.slice(start, end));
    const source = blockSource(1000, load, { blockBytes: 100, held: 2 });
    for (const offset of [0, 50, 110, 20, 130]) source.read(offset, 10);
    expect(load).toHaveBeenCalledTimes(2);
    source.read(250, 10);
    source.read(120, 10);
    expect(load).toHaveBeenCalledTimes(3);
    source.read(0, 10);
    expect(load).toHaveBeenCalledTimes(4);
  });
});
