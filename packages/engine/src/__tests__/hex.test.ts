import { describe, it, expect } from 'vitest';
import { hexNeighbors, hexDistance, isHexOnBoard, createBoardTiles, BOARD_COLS, BOARD_ROWS, hexKey, hexEquals } from '../hex';
import type { HexCoord } from '../types';

describe('hexNeighbors', () => {
  it('returns 6 neighbors for a hex not on the edge', () => {
    const n = hexNeighbors({ q: 3, r: 3 });
    expect(n.length).toBe(6);
  });

  it('odd row uses correct offsets (r=3, odd)', () => {
    // odd-r offsets for odd rows: [+1,0], [+1,-1], [0,-1], [-1,0], [0,+1], [+1,+1]
    const n = hexNeighbors({ q: 2, r: 3 });
    expect(n).toContainEqual({ q: 3, r: 3 }); // E
    expect(n).toContainEqual({ q: 3, r: 2 }); // NE
    expect(n).toContainEqual({ q: 2, r: 2 }); // NW
    expect(n).toContainEqual({ q: 1, r: 3 }); // W
    expect(n).toContainEqual({ q: 2, r: 4 }); // SW
    expect(n).toContainEqual({ q: 3, r: 4 }); // SE
  });

  it('even row uses correct offsets (r=2, even)', () => {
    // odd-r offsets for even rows: [+1,0], [0,-1], [-1,-1], [-1,0], [-1,+1], [0,+1]
    const n = hexNeighbors({ q: 3, r: 2 });
    expect(n).toContainEqual({ q: 4, r: 2 }); // E
    expect(n).toContainEqual({ q: 3, r: 1 }); // NE
    expect(n).toContainEqual({ q: 2, r: 1 }); // NW
    expect(n).toContainEqual({ q: 2, r: 2 }); // W
    expect(n).toContainEqual({ q: 2, r: 3 }); // SW
    expect(n).toContainEqual({ q: 3, r: 3 }); // SE
  });
});

describe('hexDistance', () => {
  it('returns 0 for same hex', () => {
    expect(hexDistance({ q: 2, r: 3 }, { q: 2, r: 3 })).toBe(0);
  });

  it('returns 1 for adjacent hex', () => {
    const n = hexNeighbors({ q: 3, r: 3 });
    expect(hexDistance({ q: 3, r: 3 }, n[0])).toBe(1);
  });

  it('returns correct distance for non-adjacent hex', () => {
    expect(hexDistance({ q: 0, r: 0 }, { q: 4, r: 0 })).toBe(4);
  });
});

describe('isHexOnBoard', () => {
  it('returns true for valid hex', () => {
    expect(isHexOnBoard({ q: 0, r: 0 })).toBe(true);
    expect(isHexOnBoard({ q: 6, r: 6 })).toBe(true);
    expect(isHexOnBoard({ q: 3, r: 3 })).toBe(true);
  });

  it('returns false for out of bounds', () => {
    expect(isHexOnBoard({ q: -1, r: 0 })).toBe(false);
    expect(isHexOnBoard({ q: 7, r: 0 })).toBe(false);
    expect(isHexOnBoard({ q: 0, r: 8 })).toBe(false);
    expect(isHexOnBoard({ q: 0, r: -1 })).toBe(false);
  });
});

describe('createBoardTiles', () => {
  it('creates exactly BOARD_COLS * BOARD_ROWS tiles', () => {
    const tiles = createBoardTiles();
    expect(tiles.length).toBe(BOARD_COLS * BOARD_ROWS);
  });

  it('all tiles are within board bounds', () => {
    const tiles = createBoardTiles();
    tiles.forEach(t => expect(isHexOnBoard(t)).toBe(true));
  });
});

describe('hexKey and hexEquals', () => {
  it('hexKey creates a stable string key', () => {
    expect(hexKey({ q: 3, r: 5 })).toBe('3,5');
  });

  it('hexEquals returns true for equal coords', () => {
    expect(hexEquals({ q: 1, r: 2 }, { q: 1, r: 2 })).toBe(true);
  });

  it('hexEquals returns false for different coords', () => {
    expect(hexEquals({ q: 1, r: 2 }, { q: 1, r: 3 })).toBe(false);
  });
});
