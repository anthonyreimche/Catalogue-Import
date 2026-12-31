// The words for what the import counts, keyed as the locale files are, by the
// English.

import { CONTROLS } from "safelight-lightroom-importer/src/captureone/mapping";
import type { Catalogue, CatalogueErrorCode, LeftOut } from "../catalogue/types";
import type { Feature } from "../develop/features";
import type { Work } from "../import/controller";
import type { Kind } from "../import/plan";

export const KIND_WORDS: Readonly<Record<Kind, string>> = {
  develop: "Develop settings",
  ratings: "Ratings",
  flags: "Flags",
  labels: "Colour labels",
  keywords: "Keywords",
  collections: "Collections",
};

export const KIND_TIPS: Readonly<Partial<Record<Kind, string>>> = {
  keywords: "Added to the keywords a photo already has.",
  collections: "A collection inside a set is named after both, such as “Travel / Iceland”.",
};

export const DEVELOP_TIPS: Readonly<Record<Catalogue["source"], string>> = {
  catalogue: "Tone, colour, curve, detail, vignette, grain and crop, as far as Safelight has the same control. The look is close, not identical.",
  darktable: "Exposure, crop and straighten: what does exactly the same in Safelight. The rest of the look has to be made anew.",
  captureOne: "Exposure, curves, and black and white: what is sure to mean the same in Safelight. The rest of the look has to be made anew.",
};

export const FEATURE_WORDS: Readonly<Record<Feature, string>> = {
  ...CONTROLS,
  masks: "Masks",
  spots: "Spot removal",
  perspective: "Perspective corrections",
  crop: "Crops that can't be placed for sure",
  lens: "Lens corrections",
  parametricCurve: "Parametric curve",
  calibration: "Camera calibration",
  blackAndWhiteMix: "Black and white mix",
  profile: "Camera and creative profiles",
  pointColour: "Point colour",
  lensBlur: "Lens blur",
  hdr: "HDR editing",
  relativeWhiteBalance: "White balance set on a JPEG or other rendered file",
  olderProcess: "Tone sliders of an older process version",
  autoTone: "Auto tone values that were never worked out",
  blending: "Masks and blending",
  orientation: "Turns and mirrors",
  olderCrop: "Crop and rotation of an older version",
  toneMapping: "Tone mapping and base curve",
  toneRegions: "Tone equalizer, shadows and highlights",
  curvesAndLevels: "Curves and levels",
  blackLevel: "Black level",
  automaticExposure: "Automatic exposure",
  channelMixer: "Channel mixer and colour calibration",
  colourTools: "Colour zones, colour equalizer and look tables",
  localContrast: "Local contrast, sharpening and diffusion",
  effects: "Effects, frames and watermarks",
  otherTools: "Other tools",
};

export const LEFT_OUT_WORDS: Readonly<Record<keyof LeftOut, string>> = {
  virtualCopies: "Virtual copies",
  videos: "Videos",
  incomplete: "Photos without a file or folder record",
  smartCollections: "Smart collections",
  otherCollections: "Quick, print, book and other special collections",
  namedLabels: "Colour labels with a name of their own",
  unreadable: "Ratings and flags that couldn't be read",
  otherLabels: "Colour labels Safelight doesn't have",
  moreLabels: "Photos with several colour labels, of which the first comes across",
  unreadableSidecars: "Sidecars that couldn't be read",
};

export const PROBLEM_WORDS: Readonly<Record<CatalogueErrorCode, string>> = {
  "no-catalogue": "There is no catalogue (.lrcat) in that folder.",
  "in-use": "The catalogue is open in another program, or it wasn't closed properly. Close it there, opening it first if you need to, then try again.",
  changed: "The catalogue changed while it was being copied. Close the program that is using it, then try again.",
  "not-a-catalogue": "That file isn't a catalogue.",
  "unknown-version": "This catalogue's version ({version}) isn't one this import knows, so nothing was read from it.",
  "unknown-layout": "This catalogue isn't laid out as this import expects, so nothing was read from it.",
  "no-folder": "Open the folder your photos are in first. The sidecars beside them are read from there.",
  "no-darktable-sidecars": "None of the open folder's photos has a darktable sidecar (.xmp) beside it.",
  "no-capture-one-settings": "None of the open folder's photos has Capture One settings (.cos) in a CaptureOne folder beside it.",
  damaged: "The catalogue is damaged. Open it in the program it came from to repair it, then try again.",
};

export const WORK_WORDS: Readonly<Record<Work, string>> = {
  copying: "Copying the catalogue…",
  reading: "Reading the catalogue…",
  sidecars: "Reading the sidecars…",
  surveying: "Reading develop settings…",
  importing: "Importing…",
};
