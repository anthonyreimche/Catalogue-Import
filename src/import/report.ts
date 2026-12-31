// A plain-text account of a catalogue or of sidecars that a person can paste into an issue:
// numbers, the catalogue's own names for its version, tables and settings, and
// nothing they or their photos could be known by. It stays in English, for
// whoever reads the issue.

import type { Catalogue, CatalogueProblem, LeftOut } from "../catalogue/types";
import type { Match } from "./match";
import { KINDS_FROM, type Tally } from "./plan";

export interface ReportParts {
  catalogue: Catalogue;
  match: Match;
  tally: Tally;
  /** Settings the mapping doesn't know, by how many photos use them. */
  unknown: ReadonlyMap<string, number>;
  extensionVersion: string;
}

const LEFT_OUT: readonly [keyof LeftOut, string][] = [
  ["virtualCopies", "virtual copies"],
  ["videos", "videos"],
  ["incomplete", "photos without a file or folder record"],
  ["smartCollections", "smart collections"],
  ["otherCollections", "other collections"],
  ["namedLabels", "colour labels named after no colour"],
  ["unreadable", "ratings and flags with an unknown value"],
  ["otherLabels", "colour labels without a counterpart"],
  ["moreLabels", "photos with several colour labels"],
  ["unreadableSidecars", "sidecars that couldn't be read"],
];

const ORIENTATION = /^[A-D]{2}$/;
const VERSION = /^\d{1,10}(, \d{1,10})*$/;

const READ_FROM: Readonly<Record<Catalogue["source"], string>> = {
  catalogue: "Catalogue",
  darktable: "darktable sidecar",
  captureOne: "Capture One settings",
};

const heading = (extensionVersion: string, version: string | undefined, source: Catalogue["source"] = "catalogue") => [
  `Catalogue Import ${extensionVersion} report`,
  `${READ_FROM[source]} version: ${!version ? "none" : VERSION.test(version) ? version : "not a number"}`,
];

/** A titled list, or nothing when it is empty. */
const section = (title: string, entries: Iterable<readonly [string, number | string]>) => {
  const lines = [...entries].map(([name, value]) => `  ${name}: ${value}`);
  return lines.length > 0 ? [title, ...lines] : [];
};

function orientations({ photos }: Catalogue): string {
  const counts = new Map<string, number>();
  let other = 0;
  for (const { orientation } of photos) {
    if (ORIENTATION.test(orientation)) counts.set(orientation, (counts.get(orientation) ?? 0) + 1);
    else other++;
  }
  const codes = [...counts].sort(([, a], [, b]) => b - a).map(([code, count]) => `${code} ${count}`);
  return [...codes, ...(other > 0 ? [`other ${other}`] : [])].join(", ") || "none";
}

export function reportFor({ catalogue, match, tally, unknown, extensionVersion }: ReportParts): string {
  const { photos, roots, collections, leftOut } = catalogue;
  const withA = (has: (photo: (typeof photos)[number]) => boolean) => photos.filter(has).length;
  const isCatalogue = catalogue.source === "catalogue";
  const lines = [
    ...heading(extensionVersion, catalogue.version, catalogue.source),
    "",
    isCatalogue ? "In the catalogue" : "In the sidecars",
    `  photos: ${photos.length}`,
    ...(isCatalogue ? [`  root folders: ${roots.length}`, `  collections: ${collections.length}`] : []),
    `  with a rating: ${withA((p) => p.rating > 0)}, a flag: ${withA((p) => p.flag !== "none")}, a colour label: ${withA((p) => p.label !== "none")}, keywords: ${withA((p) => p.keywords.length > 0)}`,
    ...(isCatalogue ? [`  orientations: ${orientations(catalogue)}`] : []),
    ...section("Left out", LEFT_OUT.flatMap(([key, name]) => (leftOut[key] ? [[name, leftOut[key]] as const] : []))),
    "",
    ...(isCatalogue
      ? [
          "In the open folder",
          `  photos listed there: ${match.roots.reduce((sum, root) => sum + root.inFolder, 0)}, found: ${match.pairs.length}`,
          `  root folders with photos there: ${match.roots.filter((root) => root.inFolder > 0).length}`,
        ]
      : []),
    ...section("To bring across (new, already set in Safelight)", KINDS_FROM[catalogue.source].map((kind) => [kind, `${tally.kinds[kind].fresh}, ${tally.kinds[kind].taken}`] as const)),
    ...section("Can't be mapped (photos)", tally.features),
    ...(tally.unreadableSettings > 0 ? [`Settings that couldn't be read (photos): ${tally.unreadableSettings}`] : []),
    ...section("Settings not recognized (photos)", [...unknown].sort(([, a], [, b]) => b - a)),
  ];
  return `${lines.join("\n")}\n`;
}

/** The account of a catalogue that was refused. */
export function problemReport({ code, version, missing }: CatalogueProblem, extensionVersion: string): string {
  const lines = [...heading(extensionVersion, version), `Not read: ${code}`, ...(missing ? [`Missing: ${missing.join(", ")}`] : [])];
  return `${lines.join("\n")}\n`;
}
