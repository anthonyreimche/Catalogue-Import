// One import from choosing what to read to the last photo written, apart from
// how it looks. It outlives the window, so closing that neither stops an
// import under way nor loses a catalogue that is open.

import manifest from "../../safelight.json";
import { cataloguesIn, copyCatalogue } from "../catalogue/copy";
import { CatalogueError, type Catalogue, type CatalogueProblem } from "../catalogue/types";
import type { AppStore, CatalogPhoto, SafelightAPI } from "../safelight";
import { sidecarSource } from "../sidecars/source";
import type { SidecarKind } from "../sidecars/types";
import { catalogueReader, type WorkerLike } from "../worker/client";
import type { PhotoRequest } from "../worker/messages";
import { runImport, type ImportHost, type ImportResult } from "./apply";
import { matchPhotos, type Match, type Pair } from "./match";
import { EVERYTHING, tally, type Kind, type OwnValues, type Picked, type Survey, type Tally } from "./plan";
import { problemReport, reportFor } from "./report";
import type { Source } from "./source";

const COLLECTIONS_EXTENSION = "com.safelight.collections";
const COLLECTIONS_COMMAND = "collections";
/** Setting: where the root folders that moved are now, by the path catalogues give. */
const MOVED_FOLDERS = "movedFolders";
const SURVEY_BATCH = 500;
const PHOTOS_SETTLE_MS = 500;

export type Work = "copying" | "reading" | "sidecars" | "surveying" | "importing";

export interface Preview {
  /** False with no folder open, or a project that isn't a folder on this computer. */
  folderOpen: boolean;
  catalogue: Catalogue;
  match: Match;
  tally: Tally;
  report: string;
}

export type Phase =
  | { name: "start" }
  /** The folder holds several catalogues. */
  | { name: "choose"; catalogues: string[] }
  | { name: "working"; work: Work; fraction: number }
  | { name: "problem"; problem: CatalogueProblem; report: string }
  /** Something failed that isn't the catalogue's doing. */
  | { name: "failed"; message: string }
  | { name: "preview"; preview: Preview }
  | { name: "done"; result: ImportResult };

export interface ImportState {
  phase: Phase;
  picked: Picked;
  own: OwnValues;
}

export interface Controller {
  store: AppStore<ImportState>;
  chooseFolder(): Promise<void>;
  openCatalogue(name: string): Promise<void>;
  /** Read the sidecars beside the open folder's photos. */
  openSidecars(kind: SidecarKind): Promise<void>;
  pick(kind: Kind, on: boolean): void;
  setOwn(own: OwnValues): void;
  /** Ask where a root folder is now. */
  locate(rootId: number): Promise<void>;
  run(): Promise<void>;
  cancel(): void;
  /** From the result back to the preview, matched anew. */
  back(): Promise<void>;
  /** Let what is open go, and choose again. */
  startOver(): void;
  /** Whether the Collections installed can be handed collections. */
  collectionsReady(): boolean;
  dispose(): void;
}

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function createController(api: SafelightAPI, spawn: () => WorkerLike): Controller {
  const reader = catalogueReader(spawn);
  const store = api.stores.create<ImportState>(() => ({ phase: { name: "start" }, picked: EVERYTHING, own: "keep" }));
  const { useCatalogStore, useProjectStore } = api.stores;

  let folder: FileSystemDirectoryHandle | null = null;
  let source: Source | null = null;
  let catalogue: Catalogue | null = null;
  let surveys = new Map<string, Survey>();
  let unknown = new Map<string, number>();
  let running: AbortController | null = null;
  let settle: ReturnType<typeof setTimeout> | undefined;

  const show = (phase: Phase) => store.setState({ phase });
  const progress = (work: Work, signal: AbortSignal) => (fraction: number) => {
    if (!signal.aborted) show({ name: "working", work, fraction });
  };
  const isEdited = (photoId: string) => api.catalog.editedAt(photoId) !== undefined;

  const collectionsReady = () =>
    api.commands
      .list()
      .some((c) => c.name === COLLECTIONS_COMMAND && c.extensionId === COLLECTIONS_EXTENSION && c.subcommands.some((s) => s.name === "add"));

  /** Runs one piece of work, `cancel` and any newer one ending it. */
  async function work(run: (signal: AbortSignal) => Promise<Phase>): Promise<void> {
    running?.abort();
    const own = new AbortController();
    running = own;
    try {
      const phase = await run(own.signal);
      if (running === own) show(phase);
    } catch (error) {
      if (running !== own) return;
      if (isAbort(error)) show({ name: "start" });
      else if (error instanceof CatalogueError) {
        show({ name: "problem", problem: error.problem, report: problemReport(error.problem, manifest.version) });
      } else {
        console.error("[catalogue-import]", error);
        show({ name: "failed", message: messageOf(error) });
      }
    } finally {
      if (running === own) running = null;
    }
  }

  const requestFor = ({ listed, photo }: Pair): PhotoRequest => ({
    id: listed.id,
    raw: api.library.isRawName(photo.filename),
    orientation: listed.orientation,
    exifOrientation: photo.exif.orientation,
    rotation: photo.rotation,
    aspect: photo.width > 0 && photo.height > 0 ? photo.width / photo.height : 0,
  });
  /** A photo's survey holds while the photo is turned and shaped as it was. */
  const surveyKey = ({ id, rotation, aspect }: PhotoRequest) => `${id} ${rotation} ${aspect}`;

  async function survey(reading: Source, pairs: readonly Pair[], signal: AbortSignal): Promise<Map<number, Survey>> {
    const requests = pairs.map(requestFor);
    const missing = requests.filter((request) => !surveys.has(surveyKey(request)));
    for (let from = 0; from < missing.length; from += SURVEY_BATCH) {
      progress("surveying", signal)(from / missing.length);
      const batch = missing.slice(from, from + SURVEY_BATCH);
      const answer = await reading.survey(batch);
      signal.throwIfAborted();
      const found = new Map(answer.surveys.map((s) => [s.id, s]));
      for (const request of batch) {
        surveys.set(surveyKey(request), found.get(request.id) ?? { id: request.id, edited: false, features: [], unreadable: false });
      }
      for (const [name, photos] of answer.unknown) unknown.set(name, (unknown.get(name) ?? 0) + photos);
    }
    return new Map(requests.map((request) => [request.id, surveys.get(surveyKey(request))!]));
  }

  const movedFolders = () => api.settings.get<Record<string, string>>(MOVED_FOLDERS, {});

  function projectPath(): string | null {
    const { root } = useProjectStore.getState();
    return root ? api.project.pathOf(root) : null;
  }

  async function preview(open: Catalogue, opened: Source, signal: AbortSignal): Promise<Phase> {
    const moved = movedFolders();
    const places = new Map(open.roots.flatMap(({ id, path }) => (moved[path] === undefined ? [] : [[id, moved[path]] as const])));
    const path = projectPath();
    const match = matchPhotos(open, path ?? "", path === null ? [] : useCatalogStore.getState().photos, places);
    const found = tally(match.pairs, await survey(opened, match.pairs, signal), open.collections, isEdited);
    return {
      name: "preview",
      preview: { folderOpen: path !== null, catalogue: open, match, tally: found, report: reportFor({ catalogue: open, match, tally: found, unknown, extensionVersion: manifest.version }) },
    };
  }

  /** Reads `from` and shows what it brings. */
  async function look(from: Source, signal: AbortSignal): Promise<Phase> {
    surveys = new Map();
    unknown = new Map();
    const onProgress = progress(from.work, signal);
    onProgress(0);
    const open = await from.load(signal, onProgress);
    signal.throwIfAborted();
    source = from;
    catalogue = open;
    return preview(open, from, signal);
  }

  const previewAgain = async () => {
    const open = catalogue;
    const from = source;
    if (!open || !from) return;
    await work((signal) => (open.source === "catalogue" ? preview(open, from, signal) : look(from, signal)));
  };

  function letGo(): void {
    source = null;
    catalogue = null;
    store.setState({ own: "keep" });
  }

  const project = () => {
    const root = projectPath();
    return root === null ? null : { root, photos: useCatalogStore.getState().photos };
  };

  async function openCatalogue(name: string): Promise<void> {
    const dir = folder;
    if (!dir) return;
    letGo();
    await work((signal) =>
      look(
        {
          work: "copying",
          async load(_signal, onProgress) {
            const copy = await copyCatalogue(dir, name, api.files.readRange, { signal, onProgress });
            signal.throwIfAborted();
            progress("reading", signal)(0);
            const wasm = new URL(api.assetUrl("dist/sqlite3.wasm"), location.href).href;
            return reader.call("open", { copy, wasm });
          },
          survey: (photos) => reader.call("survey", { photos }),
          edits: (photos) => reader.call("edits", { photos }),
        },
        signal,
      ),
    );
  }

  async function openSidecars(kind: SidecarKind): Promise<void> {
    letGo();
    await work((signal) => look(sidecarSource(kind, project), signal));
  }

  let indexed: { photos: readonly CatalogPhoto[]; byId: ReadonlyMap<string, CatalogPhoto> } | null = null;
  function photosById(): ReadonlyMap<string, CatalogPhoto> {
    const { photos } = useCatalogStore.getState();
    if (indexed?.photos !== photos) indexed = { photos, byId: new Map(photos.map((photo) => [photo.id, photo])) };
    return indexed.byId;
  }

  const isFromSidecars = () => catalogue !== null && catalogue.source !== "catalogue";
  const importName = () => (isFromSidecars() ? api.i18n.t("import from sidecars") : api.i18n.t("import from a catalogue"));

  const host: ImportHost = {
    photo: (id) => photosById().get(id),
    isEdited,
    defaults: () => api.develop.normalizeParams({}),
    beforeBatch: (ids) => api.catalog.beforeBatch(importName(), ids),
    setFields: (fields) => api.catalog.groupUndo(importName(), () => useCatalogStore.getState().restorePhotoFields(fields)),
    applyEdits: (patches) => api.catalog.applyParamPatches(patches, isFromSidecars() ? "Sidecar import" : "Catalogue import"),
    async addToCollection(name, photos) {
      const say = () => {};
      await api.commands.run(COLLECTIONS_COMMAND, {
        words: ["add", name],
        photos,
        print: say,
        info: say,
        warn: say,
        progress: () => ({ update: say, done: say }),
      });
    },
    edits: async (batch) => new Map(await source?.edits(batch.map(requestFor))),
  };

  // Photos arrive while a folder is being scanned, and another folder may be
  // opened with the preview up: count again once they stop coming.
  const stopWatching = useCatalogStore.subscribe((state, previous) => {
    if (state.photos.length === previous.photos.length || store.getState().phase.name !== "preview") return;
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (store.getState().phase.name === "preview") void previewAgain();
    }, PHOTOS_SETTLE_MS);
  });

  return {
    store,
    openCatalogue,
    openSidecars,
    collectionsReady,
    async chooseFolder() {
      const picked = await api.project.pickDirectory("catalogue-import");
      if (!picked) return;
      folder = picked;
      let only: string | undefined;
      await work(async () => {
        const catalogues = await cataloguesIn(picked);
        if (catalogues.length === 0) throw new CatalogueError({ code: "no-catalogue" });
        if (catalogues.length > 1) return { name: "choose", catalogues };
        [only] = catalogues;
        return { name: "working", work: "copying", fraction: 0 };
      });
      if (only !== undefined) await openCatalogue(only);
    },
    pick: (kind, on) => store.setState(({ picked }) => ({ picked: { ...picked, [kind]: on } })),
    setOwn: (own) => store.setState({ own }),
    async locate(rootId) {
      const root = catalogue?.roots.find(({ id }) => id === rootId);
      if (!root) return;
      const picked = await api.project.pickDirectory("catalogue-import-root");
      const path = picked && api.project.pathOf(picked);
      if (!path) return;
      api.settings.set(MOVED_FOLDERS, { ...movedFolders(), [root.path]: path });
      await previewAgain();
    },
    async run() {
      const { phase, picked, own } = store.getState();
      if (phase.name !== "preview") return;
      const { match, tally: found } = phase.preview;
      await work(async (signal) => {
        const onProgress = progress("importing", signal);
        onProgress(0);
        const job = { pairs: match.pairs, collections: found.collections, picked: { ...picked, collections: picked.collections && collectionsReady() }, own };
        const result = await runImport(host, job, signal, onProgress);
        // Taking the place of someone's own work is asked for each time.
        store.setState({ own: "keep" });
        return { name: "done", result };
      });
    },
    cancel: () => running?.abort(),
    back: previewAgain,
    startOver() {
      running?.abort();
      running = null;
      letGo();
      show({ name: "start" });
    },
    dispose() {
      stopWatching();
      clearTimeout(settle);
      running?.abort();
      running = null;
      reader.close();
    },
  };
}
