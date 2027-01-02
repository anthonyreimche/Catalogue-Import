# Catalogue Import for Safelight

Brings your work across for the photos in the folder you have open, from

- a Lightroom catalogue (.lrcat): ratings, flags, colour labels, keywords, collections and develop settings,
- Capture One settings (.cos) in a session: ratings, colour labels, keywords, and the adjustments that mean the same in Safelight,
- darktable sidecars (.xmp): ratings, rejects, colour labels, keywords, and the steps of the history that do the same in Safelight.

**It has been checked with real files, but not many of each kind:** catalogues of versions 5, 6, 9 and 15, nearly 200 darktable sidecars, and two Capture One settings files, all published by others for testing. Look over the preview before you import, try a small folder first, and see [Help with a real catalogue](#help-with-a-real-catalogue).

## Import a catalogue

1. In Safelight, open the folder your photos are in. A folder that holds several shoots works too.
2. Close the catalogue in the program it belongs to.
3. Press **Import catalogue…** in the Library toolbar, and choose the folder the `.lrcat` file is in.
4. Look over the preview: which of the catalogue's folders have photos here, how many photos gain what, and what can't come across. Nothing has been changed yet. Untick what you don't want.
5. Press **Import**.

![The window that opens: choose the folder of a catalogue, or read the sidecars beside the open folder's photos.](media/panel.webp)

For another folder, open it in Safelight and press **Import catalogue…** again: the catalogue is still there, and the counts are made anew.

If a folder has moved since, or its drive has another letter, press **Locate…** beside it and choose where it is now. The choice is remembered.

## Import sidecars

1. In Safelight, open the folder your photos are in, with the sidecars where the other program left them: the `.xmp` files beside the photos, or the `CaptureOne` folder in the photos' folder.
2. Press **Import catalogue…** in the Library toolbar, then **Capture One settings (.cos)** or **darktable sidecars (.xmp)**.
3. Look over the preview, and press **Import**.

## What comes across from a catalogue

- **Ratings, flags and colour labels.** A label comes across when it is named after its colour, in English, French, German or Chinese.
- **Keywords**, added to those the photo has. Each photo gets the keywords set on it, without the ones above them in the keyword tree. **Hierarchical Keywording** imports the tree itself from a keyword list.
- **Collections**, into the **Collections** extension (1.2.0 or newer). A collection inside a set is named after both, such as "Travel / Iceland". Without that extension, or with an older one, everything else still comes across.
- **Develop settings** that Safelight has too: exposure and the tone sliders, texture, clarity, dehaze, vibrance, saturation, white balance, colour mixer, point curves, colour grading, sharpening, noise reduction, vignette, grain, crop and straighten. The sliders go through the same mapping as those in 3rd-Party Preset Tools. The same numbers don't draw the same picture in two programs, so take the result as a good start rather than a copy.

## What doesn't come from a catalogue

Virtual copies, videos, smart collections, print, book and other special collections, history and snapshots. Of the develop settings: masks, spot removal, perspective and lens corrections, the parametric curve, camera calibration, black and white mix, camera and creative profiles, point colour, lens blur, AI noise reduction, HDR editing, the tone sliders of process versions before 2012, and white balance set on a JPEG. The preview counts the photos that use each. A crop drawn over a perspective correction, or on a mirrored photo, is left out too, since it could land in the wrong place.

## What comes across from sidecars

The two programs' sliders don't mean what Safelight's do, so only what does the same comes across. The rest of the look has to be made anew, and the preview counts the photos that use each tool that stays behind.

| | Capture One settings (.cos) | darktable sidecars (.xmp) |
|---|---|---|
| Rating | Yes | Yes. A photo the program gave one star when it was imported has one star here too |
| Rejected | | Yes, as the reject flag |
| Colour label | Red, yellow, green, blue and purple. Orange and pink have no counterpart | Yes, the first of a photo's labels |
| Keywords | Yes | Yes, without the ones above them in the tree, and without the tags the program sets for itself |
| Exposure | Yes | Yes, see below |
| Curves | RGB, red, green and blue | |
| Black and white | Yes, as saturation −100, without its colour mix | |
| Crop | | Yes, also of a straightened photo |
| Straighten | | Yes, up to 45° |

**Capture One settings.** A session keeps a settings folder for each version of the program. The newest one that holds the photo is read, and of a photo with several variants, the first. A catalogue (`.cocatalog`) isn't read. Single styles import in the Presets panel with **3rd-Party Preset Tools** 1.3.0 or newer, which does the mapping here too.

**darktable sidecars.** The history is read up to the step the photo is at. A photo whose history is only what the program gave it by itself has no edit to bring.

- *Exposure* is what you added to the 0.7 or 0.5 stops a scene-referred edit starts at. Copies of the module are added up. Left out: a copy that is blended or masked, automatic exposure, the black level, and the automatic compensation for exposure bias.
- *Crop and straighten* come from the crop module and the rotation of rotate and perspective. Left out: a crop on a mirrored photo or under a perspective correction, since it could land in the wrong place, and the crop and rotate module of versions before 3.6. A photo you turned by quarters there keeps its turn in Safelight, and its crop still holds the same part.
- Every other module is named in the preview and left out: tone mapping, tone equalizer, colour balance, curves, local contrast, noise reduction, masks and so on.
- Further versions of a photo (`IMG_1_01.CR3.xmp`) are counted, not imported, and the edit in the oldest sidecars, whose history has another layout, is counted as unreadable.

## What you made in Safelight

A rating, flag, colour label or edit a photo already has in Safelight stays, unless you choose **Replace** in the preview. The ratings, flags, labels and keywords are one undo step. Each photo's edit is one step in its history.

## Your catalogue and sidecars

- The catalogue is copied, and the copy is read. The original is never written to, and nor are the files beside it.
- A catalogue that is open in another program is refused: its latest changes may not be in the file yet.
- Catalogue versions 4 to 15 are read. Any other version, a missing table or a missing column stops the import before anything is read from it, with a message that says what was unexpected.
- Sidecars are only read, never written to. One that can't be read is counted in the preview and skipped.
- Everything happens on your computer.

## Help with a real catalogue

The same goes for real sidecars. **Copy report** in the preview puts a short text on the clipboard: the format's version, how many photos have what, what couldn't be mapped or read, and the names of settings this doesn't know. It holds no paths, photo names, keywords, collection names or label names. Pasting it into an issue here, with a word on whether the result looked right, is the best help there is. A catalogue that was refused has a report too.

## Languages

English, French, German, Simplified Chinese and Traditional Chinese, following Safelight's language. The translations are in `locales/`, keyed by the English text. The report stays in English.

## Install and develop

```bash
npm install
npm run check    # typecheck, build, then test
```

Needs Safelight 3.4.0 (`api.files.readRange`). Install **Developer Tools** from the Extensions store to load it from this folder; Safelight reads `dist/`, which holds the extension, its worker and SQLite.

- `src/catalogue/` reads a catalogue: the copy, the layout check, the queries. `layout.ts` lists every table and column it needs.
- `src/develop/` turns one photo's stored settings into Safelight's.
- `src/sidecars/` finds and reads sidecars, and turns their edits into Safelight's.
- `src/import/` matches photos, counts, and writes.
- `test/support/catalogue-file.ts` and `sidecar-files.ts` build the test catalogues and sidecars.

## Credits and licence

GPL-3.0-or-later. The catalogue layout isn't published by its maker. It is known from other open source readers, whose documentation this follows: [lrcat-extractor](https://github.com/hfiguiere/lrcat-extractor), [chromaforge](https://github.com/emmertex/chromaforge), [lrclean](https://github.com/pterw/lrclean) and [lrsalvage](https://github.com/marcd35/lrsalvage). SQLite reads the file.

The darktable history, its struct layouts and the geometry of its crop and rotation follow [darktable](https://www.darktable.org)'s source (GPL-3.0-or-later, Copyright (C) 2009-2026 darktable developers). Capture One's settings format isn't published either. It is known here from the settings file in [ExifTool](https://exiftool.org)'s tests, and from public scripts for its keywords and colour tags. See `THIRD-PARTY-NOTICES.md`.
