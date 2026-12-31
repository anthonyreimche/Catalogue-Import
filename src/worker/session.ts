// The worker's side, apart from the worker itself: one catalogue open at a time.

import type { Sqlite3Static } from "@sqlite.org/sqlite-wasm";
import { developSettings, readCatalogue } from "../catalogue/read";
import { openReadOnly, type ByteSource, type ReadOnlyDatabase } from "../catalogue/sqlite";
import type { Catalogue } from "../catalogue/types";
import type { Edit } from "../develop/changes";
import { developFrom, UNREADABLE, type Developed } from "../develop/settings";
import type { PhotoRequest, SettingsAnswer } from "./messages";

export interface Session {
  open(source: ByteSource): Catalogue;
  survey(photos: PhotoRequest[]): Promise<SettingsAnswer>;
  edits(photos: PhotoRequest[]): Promise<[number, Edit][]>;
}

export function createSession(sqlite3: Sqlite3Static): Session {
  let db: ReadOnlyDatabase | null = null;

  async function* developed(photos: PhotoRequest[]): AsyncGenerator<[PhotoRequest, Developed]> {
    if (!db) throw new Error("no catalogue is open");
    const stored = new Map(developSettings(db, photos.map((p) => p.id)).map(({ id, text }) => [id, text]));
    for (const photo of photos) {
      const text = stored.get(photo.id);
      if (text !== undefined) yield [photo, text === null ? UNREADABLE : await developFrom(text, photo)];
    }
  }

  return {
    open(source) {
      db?.close();
      db = openReadOnly(sqlite3, source);
      return readCatalogue(db);
    },
    async survey(photos) {
      const unknown = new Map<string, number>();
      const surveys: SettingsAnswer["surveys"] = [];
      for await (const [{ id }, { edit, features, unreadable, unknown: names }] of developed(photos)) {
        surveys.push({ id, edited: edit !== null, features, unreadable });
        for (const name of names) unknown.set(name, (unknown.get(name) ?? 0) + 1);
      }
      return { surveys, unknown: [...unknown] };
    },
    async edits(photos) {
      const found: [number, Edit][] = [];
      for await (const [{ id }, { edit }] of developed(photos)) if (edit) found.push([id, edit]);
      return found;
    },
  };
}
