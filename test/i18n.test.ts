// Every locale file translates every key the extension shows: each t("…") in
// the source, the word lists, and what core translates from the same files,
// the name and the window's title.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as words from "../src/ui/words";

type Message = string | Record<string, string>;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALES = join(ROOT, "locales");
const manifest = JSON.parse(readFileSync(join(ROOT, "safelight.json"), "utf8")) as { name: string; languages: { available: string[] } };
const locale = (code: string): Record<string, Message> => JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const formsOf = (message: Message) => (typeof message === "string" ? [message] : Object.values(message));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const sources = readdirSync(join(ROOT, "src"), { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".d.ts"));
const literals = sources.flatMap((file) => {
  const source = readFileSync(join(ROOT, "src", file), "utf8");
  return [...source.matchAll(/(?:\bt\(\s*|\btitle: )("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1]) as string);
});
const KEYS = [...new Set([manifest.name, ...literals, ...Object.values(words).flatMap((list) => Object.values(list))])].sort();

describe("Catalogue Import in other languages", () => {
  it("ships the languages it declares", () => {
    const files = readdirSync(LOCALES).map((file) => file.replace(/\.json$/, ""));
    expect(files.sort()).toEqual([...manifest.languages.available].sort());
  });

  it.each(["fr", "de", "zh-Hans", "zh-Hant"])("translates exactly the keys it shows into %s, placeholders kept", (code) => {
    const table = locale(code);
    expect(Object.keys(table).sort()).toEqual(KEYS);
    for (const [key, message] of Object.entries(table)) {
      for (const form of formsOf(message)) expect(placeholders(form), `${code} ${key}`).toEqual(placeholders(key));
      if (typeof message !== "string") expect(Object.keys(message).sort(), `${code} ${key}`).toEqual([...new Intl.PluralRules(code).resolvedOptions().pluralCategories].sort());
    }
  });

  it("gives English its singular forms, and nothing else", () => {
    for (const [key, message] of Object.entries(locale("en"))) {
      expect(KEYS).toContain(key);
      expect(message).toMatchObject({ one: expect.any(String), other: key });
    }
  });

  it("names no other program but as the kind of file it reads", () => {
    const FILES = ["Lightroom catalogue (.lrcat)", "Capture One settings (.cos)", "darktable sidecars (.xmp)", "darktable sidecar (.xmp)"];
    for (const key of KEYS) expect(FILES.reduce((text, file) => text.replaceAll(file, ""), key), key).not.toMatch(/lightroom|adobe|darktable|capture one/i);
  });
});
