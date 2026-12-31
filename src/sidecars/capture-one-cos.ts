// A Capture One session's settings for one photo,
// "CaptureOne/Settings1680/IMG_1.CR3.cos". Each version of the photo is a
// <VAR>: its metadata in <MD>, what the camera and lens start it at in <DL>,
// and what was set by hand in <AL>.

import { mapSettings } from "safelight-lightroom-importer/src/captureone/mapping";
import { entriesIn, parseEntryFile } from "safelight-lightroom-importer/src/captureone/style-parser";
import { changesIn } from "../develop/changes";
import { inOrder, type Feature } from "../develop/features";
import type { ColorLabel } from "../safelight";
import type { Sidecar } from "./types";

/** Red, orange, yellow, green, blue, pink and purple are 1 to 7. */
const LABELS: Readonly<Record<number, ColorLabel>> = { 1: "red", 3: "yellow", 4: "green", 5: "blue", 7: "purple" };

/** Settings that describe the photo rather than change it. */
const METADATA = /^(Basic|Contact|Content|Image|Status|Getty|Color_tag)_|^Rating$/;

const child = (of: Element, name: string) => [...of.children].find((element) => element.tagName === name);
const entriesOf = (of: Element, name: string) => {
  const list = child(of, name);
  return list ? entriesIn(list) : new Map<string, string>();
};

/** Written as "Iceland||0,waterfall||1", each with its place in the list. */
const keywordsIn = (value: string) => [...new Set(value.split(",").flatMap((entry) => entry.replace(/\|\|\d*\s*$/, "").trim() || []))];

/** The sidecar in `text`; null for a file that isn't one or isn't well formed. */
export function readCaptureOneSidecar(text: string): Omit<Sidecar, "version"> | null {
  const image = parseEntryFile(text)?.querySelector(":scope > IMG");
  const versions = image ? [...image.children].filter(({ tagName }) => tagName === "VAR") : [];
  if (versions.length === 0) return null;
  const [first] = versions;

  const set = entriesOf(first, "AL");
  const metadata = new Map([...set].filter(([key]) => METADATA.test(key)));
  for (const [key, value] of entriesOf(first, "MD")) metadata.set(key, value);
  // The turn is written in full, so it is one by hand where it isn't the camera's.
  const turn = set.get("Rotation");
  const isTurned = turn !== undefined && Number(turn) !== Number(entriesOf(first, "DL").get("Rotation") ?? 0);
  const rating = Number(metadata.get("Basic_Rating") ?? metadata.get("Rating") ?? 0);
  const tag = Number(metadata.get("Color_tag_index") ?? 0);

  return {
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : 0,
    flag: "none",
    label: LABELS[tag] ?? "none",
    otherLabel: tag !== 0 && !(tag in LABELS),
    moreLabels: 0,
    keywords: keywordsIn(metadata.get("Content_Keywords") ?? ""),
    variants: versions.length - 1,
    develop: async ({ raw }) => {
      const { params, leftOut, unknown } = mapSettings(new Map([...set].filter(([key]) => key !== "Rotation" && !METADATA.test(key))));
      const found = new Set<Feature>(leftOut.map(({ control }) => control));
      if (isTurned) found.add("rotation");
      if (first.querySelector("LD")) found.add("layers");
      return { edit: changesIn(params, raw), features: inOrder(found), unknown, unreadable: false };
    },
  };
}
