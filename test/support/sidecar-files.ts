// Sidecars made for the tests, in the layouts darktable's source and the
// published Capture One files have.

import { deflateSync } from "node:zlib";

type Field = number | { int: number };
export const int = (value: number): Field => ({ int: value });

/** A C struct of floats and 32-bit integers, little-endian. */
export function struct(...fields: Field[]): Uint8Array {
  const view = new DataView(new ArrayBuffer(fields.length * 4));
  fields.forEach((field, i) => (typeof field === "number" ? view.setFloat32(i * 4, field, true) : view.setInt32(i * 4, field.int, true)));
  return new Uint8Array(view.buffer);
}
export const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");
export function gz(bytes: Uint8Array): string {
  const packed = deflateSync(bytes);
  return `gz${String(Math.min(99, Math.floor(bytes.length / packed.length) + 1)).padStart(2, "0")}${packed.toString("base64")}`;
}

export const WORKFLOW_BLACK = -0.000244140625;
export const exposure = (stops: number, { black = 0, automatic = false } = {}) => struct(int(automatic ? 1 : 0), black, stops, 50, -4, int(0), int(1));
export const crop = (left: number, top: number, right: number, bottom: number) => struct(left, top, right, bottom, int(-1), int(-1));
export const flip = (orientation: number) => struct(int(orientation));
/** Rotate and perspective, version 5. */
export const rotation = (degrees: number, { vertical = 0, box = [0, 1, 0, 1] }: { vertical?: number; box?: [left: number, right: number, top: number, bottom: number] } = {}) =>
  struct(degrees, vertical, 0, 0, 28, 1, 100, 1, int(0), int(1), ...box, ...Array.from({ length: 200 }, () => 0), int(0), ...Array.from({ length: 8 }, () => 0));

export interface MadeStep {
  operation: string;
  version?: number;
  params?: Uint8Array;
  enabled?: boolean;
  instance?: number;
  /** The first field of the blending struct. */
  blend?: number;
}

const VERSIONS: Readonly<Record<string, number>> = { exposure: 7, crop: 3, flip: 2, ashift: 5 };

export interface DarktableOptions {
  steps?: MadeStep[];
  end?: number;
  rating?: number;
  labels?: number[];
  subjects?: string[];
  hierarchy?: string[];
  hashes?: { auto?: string; basic?: string; current?: string };
  /** Write every property as an element, as some XMP tools do. */
  elements?: boolean;
}

const bag = (name: string, items: readonly (string | number)[], list = "Seq") =>
  items.length === 0 ? "" : `<${name}><rdf:${list}>${items.map((item) => `<rdf:li>${item}</rdf:li>`).join("")}</rdf:${list}></${name}>`;

export function darktableXmp({ steps = [], end = steps.length, rating = 0, labels = [], subjects = [], hierarchy = [], hashes = {}, elements = false }: DarktableOptions = {}): string {
  const written = (properties: Record<string, string | number>, tag: string, inner = "") =>
    elements
      ? `<${tag}>${Object.entries(properties).map(([key, value]) => `<${key}>${value}</${key}>`).join("")}${inner}</${tag}>`
      : `<${tag} ${Object.entries(properties).map(([key, value]) => `${key}="${value}"`).join(" ")}>${inner}</${tag}>`;
  const history = steps.map(({ operation, version = VERSIONS[operation] ?? 1, params = struct(0), enabled = true, instance = 0, blend = 0 }, i) => {
    const properties = {
      "darktable:num": i,
      "darktable:operation": operation,
      "darktable:enabled": enabled ? 1 : 0,
      "darktable:modversion": version,
      "darktable:params": params.length > 100 ? gz(params) : hex(params),
      "darktable:multi_name": "",
      "darktable:multi_priority": instance,
      "darktable:blendop_version": 14,
      "darktable:blendop_params": gz(struct(int(blend), int(0), int(24), 0, 100, ...Array.from({ length: 100 }, () => 0))),
    };
    return elements ? `<rdf:li>${written(properties, "rdf:Description")}</rdf:li>` : written(properties, "rdf:li");
  });
  const properties = {
    "xmp:Rating": rating,
    "darktable:xmp_version": 5,
    "darktable:raw_params": 0,
    "darktable:auto_presets_applied": 1,
    "darktable:history_end": end,
    ...Object.fromEntries(Object.entries(hashes).map(([name, hash]) => [`darktable:history_${name}_hash`, hash])),
  };
  const inner = `${bag("darktable:colorlabels", labels)}${bag("dc:subject", subjects, "Bag")}${bag("lr:hierarchicalSubject", hierarchy, "Bag")}<darktable:history><rdf:Seq>${history.join("")}</rdf:Seq></darktable:history>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="XMP Core 4.4.0-Exiv2">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:lr="http://ns.adobe.com/lightroom/1.0/" xmlns:darktable="http://darktable.sf.net/">
  ${written(properties, "rdf:Description", inner)}
 </rdf:RDF>
</x:xmpmeta>`;
}

const entries = (values: Record<string, string>) => Object.entries(values).map(([key, value]) => `<E K="${key}" V="${value}"/>`).join("\n");

export interface MadeVariant {
  metadata?: Record<string, string>;
  defaults?: Record<string, string>;
  set?: Record<string, string>;
  layers?: number;
}

/** The program fills the file's end with zero bytes. */
export function captureOneCos(...variants: MadeVariant[]): string {
  const layer = `<LD><LA>${entries({ Name: "Sky", Exposure: "-1" })}</LA></LD>`;
  return `<?xml version="1.0"?>
<IMG>
  ${entries({ CompatibleVersion: "13", UUID: "133ACDE8", Version: "13" })}
  ${variants
    .map(({ metadata = {}, defaults = {}, set = {}, layers = 0 }) => `<VAR>${entries({ UUID: "43C0DD50" })}<MD>${entries(metadata)}</MD><DL>${entries(defaults)}</DL><AL>${entries(set)}</AL>${layers > 0 ? `<LDS>${layer.repeat(layers)}</LDS>` : ""}</VAR>`)
    .join("\n")}
</IMG>
${"\0".repeat(7)}`;
}
