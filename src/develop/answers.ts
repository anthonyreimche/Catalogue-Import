// A batch's develop settings as the window asks for them: in outline for the
// preview, in full for the import.

import type { PhotoRequest, SettingsAnswer } from "../worker/messages";
import type { Edit } from "./changes";
import type { Developed } from "./settings";

export type DevelopedPhotos = AsyncIterable<readonly [PhotoRequest, Developed]>;

export async function surveyOf(developed: DevelopedPhotos): Promise<SettingsAnswer> {
  const unknown = new Map<string, number>();
  const surveys: SettingsAnswer["surveys"] = [];
  for await (const [{ id }, { edit, features, unreadable, unknown: names }] of developed) {
    surveys.push({ id, edited: edit !== null, features, unreadable });
    for (const name of names) unknown.set(name, (unknown.get(name) ?? 0) + 1);
  }
  return { surveys, unknown: [...unknown] };
}

export async function editsOf(developed: DevelopedPhotos): Promise<[id: number, edit: Edit][]> {
  const found: [number, Edit][] = [];
  for await (const [{ id }, { edit }] of developed) if (edit) found.push([id, edit]);
  return found;
}
