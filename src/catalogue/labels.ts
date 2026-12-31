import type { ColorLabel } from "../safelight";

// A catalogue keeps a photo's label as the label's name, which is the colour's
// word in the language it was set in, or whatever the person renamed it to.
const COLOUR_WORDS: Readonly<Record<Exclude<ColorLabel, "none">, readonly string[]>> = {
  red: ["red", "rouge", "rot", "红色", "紅色"],
  yellow: ["yellow", "jaune", "gelb", "黄色", "黃色"],
  green: ["green", "vert", "grün", "绿色", "綠色"],
  blue: ["blue", "bleu", "blau", "蓝色", "藍色"],
  purple: ["purple", "violet", "lila", "violett", "紫色"],
};

const BY_WORD = new Map(
  Object.entries(COLOUR_WORDS).flatMap(([label, words]) => words.map((word) => [word, label as ColorLabel] as const)),
);

/** The label called `name`, or null for one named after no colour. */
export function labelNamed(name: string): ColorLabel | null {
  const word = name.normalize("NFC").trim().toLowerCase();
  return word === "" ? "none" : (BY_WORD.get(word) ?? null);
}
