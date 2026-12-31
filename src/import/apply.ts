// Writes the import, in Safelight's own steps: the ratings, flags, labels and
// keywords as one undo step, each photo's edit as one step of its history, and
// the collections through the Collections extension. What is on each photo is
// looked at again here, since the preview may be minutes old.

import { BROUGHT, type Edit } from "../develop/changes";
import type { CatalogPhoto, DevelopParams, RestorableFields } from "../safelight";
import type { Pair } from "./match";
import { metadataFor, type FoundCollection, type OwnValues, type Picked } from "./plan";

const BATCH = 200;

export interface ImportHost {
  /** The photo as Safelight holds it now, undefined once it has left the folder. */
  photo(id: string): CatalogPhoto | undefined;
  isEdited(photoId: string): boolean;
  /** Safelight's default for every develop setting. */
  defaults(): DevelopParams;
  beforeBatch(photoIds: string[]): Promise<void>;
  setFields(fields: ReadonlyMap<string, RestorableFields>): Promise<void>;
  /** Resolves with how many photos changed. */
  applyEdits(patches: { photoId: string; params: Edit }[]): Promise<number>;
  addToCollection(name: string, photos: CatalogPhoto[]): Promise<void>;
  /** The edits of a batch's photos, by the catalogue's id; none for a photo without one. */
  edits(batch: Pair[]): Promise<ReadonlyMap<number, Edit>>;
}

export interface ImportJob {
  pairs: readonly Pair[];
  collections: readonly FoundCollection[];
  picked: Picked;
  own: OwnValues;
}

export interface ImportResult {
  /** Photos given a rating, flag, label or keyword. */
  metadata: number;
  /** Photos given develop settings. */
  developed: number;
  /** Photos whose edit in Safelight was left alone. */
  kept: number;
  collections: number;
  refused: { name: string; reason: string }[];
  /** Stopped by the person before the end. */
  stopped: boolean;
}

/** What the photo's edit goes back to where the catalogue left a setting alone.
 *  Tools a catalogue can't bring, such as masks and spots, stay. */
function neutralFor(photo: CatalogPhoto, defaults: DevelopParams): Edit {
  const neutral = Object.fromEntries(BROUGHT.flatMap((key) => (key in defaults ? [[key, defaults[key]]] : []))) as Edit;
  return { ...neutral, temperature: photo.exif.colorTemperature ?? defaults.temperature };
}

export async function runImport(
  host: ImportHost,
  { pairs, collections, picked, own }: ImportJob,
  signal: AbortSignal,
  onProgress: (fraction: number) => void,
): Promise<ImportResult> {
  const result: ImportResult = { metadata: 0, developed: 0, kept: 0, collections: 0, refused: [], stopped: false };
  const batches = picked.develop ? Math.ceil(pairs.length / BATCH) : 0;
  const named = picked.collections ? collections : [];
  const steps = 1 + batches + named.length;
  let done = 0;
  const step = () => onProgress(++done / steps);
  const now = (batch: readonly Pair[]) =>
    batch.flatMap(({ listed, photo }): Pair[] => {
      const current = host.photo(photo.id);
      return current ? [{ listed, photo: current }] : [];
    });

  await host.beforeBatch(pairs.map(({ photo }) => photo.id));

  const fields = new Map<string, RestorableFields>();
  for (const pair of now(pairs)) {
    const set = metadataFor(pair, picked, own);
    if (set) fields.set(pair.photo.id, set);
  }
  if (fields.size > 0) await host.setFields(fields);
  result.metadata = fields.size;
  step();

  for (let batch = 0; batch < batches; batch++) {
    if (signal.aborted) return { ...result, stopped: true };
    const from = batch * BATCH;
    const current = now(pairs.slice(from, from + BATCH));
    const edits = await host.edits(current);
    const patches: { photoId: string; params: Edit }[] = [];
    for (const { listed, photo } of current) {
      const edit = edits.get(listed.id);
      if (!edit) continue;
      if (!host.isEdited(photo.id)) patches.push({ photoId: photo.id, params: edit });
      else if (own === "replace") patches.push({ photoId: photo.id, params: { ...neutralFor(photo, host.defaults()), ...edit } });
      else result.kept++;
    }
    if (patches.length > 0) result.developed += await host.applyEdits(patches);
    step();
  }

  for (const { name, photos } of named) {
    if (signal.aborted) return { ...result, stopped: true };
    try {
      await host.addToCollection(name, photos);
      result.collections++;
    } catch (error) {
      result.refused.push({ name, reason: error instanceof Error ? error.message : String(error) });
    }
    step();
  }
  return result;
}
