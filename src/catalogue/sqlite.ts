// SQLite over bytes that can only be read. The catalogue's copy is served to
// SQLite's own reader through a file system that refuses every write, so
// nothing here could change a catalogue even if it were handed the original.

import init, { type BindingSpec, type Database, type Sqlite3Result, type Sqlite3Static } from "@sqlite.org/sqlite-wasm";

/** The bytes of a file, read where SQLite asks. */
export interface ByteSource {
  size: number;
  /** Bytes [offset, offset + length), fewer at the end of the file. */
  read(offset: number, length: number): Uint8Array;
}

export type Value = string | number | bigint | Uint8Array | Int8Array | ArrayBuffer | null;
export type RowOf<K extends string> = Record<K, Value>;

export interface ReadOnlyDatabase {
  rows<K extends string>(sql: string, bind?: BindingSpec): RowOf<K>[];
  close(): void;
}

const VFS_NAME = "catalogue-copy";
const FILE_NAME = "catalogue";
const SECTOR_BYTES = 4096;

type Instantiate = (imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance) => void) => void;

/** SQLite from the bytes of its WebAssembly binary, which its loader would
 *  otherwise look for beside its own script. */
export async function loadSqlite(binary: BufferSource): Promise<Sqlite3Static> {
  const compiled = await WebAssembly.compile(binary);
  const instantiateWasm: Instantiate = (imports, done) => void WebAssembly.instantiate(compiled, imports).then(done);
  // The package's types leave out the options its loader takes.
  const load = init as unknown as (options: { instantiateWasm: Instantiate }) => Promise<Sqlite3Static>;
  return load({ instantiateWasm });
}

/** The numbers these methods answer with, codes and sizes alike, which the
 *  package types as result codes only. */
const answer = (value: number) => value as Sqlite3Result;
const OK = answer(0);

let served: ByteSource | null = null;
const installed = new WeakSet<Sqlite3Static>();

function installReadOnlyFiles(sqlite3: Sqlite3Static): void {
  if (installed.has(sqlite3)) return;
  const { capi, wasm } = sqlite3;
  const io = new capi.sqlite3_io_methods();
  const vfs = new capi.sqlite3_vfs();
  // A struct's fields carry a "$", and its size is on the class: neither is in
  // the package's types.
  const { structInfo } = capi.sqlite3_file as unknown as { structInfo: { sizeof: number } };
  Object.assign(io, { $iVersion: 1 });
  Object.assign(vfs, { $iVersion: 1, $szOsFile: structInfo.sizeof, $mxPathname: 64, $zName: wasm.allocCString(VFS_NAME, false) });
  const refuse = () => answer(capi.SQLITE_READONLY);
  const nothing = () => OK;

  sqlite3.vfs.installVfs({
    io: {
      struct: io,
      methods: {
        xClose: nothing,
        xRead: (_file, target, length, offset) => {
          if (!served) return answer(capi.SQLITE_IOERR_READ);
          let bytes: Uint8Array;
          try {
            bytes = served.read(Number(offset), length);
          } catch {
            return answer(capi.SQLITE_IOERR_READ);
          }
          const heap = wasm.heap8u();
          const at = Number(target);
          heap.set(bytes, at);
          if (bytes.length === length) return OK;
          heap.fill(0, at + bytes.length, at + length);
          return answer(capi.SQLITE_IOERR_SHORT_READ);
        },
        xWrite: refuse,
        xTruncate: refuse,
        xSync: nothing,
        xFileSize: (_file, out) => {
          wasm.poke64(out, BigInt(served?.size ?? 0));
          return OK;
        },
        xLock: nothing,
        xUnlock: nothing,
        xCheckReservedLock: (_file, out) => {
          wasm.poke32(out, 0);
          return OK;
        },
        xFileControl: () => answer(capi.SQLITE_NOTFOUND),
        xSectorSize: () => answer(SECTOR_BYTES),
        // Nothing writes to the copy, so SQLite needs no lock or journal, not
        // even for a catalogue in write-ahead-log mode.
        xDeviceCharacteristics: () => answer(capi.SQLITE_IOCAP_IMMUTABLE),
      },
    },
    vfs: {
      struct: vfs,
      methods: {
        xOpen: (_vfs, _name, file, flags, outFlags) => {
          const opened = new capi.sqlite3_file(file);
          opened.$pMethods = io.pointer;
          opened.dispose();
          if (outFlags) wasm.poke32(outFlags, flags);
          return OK;
        },
        xDelete: refuse,
        xAccess: (_vfs, _name, _flags, out) => {
          wasm.poke32(out, 0);
          return OK;
        },
        xFullPathname: (_vfs, name, length, out) =>
          wasm.cstrncpy(out, name, length) < length ? OK : answer(capi.SQLITE_CANTOPEN),
      },
    },
  });
  installed.add(sqlite3);
}

/** Opens the one database read at a time. Throws SQLite's own error for bytes
 *  that aren't a database, at the first query. */
export function openReadOnly(sqlite3: Sqlite3Static, source: ByteSource): ReadOnlyDatabase {
  installReadOnlyFiles(sqlite3);
  served = source;
  const db: Database = new sqlite3.oo1.DB({ filename: FILE_NAME, flags: "r", vfs: VFS_NAME });
  return {
    rows: <K extends string>(sql: string, bind?: BindingSpec) =>
      db.exec({ sql, bind, rowMode: "object", returnValue: "resultRows" }) as RowOf<K>[],
    close() {
      db.close();
      if (served === source) served = null;
    },
  };
}
