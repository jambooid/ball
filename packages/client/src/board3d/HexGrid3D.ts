import * as THREE from 'three';
import { createBoardTiles } from '@ball/engine';
import type { HexCoord } from '@ball/engine';
import { hexTo3DPosition, HEX_SIZE_3D, HEX_TILE_HEIGHT } from './HexUtils3D';

/**
 * Create a single hexagonal tile mesh
 */
export function createHexTile(hex: HexCoord, color: number = 0x16213e): THREE.Mesh {
  const shape = new THREE.Shape();
  const hexRadius = HEX_SIZE_3D * 0.95;

  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const x = hexRadius * Math.cos(angle);
    const z = hexRadius * Math.sin(angle);
    if (i === 0) {
      shape.moveTo(x, z);
    } else {
      shape.lineTo(x, z);
    }
  }
  shape.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: HEX_TILE_HEIGHT,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1
  };

  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geometry.rotateX(-Math.PI / 2);

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.8,
    metalness: 0.2
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.userData.hexCoord = hex;
  mesh.userData.isHexTile = true;

  const pos = hexTo3DPosition(hex, HEX_TILE_HEIGHT / 2);
  mesh.position.set(pos.x, pos.y, pos.z);

  return mesh;
}

/**
 * Create the entire hex grid
 */
export function createHexGrid(): { group: THREE.Group; tiles: Map<string, THREE.Mesh> } {
  const group = new THREE.Group();
  const tiles = new Map<string, THREE.Mesh>();

  const allTiles = createBoardTiles();

  for (const hex of allTiles) {
    const key = `${hex.q},${hex.r}`;
    const isEvenRow = hex.r % 2 === 0;
    const color = isEvenRow ? 0x1a2744 : 0x16213e;
    const tile = createHexTile(hex, color);
    tiles.set(key, tile);
    group.add(tile);
  }

  return { group, tiles };
}

/**
 * Create a hexagon ring shape
 */
function createHexRing(innerRadius: number, outerRadius: number): THREE.Shape {
  const shape = new THREE.Shape();

  // Outer hexagon
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const x = outerRadius * Math.cos(angle);
    const z = outerRadius * Math.sin(angle);
    if (i === 0) {
      shape.moveTo(x, z);
    } else {
      shape.lineTo(x, z);
    }
  }
  shape.closePath();

  // Inner hexagon (hole)
  const hole = new THREE.Path();
  for (let i = 5; i >= 0; i--) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const x = innerRadius * Math.cos(angle);
    const z = innerRadius * Math.sin(angle);
    if (i === 5) {
      hole.moveTo(x, z);
    } else {
      hole.lineTo(x, z);
    }
  }
  hole.closePath();
  shape.holes.push(hole);

  return shape;
}

/**
 * Create a selection highlight ring
 */
export function createSelectionHighlight(): THREE.Mesh {
  const shape = createHexRing(HEX_SIZE_3D * 0.65, HEX_SIZE_3D * 0.9);
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);

  const material = new THREE.MeshBasicMaterial({
    color: 0xffd700,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = HEX_TILE_HEIGHT + 0.01;
  mesh.visible = false;
  mesh.userData.isHighlight = true;

  return mesh;
}
