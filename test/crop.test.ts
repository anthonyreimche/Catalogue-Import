import { describe, expect, it } from "vitest";
import { cropOf, type StoredCrop } from "../src/develop/crop";

const near = (actual: number, expected: number, within: number) => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(within);
const stored = (left: number, top: number, right: number, bottom: number, angle = 0): StoredCrop => ({ left, top, right, bottom, angle });
const rounded = (crop: ReturnType<typeof cropOf>) =>
  Object.fromEntries(Object.entries(crop.crop).map(([k, v]) => [k, Math.round(v * 1e6) / 1e6]));

describe("a crop from the catalogue", () => {
  // The corners are on the image as the camera stored it; Safelight's crop is on the photo as shown.
  it.each([
    [0, { x: 0.1, y: 0.2, width: 0.5, height: 0.7 }],
    [90, { x: 0.1, y: 0.1, width: 0.7, height: 0.5 }],
    [180, { x: 0.4, y: 0.1, width: 0.5, height: 0.7 }],
    [270, { x: 0.2, y: 0.4, width: 0.7, height: 0.5 }],
  ])("follows a photo turned %i°", (rotation, crop) => {
    const aspect = rotation % 180 === 0 ? 1.5 : 1 / 1.5;
    const placed = cropOf(stored(0.1, 0.2, 0.6, 0.9), rotation, aspect);
    expect(rounded(placed)).toEqual(crop);
    expect(placed.straighten).toBe(0);
  });

  // Two straightened crops and the size of the files exported from them, as
  // chromaforge's tests publish them from a real catalogue (9504 × 6336).
  it.each([
    [stored(0.05499, 0.197966, 0.94501, 0.802034, -9.34444), 0, 9504, 6336, 7725, 5150],
    [stored(0.010429, 0.037543, 0.989571, 0.962457, -1.48964), 90, 6336, 9504, 6100, 9150],
  ])("has the size the export had when straightened", (crop, rotation, width, height, exportWidth, exportHeight) => {
    const placed = cropOf(crop, rotation, width / height);
    near(placed.crop.width * width, exportWidth, 3);
    near(placed.crop.height * height, exportHeight, 3);
    expect(placed.straighten).toBe(crop.angle);
  });

  it("puts the crop's corners back where the catalogue has them", () => {
    const crop = stored(0.2, 0.3, 0.7, 0.6, 6);
    const { crop: r, straighten } = cropOf(crop, 0, 1.5);
    // Safelight reads a point of the straightened frame from the source by this turn.
    const angle = (straighten * Math.PI) / 180;
    const source = (x: number, y: number) => {
      const [u, v] = [(x - 0.5) * 1.5, y - 0.5];
      return [(Math.cos(angle) * u - Math.sin(angle) * v) / 1.5 + 0.5, Math.sin(angle) * u + Math.cos(angle) * v + 0.5];
    };
    const [left, top] = source(r.x, r.y);
    const [right, bottom] = source(r.x + r.width, r.y + r.height);
    near(left, 0.2, 1e-9);
    near(top, 0.3, 1e-9);
    near(right, 0.7, 1e-9);
    near(bottom, 0.6, 1e-9);
  });
});
