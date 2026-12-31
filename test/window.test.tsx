// @vitest-environment jsdom
// The import from the toolbar button to the photos, over a catalogue file made
// for the test, with SQLite and the worker's code in this thread.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { activate, deactivate } from "../src/index";
import { React } from "../src/rt";
import { catalogueFile, smallLibrary, type FileOptions, type Tables } from "./support/catalogue-file";
import { fakeApi, folderAt, heldPhoto, inlineWorker, type Options } from "./support/fake-api";

const PHOTOS = () => [heldPhoto("a.NEF"), heldPhoto("2024/iceland/b.CR3", { width: 4000, height: 6000, rotation: 90 }), heldPhoto("2024/iceland/c.jpg")];

async function open(options: Options = {}, tables: Tables = smallLibrary(), file?: FileOptions) {
  const rig = fakeApi({ photos: PHOTOS(), ...options });
  activate(rig.api, inlineWorker);
  const Window = rig.windows[0].component;
  render(<Window />);
  rig.picks.push(folderAt("E:/Catalogue", { "Main.lrcat": await catalogueFile(tables, file) }));
  fireEvent.click(screen.getByRole("button", { name: "Choose folder…" }));
  return rig;
}
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const photoOf = (rig: ReturnType<typeof fakeApi>, relPath: string) => rig.catalog.getState().photos.find((p) => p.relPath === relPath)!;

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } });
});
afterEach(() => {
  cleanup();
  deactivate();
});

describe("the preview", () => {
  it("shows what comes across and what can't, with nothing written", async () => {
    const tables = smallLibrary();
    tables.Adobe_imageDevelopSettings![0].text = "s = { Exposure2012 = 0.5, LensProfileEnable = 1 }";
    const rig = await open({}, tables);
    await screen.findByText("What comes across");
    expect(screen.getByText("D:/Photos/")).toBeTruthy();
    expect(screen.getByText("3 of 3 photos found here")).toBeTruthy();
    expect(screen.getByText("Lens corrections")).toBeTruthy();
    expect(screen.getByText("Virtual copies")).toBeTruthy();
    expect(rig.catalog.getState().photos).toEqual(PHOTOS());
    expect(rig.patches).toEqual([]);
    expect(rig.added).toEqual([]);
  });

  it("brings everything across on Import", async () => {
    const rig = await open();
    await screen.findByText("What comes across");
    press("Import");
    await screen.findByText("The import is done.");
    expect(photoOf(rig, "a.NEF")).toMatchObject({ rating: 5, flag: "pick", colorLabel: "red" });
    expect(photoOf(rig, "2024/iceland/b.CR3")).toMatchObject({ flag: "reject", keywords: ["Iceland", "waterfall"] });
    expect(rig.patches).toEqual([{ photoId: "id:a.NEF", params: { exposure: 0.5 } }]);
    expect(rig.added).toEqual([{ name: "Travel / Best of", photos: ["2024/iceland/b.CR3", "a.NEF"] }]);
    expect(rig.raw.catalog.beforeBatch).toHaveBeenCalledOnce();
  });

  it("keeps what was set in Safelight unless told to replace it", async () => {
    const photos = PHOTOS();
    photos[0] = heldPhoto("a.NEF", { rating: 2 });
    const rig = await open({ photos, edited: ["id:a.NEF"] });
    await screen.findByText("What comes across");
    expect(screen.getByRole("radio", { name: "Keep as they are" }).getAttribute("aria-checked")).toBe("true");
    press("Import");
    await screen.findByText("The import is done.");
    expect(photoOf(rig, "a.NEF")).toMatchObject({ rating: 2, flag: "pick" });
    expect(rig.patches).toEqual([]);

    press("Back to the catalogue");
    await screen.findByText("What comes across");
    fireEvent.click(screen.getByRole("radio", { name: "Replace" }));
    press("Import");
    await screen.findByText("The import is done.");
    expect(photoOf(rig, "a.NEF").rating).toBe(5);
    expect(rig.patches).toEqual([{ photoId: "id:a.NEF", params: { exposure: 0.5, contrast: 0, tint: 0, temperature: 5000 } }]);

    press("Back to the catalogue");
    await screen.findByText("What comes across");
    expect(screen.getByRole("radio", { name: "Keep as they are" }).getAttribute("aria-checked"), "asked anew each time").toBe("true");
  });

  it("leaves out what is unticked", async () => {
    const rig = await open();
    await screen.findByText("What comes across");
    fireEvent.click(screen.getByRole("checkbox", { name: "Ratings" }));
    press("Import");
    await screen.findByText("The import is done.");
    expect(photoOf(rig, "a.NEF")).toMatchObject({ rating: 0, flag: "pick" });
  });

  it.each(["1.1.0", null] as const)("works with Collections %s, saying the collections need a newer one", async (collections) => {
    const rig = await open({ collections });
    await screen.findByText("Needs the Collections extension, 1.2.0 or newer");
    expect((screen.getByRole("checkbox", { name: "Collections" }) as HTMLInputElement).disabled).toBe(true);
    press("Import");
    await screen.findByText("The import is done.");
    expect(rig.added).toEqual([]);
    expect(photoOf(rig, "a.NEF").rating).toBe(5);
    expect(rig.patches).toHaveLength(1);
  });

  it("tells a collection that was refused, and why", async () => {
    const tables = smallLibrary();
    tables.AgLibraryCollection!.push({ id_local: 75, name: "Smart", creationId: "com.adobe.ag.library.collection" });
    tables.AgLibraryCollectionImage!.push({ id_local: 84, collection: 75, image: 30 });
    await open({}, tables);
    await screen.findByText("What comes across");
    press("Import");
    expect(await screen.findByText("“Smart” is a smart collection")).toBeTruthy();
  });

  it("copies a report without a word of the person's own", async () => {
    await open();
    await screen.findByText("What comes across");
    press("Copy report");
    const [[text]] = vi.mocked(navigator.clipboard.writeText).mock.calls;
    expect(text).toContain("Catalogue version: 1300000");
    expect(text).not.toMatch(/iceland|waterfall|Best of|D:\/|\.NEF/i);
  });
});

it("says so when the clipboard won't take the report", async () => {
  vi.mocked(navigator.clipboard.writeText).mockRejectedValueOnce(new DOMException("Document is not focused.", "NotAllowedError"));
  const rig = await open();
  await screen.findByText("What comes across");
  press("Copy report");
  await waitFor(() => expect(rig.notices).toEqual([{ message: "The report couldn't be copied. Click in the window and try again.", tone: "error" }]));
});

describe("folders", () => {
  it("that moved are found where the person says, now and next time", async () => {
    const rig = await open({ project: "F:/Archive" });
    await screen.findByText(/None of the catalogue's photos/);
    expect((screen.getByRole("button", { name: "Import" }) as HTMLButtonElement).disabled).toBe(true);
    rig.picks.push(folderAt("F:/Archive"));
    press("Locate D:/Photos/");
    await screen.findByText("3 of 3 photos found here");
    expect(rig.settings.get("movedFolders")).toEqual({ "D:/Photos/": "F:/Archive" });
  });

  it("opened later are matched without choosing the catalogue again", async () => {
    const rig = await open({ project: null, photos: [] });
    await screen.findByText(/Open the folder your photos are in/);
    rig.projectStore.setState({ root: folderAt("D:/Photos") });
    rig.catalog.setState({ photos: PHOTOS() });
    await screen.findByText("3 of 3 photos found here", {}, { timeout: 2000 });
    expect(rig.readRange).toHaveBeenCalledOnce();
  });

  it("with several catalogues ask which", async () => {
    const rig = fakeApi({ photos: PHOTOS() });
    activate(rig.api, inlineWorker);
    const Window = rig.windows[0].component;
    render(<Window />);
    const bytes = await catalogueFile(smallLibrary());
    rig.picks.push(folderAt("E:/Catalogue", { "Old.lrcat": bytes, "New.lrcat": bytes }));
    press("Choose folder…");
    fireEvent.change(await screen.findByRole("combobox", { name: "Catalogue" }), { target: { value: "Old.lrcat" } });
    press("Open");
    await screen.findByText("What comes across");
    expect(rig.readRange.mock.calls[0][0].name).toBe("Old.lrcat");
  });
});

describe("a catalogue it won't read", () => {
  it.each([
    [{ version: "1700000" }, /version \(1700000\) isn't one this import knows/, "Not read: unknown-version"],
    [{ without: ["AgLibraryKeywordImage"] }, /Missing: AgLibraryKeywordImage/, "Missing: AgLibraryKeywordImage"],
  ])("says why, writes nothing, and offers the report", async (file, words, inReport) => {
    const tables = smallLibrary();
    if ("without" in file) delete tables.AgLibraryKeywordImage;
    const rig = await open({}, tables, file);
    expect((await screen.findByRole("alert")).textContent).toMatch(words);
    expect(screen.queryByRole("button", { name: "Import" })).toBeNull();
    expect(rig.catalog.getState().photos).toEqual(PHOTOS());
    press("Copy report");
    expect(vi.mocked(navigator.clipboard.writeText).mock.calls[0][0]).toContain(inReport);
  });

  it("stops at one that is open in another program", async () => {
    const rig = fakeApi({ photos: PHOTOS() });
    activate(rig.api, inlineWorker);
    const Window = rig.windows[0].component;
    render(<Window />);
    rig.picks.push(folderAt("E:/Catalogue", { "Main.lrcat": await catalogueFile(smallLibrary()), "Main.lrcat.lock": new Uint8Array(1) }));
    press("Choose folder…");
    expect((await screen.findByRole("alert")).textContent).toContain("open in another program");
    expect(rig.readRange).not.toHaveBeenCalled();
  });

  it("says when the folder has none", async () => {
    const rig = fakeApi();
    activate(rig.api, inlineWorker);
    const Window = rig.windows[0].component;
    render(<Window />);
    rig.picks.push(folderAt("E:/Empty"));
    press("Choose folder…");
    expect((await screen.findByRole("alert")).textContent).toContain("no catalogue (.lrcat)");
  });
});

it("opens from the Library toolbar", async () => {
  const rig = fakeApi();
  activate(rig.api, inlineWorker);
  const Button = rig.slots[0].component;
  render(<Button />);
  press("Import catalogue…");
  await waitFor(() => expect(rig.raw.windows.toggle).toHaveBeenCalledWith("catalogue-import.window"));
});
