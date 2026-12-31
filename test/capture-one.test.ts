// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { readCaptureOneSidecar } from "../src/sidecars/capture-one-cos";
import { captureOneCos, type MadeVariant } from "./support/sidecar-files";

const PHOTO = { raw: true, orientation: "", rotation: 0, aspect: 1.5 };
function read(...variants: MadeVariant[]) {
  const sidecar = readCaptureOneSidecar(captureOneCos(...variants));
  if (!sidecar) throw new Error("the settings weren't read");
  return sidecar;
}

describe("what Capture One settings say of a photo", () => {
  it("is its rating, colour tag and keywords", () => {
    expect(read({ metadata: { Basic_Rating: "3", Color_tag_index: "4", Content_Keywords: "Iceland||0,waterfall||1" } })).toMatchObject({
      rating: 3, flag: "none", label: "green", otherLabel: false, keywords: ["Iceland", "waterfall"], variants: 0,
    });
  });

  it("is what was set by hand where the metadata has none", () => {
    expect(read({ set: { Rating: "5", Content_Keywords: "sun||0" } })).toMatchObject({ rating: 5, keywords: ["sun"] });
  });

  it.each([
    ["1", "red", false], ["3", "yellow", false], ["5", "blue", false], ["7", "purple", false],
    ["2", "none", true], ["6", "none", true], ["0", "none", false],
  ])("has tag %s as %s", (tag, label, otherLabel) => {
    expect(read({ metadata: { Color_tag_index: tag } })).toMatchObject({ label, otherLabel });
  });

  it("is the first version's, counting the others", () => {
    expect(read({ metadata: { Basic_Rating: "2" } }, { metadata: { Basic_Rating: "5" } })).toMatchObject({ rating: 2, variants: 1 });
  });

  it.each(["", "<IMG>", "<IMG></IMG>", '<?xml version="1.0"?><SL><E K="Exposure" V="1"/></SL>'])("is nothing for %o", (text) => {
    expect(readCaptureOneSidecar(text)).toBeNull();
  });
});

describe("the edit", () => {
  it("is what was set by hand, not what the camera and lens start it at", async () => {
    const sidecar = read({
      metadata: { Basic_Rating: "3" },
      defaults: { Exposure: "2", UsmAmount: "140", FilmCurve: "Auto.fcrv", Rotation: "90" },
      set: { Exposure: "-0.5", Rating: "3", GradationCurve: "0,0;0.5,0.6;1,1", Contrast: "4", FancyNewTool: "1" },
    });
    expect(await sidecar.develop(PHOTO)).toEqual({
      edit: {
        exposure: -0.5,
        toneCurve: expect.objectContaining({ rgb: [{ x: 0, y: 0 }, { x: 0.5, y: 0.6 }, { x: 1, y: 1 }] }),
      },
      features: ["contrast"], unknown: ["FancyNewTool"], unreadable: false,
    });
  });

  it.each([
    ["270", "0", ["rotation"]],
    ["0", "90", ["rotation"]],
    ["270", "270", []],
  ])("tells of a turn away from the camera's own: %s° to %s°", async (camera, hand, features) => {
    expect(await read({ defaults: { Rotation: camera }, set: { Rotation: hand } }).develop(PHOTO)).toMatchObject({ edit: null, features });
  });

  it("leaves a crop, a turn and layers out, telling of them", async () => {
    const sidecar = read({ set: { Crop: "2087;1690;3868;3158", Rotation: "90" }, layers: 2 });
    expect(await sidecar.develop(PHOTO)).toMatchObject({ edit: null, features: ["crop", "layers", "rotation"] });
  });

  it("is none for a photo that was only looked at", async () => {
    expect(await read({ defaults: { Exposure: "0", FilmCurve: "Auto.fcrv" } }).develop(PHOTO)).toEqual({ edit: null, features: [], unknown: [], unreadable: false });
  });
});
