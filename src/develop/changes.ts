// Which of the mapped values are a change. A catalogue writes nearly every
// slider of every photo, so a photo nobody touched comes with a full set.

import type { ColorGradingRange, DevelopParams, HSLValues, ToneCurves } from "../safelight";

export type Edit = Partial<DevelopParams>;

/** Every setting a catalogue can bring, as an unedited photo has it. White
 *  balance isn't here: it is the photo's own. */
export const NEUTRAL = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  texture: 0,
  clarity: 0,
  dehaze: 0,
  vibrance: 0,
  saturation: 0,
  sharpening: 25,
  sharpenRadius: 1,
  sharpenDetail: 25,
  sharpenMasking: 0,
  luminanceNR: 0,
  luminanceNRDetail: 50,
  luminanceNRContrast: 0,
  colorNR: 25,
  colorNRDetail: 50,
  colorNRSmoothness: 50,
  straighten: 0,
} satisfies Edit;

/** Every setting a catalogue can bring, white balance included. */
export const BROUGHT = [
  ...(Object.keys(NEUTRAL) as (keyof typeof NEUTRAL)[]),
  "crop", "hsl", "toneCurve", "colorGrading", "vignette", "grain", "temperature", "tint",
] as const satisfies readonly (keyof DevelopParams)[];

type Amount = keyof typeof NEUTRAL;
const isAmount = (key: string): key is Amount => key in NEUTRAL;

/** What the catalogue starts these at, so a value nobody set: a RAW is
 *  sharpened and its colour noise reduced, any other file is left alone. Older
 *  catalogues start a RAW's sharpening at 25, where Safelight does too. */
const CATALOGUE_DEFAULTS = {
  raw: { sharpening: 40, colorNR: 25 },
  rendered: { sharpening: 0, colorNR: 0 },
} as const;

const allZero = (values: HSLValues) => Object.values(values).every((v) => v === 0);
const isStraight = (curves: ToneCurves) => Object.values(curves).every((points: ToneCurves["rgb"]) => points.every((p) => p.x === p.y));
const isPlain = ({ sat, luma }: ColorGradingRange) => sat === 0 && luma === 0;

function isChange<K extends keyof DevelopParams>(key: K, params: Edit, raw: boolean): boolean {
  if (isAmount(key)) {
    const defaults: Partial<Record<Amount, number>> = raw ? CATALOGUE_DEFAULTS.raw : CATALOGUE_DEFAULTS.rendered;
    return params[key] !== NEUTRAL[key] && params[key] !== defaults[key];
  }
  const { hsl, toneCurve, colorGrading, vignette, grain } = params;
  switch (key) {
    case "hsl":
      return !!hsl && !Object.values(hsl).every(allZero);
    case "toneCurve":
      return !!toneCurve && !isStraight(toneCurve);
    case "colorGrading":
      return !!colorGrading && ![colorGrading.shadows, colorGrading.midtones, colorGrading.highlights, colorGrading.global].every(isPlain);
    case "vignette":
      return !!vignette && vignette.amount !== 0;
    case "grain":
      return !!grain && grain.amount !== 0;
    default:
      return true;
  }
}

/** The mapped values somebody set, or null when nobody set any. */
export function changesIn(params: Edit, raw: boolean): Edit | null {
  const changed = (Object.keys(params) as (keyof DevelopParams)[]).filter((key) => isChange(key, params, raw));
  return changed.length === 0 ? null : (Object.fromEntries(changed.map((key) => [key, params[key]])) as Edit);
}
