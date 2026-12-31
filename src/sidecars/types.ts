import type { Developed, DevelopedPhoto } from "../develop/settings";
import type { ColorLabel, FlagStatus } from "../safelight";

export const SIDECAR_KINDS = ["darktable", "captureOne"] as const;
export type SidecarKind = (typeof SIDECAR_KINDS)[number];

/** One photo's sidecar. */
export interface Sidecar {
  /** The version of the format, digits only, "" if unsaid. */
  version: string;
  rating: number;
  flag: FlagStatus;
  label: ColorLabel;
  /** A colour label Safelight doesn't have. */
  otherLabel: boolean;
  /** Labels after the first, of which Safelight holds one. */
  moreLabels: number;
  keywords: string[];
  /** Versions of the photo after the first that the same file holds. */
  variants: number;
  develop(photo: DevelopedPhoto): Promise<Developed>;
}
