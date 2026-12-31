// One photo's develop settings from the text a catalogue keeps, "s = { … }":
// the sliders through the shared preset mapping, then what only a photo of its
// own has, its white balance and its crop.

import { mapLightroomToDevelopParams } from "safelight-lightroom-importer/src/mappers/param-mapper";
import { parseLrTemplatePreset } from "safelight-lightroom-importer/src/parsers/lrtemplate-parser";
import { changesIn, type Edit } from "./changes";
import { cropOf, type StoredCrop } from "./crop";
import { featuresIn, inOrder, unknownIn, type Feature } from "./features";

/** What the settings are read against: the photo as each side has it. */
export interface DevelopedPhoto {
  raw: boolean;
  /** The catalogue's orientation, "AB" for upright. */
  orientation: string;
  /** EXIF's orientation, 1 for upright, when the file says it. */
  exifOrientation?: number;
  /** Degrees Safelight turns the stored image clockwise to show it. */
  rotation: number;
  /** The shown photo's width to its height, or 0 when Safelight doesn't know. */
  aspect: number;
}

export interface Developed {
  /** The settings somebody changed, or null when none can come across. */
  edit: Edit | null;
  /** What the photo uses that can't. */
  features: Feature[];
  /** Settings in use that this doesn't know. */
  unknown: string[];
  unreadable: boolean;
}

/** Settings that are there but aren't a settings table. */
export const UNREADABLE: Developed = { edit: null, features: [], unknown: [], unreadable: true };
const SETTINGS_TABLE = /^\s*(?:s\s*=\s*)?\{[^]*\}\s*$/;

/** What a catalogue writes for a slider whose Auto value it hasn't worked out. */
const NOT_COMPUTED = -999999;

/** Orientations without a mirror: Safelight shows a mirrored photo unmirrored,
 *  so a crop on one would land on the wrong side. */
const TURNED_ONLY = new Set(["AB", "BC", "CD", "DA"]);

const numberIn = (settings: Record<string, unknown>, key: string, fallback: number) => {
  const value = settings[key];
  return typeof value === "number" ? value : fallback;
};

function storedCrop(settings: Record<string, unknown>): StoredCrop | null {
  const crop = {
    left: numberIn(settings, "CropLeft", 0),
    top: numberIn(settings, "CropTop", 0),
    right: numberIn(settings, "CropRight", 1),
    bottom: numberIn(settings, "CropBottom", 1),
    angle: numberIn(settings, "CropAngle", 0),
  };
  const isWhole = crop.left === 0 && crop.top === 0 && crop.right === 1 && crop.bottom === 1 && crop.angle === 0;
  return isWhole ? null : crop;
}

export async function developFrom(text: string, photo: DevelopedPhoto): Promise<Developed> {
  if (!SETTINGS_TABLE.test(text)) return UNREADABLE;
  // Null for a table without a single number or word, which may hold masks.
  const parsed = await parseLrTemplatePreset(new File([text], "settings"));
  const written = parsed?.settings ?? {};
  const settings = Object.fromEntries(Object.entries(written).filter(([, value]) => value !== NOT_COMPUTED));
  const found = new Set(featuresIn(text, settings));
  if (Object.keys(settings).length < Object.keys(written).length) found.add("autoTone");

  // A catalogue doesn't write these two when they are at 0, which isn't where a
  // RAW starts. It writes the radius of every photo.
  if (photo.raw && settings.SharpenRadius !== undefined) {
    settings.Sharpness ??= 0;
    settings.ColorNoiseReduction ??= 0;
  }

  // The mapping leaves out Auto and the presets of a white balance, which in a
  // preset are another photo's. Here they are this photo's own.
  if (settings.WhiteBalance !== undefined && settings.WhiteBalance !== "As Shot") settings.WhiteBalance = "Custom";
  const params: Edit = { ...(await mapLightroomToDevelopParams({ name: "", settings }))?.params };

  const crop = storedCrop(settings);
  if (crop) {
    // With a perspective correction the crop is drawn on the corrected image,
    // which Safelight won't have.
    const placeable = TURNED_ONLY.has(photo.orientation) && photo.aspect > 0 && !found.has("perspective");
    if (placeable) Object.assign(params, cropOf(crop, photo.rotation, photo.aspect));
    else found.add("crop");
  }

  return {
    edit: changesIn(params, photo.raw),
    features: inOrder(found),
    unknown: unknownIn(settings),
    unreadable: false,
  };
}
