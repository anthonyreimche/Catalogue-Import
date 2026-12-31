// A darktable sidecar, "IMG_1.CR3.xmp": XMP whose darktable:history lists the
// steps of the edit, oldest first. The names follow src/common/exif.cc.

import { developHistory, type Step } from "./darktable-history";
import type { ColorLabel } from "../safelight";
import type { Sidecar } from "./types";

const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
const DARKTABLE = "http://darktable.sf.net/";
const XMP = "http://ns.adobe.com/xap/1.0/";
const DUBLIN_CORE = "http://purl.org/dc/elements/1.1/";
const HIERARCHY = "http://ns.adobe.com/lightroom/1.0/";

/** In the order of dt_colorlabels_enum. */
const LABELS: readonly ColorLabel[] = ["red", "yellow", "green", "blue", "purple"];
const REJECTED = -1;

/** A simple property, written as an attribute or as an element. */
const property = (of: Element, namespace: string, name: string): string | null =>
  of.getAttributeNS(namespace, name) ?? [...of.children].find((child) => child.namespaceURI === namespace && child.localName === name)?.textContent?.trim() ?? null;

function numberIn(of: Element, name: string, fallback: number): number {
  const value = Number(property(of, DARKTABLE, name) ?? Number.NaN);
  return Number.isInteger(value) ? value : fallback;
}

const items = (xmp: Document, namespace: string, name: string): Element[] => [...(xmp.getElementsByTagNameNS(namespace, name)[0]?.getElementsByTagNameNS(RDF, "li") ?? [])];
const textItems = (xmp: Document, namespace: string, name: string) => items(xmp, namespace, name).flatMap((item) => item.textContent?.trim() || []);

function stepOf(item: Element, index: number): Step | null {
  // A step is a description of its own when it is written out in elements.
  const inner = [...item.children].find((child) => child.namespaceURI === RDF && child.localName === "Description") ?? item;
  const operation = property(inner, DARKTABLE, "operation");
  const params = property(inner, DARKTABLE, "params");
  const version = numberIn(inner, "modversion", -1);
  if (!operation || params === null || version < 0) return null;
  return {
    number: numberIn(inner, "num", index),
    operation,
    version,
    params,
    enabled: numberIn(inner, "enabled", 0) === 1,
    instance: numberIn(inner, "multi_priority", 0),
    blend: property(inner, DARKTABLE, "blendop_params"),
    blendVersion: numberIn(inner, "blendop_version", 1),
  };
}

/** Whether nothing was done to the photo by hand: its history is what the
 *  program gave it by itself. */
function isUntouched(description: Element): boolean {
  const hash = (name: string) => property(description, DARKTABLE, `history_${name}_hash`);
  const current = hash("current");
  return !!current && (current === hash("auto") || current === hash("basic"));
}

/** The branch of the tag tree the program keeps for itself: "darktable|exported",
 *  "darktable|format|cr2". */
const OWN_TAGS = /^darktable(\||$)/;
const lastOf = (path: string) => path.slice(path.lastIndexOf("|") + 1);

/** The sidecar in `text`; null for an XMP file of another program, and for one
 *  that isn't well formed. */
export function readDarktableSidecar(text: string): Sidecar | null {
  const xmp = new DOMParser().parseFromString(text.replace(/^\uFEFF/, ""), "application/xml");
  const description = [...xmp.getElementsByTagNameNS(RDF, "Description")].find((d) => property(d, DARKTABLE, "xmp_version") !== null);
  if (!description || xmp.querySelector("parsererror")) return null;

  const rating = Number(property(description, XMP, "Rating") ?? 0);
  const labels = textItems(xmp, DARKTABLE, "colorlabels").flatMap((index) => LABELS[Number(index)] ?? []);
  const paths = textItems(xmp, HIERARCHY, "hierarchicalSubject");

  const steps = items(xmp, DARKTABLE, "history").map(stepOf);
  const readable = steps.filter((step) => step !== null);
  const end = numberIn(description, "history_end", steps.length);
  // Before version 2 of the format the steps were lists beside each other.
  const isOldLayout = xmp.getElementsByTagNameNS(DARKTABLE, "history_operation").length > 0;

  return {
    version: /^\d+$/.exec(property(description, DARKTABLE, "xmp_version") ?? "")?.[0] ?? "",
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : 0,
    flag: rating === REJECTED ? "reject" : "none",
    label: labels[0] ?? "none",
    otherLabel: false,
    moreLabels: Math.max(0, labels.length - 1),
    keywords: [...new Set(paths.length > 0 ? paths.filter((path) => !OWN_TAGS.test(path)).map(lastOf) : textItems(xmp, DUBLIN_CORE, "subject"))],
    variants: 0,
    develop: async (photo) => {
      if (isOldLayout || readable.length < steps.length) return { edit: null, features: [], unknown: [], unreadable: true };
      if (isUntouched(description)) return { edit: null, features: [], unknown: [], unreadable: false };
      return developHistory(readable.filter((step) => step.number < end), photo);
    },
  };
}
