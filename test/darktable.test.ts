// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { DevelopedPhoto } from "../src/develop/settings";
import { decodeBlob } from "../src/sidecars/blob";
import { readDarktableSidecar } from "../src/sidecars/darktable-xmp";
import { crop, darktableXmp, exposure, flip, gz, hex, int, rotation, struct, WORKFLOW_BLACK, type DarktableOptions, type MadeStep } from "./support/sidecar-files";

const PHOTO: DevelopedPhoto = { raw: true, orientation: "", exifOrientation: 1, rotation: 0, aspect: 1.5 };
const read = (options: DarktableOptions) => {
  const sidecar = readDarktableSidecar(darktableXmp(options));
  if (!sidecar) throw new Error("the sidecar wasn't read");
  return sidecar;
};
const develop = (steps: MadeStep[], photo: Partial<DevelopedPhoto> = {}, options: DarktableOptions = {}) => read({ steps, ...options }).develop({ ...PHOTO, ...photo });

describe("a module's settings", () => {
  it.each([
    ["in hexadecimal", hex],
    ["compressed", gz],
  ])("are read %s", async (_how, write) => {
    const view = await decodeBlob(write(struct(1.5, int(-7))));
    expect(view?.getFloat32(0, true)).toBe(1.5);
    expect(view?.getInt32(4, true)).toBe(-7);
  });

  it.each(["0a1", "GG", "gz05", "gz05!!!!", "gz05AAAA"])("are refused when they are %s", async (text) => {
    expect(await decodeBlob(text)).toBeNull();
  });
});

describe("what a darktable sidecar says of a photo", () => {
  it.each([false, true])("is its rating, label and keywords (as elements: %s)", (elements) => {
    const sidecar = read({ elements, rating: 4, labels: [3], hierarchy: ["Places|Iceland", "waterfall"], subjects: ["Places", "Iceland", "waterfall"] });
    expect(sidecar).toMatchObject({ version: "5", rating: 4, flag: "none", label: "blue", moreLabels: 0, keywords: ["Iceland", "waterfall"] });
  });

  it("is a reject for a rejected photo", () => {
    expect(read({ rating: -1 })).toMatchObject({ rating: 0, flag: "reject" });
  });

  it("is the first of several labels, telling of the others", () => {
    expect(read({ labels: [2, 0, 4] })).toMatchObject({ label: "green", moreLabels: 2 });
  });

  it("isn't the tags the program sets for itself", () => {
    const hierarchy = ["darktable|exported", "darktable|format|cr2", "Folk"];
    expect(read({ hierarchy, subjects: ["Folk", "cr2", "darktable", "exported", "format"] }).keywords).toEqual(["Folk"]);
    expect(read({ hierarchy: hierarchy.slice(0, 2), subjects: ["darktable", "exported"] }).keywords).toEqual([]);
  });

  it("is its plain keywords when it has no tree", () => {
    expect(read({ subjects: ["beach", "beach", "sun"] }).keywords).toEqual(["beach", "sun"]);
  });

  it("is nothing for another program's file, or a damaged one", () => {
    expect(readDarktableSidecar('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description/></rdf:RDF></x:xmpmeta>')).toBeNull();
    expect(readDarktableSidecar(darktableXmp().slice(0, -40))).toBeNull();
  });
});

describe("exposure", () => {
  it("comes across in stops", async () => {
    expect(await develop([{ operation: "exposure", params: exposure(-0.75) }])).toEqual({ edit: { exposure: -0.75 }, features: [], unknown: [], unreadable: false });
  });

  it.each([
    ["version 2", 2, struct(0.01, 1.25, 1)],
    ["version 3", 3, struct(0.01, 1.25, int(0), 50, -4)],
    ["version 5", 5, struct(int(0), 0.01, 1.25, 50, -4)],
    ["version 6", 6, struct(int(0), 0.01, 1.25, 50, -4, int(0))],
  ])("comes across from %s, telling of the black level", async (_name, version, params) => {
    expect(await develop([{ operation: "exposure", version, params }])).toMatchObject({ edit: { exposure: 1.25 }, features: ["blackLevel"] });
  });

  it("is what was added to the boost the workflow starts at", async () => {
    const start = { operation: "exposure", params: exposure(0.7, { black: WORKFLOW_BLACK }) };
    expect((await develop([start])).edit).toBeNull();
    expect((await develop([start, { operation: "exposure", params: exposure(1.2, { black: WORKFLOW_BLACK }) }])).edit).toEqual({ exposure: 0.5 });
    expect((await develop([{ operation: "exposure", params: exposure(1.2, { black: WORKFLOW_BLACK }) }])).edit).toEqual({ exposure: 0.5 });
  });

  it("knows the smaller boost of versions before 4.2", async () => {
    const older = (stops: number) => ({ operation: "exposure", version: 6, params: struct(int(0), WORKFLOW_BLACK, stops, 50, -4, int(1)) });
    expect((await develop([older(0.5)])).edit).toBeNull();
    expect((await develop([older(0.5), older(1)])).edit).toEqual({ exposure: 0.5 });
  });

  it("adds up over the module's copies, without one under a mask", async () => {
    const steps = [
      { operation: "exposure", params: exposure(1) },
      { operation: "exposure", instance: 1, params: exposure(0.5) },
      { operation: "exposure", instance: 2, params: exposure(-2), blend: 3 },
    ];
    expect(await develop(steps)).toMatchObject({ edit: { exposure: 1.5 }, features: ["blending"] });
  });

  it("is left out when it is worked out by the program", async () => {
    expect(await develop([{ operation: "exposure", params: exposure(0, { automatic: true }) }])).toMatchObject({ edit: null, features: ["automaticExposure"] });
  });

  it("is left alone while the module is off", async () => {
    expect((await develop([{ operation: "exposure", params: exposure(1) }, { operation: "exposure", params: exposure(1), enabled: false }])).edit).toBeNull();
  });
});

describe("the history", () => {
  it("counts up to the step the photo is at", async () => {
    const steps = [{ operation: "exposure", params: exposure(1) }, { operation: "exposure", params: exposure(3) }];
    expect((await develop(steps, {}, { end: 1 })).edit).toEqual({ exposure: 1 });
  });

  it("of a photo nobody edited is no edit, and loses nothing", async () => {
    const steps = [{ operation: "exposure", params: exposure(0.7, { black: WORKFLOW_BLACK }) }, { operation: "filmicrgb" }];
    expect(await develop(steps, {}, { hashes: { auto: "a1", current: "a1" } })).toEqual({ edit: null, features: [], unknown: [], unreadable: false });
    expect((await develop(steps, {}, { hashes: { auto: "a1", current: "b2" } })).features).toEqual(["toneMapping"]);
  });

  it("names what each module is, once, and the ones it doesn't know", async () => {
    const steps = ["demosaic", "colorbalancergb", "toneequal", "bilat", "sharpen", "lens", "retouch", "fancynewtool", "<b>"].map((operation) => ({ operation: operation.replace("<b>", "New Tool") }));
    expect(await develop(steps)).toMatchObject({ features: ["spots", "lens", "toneRegions", "localContrast", "otherTools", "colourBalance"], unknown: ["fancynewtool"] });
  });

  it("tells of a white balance and a colour calibration set by hand, not of where they start", async () => {
    const balance = (preset: number) => ({ operation: "temperature", version: 5, params: struct(2, 1, 1.5, 1, int(preset), int(0)) });
    const calibration = (illuminant: number, red = 1) => {
      const row = (at: number, value: number) => [0, 1, 2, 3].map((i) => (i === at ? value : 0));
      const none = [0, 0, 0, 0];
      return { operation: "channelmixerrgb", version: 3, params: struct(...row(0, red), ...row(1, 1), ...row(2, 1), ...none, ...none, ...none, ...Array.from({ length: 6 }, () => int(0)), int(illuminant), int(2), int(0), int(1), 0.33, 0.33, 5003, 1, int(1), int(2)) };
    };
    expect((await develop([balance(0), calibration(10)])).features).toEqual([]);
    expect((await develop([balance(3), calibration(10)])).features).toEqual([]);
    expect((await develop([balance(2)])).features).toEqual(["whiteBalance"]);
    for (const start of [2, 6, 7, 11]) expect((await develop([calibration(start)])).features, `illuminant ${start}`).toEqual([]);
    expect((await develop([calibration(2), calibration(6)])).features).toEqual(["channelMixer"]);
    expect((await develop([calibration(4)])).features).toEqual(["channelMixer"]);
    expect((await develop([calibration(10, 1.2)])).features).toEqual(["channelMixer"]);
  });

  it.each([
    ["a version of the module it doesn't know", { operation: "exposure", version: 9, params: exposure(1) }],
    ["a struct that is too short", { operation: "crop", params: struct(0, 0) }],
  ])("is unreadable with %s", async (_what, step) => {
    expect(await develop([step])).toEqual({ edit: null, features: [], unknown: [], unreadable: true });
  });
});

describe("the crop", () => {
  it("is the same part of the photo", async () => {
    const { edit, features } = await develop([{ operation: "flip", params: flip(-1) }, { operation: "crop", params: crop(0.125, 0.25, 0.5, 0.75) }]);
    expect(edit).toEqual({ crop: { x: 0.125, y: 0.25, width: 0.375, height: 0.5 } });
    expect(features).toEqual([]);
  });

  it("holds the same part when the photo was turned by hand, and tells of the turn", async () => {
    // Turned a quarter clockwise there, upright here: its left is the photo's bottom.
    const { edit, features } = await develop([{ operation: "flip", params: flip(5) }, { operation: "crop", params: crop(0, 0, 0.25, 1) }]);
    expect(edit).toEqual({ crop: { x: 0, y: 0.75, width: 1, height: 0.25 } });
    expect(features).toEqual(["orientation"]);
  });

  it("is placed on a photo whose file gives its orientation as 0, which is none", async () => {
    const steps = [{ operation: "crop", params: crop(0.1, 0.2, 0.9, 0.8) }];
    const unturned = await develop(steps, { exifOrientation: 0 });
    expect(unturned).toMatchObject({ edit: { crop: { x: expect.closeTo(0.1), y: expect.closeTo(0.2) } }, features: [] });
    const turned = [{ operation: "ashift", params: rotation(2) }, ...steps];
    expect(await develop(turned, { exifOrientation: 0, raw: false })).toMatchObject({ edit: { straighten: 2, crop: expect.anything() }, features: [] });
  });

  it("is left out on a straightened RAW whose file does, since its shape isn't sure", async () => {
    const steps = [{ operation: "ashift", params: rotation(2) }, { operation: "crop", params: crop(0.1, 0.2, 0.9, 0.8) }];
    expect(await develop(steps, { exifOrientation: 0 })).toMatchObject({ edit: { straighten: 2 }, features: ["crop"] });
  });

  it.each([
    ["mirrored by hand", [{ operation: "flip", params: flip(2) }], {}, ["crop", "orientation"]],
    ["mirrored by the camera", [], { exifOrientation: 2 }, ["crop"]],
    ["corrected for perspective", [{ operation: "ashift", params: rotation(1, { vertical: 0.3 }) }], {}, ["perspective", "crop"]],
  ])("is left out on a photo %s", async (_how, steps, photo, features) => {
    const developed = await develop([...steps, { operation: "crop", params: crop(0.1, 0.1, 0.9, 0.9) }], photo);
    expect(developed.edit).toBeNull();
    expect(developed.features).toEqual(features);
  });

  it("of the older module is told, not read", async () => {
    expect(await develop([{ operation: "clipping", version: 5 }])).toMatchObject({ edit: null, features: ["olderCrop"] });
  });
});

describe("the rotation", () => {
  it("straightens by as much, the same way round", async () => {
    expect((await develop([{ operation: "ashift", params: rotation(-2.5) }])).edit).toEqual({ straighten: -2.5 });
  });

  /** darktable's turn of a photo by `degrees` (the rotation of _homography in
   *  ashift.c), into the frame that holds all of it. */
  function turnedThere(width: number, height: number, degrees: number) {
    const angle = (degrees * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const forward = (x: number, y: number) => {
      const across = x - width / 2;
      const down = y - height / 2;
      return [cos * across + sin * down + width / 2, cos * down - sin * across + height / 2];
    };
    const corners = [forward(0, 0), forward(width, 0), forward(0, height), forward(width, height)];
    const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const frame = { width: Math.max(...xs) - left, height: Math.max(...ys) - top };
    return { frame, at: (x: number, y: number) => { const [u, v] = forward(x, y); return [(u - left) / frame.width, (v - top) / frame.height]; } };
  }

  // Safelight's crop is on the photo turned about its centre, in fractions of the photo.
  function turnedHere(width: number, height: number, degrees: number) {
    const angle = (degrees * Math.PI) / 180;
    return (x: number, y: number) => {
      const across = x - width / 2;
      const down = y - height / 2;
      return [(Math.cos(angle) * across + Math.sin(angle) * down) / width + 0.5, (Math.cos(angle) * down - Math.sin(angle) * across) / height + 0.5];
    };
  }

  it.each([
    [6000, 4000, 3, 0],
    [6000, 4000, -7.5, 0],
    [4000, 6000, 12, 90],
  ])("puts a crop of a %i × %i photo turned by %f° around the same pixels", async (width, height, degrees, quarter) => {
    const there = turnedThere(width, height, degrees);
    const here = turnedHere(width, height, degrees);
    const [left, top] = there.at(0.3 * width, 0.35 * height);
    const [right, bottom] = there.at(0.7 * width, 0.6 * height);
    const steps = [{ operation: "ashift", params: rotation(degrees) }, { operation: "crop", params: crop(left, top, right, bottom) }];
    const { edit } = await develop(steps, { aspect: width / height, rotation: quarter, exifOrientation: quarter === 90 ? 6 : 1 });
    const [x, y] = here(0.3 * width, 0.35 * height);
    const [x2, y2] = here(0.7 * width, 0.6 * height);
    expect(edit?.straighten).toBe(degrees);
    expect(edit?.crop?.x).toBeCloseTo(x, 5);
    expect(edit?.crop?.y).toBeCloseTo(y, 5);
    expect(edit?.crop?.width).toBeCloseTo(x2 - x, 5);
    expect(edit?.crop?.height).toBeCloseTo(y2 - y, 5);
  });

  it("takes in what its own cropping left, on the frame before the camera's turn", async () => {
    const steps = [{ operation: "ashift", params: rotation(0.0001, { box: [0.1, 0.9, 0.2, 1] }) }, { operation: "crop", params: crop(0, 0, 0.5, 1) }];
    const { edit } = await develop(steps, { rotation: 90, exifOrientation: 6, aspect: 1 / 1.5 });
    // Turned clockwise, the frame's top is on the right: kept x 0 to 0.8, y 0.1 to 0.9.
    expect(edit?.crop?.x).toBeCloseTo(0, 4);
    expect(edit?.crop?.width).toBeCloseTo(0.4, 4);
    expect(edit?.crop?.y).toBeCloseTo(0.1, 4);
    expect(edit?.crop?.height).toBeCloseTo(0.8, 4);
  });
});
