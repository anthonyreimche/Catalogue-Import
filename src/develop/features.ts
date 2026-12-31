// The tools a photo's settings use that Safelight can't take over, so the
// person hears which photos lose what. For a catalogue they are read here from
// the settings themselves.

import { CONTROLS, type Control } from "safelight-lightroom-importer/src/captureone/mapping";

const CATALOGUE_FEATURES = [
  "masks",
  "spots",
  "perspective",
  "crop",
  "lens",
  "parametricCurve",
  "calibration",
  "blackAndWhiteMix",
  "profile",
  "pointColour",
  "lensBlur",
  "hdr",
  "relativeWhiteBalance",
  "olderProcess",
  "autoTone",
] as const;

const SIDECAR_FEATURES = [
  "blending",
  "orientation",
  "olderCrop",
  "toneMapping",
  "toneRegions",
  "curvesAndLevels",
  "blackLevel",
  "automaticExposure",
  "channelMixer",
  "colourTools",
  "localContrast",
  "effects",
  "otherTools",
] as const;

export type Feature = (typeof CATALOGUE_FEATURES)[number] | (typeof SIDECAR_FEATURES)[number] | Control;

/** Every one, in the order they are told. */
export const FEATURES: readonly Feature[] = [...new Set<Feature>([...CATALOGUE_FEATURES, ...SIDECAR_FEATURES, ...(Object.keys(CONTROLS) as Control[])])];

export const inOrder = (found: ReadonlySet<Feature>): Feature[] => FEATURES.filter((feature) => found.has(feature));

type Settings = Readonly<Record<string, unknown>>;

/** The first process version with today's tone sliders. */
const PROCESS_2012 = 6.7;

const PERSPECTIVE = ["PerspectiveVertical", "PerspectiveHorizontal", "PerspectiveRotate", "PerspectiveAspect", "PerspectiveX", "PerspectiveY", "PerspectiveUpright"];
const LENS = ["LensProfileEnable", "LensManualDistortionAmount", "VignetteAmount", "DefringePurpleAmount", "DefringeGreenAmount"];
const PARAMETRIC = ["ParametricShadows", "ParametricDarks", "ParametricLights", "ParametricHighlights"];
const CALIBRATION = ["ShadowTint", "RedHue", "RedSaturation", "GreenHue", "GreenSaturation", "BlueHue", "BlueSaturation"];
const GREY_MIXER = ["Red", "Orange", "Yellow", "Green", "Aqua", "Blue", "Purple", "Magenta"].map((colour) => `GrayMixer${colour}`);
const RELATIVE_BALANCE = ["IncrementalTemperature", "IncrementalTint"];
const MASKS = ["MaskGroupBasedCorrections", "PaintBasedCorrections", "GradientBasedCorrections", "CircularGradientBasedCorrections"];
const SPOTS = ["RetouchAreas", "RetouchInfo"];
const AI_DENOISE = /\bTitle\s*=\s*"[^"]*\/Filter\/Title\/Denoise\b/;

/** Profiles every photo starts on. */
const DEFAULT_PROFILE = /^(Adobe |ACR |Embedded)/;

const isSet = (settings: Settings, keys: readonly string[]) => keys.some((key) => typeof settings[key] === "number" && settings[key] !== 0);
const holdsEntries = (text: string, keys: readonly string[]) => new RegExp(`\\b(?:${keys.join("|")})\\s*=\\s*\\{\\s*[^\\s}]`).test(text);

/** The creative profile's name: the first Name in the Look table, which writes
 *  its keys in alphabetical order, ahead of its own Parameters. */
const lookName = (text: string) => /\bLook\s*=\s*\{[^]*?\bName\s*=\s*"([^"]*)"/.exec(text)?.[1] ?? "";

function usesProfile(text: string, { CameraProfile }: Settings): boolean {
  const names = [lookName(text), typeof CameraProfile === "string" ? CameraProfile : ""];
  return names.some((name) => name !== "" && !DEFAULT_PROFILE.test(name));
}

export function featuresIn(text: string, settings: Settings): Feature[] {
  const isFiltered = holdsEntries(text, ["FilterList"]);
  const isDenoised = isFiltered && AI_DENOISE.test(text);
  const found: Partial<Record<Feature, boolean>> = {
    masks: holdsEntries(text, MASKS),
    spots: holdsEntries(text, SPOTS),
    perspective: isSet(settings, PERSPECTIVE) || (typeof settings.PerspectiveScale === "number" && settings.PerspectiveScale !== 100),
    lens: isSet(settings, LENS),
    parametricCurve: isSet(settings, PARAMETRIC),
    calibration: isSet(settings, CALIBRATION),
    blackAndWhiteMix: settings.ConvertToGrayscale === true && isSet(settings, GREY_MIXER),
    profile: usesProfile(text, settings),
    pointColour: holdsEntries(text, ["PointColors"]),
    lensBlur: /\bLensBlur\s*=\s*\{[^}]*\bActive\s*=\s*true/.test(text),
    hdr: isSet(settings, ["HDREditMode"]),
    relativeWhiteBalance: isSet(settings, RELATIVE_BALANCE),
    olderProcess: Number.parseFloat(String(settings.ProcessVersion)) < PROCESS_2012,
    noiseReduction: isDenoised,
    effects: isSet(settings, ["Glow"]),
    otherTools: (isFiltered && !isDenoised) || holdsEntries(text, ["RedEyeInfo", "AILook"]),
  };
  return FEATURES.filter((feature) => found[feature]);
}

const SEEN_BY_FEATURES = [
  ...PERSPECTIVE, ...LENS, ...PARAMETRIC, ...CALIBRATION, ...GREY_MIXER, ...RELATIVE_BALANCE,
  "PerspectiveScale", "ConvertToGrayscale", "CameraProfile", "HDREditMode", "ProcessVersion", "Glow",
];

const HUES = ["Red", "Orange", "Yellow", "Green", "Aqua", "Blue", "Purple", "Magenta"];
const SEEN_BY_MAPPING = [
  "Exposure2012", "Exposure", "Contrast2012", "Highlights2012", "Shadows2012", "Whites2012", "Blacks2012", "Texture",
  "Clarity2012", "Clarity", "Dehaze", "Vibrance", "Saturation", "WhiteBalance", "Temperature", "Tint", "Sharpness",
  "SharpenRadius", "SharpenDetail", "SharpenEdgeMasking", "LuminanceSmoothing", "LuminanceNoiseReductionDetail",
  "LuminanceNoiseReductionContrast", "ColorNoiseReduction", "ColorNoiseReductionDetail", "ColorNoiseReductionSmoothness",
  ...["Hue", "Saturation", "Luminance"].flatMap((band) => HUES.map((hue) => `${band}Adjustment${hue}`)),
  "ToneCurvePV2012", "ToneCurvePV2012Red", "ToneCurvePV2012Green", "ToneCurvePV2012Blue",
  ...["Shadow", "Midtone", "Highlight", "Global"].flatMap((range) => ["Hue", "Sat", "Lum"].map((part) => `ColorGrade${range}${part}`)),
  "SplitToningShadowHue", "SplitToningShadowSaturation", "SplitToningHighlightHue", "SplitToningHighlightSaturation",
  "PostCropVignetteAmount", "PostCropVignetteMidpoint", "PostCropVignetteRoundness", "PostCropVignetteFeather",
  "PostCropVignetteHighlightContrast", "GrainAmount", "GrainSize", "GrainFrequency",
  "CropLeft", "CropTop", "CropRight", "CropBottom", "CropAngle",
];

/** Settings that choose how a tool works, or describe the photo or the file:
 *  nothing is lost with them that a feature above doesn't already name. */
const NOTHING_LOST = [
  "AllowFastRender", "AllowFilters", "AlreadyApplied", "AsShotTemperature", "AsShotTint", "AutoBrightness", "AutoContrast", "AutoExposure", "AutoGrayscaleMix",
  "AutoLateralCA", "AutoShadows", "AutoTone", "AutoToneDigest", "AutoToneDigestNoSat", "AutoWhiteVersion", "Brightness", "CameraProfileDigest",
  "ChromaticAberrationB", "ChromaticAberrationR", "ColorGradeBlending", "CompatibleVersion", "Contrast", "CropConstrainAspectRatio", "CropConstrainToUnitSquare",
  "CropConstrainToWarp", "CropUnitsPerInch", "CurveRefineSaturation", "CustomTemperature", "CustomTint", "Defringe", "DefringeGreenHueHi",
  "DefringeGreenHueLo", "DefringePurpleHueHi", "DefringePurpleHueLo", "EnableCalibration", "EnableCircularGradientBasedCorrections",
  "EnableColorAdjustments", "EnableDetail", "EnableDistractionRemoval", "EnableEffects", "EnableGradientBasedCorrections", "EnableGrayscaleMix",
  "EnableLensCorrections", "EnableMaskGroupBasedCorrections", "EnablePaintBasedCorrections", "EnableRedEye", "EnableRetouch", "EnableSplitToning",
  "EnableToneCurve", "EnableTransform", "FillLight", "GlowRange", "GlowSpread", "GlowStyle", "GlowWarmth", "GrainSeed", "HDRMaxValue", "HasCrop",
  "HasSettings", "HighlightRecovery", "HueAdjustment", "InternalAutoLateralCA", "LensManualDistortionAmount", "LensProfileChromaticAberrationScale",
  "LensProfileDigest", "LensProfileDistortionScale", "LensProfileFilename", "LensProfileIsEmbedded", "LensProfileName", "LensProfileSetup",
  "LensProfileVignettingScale", "MissingCameraProfile", "MissingCameraProfileDigest", "OverrideLookVignette", "ParametricHighlightSplit",
  "ParametricMidtoneSplit", "ParametricShadowSplit", "PostCropVignetteStyle", "RawFileName", "SDRBlend", "SDRBrightness", "SDRClarity", "SDRContrast",
  "SDRHighlights", "SDRShadows", "SDRWhites", "Shadows", "SplitToningBalance", "ToneCurve", "ToneCurveBlue", "ToneCurveGreen", "ToneCurveName",
  "ToneCurveName2012", "ToneCurveRed", "ToneMapStrength", "UprightCenterMode", "UprightCenterNormX", "UprightCenterNormY", "UprightDependentDigest",
  "UprightFocalLength35mm", "UprightFocalMode", "UprightFourSegmentsCount", "UprightGuidedDependentDigest", "UprightPreview", "UprightTransformCount",
  "UprightVersion", "Version", "VignetteMidpoint",
];

const KNOWN = new Set([...SEEN_BY_FEATURES, ...SEEN_BY_MAPPING, ...NOTHING_LOST]);
const SETTING_NAME = /^[A-Z][A-Za-z0-9]{1,40}$/;
const isOff = (value: unknown) => value === 0 || value === false || value === "";

/** The settings in use that this doesn't know, by name: for a report that
 *  tells what a real catalogue holds and this misses. */
export const unknownIn = (settings: Settings): string[] =>
  Object.keys(settings).filter((key) => SETTING_NAME.test(key) && !KNOWN.has(key) && !isOff(settings[key]));
