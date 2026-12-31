// What a reader hands over about a catalogue, or about the sidecars beside the
// open folder's photos, which are taken as one. Everything here crosses from
// the worker to the window, so it is plain data.

import type { ColorLabel, FlagStatus } from "../safelight";
import type { SidecarKind } from "../sidecars/types";

export interface CatalogueRoot {
  id: number;
  /** As the catalogue wrote it, "/" between folders and at the end. */
  path: string;
  photos: number;
}

export interface CataloguePhoto {
  id: number;
  root: number;
  /** The file from its root folder: "2024/trip/IMG_1.CR3". */
  path: string;
  /** 1 to 5, or 0 for none. */
  rating: number;
  flag: FlagStatus;
  label: ColorLabel;
  /** How the stored image is turned for display ("AB" upright), "" if unsaid. */
  orientation: string;
  keywords: string[];
}

export interface CatalogueCollection {
  /** With the sets it is in: "Travel / Iceland". */
  name: string;
  photos: number[];
}

/** What a catalogue holds that the import leaves out, by how many. */
export interface CatalogueLeftOut {
  /** Further versions of a photo. */
  virtualCopies: number;
  videos: number;
  /** Photos whose file, folder or root folder record is missing. */
  incomplete: number;
  smartCollections: number;
  /** Quick, print, book, slideshow and web collections that hold photos. */
  otherCollections: number;
  /** Photos whose colour label is named after no colour. */
  namedLabels: number;
  /** Ratings, flags and records that hold no value the reader knows. */
  unreadable: number;
}

/** The same for the sidecars, too. */
export interface LeftOut extends CatalogueLeftOut {
  /** Photos whose colour label Safelight doesn't have. */
  otherLabels: number;
  /** Photos with several colour labels, of which the first comes across. */
  moreLabels: number;
  unreadableSidecars: number;
}

export interface Catalogue {
  source: "catalogue" | SidecarKind;
  /** Adobe_DBVersion as stored, such as "1300000", or the sidecars' versions. */
  version: string;
  roots: CatalogueRoot[];
  photos: CataloguePhoto[];
  collections: CatalogueCollection[];
  leftOut: Partial<LeftOut>;
}

/** A photo's develop settings as the catalogue writes them, "s = { … }"; null
 *  for a record that holds something other than text. */
export interface StoredSettings {
  id: number;
  text: string | null;
}

export type CatalogueErrorCode =
  /** The file is no SQLite database, or one without a catalogue's version. */
  | "not-a-catalogue"
  | "unknown-version"
  | "unknown-layout"
  | "damaged"
  | "in-use"
  | "changed"
  | "no-catalogue"
  /** No folder is open to look for sidecars in. */
  | "no-folder"
  | "no-darktable-sidecars"
  | "no-capture-one-settings";

export interface CatalogueProblem {
  code: CatalogueErrorCode;
  version?: string;
  /** Tables and columns that aren't there: "Adobe_images.rating". */
  missing?: string[];
}

export class CatalogueError extends Error {
  constructor(readonly problem: CatalogueProblem) {
    super(problem.code);
    this.name = "CatalogueError";
  }
}
