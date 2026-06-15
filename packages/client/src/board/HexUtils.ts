import type { HexCoord } from '@ball/engine';
import { isHexOnBoard, BOARD_COLS, BOARD_ROWS } from '@ball/engine';

export const HEX_SIZE = 40;

/** Board pixel offset to center the hex field on the 560×560 canvas */
export const BOARD_OFFSET_X = 55;
export const BOARD_OFFSET_Y = 100;

/**
 * Convert hex coordinates (odd-q offset) to raw pixel position.
 * Uses pointy-top hexagon layout.
 */
export function hexToPixel(hex: HexCoord): { x: number; y: number } {
  const parity = hex.r & 1;
  const x = HEX_SIZE * Math.sqrt(3) * (hex.q + 0.5 * parity);
  const y = HEX_SIZE * (3 / 2) * hex.r;
  return { x, y };
}

/** Convert hex to board pixel position (offsets applied for canvas rendering). */
export function hexToBoardPixel(hex: HexCoord): { x: number; y: number } {
  const { x, y } = hexToPixel(hex);
  return { x: x + BOARD_OFFSET_X, y: y + BOARD_OFFSET_Y };
}

/**
 * Convert canvas click coordinates back to hex coordinates (odd-q offset).
 *
 * Forward (hexToPixel):  x = HEX_SIZE * √3 * (q + 0.5*(r&1)),  y = HEX_SIZE * 3/2 * r
 * Inverse: compute r first (y independent of parity), then correct q for odd-row shift.
 */
export function pixelToHex(boardX: number, boardY: number): HexCoord {
  const x = boardX - BOARD_OFFSET_X;
  const y = boardY - BOARD_OFFSET_Y;

  // y → r is parity-independent
  const rFrac = (2 / 3) * y / HEX_SIZE;
  const r = Math.round(rFrac);

  // x → q: undo the odd-q horizontal shift for odd-numbered rows
  const parity = r & 1;
  const qFrac = x / (HEX_SIZE * Math.sqrt(3)) - 0.5 * parity;

  // Use hexRound for boundary snapping, then clamp to board
  const result = hexRound({ q: qFrac, r: rFrac });
  return {
    q: Math.max(0, Math.min(BOARD_COLS - 1, result.q)),
    r: Math.max(0, Math.min(BOARD_ROWS - 1, result.r)),
  };
}

function hexRound(hex: HexCoord): HexCoord {
  let q = Math.round(hex.q);
  let r = Math.round(hex.r);
  const sq = hex.q - q;
  const sr = hex.r - r;
  if (Math.abs(sq) >= Math.abs(sr)) {
    q = Math.round(hex.q);
    r = Math.round(hex.r + sq / 2);
  } else {
    q = Math.round(hex.q + sr / 2);
    r = Math.round(hex.r);
  }
  q = Math.max(0, Math.min(BOARD_COLS - 1, q));
  r = Math.max(0, Math.min(BOARD_ROWS - 1, r));
  return { q, r };
}

/**
 * Get the 6 corner vertices of a pointy-top hexagon at the given center.
 * The first vertex is at the top (north).
 */
export function getHexCorners(center: { x: number; y: number }): { x: number; y: number }[] {
  const corners: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 90);
    corners.push({
      x: center.x + HEX_SIZE * Math.cos(angle),
      y: center.y + HEX_SIZE * Math.sin(angle),
    });
  }
  return corners;
}
