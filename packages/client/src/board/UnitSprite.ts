import { getUnitDefinition } from '@ball/engine';
import type { Race, Class } from '@ball/engine';

export const SPRITE_SIZE = 16;
const SCALE = 3; // render at 48x48 for crisp pixels on board

// ── Race Color Palettes ──────────────────────────────
interface Palette {
  body: string;
  dark: string;
  light: string;
  skin: string;
  eye: string;
}

const RACE_PALETTES: Record<Race, Palette> = {
  Human:   { body: '#3498db', dark: '#1a5276', light: '#85c1e9', skin: '#fad7a0', eye: '#fff' },
  Elf:     { body: '#27ae60', dark: '#145a32', light: '#82e0aa', skin: '#d5f5e3', eye: '#fff' },
  Undead:  { body: '#7d3c98', dark: '#4a235a', light: '#bb8fce', skin: '#abb2b9', eye: '#e74c3c' },
  Orc:     { body: '#c0392b', dark: '#78281f', light: '#e6b0aa', skin: '#7dcea0', eye: '#f1c40f' },
  Beast:   { body: '#d35400', dark: '#7e2e00', light: '#f0b27a', skin: '#d4ac6e', eye: '#f1c40f' },
};

// ── Class Pixel Overlays ─────────────────────────────
// Each class draws distinctive features on top of the base body

function drawBody(ctx: CanvasRenderingContext2D, p: Palette) {
  // Torso
  ctx.fillStyle = p.body;
  ctx.fillRect(5, 5, 6, 7);
  // Shoulders
  ctx.fillStyle = p.light;
  ctx.fillRect(4, 5, 8, 2);
  // Legs
  ctx.fillStyle = p.dark;
  ctx.fillRect(6, 12, 2, 4);
  ctx.fillRect(9, 12, 2, 4);
  // Head
  ctx.fillStyle = p.skin;
  ctx.fillRect(6, 1, 4, 4);
  // Eyes
  ctx.fillStyle = p.eye;
  ctx.fillRect(7, 2, 1, 1);
  ctx.fillRect(9, 2, 1, 1);
  // Feet
  ctx.fillStyle = p.dark;
  ctx.fillRect(6, 15, 2, 1);
  ctx.fillRect(9, 15, 2, 1);
}

function drawShield(ctx: CanvasRenderingContext2D, p: Palette) {
  // Large shield in front
  ctx.fillStyle = '#7f8c8d';
  ctx.fillRect(3, 6, 4, 7);
  ctx.fillStyle = '#bdc3c7';
  ctx.fillRect(4, 7, 2, 5);
  ctx.fillStyle = '#f1c40f';
  ctx.fillRect(4, 8, 2, 1);
  ctx.fillRect(5, 7, 1, 3);
}

function drawSword(ctx: CanvasRenderingContext2D, p: Palette) {
  // Sword held right
  ctx.fillStyle = '#bdc3c7';
  ctx.fillRect(13, 2, 2, 9);
  ctx.fillStyle = '#f1c40f';
  ctx.fillRect(12, 4, 1, 3);
  ctx.fillStyle = '#8b4513';
  ctx.fillRect(12, 1, 3, 2);
}

function drawDaggers(ctx: CanvasRenderingContext2D, p: Palette) {
  // Dual daggers
  ctx.fillStyle = '#bdc3c7';
  ctx.fillRect(2, 7, 2, 5);
  ctx.fillRect(13, 7, 2, 5);
  ctx.fillStyle = '#8b4513';
  ctx.fillRect(2, 6, 2, 1);
  ctx.fillRect(13, 6, 2, 1);
  // Hood
  ctx.fillStyle = p.dark;
  ctx.fillRect(5, 0, 6, 2);
  ctx.fillRect(4, 1, 8, 1);
}

function drawStaff(ctx: CanvasRenderingContext2D, p: Palette) {
  // Staff on left
  ctx.fillStyle = '#8b4513';
  ctx.fillRect(1, 0, 2, 14);
  ctx.fillStyle = '#3498db';
  ctx.fillRect(0, 0, 4, 3);
  ctx.fillRect(1, -1, 2, 1);
  ctx.fillStyle = '#85c1e9';
  ctx.fillRect(1, 0, 2, 1);
  // Robe bottom
  ctx.fillStyle = p.light;
  ctx.fillRect(5, 12, 6, 4);
}

function drawHealerEmblem(ctx: CanvasRenderingContext2D, p: Palette) {
  // Cross emblem on chest
  ctx.fillStyle = '#e74c3c';
  ctx.fillRect(7, 6, 2, 5);
  ctx.fillRect(6, 8, 4, 1);
  // Robe
  ctx.fillStyle = p.light;
  ctx.fillRect(5, 12, 6, 4);
  // Gentle glow hands
  ctx.fillStyle = '#f5b7b1';
  ctx.fillRect(3, 9, 2, 2);
  ctx.fillRect(12, 9, 2, 2);
}

function drawBow(ctx: CanvasRenderingContext2D, p: Palette) {
  // Bow on left
  ctx.fillStyle = '#8b4513';
  ctx.fillRect(1, 3, 2, 10);
  ctx.fillStyle = '#d4ac6e';
  ctx.fillRect(1, 3, 1, 10);
  // Bowstring
  ctx.fillStyle = '#ecf0f1';
  ctx.fillRect(3, 3, 1, 10);
  // Arrow
  ctx.fillStyle = '#bdc3c7';
  ctx.fillRect(2, 7, 8, 1);
  ctx.fillStyle = '#e74c3c';
  ctx.fillRect(9, 7, 2, 1);
  // Quiver on back
  ctx.fillStyle = '#8b4513';
  ctx.fillRect(12, 2, 2, 5);
}

// ── Class drawing functions map ──────────────────────
const CLASS_DRAWERS: Record<Class, (ctx: CanvasRenderingContext2D, p: Palette) => void> = {
  Warrior:  drawSword,
  Tank:     drawShield,
  Assassin: drawDaggers,
  Mage:     drawStaff,
  Healer:   drawHealerEmblem,
  Archer:   drawBow,
};

// ── Cache ─────────────────────────────────────────────
const spriteCache = new Map<string, HTMLCanvasElement>();

/**
 * Generate a pixel-art sprite canvas for a given unit definition.
 * The canvas is SPRITE_SIZE×SPRITE_SIZE pixels, meant to be rendered
 * with imageSmoothingEnabled=false for crisp pixel scaling.
 */
export function generateUnitSprite(definitionId: string): HTMLCanvasElement {
  const cached = spriteCache.get(definitionId);
  if (cached) return cached;

  const def = getUnitDefinition(definitionId);
  const palette = def ? RACE_PALETTES[def.race] : RACE_PALETTES.Human;
  const cls = def?.class ?? 'Warrior';

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d')!;

  // Transparent background
  ctx.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  // Draw base body
  drawBody(ctx, palette);

  // Draw class-specific features
  const drawer = CLASS_DRAWERS[cls];
  if (drawer) drawer(ctx, palette);

  spriteCache.set(definitionId, canvas);
  return canvas;
}

/**
 * Clear the sprite cache (e.g., on hot-reload).
 */
export function clearSpriteCache() {
  spriteCache.clear();
}
