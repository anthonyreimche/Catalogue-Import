// The window's side of the worker. A worker that fails is ended with whatever
// it had pending; the next catalogue starts a new one.

import { CatalogueError } from "../catalogue/types";
import type { CallName, Calls, Reply, Request } from "./messages";

/** What this uses of a Worker. */
export interface WorkerLike {
  onmessage: ((event: MessageEvent<Reply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
  postMessage(message: Request): void;
  terminate(): void;
}

export interface CatalogueReader {
  call<K extends CallName>(call: K, ask: Calls[K]["ask"]): Promise<Calls[K]["answer"]>;
  /** Ends the worker, letting the copy go, and rejects what is pending. */
  close(): void;
}

export function catalogueReader(spawn: () => WorkerLike): CatalogueReader {
  let worker: WorkerLike | null = null;
  let nextId = 1;
  const pending = new Map<number, { resolve(answer: never): void; reject(error: Error): void }>();

  function end(reason: Error): void {
    worker?.terminate();
    worker = null;
    for (const { reject } of pending.values()) reject(reason);
    pending.clear();
  }

  function start(): WorkerLike {
    const started = spawn();
    started.onmessage = ({ data }) => {
      const call = pending.get(data.id);
      if (!call) return;
      pending.delete(data.id);
      if ("answer" in data) call.resolve(data.answer as never);
      else call.reject("problem" in data ? new CatalogueError(data.problem) : new Error(data.error));
    };
    // One that can't load (a missing file) fires a plain event, without a message.
    started.onerror = (event) => {
      event.preventDefault();
      end(new Error(event.message || "the catalogue reader couldn't start"));
    };
    started.onmessageerror = () => end(new Error("an answer from the catalogue reader couldn't be read"));
    return started;
  }

  return {
    call: (call, ask) =>
      new Promise((resolve, reject) => {
        worker ??= start();
        const id = nextId++;
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, call, ...ask } as Request);
      }),
    close: () => end(new DOMException("The catalogue was closed.", "AbortError")),
  };
}
