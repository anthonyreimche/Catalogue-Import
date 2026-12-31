// What the window and the worker say to each other. The worker holds the copy
// and the database; settings are worked out there, a batch at a time, since a
// large catalogue holds more of them than a window should.

import type { Catalogue, CatalogueProblem } from "../catalogue/types";
import type { Edit } from "../develop/changes";
import type { DevelopedPhoto } from "../develop/settings";
import type { Survey } from "../import/plan";

export interface PhotoRequest extends DevelopedPhoto {
  id: number;
}

export interface SettingsAnswer {
  surveys: Survey[];
  /** How many of the photos use each setting this doesn't know. */
  unknown: [name: string, photos: number][];
}

export interface Calls {
  open: { ask: { copy: Blob; wasm: string }; answer: Catalogue };
  survey: { ask: { photos: PhotoRequest[] }; answer: SettingsAnswer };
  edits: { ask: { photos: PhotoRequest[] }; answer: [id: number, edit: Edit][] };
}
export type CallName = keyof Calls;

export type Request = { [K in CallName]: { id: number; call: K } & Calls[K]["ask"] }[CallName];
export type Reply = { id: number } & ({ answer: Calls[CallName]["answer"] } | { problem: CatalogueProblem } | { error: string });
