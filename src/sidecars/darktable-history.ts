// The edit in a darktable sidecar. Three of its modules do exactly what a
// Safelight control does: exposure, crop, and the rotation of "rotate and
// perspective". Any other module in use is named as left out.
//
// The struct layouts, their versions and the geometry follow darktable's
// src/iop/exposure.c, crop.c, ashift.c, flip.c, temperature.c and
// channelmixerrgb.c, and src/develop/blend.h.
// Copyright (C) 2009-2026 darktable developers, GPL-3.0-or-later.

import { changesIn, type Edit } from "../develop/changes";
import { turned } from "../develop/crop";
import { inOrder, type Feature } from "../develop/features";
import type { Developed, DevelopedPhoto } from "../develop/settings";
import type { CropRect } from "../safelight";
import { decodeBlob } from "./blob";

export interface Step {
  number: number;
  operation: string;
  version: number;
  params: string;
  enabled: boolean;
  /** The copy of the module, 0 for the first. */
  instance: number;
  blend: string | null;
  blendVersion: number;
}

/** What each module that has no counterpart is told as. */
const TOLD_AS: Readonly<Partial<Record<Feature, readonly string[]>>> = {
  toneMapping: ["basecurve", "filmic", "filmicrgb", "sigmoid", "agx", "spektrafilm"],
  toneRegions: ["toneequal", "shadhi", "relight", "globaltonemap", "tonemap", "zonesystem", "lowlight"],
  curvesAndLevels: ["tonecurve", "rgbcurve", "rgblevels", "levels", "satcurvergb", "colisa", "basicadj"],
  colourBalance: ["colorbalance", "colorbalancergb", "colorcorrection", "colorcontrast", "velvia", "vibrance", "splittoning", "colorharmonizer"],
  colourTools: ["colorzones", "colorequal", "lut3d", "colorchecker", "colormapping", "colortransfer", "primaries", "neutral", "colorreconstruct"],
  channelMixer: ["channelmixer", "monochrome"],
  localContrast: ["bilat", "atrous", "clahe", "contrastntexture", "diffuse", "equalizer", "highpass", "lowpass", "sharpen"],
  noiseReduction: ["denoiseprofile", "nlmeans", "bilateral", "rawdenoise", "cacorrectrgb", "defringe"],
  dehaze: ["hazeremoval"],
  lens: ["lens"],
  spots: ["spots", "retouch"],
  olderCrop: ["clipping"],
  vignette: ["vignette"],
  grain: ["grain"],
  effects: ["bloom", "blurs", "borders", "censorize", "colorize", "enlargecanvas", "graduatednd", "invert", "liquify", "negadoctor", "overlay", "soften", "watermark"],
};
const FEATURE_OF = new Map(Object.entries(TOLD_AS).flatMap(([feature, operations]) => operations.map((operation) => [operation, feature as Feature] as const)));

/** Modules every photo runs through to be shown at all, or that only affect
 *  the display. */
const NOTHING_LOST = new Set([
  "rawprepare", "demosaic", "demosaicscale", "colorin", "colorout", "gamma", "highlights", "hotpixels", "cacorrect", "rotatepixels", "scalepixels",
  "finalscale", "dither", "overexposed", "rawoverexposed", "mask_manager", "profile_gamma", "rasterfile",
]);

/** Modules read field by field below. */
const READ_HERE = new Set(["exposure", "crop", "ashift", "flip", "temperature", "channelmixerrgb"]);

const MODULE_NAME = /^[a-z0-9_]{1,40}$/;

class Unreadable extends Error {}

/** A struct's fields; reading past its end means this isn't the layout. */
class Fields {
  constructor(private readonly view: DataView) {}
  float(at: number): number {
    if (at + 4 > this.view.byteLength) throw new Unreadable();
    return this.view.getFloat32(at, true);
  }
  int(at: number): number {
    if (at + 4 > this.view.byteLength) throw new Unreadable();
    return this.view.getInt32(at, true);
  }
}

async function fieldsOf(blob: string): Promise<Fields> {
  const view = await decodeBlob(blob);
  if (!view) throw new Unreadable();
  return new Fields(view);
}

/** Any blending at all: a mask, an opacity, a blend mode. Its first field has
 *  been 0 for "off" in every version. */
const isBlended = async ({ blend }: Step) => !!blend && (await fieldsOf(blend)).int(0) !== 0;

/** The black level the scene-referred workflow starts exposure at, which tells
 *  that the module was switched on by it, with a boost of its own. */
const WORKFLOW_BLACK = -0.000244140625;
/** That boost, in stops: 0.7 since version 4.2, 0.5 before. */
const WORKFLOW_BOOSTS = [0.7, 0.5];
const BOOST = 0.7;

interface Exposure {
  stops: number;
  black: number;
  automatic: boolean;
}

async function exposureOf({ version, params }: Step): Promise<Exposure> {
  const fields = await fieldsOf(params);
  if (version === 2) return { black: fields.float(0), stops: fields.float(4), automatic: false };
  if (version === 3) return { black: fields.float(0), stops: fields.float(4), automatic: fields.int(8) !== 0 };
  if (version >= 4 && version <= 7) return { automatic: fields.int(0) !== 0, black: fields.float(4), stops: fields.float(8) };
  throw new Unreadable();
}

const hundredths = (n: number) => Math.round(n * 100) / 100;

/** The stops the workflow gave the photo before anybody touched it. */
function boostIn(first: Exposure): number {
  if (first.black !== WORKFLOW_BLACK) return 0;
  return WORKFLOW_BOOSTS.find((boost) => boost === hundredths(first.stops)) ?? BOOST;
}

/** left, top, right, bottom, as fractions of the frame. */
type Box = readonly [number, number, number, number];
const WHOLE: Box = [0, 0, 1, 1];
const isWhole = (box: Box) => box.every((side, i) => side === WHOLE[i]);
const isBox = ([left, top, right, bottom]: Box) => [left, top, right, bottom].every(Number.isFinite) && left < right && top < bottom;

function turnedBox([left, top, right, bottom]: Box, degrees: number): Box {
  const [ax, ay] = turned(left, top, degrees);
  const [bx, by] = turned(right, bottom, degrees);
  return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)];
}

async function cropBox({ version, params }: Step): Promise<Box> {
  if (version < 1 || version > 3) throw new Unreadable();
  const fields = await fieldsOf(params);
  const box: Box = [fields.float(0), fields.float(4), fields.float(8), fields.float(12)];
  if (!isBox(box)) throw new Unreadable();
  return box;
}

interface Rotation {
  degrees: number;
  /** What its automatic cropping leaves of the turned frame. */
  box: Box;
  /** It also corrects perspective, or stretches. */
  warps: boolean;
}

/** Where each version of the module keeps its lens model and its crop. */
const ROTATION_LAYOUTS: Readonly<Record<number, { shear?: number; aspect?: number; model?: number; box?: number }>> = {
  1: {},
  2: { aspect: 24, model: 28 },
  3: { aspect: 24, model: 28, box: 40 },
  4: { shear: 12, aspect: 28, model: 32, box: 44 },
  5: { shear: 12, aspect: 28, model: 32, box: 40 },
};

async function rotationOf({ version, params }: Step): Promise<Rotation> {
  const layout = ROTATION_LAYOUTS[version];
  if (!layout) throw new Unreadable();
  const fields = await fieldsOf(params);
  const { shear, aspect, model, box } = layout;
  // The aspect only counts with a lens model of its own.
  const stretches = aspect !== undefined && model !== undefined && fields.int(model) !== 0 && fields.float(aspect) !== 1;
  const kept: Box = box === undefined ? WHOLE : [fields.float(box), fields.float(box + 8), fields.float(box + 4), fields.float(box + 12)];
  return {
    degrees: fields.float(0),
    warps: fields.float(4) !== 0 || fields.float(8) !== 0 || (shear !== undefined && fields.float(shear) !== 0) || stretches,
    box: kept.some(Number.isNaN) ? WHOLE : kept,
  };
}

/** Degrees clockwise by EXIF's orientation, NaN for a mirrored one. Some files
 *  give 0, which means nothing: such a photo is shown as it is stored. */
const TURN_BY_EXIF: Readonly<Record<number, number>> = { 1: 0, 2: Number.NaN, 3: 180, 4: Number.NaN, 5: Number.NaN, 6: 90, 7: Number.NaN, 8: 270 };
/** The same by dt_image_orientation_t. */
const TURN_BY_FLIP: Readonly<Record<number, number>> = { 0: 0, 5: 90, 3: 180, 6: 270 };
const BY_THE_CAMERA = -1;

/** What the module was set to by hand, or null when it follows the camera. */
async function handTurn({ version, params }: Step): Promise<number | null> {
  const orientation = (await fieldsOf(params)).int(0);
  // Version 1 kept the turn on top of the camera's.
  if (version === 1) return orientation === 0 ? null : Number.NaN;
  return orientation === BY_THE_CAMERA ? null : (TURN_BY_FLIP[orientation] ?? Number.NaN);
}

/** The largest turn Safelight's Straighten has. */
const MAX_STRAIGHTEN = 45;

/** `box`, a crop of the frame that holds the whole photo once it is turned by
 *  `degrees`, on the photo itself. Both turn about the photo's centre. */
function cropIn(box: Box, degrees: number, aspect: number): CropRect {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const width = cos + sin / aspect;
  const height = cos + sin * aspect;
  const [left, top, right, bottom] = box;
  return { x: (left - 0.5) * width + 0.5, y: (top - 0.5) * height + 0.5, width: (right - left) * width, height: (bottom - top) * height };
}

const within = ([left, top, right, bottom]: Box, [l, t, r, b]: Box): Box => {
  const width = right - left;
  const height = bottom - top;
  return [left + l * width, top + t * height, left + r * width, top + b * height];
};

/** White balances that are the camera's own, by the version's numbering. */
const isAsShot = (version: number, preset: number) => preset === 0 || preset === 3 || (version === 4 && preset === 4);

async function changesWhiteBalance(steps: readonly Step[], { version, params }: Step): Promise<boolean> {
  if (version < 4) return steps.length > 1;
  return !isAsShot(version, (await fieldsOf(params)).int(16));
}

/** The illuminants colour calibration can start at: the pipeline's, the
 *  camera's or the white balance module's, or the daylight, black body or
 *  custom one it found nearest to the camera's. */
const STARTING_ILLUMINANTS = new Set([0, 2, 6, 7, 10, 11]);

/** Whether colour calibration does more than adapt the white it started at. */
async function changesColours(steps: readonly Step[], { params }: Step): Promise<boolean> {
  const fields = await fieldsOf(params);
  const ILLUMINANT = 120;
  const [RED, GREEN, BLUE] = [0, 16, 32];
  const channels = Array.from({ length: 6 }, (_, row) => row * 16).flatMap((row) => [row, row + 4, row + 8]);
  const isMixed = channels.some((at) => fields.float(at) !== (at === RED || at === GREEN + 4 || at === BLUE + 8 ? 1 : 0));
  return isMixed || params !== steps[0].params || !STARTING_ILLUMINANTS.has(fields.int(ILLUMINANT));
}

/** The edit after `steps`, oldest first. */
export async function developHistory(steps: readonly Step[], photo: DevelopedPhoto): Promise<Developed> {
  const found = new Set<Feature>();
  const unknown = new Set<string>();
  const byModule = new Map<string, Map<number, Step[]>>();
  for (const step of [...steps].sort((a, b) => a.number - b.number)) {
    const instances = byModule.get(step.operation) ?? new Map<number, Step[]>();
    byModule.set(step.operation, instances);
    instances.set(step.instance, [...(instances.get(step.instance) ?? []), step]);
  }
  /** Each copy of a module that is on in the end, with the steps that led to it. */
  const active = (operation: string) => [...(byModule.get(operation)?.values() ?? [])].filter((made) => made[made.length - 1].enabled);
  const last = (made: readonly Step[]) => made[made.length - 1];

  /** The straighten and the crop. The module that turns by quarters runs
   *  between the two: the rotation is of the frame before it, the crop of the
   *  frame after it. */
  async function placement(): Promise<Edit> {
    const placed: Edit = {};
    const crops = active("crop");
    const rotations = active("ashift");
    const flips = active("flip");

    const byCamera = photo.exifOrientation === undefined ? photo.rotation : (TURN_BY_EXIF[photo.exifOrientation] ?? 0);
    const isOff = byModule.has("flip") && flips.length === 0;
    const byHand = isOff ? 0 : flips.length === 1 ? await handTurn(last(flips[0])) : null;
    const shownTurn = byHand ?? byCamera;
    if (flips.length > 1 || (byHand !== null && byHand !== byCamera)) found.add("orientation");
    const isMirrored = Number.isNaN(shownTurn) || flips.length > 1;

    const rotation = rotations.length === 1 ? await rotationOf(last(rotations[0])) : null;
    const isWarped = rotations.length > 1 || !!rotation?.warps;
    if (isWarped) found.add("perspective");
    const degrees = isWarped ? 0 : (rotation?.degrees ?? 0);
    const canStraighten = !isMirrored && Math.abs(degrees) <= MAX_STRAIGHTEN;
    if (degrees !== 0) {
      if (canStraighten) placed.straighten = hundredths(degrees);
      else found.add("perspective");
    }

    const crop = crops.length === 1 ? await cropBox(last(crops[0])) : WHOLE;
    const isCropped = crops.length > 1 || !isWhole(crop);
    const kept = rotation?.box ?? WHOLE;
    if (!isCropped && (degrees === 0 || isWhole(kept))) return placed;
    const blended = crops.length > 1 || (crops.length === 1 && (await isBlended(last(crops[0]))));
    // Safelight can have a RAW without an orientation the wrong way round.
    const isShapeSure = photo.aspect > 0 && !(photo.raw && photo.exifOrientation === 0);
    if (blended || isWarped || !canStraighten || (degrees !== 0 && !isShapeSure)) {
      found.add("crop");
      return placed;
    }
    // Both boxes, one in the other, in the frame as Safelight shows it.
    const shown = within(turnedBox(degrees === 0 ? WHOLE : kept, photo.rotation), turnedBox(crop, (photo.rotation - shownTurn + 360) % 360));
    placed.crop = cropIn(shown, degrees, photo.aspect || 1);
    return placed;
  }

  const edit: Edit = {};
  try {
    for (const [operation, instances] of byModule) {
      const running = active(operation);
      if (running.length === 0) continue;
      for (const made of instances.values()) if (last(made).enabled && (await isBlended(last(made)))) found.add("blending");
      const feature = FEATURE_OF.get(operation);
      if (feature) found.add(feature);
      else if (!READ_HERE.has(operation) && !NOTHING_LOST.has(operation)) {
        found.add("otherTools");
        if (MODULE_NAME.test(operation)) unknown.add(operation);
      }
    }

    let stops = 0;
    for (const made of active("exposure")) {
      const exposure = await exposureOf(last(made));
      const start = made[0].instance === 0 ? await exposureOf(made[0]) : null;
      if (await isBlended(last(made))) continue;
      if (exposure.automatic) {
        found.add("automaticExposure");
        continue;
      }
      if (exposure.black !== 0 && exposure.black !== WORKFLOW_BLACK) found.add("blackLevel");
      stops += exposure.stops - (start ? boostIn(start) : 0);
    }
    if (hundredths(stops) !== 0) edit.exposure = Math.min(5, Math.max(-5, hundredths(stops)));

    for (const made of active("temperature")) if (await changesWhiteBalance(made, last(made))) found.add("whiteBalance");
    for (const made of active("channelmixerrgb")) if (await changesColours(made, last(made))) found.add("channelMixer");

    Object.assign(edit, await placement());
  } catch (error) {
    if (error instanceof Unreadable) return { edit: null, features: [], unknown: [], unreadable: true };
    throw error;
  }

  return { edit: changesIn(edit, photo.raw), features: inOrder(found), unknown: [...unknown], unreadable: false };
}
