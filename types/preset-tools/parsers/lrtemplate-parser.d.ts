// For the Lightroom Preset Importer's parser (its repo is
// 3rd-Party-Preset-Tools), bundled from source at the commit package.json
// pins, which ships no declarations.

export interface ParsedSettings {
  name: string;
  /** Straight from the file: numbers, text, booleans and lists of points. */
  settings: Record<string, unknown>;
}
export function parseLrTemplatePreset(file: File): Promise<ParsedSettings | null>;
