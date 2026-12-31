import { describe, expect, it, vi } from "vitest";
import { CatalogueError } from "../src/catalogue/types";
import { catalogueReader, type WorkerLike } from "../src/worker/client";
import type { Reply, Request } from "../src/worker/messages";
import { createSession } from "../src/worker/session";
import { bytesOf, catalogueFile, loadSqlite, smallLibrary } from "./support/catalogue-file";

const upright = (id: number) => ({ id, raw: true, orientation: "AB", rotation: 0, aspect: 1.5 });

describe("the worker's session", () => {
  it("opens a catalogue, then surveys and maps the photos asked for", async () => {
    const tables = smallLibrary();
    tables.Adobe_imageDevelopSettings!.push(
      { id_local: 42, image: 32, text: "s = { Exposure2012 = 0, LensProfileEnable = 1, FancyNewTool = 3 }" },
      { id_local: 43, image: 31, text: new Uint8Array([1, 2]) },
    );
    const session = createSession(await loadSqlite());
    const { photos } = session.open(bytesOf(await catalogueFile(tables)));
    const asked = photos.map((p) => upright(p.id));
    expect(await session.survey(asked)).toEqual({
      surveys: [
        { id: 30, edited: true, features: [], unreadable: false },
        { id: 31, edited: false, features: [], unreadable: true },
        { id: 32, edited: false, features: ["lens"], unreadable: false },
      ],
      unknown: [["FancyNewTool", 1]],
    });
    expect(await session.edits(asked)).toEqual([[30, { exposure: 0.5 }]]);
  });

  it("reads the next catalogue in place of the last", async () => {
    const session = createSession(await loadSqlite());
    session.open(bytesOf(await catalogueFile(smallLibrary())));
    const next = smallLibrary();
    next.Adobe_images = next.Adobe_images!.slice(0, 1);
    expect(session.open(bytesOf(await catalogueFile(next))).photos).toHaveLength(1);
  });
});

function fakeWorker() {
  const sent: Request[] = [];
  const worker: WorkerLike & { answer(reply: Reply): void } = {
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage: (message) => void sent.push(message),
    terminate: vi.fn(),
    answer: (reply) => worker.onmessage?.({ data: reply } as MessageEvent<Reply>),
  };
  return { worker, sent };
}

describe("the window's side of it", () => {
  it("gives each call its own answer, and a catalogue's problem as one", async () => {
    const { worker, sent } = fakeWorker();
    const reader = catalogueReader(() => worker);
    const open = reader.call("open", { copy: new Blob(), wasm: "x.wasm" });
    const edits = reader.call("edits", { photos: [] });
    worker.answer({ id: sent[1].id, answer: [] });
    worker.answer({ id: sent[0].id, problem: { code: "unknown-version", version: "1700000" } });
    await expect(edits).resolves.toEqual([]);
    const error = await open.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CatalogueError);
    expect((error as CatalogueError).problem.version).toBe("1700000");
  });

  it("fails what is pending when the worker can't start, and starts another next time", async () => {
    const first = fakeWorker();
    const second = fakeWorker();
    const spawn = vi.fn().mockReturnValueOnce(first.worker).mockReturnValueOnce(second.worker);
    const reader = catalogueReader(spawn);
    const lost = reader.call("edits", { photos: [] });
    first.worker.onerror?.(Object.assign(new Event("error"), { message: "" }) as ErrorEvent);
    await expect(lost).rejects.toThrow("couldn't start");
    expect(first.worker.terminate).toHaveBeenCalled();
    void reader.call("edits", { photos: [] });
    expect(spawn).toHaveBeenCalledTimes(2);
  });

  it("lets the copy go when closed", async () => {
    const { worker } = fakeWorker();
    const reader = catalogueReader(() => worker);
    const pending = reader.call("survey", { photos: [] });
    reader.close();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(worker.terminate).toHaveBeenCalled();
  });
});
