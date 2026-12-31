// Takes a copy of a catalogue to work from. The catalogue itself is only
// listed and read, never opened as a database, and not at all while another
// program has it open: its lock and journal files sit beside it, and what they
// hold isn't in the file yet.

import type { FileSlice } from "../safelight";
import { CatalogueError } from "./types";

export type ReadRange = (handle: FileSystemFileHandle, start: number, end: number) => Promise<FileSlice>;

export interface CopyOptions {
  signal?: AbortSignal;
  onProgress?: (fraction: number) => void;
  rangeBytes?: number;
}

const RANGE_BYTES = 32 * 1024 * 1024;
const CATALOGUE_NAME = /\.lrcat$/i;
const IN_USE_ENDINGS = [".lock", "-lock", "-journal", "-wal", "-shm"];

async function namesIn(dir: FileSystemDirectoryHandle): Promise<string[]> {
  const names: string[] = [];
  for await (const name of dir.keys()) names.push(name);
  return names;
}

export async function cataloguesIn(dir: FileSystemDirectoryHandle): Promise<string[]> {
  return (await namesIn(dir)).filter((name) => CATALOGUE_NAME.test(name)).sort((a, b) => a.localeCompare(b));
}

async function refuseInUse(dir: FileSystemDirectoryHandle, name: string): Promise<void> {
  const signs = new Set(IN_USE_ENDINGS.map((ending) => (name + ending).toLowerCase()));
  if ((await namesIn(dir)).some((other) => signs.has(other.toLowerCase()))) throw new CatalogueError({ code: "in-use" });
}

/** The catalogue's bytes. The browser keeps a large Blob on disk, not in memory. */
export async function copyCatalogue(
  dir: FileSystemDirectoryHandle,
  name: string,
  readRange: ReadRange,
  { signal, onProgress, rangeBytes = RANGE_BYTES }: CopyOptions = {},
): Promise<Blob> {
  await refuseInUse(dir, name);
  const file = await dir.getFileHandle(name);
  const parts: Blob[] = [];
  let first: FileSlice | null = null;
  let copied = 0;
  do {
    signal?.throwIfAborted();
    const slice: FileSlice = await readRange(file, copied, first ? Math.min(first.size, copied + rangeBytes) : rangeBytes);
    first ??= slice;
    const unchanged = slice.size === first.size && slice.lastModified === first.lastModified;
    if (!unchanged || (slice.data.length === 0 && copied < first.size)) throw new CatalogueError({ code: "changed" });
    parts.push(new Blob([slice.data]));
    copied += slice.data.length;
    onProgress?.(first.size === 0 ? 1 : copied / first.size);
  } while (copied < first.size);
  await refuseInUse(dir, name);
  return new Blob(parts);
}
