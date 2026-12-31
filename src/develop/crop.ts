// The catalogue's crop in Safelight's terms. It stores the top-left and
// bottom-right corners on the image as the camera stored it, and a turn of the
// frame about the centre between them. Safelight's crop is an upright
// rectangle on the photo as shown, once `straighten` has turned it about the
// photo's centre.

import type { CropRect } from "../safelight";

export interface StoredCrop {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Degrees. */
  angle: number;
}

/** Where a point of the stored image shows once turned clockwise. */
export function turned(x: number, y: number, rotation: number): [number, number] {
  switch (rotation) {
    case 90:
      return [1 - y, x];
    case 180:
      return [1 - x, 1 - y];
    case 270:
      return [y, 1 - x];
    default:
      return [x, y];
  }
}

/** `aspect` is the shown photo's width to its height. */
export function cropOf(stored: StoredCrop, rotation: number, aspect: number): { crop: CropRect; straighten: number } {
  const angle = (stored.angle * Math.PI) / 180;
  const corner = (storedX: number, storedY: number) => {
    const [x, y] = turned(storedX, storedY, rotation);
    const across = (x - 0.5) * aspect;
    const down = y - 0.5;
    return {
      x: (Math.cos(angle) * across + Math.sin(angle) * down) / aspect + 0.5,
      y: Math.cos(angle) * down - Math.sin(angle) * across + 0.5,
    };
  };
  const a = corner(stored.left, stored.top);
  const b = corner(stored.right, stored.bottom);
  return {
    crop: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) },
    straighten: stored.angle,
  };
}
