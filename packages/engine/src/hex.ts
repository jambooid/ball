import type { HexCoord } from './types';

export const BOARD_COLS = 7;
export const BOARD_ROWS = 8;

/** Returns the 6 neighboring hex coordinates for a given hex (odd-r offset, pointy-top) */
export function hexNeighbors(hex: HexCoord): HexCoord[] {
  const isEvenRow = hex.r % 2 === 0;
  const offsets: [number, number][] = isEvenRow
    ? [[+1, 0], [0, -1], [-1, -1], [-1, 0], [-1, +1], [0, +1]]
    : [[+1, 0], [+1, -1], [0, -1], [-1, 0], [0, +1], [+1, +1]];
  return offsets.map(([dq, dr]) => ({ q: hex.q + dq, r: hex.r + dr }));
}

/** Convert offset (odd-r) to cube coordinates */
function offsetToCube(hex: HexCoord): [number, number, number] {
  const x = hex.q - (hex.r - (hex.r & 1)) / 2;
  const z = hex.r;
  const y = -x - z;
  return [x, y, z];
}

/** Distance between two hexes in offset coordinates (odd-q) */
export function hexDistance(a: HexCoord, b: HexCoord): number {
  const [ax, ay, az] = offsetToCube(a);
  const [bx, by, bz] = offsetToCube(b);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz));
}

/** Check if a hex coordinate is within the 7x7 board */
export function isHexOnBoard(hex: HexCoord): boolean {
  return hex.q >= 0 && hex.q < BOARD_COLS && hex.r >= 0 && hex.r < BOARD_ROWS;
}

/** Generate all hex tiles on the 7x7 board */
export function createBoardTiles(): HexCoord[] {
  const tiles: HexCoord[] = [];
  for (let q = 0; q < BOARD_COLS; q++) {
    for (let r = 0; r < BOARD_ROWS; r++) {
      tiles.push({ q, r });
    }
  }
  return tiles;
}

/** Stable string key for a hex (useful for Map/Set) */
export function hexKey(hex: HexCoord): string {
  return `${hex.q},${hex.r}`;
}

/** Equality check for hex coordinates */
export function hexEquals(a: HexCoord, b: HexCoord): boolean {
  return a.q === b.q && a.r === b.r;
}

/** Get hexes within a given range */
export function hexesInRange(center: HexCoord, range: number): HexCoord[] {
  const results: HexCoord[] = [];
  for (let dq = -range; dq <= range; dq++) {
    for (
      let dr = Math.max(-range, -dq - range);
      dr <= Math.min(range, -dq + range);
      dr++
    ) {
      const h: HexCoord = { q: center.q + dq, r: center.r + dr };
      if (isHexOnBoard(h) && hexDistance(center, h) <= range) {
        results.push(h);
      }
    }
  }
  return results;
}

/** Returns hexes belonging to a player's side of the board */
export function getPlayerSideHexes(playerIndex: 0 | 1): HexCoord[] {
  const tiles: HexCoord[] = [];
  const rowStart = playerIndex === 0 ? 0 : 4;
  const rowEnd = playerIndex === 0 ? 3 : 7;
  for (let q = 0; q < BOARD_COLS; q++) {
    for (let r = rowStart; r <= rowEnd; r++) {
      tiles.push({ q, r });
    }
  }
  return tiles;
}
