// A darktable sidecar keeps each module's settings as the C struct they are in
// memory, little-endian: in hexadecimal, or, for a longer one, "gz", the
// compression factor in two digits, and zlib data in base64. After
// dt_exif_xmp_decode in darktable's src/common/exif.cc.

const HEX = /^(?:[0-9a-f]{2})*$/;
const COMPRESSED = /^gz\d\d([A-Za-z0-9+/]+=*)$/;

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  const { readable, writable } = new DecompressionStream("deflate");
  const writer = writable.getWriter();
  const written = Promise.all([writer.write(data), writer.close()]);
  const [inflated] = await Promise.all([new Response(readable).arrayBuffer(), written]);
  return inflated;
}

/** The struct's bytes, or null for text that isn't one. */
export async function decodeBlob(text: string): Promise<DataView | null> {
  if (HEX.test(text)) return new DataView(Uint8Array.from(text.match(/../g) ?? [], (byte) => Number.parseInt(byte, 16)).buffer);
  const [, base64] = COMPRESSED.exec(text) ?? [];
  if (!base64) return null;
  try {
    return new DataView(await inflate(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
}
