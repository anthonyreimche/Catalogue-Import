// For the Lightroom Preset Importer's mapping: one for presets and catalogues
// alike. Its source carries its own copy of Safelight's API types.

import type { DevelopParams } from "../../../src/safelight";
import type { ParsedSettings } from "../parsers/lrtemplate-parser";

export function mapLightroomToDevelopParams(preset: ParsedSettings): Promise<{ name: string; params: Partial<DevelopParams> } | null>;
