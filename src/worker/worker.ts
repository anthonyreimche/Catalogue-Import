// The catalogue worker, dist/catalogue-worker.js: SQLite and the settings'
// mapping, away from the window, which would stand still for a large catalogue.

import { blobSource } from "../catalogue/blob-source";
import { loadSqlite } from "../catalogue/sqlite";
import { CatalogueError } from "../catalogue/types";
import type { Reply, Request } from "./messages";
import { createSession, type Session } from "./session";

// SQLite would otherwise set up file systems of its own in the browser's
// storage, one of them with a worker, that this never uses.
Object.assign(globalThis, {
  sqlite3ApiConfig: { disable: { vfs: { kvvfs: true, opfs: true, "opfs-vfs": true, "opfs-sahpool": true, "opfs-wl": true } } },
});

let session: Promise<Session> | null = null;

async function start(wasm: string): Promise<Session> {
  const response = await fetch(wasm);
  if (!response.ok) throw new Error(`the catalogue reader couldn't be loaded (${response.status})`);
  return createSession(await loadSqlite(await response.arrayBuffer()));
}

async function answer(request: Request) {
  if (request.call === "open") {
    session ??= start(request.wasm);
    return (await session).open(blobSource(request.copy));
  }
  if (!session) throw new Error("no catalogue is open");
  const { survey, edits } = await session;
  return request.call === "survey" ? survey(request.photos) : edits(request.photos);
}

addEventListener("message", (event: MessageEvent<Request>) => {
  const request = event.data;
  const reply = (body: Reply) => postMessage(body);
  answer(request).then(
    (result) => reply({ id: request.id, answer: result }),
    (error: unknown) =>
      reply(
        error instanceof CatalogueError
          ? { id: request.id, problem: error.problem }
          : { id: request.id, error: error instanceof Error ? error.message : String(error) },
      ),
  );
});
