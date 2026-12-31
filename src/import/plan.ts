// What comes across, worked out before anything is written: for each kind, the
// photos that gain something and those that have something of their own.

import type { Catalogue, CatalogueCollection } from "../catalogue/types";
import { FEATURES, type Feature } from "../develop/features";
import type { CatalogPhoto, RestorableFields } from "../safelight";
import type { Pair } from "./match";

export const KINDS = ["develop", "ratings", "flags", "labels", "keywords", "collections"] as const;
export type Kind = (typeof KINDS)[number];

/** The kinds each source has. */
export const KINDS_FROM: Readonly<Record<Catalogue["source"], readonly Kind[]>> = {
  catalogue: KINDS,
  darktable: ["develop", "ratings", "flags", "labels", "keywords"],
  captureOne: ["develop", "ratings", "labels", "keywords"],
};

export type Picked = Readonly<Record<Kind, boolean>>;
export const EVERYTHING: Picked = { develop: true, ratings: true, flags: true, labels: true, keywords: true, collections: true };

/** What to do with a rating, flag, label or edit the photo already has. */
export type OwnValues = "keep" | "replace";

/** A photo's develop settings in outline, for the counts. */
export interface Survey {
  id: number;
  /** Settings somebody changed can come across. */
  edited: boolean;
  features: Feature[];
  unreadable: boolean;
}

export interface Offer {
  /** Photos that have nothing of the kind in Safelight. */
  fresh: number;
  /** Photos that have their own, different from the catalogue's. */
  taken: number;
}

export interface FoundCollection {
  name: string;
  photos: CatalogPhoto[];
}

export interface Tally {
  kinds: Record<Kind, Offer>;
  /** Photos that use each tool that can't come across, in the order they are told. */
  features: Map<Feature, number>;
  unreadableSettings: number;
  collections: FoundCollection[];
}

type Standing = "same" | "fresh" | "taken";

function standing<T>(theirs: T, own: T, none: T): Standing {
  if (theirs === none || theirs === own) return "same";
  return own === none ? "fresh" : "taken";
}

const standings = ({ listed, photo }: Pair) => ({
  ratings: standing(listed.rating, photo.rating, 0),
  flags: standing(listed.flag, photo.flag, "none"),
  labels: standing(listed.label, photo.colorLabel, "none"),
  keywords: listed.keywords.every((keyword) => photo.keywords.includes(keyword)) ? "same" : "fresh",
} satisfies Partial<Record<Kind, Standing>>);

/** The fields to set on a photo, or null when it stays as it is. Keywords are
 *  added to its own either way. */
export function metadataFor(pair: Pair, picked: Picked, own: OwnValues): RestorableFields | null {
  const { listed, photo } = pair;
  const stands = standings(pair);
  const comes = (kind: keyof typeof stands) => picked[kind] && (stands[kind] === "fresh" || (stands[kind] === "taken" && own === "replace"));
  const fields: RestorableFields = {
    ...(comes("ratings") && { rating: listed.rating }),
    ...(comes("flags") && { flag: listed.flag }),
    ...(comes("labels") && { colorLabel: listed.label }),
    ...(comes("keywords") && { keywords: [...new Set([...photo.keywords, ...listed.keywords])] }),
  };
  return Object.keys(fields).length > 0 ? fields : null;
}

export function tally(
  pairs: readonly Pair[],
  surveys: ReadonlyMap<number, Survey>,
  collections: readonly CatalogueCollection[],
  isEdited: (photoId: string) => boolean,
): Tally {
  const none = (): Offer => ({ fresh: 0, taken: 0 });
  const kinds: Record<Kind, Offer> = { develop: none(), ratings: none(), flags: none(), labels: none(), keywords: none(), collections: none() };
  const uses = new Map<Feature, number>();
  let unreadableSettings = 0;

  for (const pair of pairs) {
    for (const [kind, stands] of Object.entries(standings(pair)) as [Kind, Standing][]) {
      if (stands !== "same") kinds[kind][stands]++;
    }
    const survey = surveys.get(pair.listed.id);
    if (!survey) continue;
    if (survey.edited) kinds.develop[isEdited(pair.photo.id) ? "taken" : "fresh"]++;
    if (survey.unreadable) unreadableSettings++;
    for (const feature of survey.features) uses.set(feature, (uses.get(feature) ?? 0) + 1);
  }

  const here = new Map(pairs.map(({ listed, photo }) => [listed.id, photo]));
  const found = collections
    .map(({ name, photos }) => ({ name, photos: photos.flatMap((id) => here.get(id) ?? []) }))
    .filter(({ photos }) => photos.length > 0);
  kinds.collections.fresh = new Set(found.flatMap(({ photos }) => photos.map((photo) => photo.id))).size;

  return {
    kinds,
    features: new Map(FEATURES.flatMap((feature) => (uses.has(feature) ? [[feature, uses.get(feature)!] as const] : []))),
    unreadableSettings,
    collections: found,
  };
}
