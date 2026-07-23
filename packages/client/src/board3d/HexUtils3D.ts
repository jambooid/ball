import type { HexCoord } from '@ball/engine';
import { BOARD_COLS, BOARD_ROWS } from '@ball/engine';

/** Size of each hexagon in 3D world units */
export const HEX_SIZE_3D = 0.45;

/** Height of the hex tile */
export const HEX_TILE_HEIGHT = 0.15;

/** Board offset calculations to center the grid */
const BOARD_OFFSET_X = -((BOARD_COLS - 1) * HEX_SIZE_3D * Math.sqrt(3)) / 2;
const BOARD_OFFSET_Z = -((BOARD_ROWS - 1) * HEX_SIZE_3D * 1.5) / 2;

/**
 * Convert hex (odd-q offset) to 3D world position
 */
export function hexTo3DPosition(hex: HexCoord, y: number = 0): { x: number; y: number; z: number } {
  const parity = hex.r & 1;
  const x = HEX_SIZE_3D * Math.sqrt(3) * (hex.q + 0.5 * parity) + BOARD_OFFSET_X;
  const z = HEX_SIZE_3D * 1.5 * hex.r + BOARD_OFFSET_Z;
  return { x, y, z };
}

/**
 * Get the 6 corner vertices of a hexagon in XZ plane
 */
export function getHexCorners3D(centerX: number, centerZ: number, size: number): Array<{ x: number; z: number }> {
  const corners: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    corners.push({
      x: centerX + size * Math.cos(angle),
      z: centerZ + size * Math.sin(angle)
    });
  }
  return corners;
}

/**
 * Create hexagon geometry vertices
 */
export function createHexagonGeometry(size: number): Float32Array {
  const vertices: number[] = [];
  // Center vertex
  vertices.push(0, 0, 0);
  // 6 corners
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    vertices.push(size * Math.cos(angle), 0, size * Math.sin(angle));
  }
  // Close the hex by repeating first corner
  const angle0 = -Math.PI / 6;
  vertices.push(size * Math.cos(angle0), 0, size * Math.sin(angle0));
  return new Float32Array(vertices);
}

/**
 * Race colors for unit models
 */
export const RACE_COLORS: Record<string, number> = {
  Human: 0x3498db,
  Elf: 0x27ae60,
  Undead: 0x8e44ad,
  Orc: 0xe74c3c,
  Beast: 0xe67e22
};

/**
 * Team colors
 */
export const TEAM_COLORS = {
  human: 0x3498db,
  opponent: 0xe74c3c
};
