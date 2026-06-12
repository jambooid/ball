import type { HexCoord } from '@ball/engine';
import { isHexOnBoard, BOARD_COLS, BOARD_ROWS } from '@ball/engine';

export const HEX_SIZE = 40;

export function hexToPixel(hex: HexCoord): { x: number; y: number } {
  const x = HEX_SIZE * (3 / 2 * hex.q);
  const y = HEX_SIZE * (Math.sqrt(3) / 2 * hex.q + Math.sqrt(3) * hex.r);
  return { x, y };
}

export function pixelToHex(x: number, y: number): HexCoord {
  const q = (2 / 3 * x) / HEX_SIZE;
  const r = (-1 / 3 * x + Math.sqrt(3) / 3 * y) / HEX_SIZE;
  return hexRound({ q, r });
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

export function getHexCorners(center: { x: number; y: number }): { x: number; y: number }[] {
  const corners: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i);
    corners.push({
      x: center.x + HEX_SIZE * Math.cos(angle),
      y: center.y + HEX_SIZE * Math.sin(angle),
    });
  }
  return corners;
}
