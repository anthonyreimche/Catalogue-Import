import type { ByteSource } from "./sqlite";

/** In workers alone, so not in the DOM's types. */
declare const FileReaderSync: new () => { readAsArrayBuffer(blob: Blob): ArrayBuffer };

const BLOCK_BYTES = 1024 * 1024;
const BLOCKS_HELD = 64;

/** SQLite asks for a page at a time, a few KB, and a catalogue's tables are
 *  spread over it: read whole blocks and keep the ones used last. */
export function blockSource(
  size: number,
  load: (start: number, end: number) => Uint8Array,
  { blockBytes = BLOCK_BYTES, held = BLOCKS_HELD } = {},
): ByteSource {
  const blocks = new Map<number, Uint8Array>();
  const blockAt = (index: number): Uint8Array => {
    const kept = blocks.get(index);
    const block = kept ?? load(index * blockBytes, Math.min(size, (index + 1) * blockBytes));
    blocks.delete(index);
    blocks.set(index, block);
    if (blocks.size > held) {
      const [oldest] = blocks.keys();
      blocks.delete(oldest);
    }
    return block;
  };
  return {
    size,
    read(offset, length) {
      const end = Math.min(size, offset + length);
      const bytes = new Uint8Array(Math.max(0, end - offset));
      for (let at = offset; at < end; ) {
        const index = Math.floor(at / blockBytes);
        const from = at - index * blockBytes;
        const part = blockAt(index).subarray(from, from + end - at);
        bytes.set(part, at - offset);
        at += part.length;
      }
      return bytes;
    },
  };
}

/** The copy, read where it lies. Only a worker can read a Blob without waiting. */
export function blobSource(blob: Blob): ByteSource {
  const reader = new FileReaderSync();
  return blockSource(blob.size, (start, end) => new Uint8Array(reader.readAsArrayBuffer(blob.slice(start, end))));
}
