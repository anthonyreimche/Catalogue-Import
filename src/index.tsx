// Catalogue Import, a Safelight extension (GPL-3.0-or-later).
//
// The entry point: Safelight imports dist/index.js and calls activate() once
// with the API, scoped to this extension.

import { createController, type Controller } from "./import/controller";
import { initRuntime, React } from "./rt";
import type { SafelightAPI } from "./safelight";
import { makeImportWindow } from "./ui/ImportWindow";
import type { WorkerLike } from "./worker/client";

const EXTENSION_ID = "catalogue-import";
export const WINDOW_ID = `${EXTENSION_ID}.window`;

/** After the Library's own buttons and Library Groups' menu (95). */
const BUTTON_ORDER = 110;

let controller: Controller | null = null;

export function activate(host: SafelightAPI, spawn: () => WorkerLike = () => new Worker(host.assetUrl("dist/catalogue-worker.js"), { type: "module" })): void {
  initRuntime(host);
  controller = createController(host, spawn);
  host.registerWindow({ id: WINDOW_ID, title: "Import a catalogue", component: makeImportWindow(controller) });
  host.registerSlot({
    id: `${EXTENSION_ID}.button`,
    slot: "library-toolbar",
    order: BUTTON_ORDER,
    component: function ImportButton() {
      const t = host.i18n.useT();
      return (
        <host.ui.ToolbarButton
          title={t("Bring ratings, keywords, collections and edits across from a Lightroom catalogue (.lrcat) or from sidecars")}
          onClick={() => host.windows.toggle(WINDOW_ID)}
        >
          {t("Import catalogue…")}
        </host.ui.ToolbarButton>
      );
    },
  });
}

export function deactivate(): void {
  controller?.dispose();
  controller = null;
}
