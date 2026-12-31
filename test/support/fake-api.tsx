// A stand-in Safelight API over real React and zustand, with a project of a
// few photos: writes land in its catalogue store, so a test can look at the
// photos afterwards. Text comes from `messages`, the locale file core would
// read, else the English, plural forms picked as core picks them.

import * as React from "react";
import { create } from "zustand";
import { vi } from "vitest";
import type { CatalogPhoto, FileSlice, RestorableFields, SafelightAPI, SlotContribution, WindowContribution } from "../../src/safelight";
import type { WorkerLike } from "../../src/worker/client";
import type { Reply } from "../../src/worker/messages";
import { createSession, type Session } from "../../src/worker/session";
import { CatalogueError } from "../../src/catalogue/types";
import { bytesOf, loadSqlite } from "./catalogue-file";

type Message = string | Record<string, string>;
type Values = Readonly<Record<string, string | number>>;
type Props = Record<string, unknown> & { children?: React.ReactNode };

/** A folder's files by name; a folder in it is another of these. */
export interface Files {
  [name: string]: Uint8Array | string | Files;
}
const isFolder = (entry: Files[string]): entry is Files => typeof entry === "object" && !(entry instanceof Uint8Array);

/** Reading is all a folder in these tests can do: a write would throw. */
export const folderAt = (path: string, files: Files = {}): FileSystemDirectoryHandle =>
  ({
    kind: "directory",
    name: path.split("/").pop(),
    path,
    files,
    async *keys() {
      yield* Object.keys(files);
    },
    getDirectoryHandle: async (name: string) => {
      const inside = files[name];
      if (!isFolder(inside)) throw new DOMException(name, "NotFoundError");
      return folderAt(`${path}/${name}`, inside);
    },
    getFileHandle: async (name: string) => ({
      kind: "file",
      name,
      files,
      getFile: async () => {
        const content = files[name];
        if (content === undefined || isFolder(content)) throw new DOMException(name, "NotFoundError");
        return { text: async () => (typeof content === "string" ? content : new TextDecoder().decode(content)) };
      },
    }),
  }) as unknown as FileSystemDirectoryHandle;

/** Photos in the folder their path names, whose files stand beside them. */
export const photosIn = (files: Files, photos: readonly CatalogPhoto[]): CatalogPhoto[] =>
  photos.map((photo) => {
    const folder = photo.relPath.split("/").slice(0, -1);
    const inside = folder.reduce<Files>((at, name) => (at[name] as Files | undefined) ?? {}, files);
    return { ...photo, folder: folder.join("/"), directoryHandle: folderAt(["D:/Photos", ...folder].join("/"), inside) };
  });

export const heldPhoto = (relPath: string, more: Partial<CatalogPhoto> = {}): CatalogPhoto =>
  ({
    id: `id:${relPath}`, relPath, filename: relPath.split("/").pop(), rating: 0, flag: "none", colorLabel: "none", keywords: [],
    rotation: 0, width: 6000, height: 4000, exif: { colorTemperature: 5000 }, ...more,
  }) as CatalogPhoto;

export interface Options {
  language?: string;
  messages?: Record<string, Message>;
  photos?: CatalogPhoto[];
  /** null for no folder open. */
  project?: string | null;
  edited?: string[];
  /** Version of the Collections installed, null for none. */
  collections?: "1.1.0" | "1.2.0" | null;
}

export function fakeApi({ language = "en", messages = {}, photos = [], project = "D:/Photos", edited = [], collections = "1.2.0" }: Options = {}) {
  const asked = new Set<string>();
  const slots: SlotContribution[] = [];
  const windows: WindowContribution[] = [];
  const notices: unknown[] = [];
  const settings = new Map<string, unknown>();
  const picks: (FileSystemDirectoryHandle | null)[] = [];
  const editedIds = new Set(edited);
  const patches: { photoId: string; params: object }[] = [];
  const added: { name: string; photos: string[] }[] = [];

  const t = (key: string, values: Values = {}) => {
    asked.add(key);
    const message = messages[key] ?? key;
    const form = typeof message === "string" ? message : (message[new Intl.PluralRules(language).select(Number(values.count))] ?? message.other);
    return form.replace(/\{(\w+)\}/g, (token, name: string) => String(values[name] ?? token));
  };

  const catalog = create<{ photos: CatalogPhoto[]; restorePhotoFields(fields: ReadonlyMap<string, RestorableFields>): Promise<void> }>((set) => ({
    photos,
    restorePhotoFields: async (fields) => set((s) => ({ photos: s.photos.map((p) => ({ ...p, ...fields.get(p.id) }) as CatalogPhoto) })),
  }));
  const projectStore = create(() => ({ root: project === null ? null : folderAt(project) }));

  const Box = ({ children }: Props) => <div>{children}</div>;
  const ui = {
    tokens: { textPrimary: "inherit" },
    notify: (notice: unknown) => void notices.push(notice),
    Stack: Box,
    Row: Box,
    Text: ({ children, title, role }: Props) => <span title={title as string} role={role as "status"}>{children}</span>,
    Callout: ({ children, role }: Props) => <div role={role as "alert"}>{children}</div>,
    Section: ({ title, children }: Props) => <section>{title as React.ReactNode}{children}</section>,
    Field: ({ label, children }: Props) => <div><span>{label as string}</span>{children}</div>,
    Button: ({ variant: _variant, size: _size, ...rest }: Props) => <button {...rest} />,
    ToolbarButton: (props: Props) => <button {...props} />,
    ProgressBar: ({ value, label }: Props) => <progress value={value as number} aria-label={label as string} />,
    Checkbox: ({ checked, onChange, label, title, disabled }: Props) => (
      <label title={title as string}>
        <input type="checkbox" checked={checked as boolean} disabled={disabled as boolean} onChange={(e) => (onChange as (on: boolean) => void)(e.target.checked)} />
        {label as string}
      </label>
    ),
    Select: ({ value, options, onChange, ariaLabel }: Props) => (
      <select value={value as string} aria-label={ariaLabel as string} onChange={(e) => (onChange as (v: string) => void)(e.target.value)}>
        {(options as { value: string; label: string }[]).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    ),
    SegmentedControl: ({ value, options, onChange }: Props) => (
      <div role="radiogroup">
        {(options as { value: string; label: string; title?: string }[]).map((o) => (
          <button key={o.value} role="radio" aria-checked={o.value === value} title={o.title} onClick={() => (onChange as (v: string) => void)(o.value)}>{o.label}</button>
        ))}
      </div>
    ),
  };

  const readRange = vi.fn(async (handle: FileSystemFileHandle, start: number, end: number): Promise<FileSlice> => {
    const bytes = (handle as unknown as { files: Record<string, Uint8Array> }).files[handle.name];
    return { data: bytes.slice(start, end) as Uint8Array<ArrayBuffer>, size: bytes.length, lastModified: 1, type: "" };
  });

  const api = {
    react: React,
    ui,
    i18n: { t, useT: () => t, language: () => language, onChange: () => () => {} },
    stores: { create, useCatalogStore: catalog, useProjectStore: projectStore },
    settings: { get: (key: string, fallback: unknown) => settings.get(key) ?? fallback, set: (key: string, value: unknown) => void settings.set(key, value) },
    assetUrl: (path: string) => `/__plugins__/catalogue-import/${path}`,
    files: { readRange },
    project: {
      pickDirectory: async () => picks.shift() ?? null,
      pathOf: (handle: { path?: string }) => handle.path ?? null,
    },
    library: { isRawName: (name: string) => !/\.jpe?g$/i.test(name) },
    develop: { normalizeParams: () => ({ exposure: 0, contrast: 0, tint: 0, temperature: 6500, masks: [] }) },
    catalog: {
      editedAt: (id: string) => (editedIds.has(id) ? 1 : undefined),
      beforeBatch: vi.fn(async () => {}),
      groupUndo: async (_label: string, run: () => unknown) => run(),
      applyParamPatches: async (batch: typeof patches) => {
        patches.push(...batch);
        for (const { photoId } of batch) editedIds.add(photoId);
        return batch.length;
      },
    },
    commands: {
      list: () => [{ name: "collections", extensionId: "com.safelight.collections", subcommands: [{ name: "add", summary: "" }] }].filter(() => collections === "1.2.0"),
      run: async (_name: string, { words, photos: given }: { words: string[]; photos: CatalogPhoto[] }) => {
        if (words[1] === "Smart") throw new Error("“Smart” is a smart collection");
        added.push({ name: words[1], photos: given.map((p) => p.relPath) });
        return { result: undefined, saved: [] };
      },
    },
    extensions: { openStore: vi.fn() },
    windows: { toggle: vi.fn() },
    registerWindow: (c: WindowContribution) => void windows.push(c),
    registerSlot: (c: SlotContribution) => void slots.push(c),
  };

  return {
    // The parts of the API the extension uses; anything else it reached for would throw.
    api: api as unknown as SafelightAPI,
    raw: api, catalog, projectStore, slots, windows, notices, settings, asked, picks, patches, added, readRange,
  };
}

/** The worker, run in the test's own thread. */
export function inlineWorker(): WorkerLike {
  let session: Promise<Session> | null = null;
  const worker: WorkerLike = {
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    terminate: () => void (session = null),
    postMessage(request) {
      const work = async () => {
        session ??= loadSqlite().then(createSession);
        const open = await session;
        if (request.call === "open") return open.open(bytesOf(new Uint8Array(await request.copy.arrayBuffer())));
        return request.call === "survey" ? open.survey(request.photos) : open.edits(request.photos);
      };
      const reply = (data: Reply) => worker.onmessage?.({ data } as MessageEvent<Reply>);
      work().then(
        (answer) => reply({ id: request.id, answer }),
        (error: unknown) => reply({ id: request.id, ...(error instanceof CatalogueError ? { problem: error.problem } : { error: String(error) }) }),
      );
    },
  };
  return worker;
}
