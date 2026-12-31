// Puts SQLite's binary beside the worker that loads it. Runs after the builds.

import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const fromRoot = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

copyFileSync(fromRoot("node_modules/@sqlite.org/sqlite-wasm/dist/sqlite3.wasm"), fromRoot("dist/sqlite3.wasm"));
