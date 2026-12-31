import { mergeConfig, type Plugin } from "vite";
import base from "./vite.config.ts";

/** SQLite's module finds its own files beside itself, and Vite would inline
 *  them: the binary the worker is handed, and a second worker for a file
 *  system this never uses. Neither belongs in the bundle. */
const withoutOwnFiles: Plugin = {
  name: "sqlite-without-own-files",
  enforce: "pre",
  transform(code, id) {
    if (!id.includes("sqlite-wasm")) return;
    const without = code.replaceAll(/new URL\("sqlite3[^"]*", import\.meta\.url\)/g, 'new URL("about:blank")').replaceAll("import.meta.url", '"about:blank"');
    return { code: without, map: null };
  },
};

// The catalogue worker, dist/catalogue-worker.js: a second build, since a
// worker is started from a URL of its own and can't share a chunk with the
// main bundle. It runs after the main build, into the same folder.
export default mergeConfig(base, {
  plugins: [withoutOwnFiles],
  build: {
    lib: { entry: "src/worker/worker.ts", fileName: "catalogue-worker" },
    emptyOutDir: false,
    // Mostly SQLite, whose map would be four times the size of the worker.
    sourcemap: false,
  },
});
