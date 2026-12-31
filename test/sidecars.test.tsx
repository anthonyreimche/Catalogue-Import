// @vitest-environment jsdom
// The import of the sidecars beside the open folder's photos, from the window's
// first page to the photos.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { activate, deactivate } from "../src/index";
import { React } from "../src/rt";
import { crop, captureOneCos, darktableXmp, exposure, rotation } from "./support/sidecar-files";
import { fakeApi, heldPhoto, inlineWorker, photosIn, type Files, type Options } from "./support/fake-api";

const PHOTOS = [heldPhoto("a.NEF"), heldPhoto("2024/b.CR3"), heldPhoto("2024/c.jpg"), heldPhoto("d.NEF")];
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

function open(files: Files, options: Options = {}, held = PHOTOS) {
  const rig = fakeApi({ photos: photosIn(files, held), ...options });
  activate(rig.api, inlineWorker);
  const Window = rig.windows[0].component;
  render(<Window />);
  return { ...rig, photo: (relPath: string) => rig.catalog.getState().photos.find((p) => p.relPath === relPath)! };
}

const DARKTABLE: Files = {
  "a.NEF": "",
  "a.NEF.xmp": darktableXmp({ rating: 5, labels: [0], hierarchy: ["Places|Iceland"], steps: [{ operation: "exposure", params: exposure(0.5) }, { operation: "filmicrgb" }] }),
  "a_01.NEF.xmp": darktableXmp({ rating: 1 }),
  "d.NEF.xmp": '<x:xmpmeta xmlns:x="adobe:ns:meta/"/>',
  "2024": {
    "b.CR3.xmp": darktableXmp({ rating: -1, labels: [2, 3], steps: [{ operation: "ashift", params: rotation(2) }, { operation: "crop", params: crop(0.1, 0.1, 0.9, 0.9) }] }),
    "c.jpg.xmp": darktableXmp({ rating: 2 }).slice(0, -60),
  },
};

const settings = (exposureValue: string, rating: string) => captureOneCos({ metadata: { Basic_Rating: rating, Color_tag_index: "2" }, set: { Exposure: exposureValue, Contrast: "5" } });
const CAPTURE_ONE: Files = {
  CaptureOne: {
    Cache: {},
    Settings131: { "a.NEF.cos": settings("1", "1"), "d.NEF.cos": settings("0.25", "2") },
    Settings1680: { "a.NEF.cos": settings("-1", "4"), "gone.NEF.cos": settings("1", "1") },
  },
};

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } });
});
afterEach(() => {
  cleanup();
  deactivate();
});

describe("darktable sidecars", () => {
  it("are shown before anything is written", async () => {
    const rig = open(DARKTABLE);
    const before = rig.catalog.getState().photos;
    press("darktable sidecars (.xmp)");
    await screen.findByText("What comes across");
    expect(screen.getByText("2 photos here have a sidecar")).toBeTruthy();
    expect(screen.getByText("Tone mapping and base curve")).toBeTruthy();
    expect(screen.getByText("Virtual copies")).toBeTruthy();
    expect(screen.getByText("Photos with several colour labels, of which the first comes across")).toBeTruthy();
    expect(screen.getByText("Sidecars that couldn't be read")).toBeTruthy();
    expect(screen.queryByText("Folders in the catalogue")).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "Collections" })).toBeNull();
    expect(rig.catalog.getState().photos).toBe(before);
    expect(rig.patches).toEqual([]);
  });

  it("bring ratings, rejects, labels, keywords and the edit across", async () => {
    const rig = open(DARKTABLE);
    press("darktable sidecars (.xmp)");
    await screen.findByText("What comes across");
    press("Import");
    await screen.findByText("The import is done.");
    expect(rig.photo("a.NEF")).toMatchObject({ rating: 5, colorLabel: "red", keywords: ["Iceland"] });
    expect(rig.photo("2024/b.CR3")).toMatchObject({ rating: 0, flag: "reject", colorLabel: "green" });
    expect(rig.patches).toEqual([
      { photoId: "id:a.NEF", params: { exposure: 0.5 } },
      { photoId: "id:2024/b.CR3", params: { straighten: 2, crop: expect.objectContaining({ x: expect.any(Number) }) } },
    ]);
    expect(rig.added).toEqual([]);
  });

  it("leave what was made in Safelight unless told to replace it", async () => {
    const rig = open(DARKTABLE, { edited: ["id:a.NEF"], photos: photosIn(DARKTABLE, [heldPhoto("a.NEF", { rating: 1 }), ...PHOTOS.slice(1)]) });
    press("darktable sidecars (.xmp)");
    await screen.findByText("What comes across");
    press("Import");
    await screen.findByText("The import is done.");
    expect(rig.photo("a.NEF").rating).toBe(1);
    expect(rig.patches.map((p) => p.photoId)).toEqual(["id:2024/b.CR3"]);

    press("Back to the preview");
    await screen.findByText("What comes across");
    fireEvent.click(screen.getByRole("radio", { name: "Replace" }));
    press("Import");
    await screen.findByText("The import is done.");
    expect(rig.photo("a.NEF").rating).toBe(5);
    expect(rig.patches.find((p) => p.photoId === "id:a.NEF")?.params).toMatchObject({ exposure: 0.5 });
  });

  it("have a report without a word of the person's own", async () => {
    open(DARKTABLE);
    press("darktable sidecars (.xmp)");
    await screen.findByText("What comes across");
    press("Copy report");
    const [[text]] = vi.mocked(navigator.clipboard.writeText).mock.calls;
    expect(text).toContain("darktable sidecar version: 5\n\nIn the sidecars\n  photos: 2\n");
    expect(text).toContain("sidecars that couldn't be read: 1");
    expect(text).not.toMatch(/iceland|D:\/|\.NEF|collections|root folders/i);
  });
});

describe("Capture One settings", () => {
  it("come from the newest folder that holds the photo", async () => {
    const rig = open(CAPTURE_ONE);
    press("Capture One settings (.cos)");
    await screen.findByText("What comes across");
    expect(screen.getByText("2 photos here have a sidecar")).toBeTruthy();
    expect(screen.getByText("Contrast")).toBeTruthy();
    expect(screen.getByText("Colour labels Safelight doesn't have")).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Flags" })).toBeNull();
    press("Import");
    await screen.findByText("The import is done.");
    expect(rig.photo("a.NEF").rating).toBe(4);
    expect(rig.photo("d.NEF").rating).toBe(2);
    expect(rig.patches).toEqual([
      { photoId: "id:a.NEF", params: { exposure: -1 } },
      { photoId: "id:d.NEF", params: { exposure: 0.25 } },
    ]);
  });
});

describe("without anything to read", () => {
  it.each([
    ["darktable sidecars (.xmp)", /darktable sidecar \(\.xmp\)/],
    ["Capture One settings (.cos)", /Capture One settings \(\.cos\)/],
  ])("%s says so, and starts over", async (button, words) => {
    open({ "a.NEF.xmp": "<x/>" });
    press(button);
    expect((await screen.findByRole("alert")).textContent).toMatch(words);
    press("Start over");
    expect(screen.getByText("From sidecars")).toBeTruthy();
  });

  it("asks for the photos' folder when none is open", async () => {
    open({}, { project: null });
    press("darktable sidecars (.xmp)");
    expect((await screen.findByRole("alert")).textContent).toContain("Open the folder your photos are in first");
  });
});

it("reads the sidecars again when the folder's photos change", async () => {
  const rig = open(DARKTABLE);
  press("darktable sidecars (.xmp)");
  await screen.findByText("2 photos here have a sidecar");
  rig.catalog.setState({ photos: photosIn(DARKTABLE, PHOTOS.slice(0, 1)) });
  await screen.findByText("1 photos here have a sidecar", {}, { timeout: 2000 });
});
