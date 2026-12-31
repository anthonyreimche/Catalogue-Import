# Catalogue Import for Safelight

Brings your work across from a Lightroom catalogue (.lrcat) for the photos in the folder you have open: ratings, flags, colour labels, keywords, collections and develop settings.

**So far this has only been tested on catalogues made for testing, not on a real one.** The tests build catalogues in the layout other open source readers describe. Look over the preview before you import, try a small folder first, and see [Help with a real catalogue](#help-with-a-real-catalogue).

## Import a catalogue

1. In Safelight, open the folder your photos are in. A folder that holds several shoots works too.
2. Close the catalogue in the program it belongs to.
3. Press **Import catalogue…** in the Library toolbar, and choose the folder the `.lrcat` file is in.
4. Look over the preview: which of the catalogue's folders have photos here, how many photos gain what, and what can't come across. Nothing has been changed yet. Untick what you don't want.
5. Press **Import**.

For another folder, open it in Safelight and press **Import catalogue…** again: the catalogue is still there, and the counts are made anew.

If a folder has moved since, or its drive has another letter, press **Locate…** beside it and choose where it is now. The choice is remembered.

## What comes across

- **Ratings, flags and colour labels.** A label comes across when it is named after its colour, in English, French, German or Chinese.
- **Keywords**, added to those the photo has. Each photo gets the keywords set on it, without the ones above them in the keyword tree. **Hierarchical Keywording** imports the tree itself from a keyword list.
- **Collections**, into the **Collections** extension (1.2.0 or newer). A collection inside a set is named after both, such as "Travel / Iceland". Without that extension, or with an older one, everything else still comes across.
- **Develop settings** that Safelight has too: exposure and the tone sliders, texture, clarity, dehaze, vibrance, saturation, white balance, colour mixer, point curves, colour grading, sharpening, noise reduction, vignette, grain, crop and straighten. The sliders go through the same mapping as the Lightroom Preset Importer's. The same numbers don't draw the same picture in two programs, so take the result as a good start rather than a copy.

## What doesn't

Virtual copies, videos, smart collections, print, book and other special collections, history and snapshots. Of the develop settings: masks, spot removal, perspective and lens corrections, the parametric curve, camera calibration, black and white mix, camera and creative profiles, point colour, lens blur, HDR editing, the tone sliders of process versions before 2012, and white balance set on a JPEG. The preview counts the photos that use each. A crop drawn over a perspective correction, or on a mirrored photo, is left out too, since it could land in the wrong place.

## What you made in Safelight

A rating, flag, colour label or edit a photo already has in Safelight stays, unless you choose **Replace** in the preview. The ratings, flags, labels and keywords are one undo step. Each photo's edit is one step in its history.

## Your catalogue

- The catalogue is copied, and the copy is read. The original is never written to, and nor are the files beside it.
- A catalogue that is open in another program is refused: its latest changes may not be in the file yet.
- Catalogue versions 4 to 15 are read. Any other version, a missing table or a missing column stops the import before anything is read from it, with a message that says what was unexpected.
- Everything happens on your computer.

## Help with a real catalogue

**Copy report** in the preview puts a short text on the clipboard: the catalogue's version, how many photos have what, what couldn't be mapped or read, and the names of settings this doesn't know. It holds no paths, photo names, keywords, collection names or label names. Pasting it into an issue here, with a word on whether the result looked right, is the best help there is. A catalogue that was refused has a report too.

## Languages

English, French, German, Simplified Chinese and Traditional Chinese, following Safelight's language. The translations are in `locales/`, keyed by the English text. The report stays in English.

## Install and develop

```bash
npm install
npm run check    # typecheck, build, then test
```

Needs Safelight 3.3.1 (`api.files.readRange`). Install **Developer Tools** from the Extensions store to load it from this folder; Safelight reads `dist/`, which holds the extension, its worker and SQLite.

- `src/catalogue/` reads a catalogue: the copy, the layout check, the queries. `layout.ts` lists every table and column it needs.
- `src/develop/` turns one photo's stored settings into Safelight's.
- `src/import/` matches photos, counts, and writes.
- `test/support/catalogue-file.ts` builds the test catalogues.

## Credits and licence

GPL-3.0-or-later. The catalogue layout isn't published by its maker. It is known from other open source readers, whose documentation this follows: [lrcat-extractor](https://github.com/hfiguiere/lrcat-extractor), [chromaforge](https://github.com/emmertex/chromaforge), [lrclean](https://github.com/pterw/lrclean) and [lrsalvage](https://github.com/marcd35/lrsalvage). SQLite reads the file. See `THIRD-PARTY-NOTICES.md`.
