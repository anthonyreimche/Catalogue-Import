// Where an import comes from: a catalogue, or the sidecars beside the photos.

import type { Catalogue } from "../catalogue/types";
import type { Edit } from "../develop/changes";
import type { PhotoRequest, SettingsAnswer } from "../worker/messages";
import type { Work } from "./controller";

export interface Source {
  /** What `load` is told as while it runs. */
  work: Work;
  /** What it holds now, with ids of its own: the sidecars are read again each
   *  time, a catalogue once. */
  load(signal: AbortSignal, onProgress: (fraction: number) => void): Promise<Catalogue>;
  survey(photos: PhotoRequest[]): Promise<SettingsAnswer>;
  edits(photos: PhotoRequest[]): Promise<[id: number, edit: Edit][]>;
}
