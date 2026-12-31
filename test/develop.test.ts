import { describe, expect, it } from "vitest";
import { developFrom, type DevelopedPhoto } from "../src/develop/settings";

const RAW: DevelopedPhoto = { raw: true, orientation: "AB", rotation: 0, aspect: 1.5 };
const JPEG: DevelopedPhoto = { ...RAW, raw: false };
const from = (body: string, photo = RAW) => developFrom(`s = { ${body} }`, photo);

// What a catalogue writes for a RAW nobody has edited.
const UNTOUCHED = `AutoLateralCA = 0, CameraProfile = "Adobe Standard", ColorNoiseReduction = 25, ColorNoiseReductionDetail = 50,
  Contrast2012 = 0, CropBottom = 1, CropLeft = 0, CropRight = 1, CropTop = 0, Exposure2012 = 0, LensProfileEnable = 0,
  Look = { Name = "Adobe Color", Amount = 1, Parameters = { Clarity2012 = 10, ToneCurvePV2012 = { 0, 0, 22, 16, 255, 255 } } },
  PerspectiveScale = 100, ProcessVersion = "11.0", Sharpness = 40, SharpenRadius = 1, SharpenDetail = 25,
  ToneCurvePV2012 = { 0, 0, 255, 255 }, WhiteBalance = "As Shot", Temperature = 5250, Tint = 7`;

describe("develop settings from the catalogue", () => {
  it("bring the sliders, through the shared preset mapping", async () => {
    const { edit, features } = await from(`${UNTOUCHED}, Shadows2012 = 35, Vibrance = 12, SaturationAdjustmentBlue = -20`);
    expect(edit).toMatchObject({ shadows: 35, vibrance: 12, hsl: { saturation: { blue: -20 } } });
    expect(edit).not.toHaveProperty("temperature");
    expect(features).toEqual([]);
  });

  it("are no edit when nobody changed the photo", async () => {
    expect(await from(UNTOUCHED)).toMatchObject({ edit: null, features: [], unreadable: false });
    expect(await from(`ProcessVersion = "11.0", Sharpness = 0, ColorNoiseReduction = 0, Exposure2012 = 0`, JPEG)).toMatchObject({ edit: null });
    expect(await developFrom("s = { }", RAW)).toMatchObject({ edit: null, unreadable: false });
  });

  it("leave sharpening and noise reduction alone at the catalogue's own defaults", async () => {
    const { edit } = await from(`${UNTOUCHED}, Whites2012 = 5`);
    expect(edit).not.toHaveProperty("sharpening");
    expect(edit).not.toHaveProperty("colorNR");
    expect((await from("Exposure2012 = 0, Sharpness = 70")).edit).toMatchObject({ sharpening: 70 });
    expect((await from("Exposure2012 = 0, Sharpness = 40", JPEG)).edit).toMatchObject({ sharpening: 40 });
  });

  it("are no edit for the sharpening an older catalogue starts a RAW at, which is Safelight's too", async () => {
    expect((await from(UNTOUCHED.replace("Sharpness = 40", "Sharpness = 25"))).edit).toBeNull();
  });

  it("take the photo's own white balance unless it is as shot", async () => {
    for (const mode of ["Custom", "Auto", "Daylight"]) {
      const { edit } = await from(`WhiteBalance = "${mode}", Temperature = 6100, Tint = -4, Exposure2012 = 0`);
      expect(edit, mode).toMatchObject({ temperature: 6100, tint: -4 });
    }
    expect((await from(`WhiteBalance = "As Shot", Temperature = 6100, Tint = -4, Exposure2012 = 1`)).edit).toEqual({ exposure: 1 });
  });

  it("never read the catalogue's marker for no value as a value", async () => {
    const { edit, features } = await from("Exposure2012 = -999999, Contrast2012 = 20, Highlights2012 = -999999");
    expect(edit).toEqual({ contrast: 20 });
    expect(features).toEqual(["autoTone"]);
  });

  it("take sharpening and colour noise reduction as off where a RAW's settings don't list them", async () => {
    const without = (name: string) => UNTOUCHED.replace(new RegExp(`${name} = \\d+, `), "");
    expect((await from(without("Sharpness"))).edit).toEqual({ sharpening: 0 });
    expect((await from(without("ColorNoiseReduction"))).edit).toEqual({ colorNR: 0 });
    expect((await from(without("ColorNoiseReduction"), JPEG)).edit).not.toHaveProperty("colorNR");
  });

  it("place the crop on the photo as it is shown", async () => {
    const body = "Exposure2012 = 0, CropLeft = 0.1, CropTop = 0.2, CropRight = 0.6, CropBottom = 0.9";
    expect((await from(body)).edit).toEqual({ crop: { x: expect.closeTo(0.1), y: expect.closeTo(0.2), width: expect.closeTo(0.5), height: expect.closeTo(0.7) } });
    const turned = await from(body, { raw: true, orientation: "BC", rotation: 90, aspect: 1 / 1.5 });
    expect(turned.edit?.crop?.width).toBeCloseTo(0.7);
  });

  it("leave a crop out rather than misplace it", async () => {
    const crop = "Exposure2012 = 0, CropLeft = 0.1, CropRight = 0.6";
    expect(await from(crop, { ...RAW, orientation: "BA" })).toMatchObject({ edit: null, features: ["crop"] });
    expect(await from(crop, { ...RAW, aspect: 0 })).toMatchObject({ edit: null, features: ["crop"] });
    expect(await from(`${crop}, PerspectiveVertical = -20`)).toMatchObject({ edit: null, features: ["perspective", "crop"] });
    expect(await from(`${crop}, PerspectiveUpright = 1`)).toMatchObject({ edit: null, features: ["perspective", "crop"] });
  });

  it.each([
    ["masks", `MaskGroupBasedCorrections = { { What = "Correction", LocalExposure2012 = 0.2 } }`],
    ["masks", `GradientBasedCorrections = { { What = "Correction" } }`],
    ["spots", `RetouchAreas = { { SpotType = "heal" } }`],
    ["perspective", "PerspectiveRotate = 1.5"],
    ["lens", "LensProfileEnable = 1"],
    ["lens", "DefringePurpleAmount = 3"],
    ["parametricCurve", "ParametricDarks = -12"],
    ["calibration", "BlueHue = 10"],
    ["blackAndWhiteMix", "ConvertToGrayscale = true, GrayMixerRed = 12"],
    ["profile", `CameraProfile = "Camera Vivid"`],
    ["profile", `Look = { Name = "Modern 04", Amount = 1 }`],
    ["pointColour", `PointColors = { { SrcHue = 1 } }`],
    ["lensBlur", "LensBlur = { Active = true, Amount = 40 }"],
    ["hdr", "HDREditMode = 1"],
    ["noiseReduction", `FilterList = { Filters = { { FilterID = 1, Title = "$$$/CRaw/Filter/Title/Denoise=Denoise" } } }`],
    ["otherTools", `FilterList = { Filters = { { FilterID = 2, Title = "$$$/CRaw/Filter/Title/Other=Other" } } }`],
    ["otherTools", `RedEyeInfo = { "center_x = 0.5" }`],
    ["effects", "Glow = 30, GlowRange = 50"],
    ["relativeWhiteBalance", "IncrementalTemperature = 14"],
    ["olderProcess", `ProcessVersion = "5.7", FillLight = 20`],
  ])("say when they hold %s, which can't come across: %s", async (feature, body) => {
    expect((await from(body)).features).toEqual([feature]);
  });

  it("say nothing of tools that are there but unused", async () => {
    const { features } = await from(
      `${UNTOUCHED}, MaskGroupBasedCorrections = { }, RetouchAreas = {}, LensBlur = { Active = false }, PointColors = {}, GrayMixerRed = 12, HDREditMode = 0`,
    );
    expect(features).toEqual([]);
  });

  it("know what a current catalogue writes for every photo", async () => {
    const { features, unknown } = await from(
      `${UNTOUCHED}, AILook = {  }, AllowFilters = 1, CompatibleVersion = 285212672, CurveRefineSaturation = 100, EnableDistractionRemoval = true, FilterList = {  }, Glow = 0, GlowRange = 50, GlowSpread = 50, HDRMaxValue = 2.3, MissingCameraProfile = "Camera PROVIA/Standard", RedEyeInfo = {  }, UprightDependentDigest = "F717"`,
    );
    expect({ features, unknown }).toEqual({ features: [], unknown: [] });
  });

  it("name the settings this doesn't know, for the report", async () => {
    const { unknown } = await from(`${UNTOUCHED}, FancyNewTool = 12, AnotherOne = 0, Odd = "text"`);
    expect(unknown).toEqual(["FancyNewTool", "Odd"]);
  });

  it("are unreadable when they aren't a settings table", async () => {
    expect(await developFrom("garbage", RAW)).toMatchObject({ edit: null, unreadable: true });
    expect(await developFrom("s = { Exposure2012 = 0.5, Contr", RAW)).toMatchObject({ edit: null, unreadable: true });
  });
});
