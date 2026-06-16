import { getUnitDefinition } from '@ball/engine';
import type { Race, Class } from '@ball/engine';

export const SPRITE_SIZE = 64;

// ═══════════════════════════════════════════════════════════
// Race Color Palettes (3-shade for depth)
// ═══════════════════════════════════════════════════════════
interface Palette {
  armor: string;     // main armor/clothing color
  armorDark: string; // shadow
  armorLight: string;// highlight
  skin: string;      // skin/fur color
  skinDark: string;  // skin shadow
  skinLight: string; // skin highlight
  hair: string;      // hair/head accent
  eye: string;       // eye glow
  metal: string;     // weapon metal
  metalDark: string;
  metalLight: string;
}

const P: Record<Race, Palette> = {
  Human: {
    armor: '#3b7dd8', armorDark: '#1d4d8a', armorLight: '#6ea8f0',
    skin: '#f0c8a0', skinDark: '#c89a6e', skinLight: '#fde0c8',
    hair: '#4a3520', eye: '#ffffff',
    metal: '#c0c0c0', metalDark: '#808080', metalLight: '#e8e8e8',
  },
  Elf: {
    armor: '#2eaa50', armorDark: '#15632c', armorLight: '#5cdb78',
    skin: '#c8e8c8', skinDark: '#8ab88a', skinLight: '#e8f8e8',
    hair: '#d4c080', eye: '#a0f0ff',
    metal: '#c8d8c0', metalDark: '#889880', metalLight: '#e0f0d8',
  },
  Undead: {
    armor: '#6c2d82', armorDark: '#3d1550', armorLight: '#9b50b8',
    skin: '#a0a8b0', skinDark: '#687078', skinLight: '#c8d0d8',
    hair: '#202020', eye: '#ff3030',
    metal: '#706070', metalDark: '#484048', metalLight: '#a098a0',
  },
  Orc: {
    armor: '#b83030', armorDark: '#6e1818', armorLight: '#e05050',
    skin: '#5c9a3c', skinDark: '#3a6a22', skinLight: '#80c860',
    hair: '#2a1a0a', eye: '#ffd030',
    metal: '#b8a060', metalDark: '#786830', metalLight: '#e0d090',
  },
  Beast: {
    armor: '#c86020', armorDark: '#7a3408', armorLight: '#e8843c',
    skin: '#c09050', skinDark: '#8a6030', skinLight: '#e8c878',
    hair: '#4a2810', eye: '#ffe040',
    metal: '#a89878', metalDark: '#706040', metalLight: '#d8c8a8',
  },
};

// ═══════════════════════════════════════════════════════════
// Pixel drawing helpers
// ═══════════════════════════════════════════════════════════
type C = CanvasRenderingContext2D;

function px(c: C, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

/** Draw a 1px outline rectangle */
function outline(c: C, x: number, y: number, w: number, h: number, color: string, out: string) {
  px(c, x, y, w, h, out);
  px(c, x + 1, y + 1, w - 2, h - 2, color);
}

/** Draw a horizontal line of pixels */
function hline(c: C, x: number, y: number, len: number, color: string) {
  px(c, x, y, len, 1, color);
}

// ═══════════════════════════════════════════════════════════
// Race-specific body drawings (all at 64x64 canvas)
// ═══════════════════════════════════════════════════════════

function drawHead(c: C, p: Palette, race: Race, x: number, y: number) {
  const s = p.skin, sd = p.skinDark, sl = p.skinLight;
  // Head base — 12x14 with 1px outline
  outline(c, x + 10, y, 12, 14, s, sd);

  // Skin highlight (top-left light)
  px(c, x + 11, y + 1, 2, 3, sl);
  px(c, x + 12, y + 1, 4, 1, sl);

  // Eyes — race-specific
  if (race === 'Undead') {
    // Glowing red eyes (larger)
    px(c, x + 13, y + 5, 3, 2, p.eye);
    px(c, x + 18, y + 5, 3, 2, p.eye);
    px(c, x + 14, y + 5, 1, 2, '#ff8888'); // brighter center
    px(c, x + 19, y + 5, 1, 2, '#ff8888');
  } else {
    // Normal eyes
    px(c, x + 14, y + 5, 2, 2, '#ffffff');
    px(c, x + 19, y + 5, 2, 2, '#ffffff');
    px(c, x + 15, y + 5, 1, 1, '#000000');
    px(c, x + 20, y + 5, 1, 1, '#000000');
  }

  // Race-specific head features
  if (race === 'Elf') {
    // Pointy ears extending outward
    px(c, x + 8, y + 3, 2, 3, s);
    px(c, x + 7, y + 4, 1, 4, sl);
    px(c, x + 22, y + 3, 2, 3, s);
    px(c, x + 24, y + 4, 1, 4, sl);
  } else if (race === 'Orc') {
    // Tusks from jaw
    px(c, x + 13, y + 14, 1, 3, '#f8f0d0');
    px(c, x + 18, y + 14, 1, 3, '#f8f0d0');
    px(c, x + 12, y + 15, 1, 1, '#f8f0d0');
    px(c, x + 19, y + 15, 1, 1, '#f8f0d0');
    // Heavy brow
    hline(c, x + 12, y + 3, 10, sd);
  } else if (race === 'Undead') {
    // Skull-like: teeth line
    hline(c, x + 13, y + 10, 8, '#ddd');
    px(c, x + 14, y + 10, 1, 1, sd);
    px(c, x + 17, y + 10, 1, 1, sd);
  } else if (race === 'Beast') {
    // Wolf ears on top
    px(c, x + 9, y - 2, 4, 5, sd);
    px(c, x + 19, y - 2, 4, 5, sd);
    px(c, x + 10, y - 1, 2, 4, p.hair);
    px(c, x + 20, y - 1, 2, 4, p.hair);
    // Snout (slightly protruding)
    px(c, x + 14, y + 10, 4, 3, sl);
    px(c, x + 15, y + 9, 2, 1, sl);
    // Nose
    px(c, x + 15, y + 10, 2, 1, '#000');
  }

  // Mouth line
  if (race !== 'Beast') {
    hline(c, x + 14, y + 10, 4, sd);
  }

  // Hair / head top
  const hairTop = race === 'Orc' ? 2 : race === 'Undead' ? 1 : 4;
  if (hairTop > 0) {
    px(c, x + 10, y - hairTop, 12, hairTop, p.hair);
    if (hairTop >= 3) {
      px(c, x + 8, y - 1, 2, 3, p.hair);
      px(c, x + 22, y - 1, 2, 3, p.hair);
    }
  }

  return { cx: x + 16, by: y + 14 }; // center-x & bottom-y of head
}

function drawTorso(c: C, p: Palette, race: Race, cx: number, topY: number) {
  const a = p.armor, ad = p.armorDark, al = p.armorLight;

  // Neck
  px(c, cx - 2, topY, 4, 3, p.skin);

  // Shoulders
  outline(c, cx - 10, topY + 3, 20, 6, a, ad);
  px(c, cx - 9, topY + 4, 18, 1, al); // highlight

  // Shoulder pads (wider)
  px(c, cx - 12, topY + 3, 3, 5, ad);
  px(c, cx + 9, topY + 3, 3, 5, ad);
  px(c, cx - 11, topY + 4, 1, 3, al);
  px(c, cx + 10, topY + 4, 1, 3, al);

  // Main torso — 14x16
  outline(c, cx - 7, topY + 9, 14, 16, a, ad);
  // Chest highlight
  px(c, cx - 5, topY + 10, 10, 2, al);
  // Belt
  hline(c, cx - 7, topY + 22, 14, p.metal);
  hline(c, cx - 6, topY + 22, 12, p.metalLight);
  // Belt buckle
  px(c, cx - 2, topY + 21, 4, 3, p.metalLight);

  // Legs
  outline(c, cx - 5, topY + 25, 5, 14, a, ad);
  outline(c, cx + 1, topY + 25, 5, 14, a, ad);
  // Knee highlight
  px(c, cx - 4, topY + 32, 3, 1, al);
  px(c, cx + 2, topY + 32, 3, 1, al);

  // Boots
  outline(c, cx - 6, topY + 39, 7, 4, ad, '#111');
  outline(c, cx, topY + 39, 7, 4, ad, '#111');
  // Boot highlight
  px(c, cx - 5, topY + 39, 5, 1, p.metal);

  // Arms
  // Left arm
  outline(c, cx - 12, topY + 9, 4, 14, a, ad);
  px(c, cx - 11, topY + 10, 2, 1, al);
  // Right arm
  outline(c, cx + 8, topY + 9, 4, 14, a, ad);
  px(c, cx + 9, topY + 10, 2, 1, al);

  // Hands (skin-colored)
  px(c, cx - 12, topY + 23, 4, 3, p.skin);
  px(c, cx + 8, topY + 23, 4, 3, p.skin);

  return {
    shoulderL: { x: cx - 12, y: topY + 3 },
    shoulderR: { x: cx + 8, y: topY + 3 },
    handL: { x: cx - 12, y: topY + 23 },
    handR: { x: cx + 8, y: topY + 23 },
    waistY: topY + 22,
    feetY: topY + 43,
    bodyCx: cx,
    bodyCy: topY + 16,
  };
}

// ═══════════════════════════════════════════════════════════
// Class-specific equipment
// ═══════════════════════════════════════════════════════════

interface BodyRef {
  shoulderL: { x: number; y: number };
  shoulderR: { x: number; y: number };
  handL: { x: number; y: number };
  handR: { x: number; y: number };
  waistY: number;
  feetY: number;
  bodyCx: number;
  bodyCy: number;
}

function equipWarrior(c: C, p: Palette, b: BodyRef) {
  const m = p.metal, md = p.metalDark, ml = p.metalLight;
  // Large sword in right hand — blade going up-right
  // Grip
  outline(c, b.handR.x - 1, b.handR.y, 3, 6, '#5c3a1a', '#3a2210');
  // Crossguard
  hline(c, b.handR.x - 3, b.handR.y - 1, 8, ml);
  // Blade — long, extending upward
  for (let i = 0; i < 22; i++) {
    const w = i < 3 ? 4 : i < 18 ? 3 : 2;
    const off = Math.floor((4 - w) / 2);
    const col = i % 3 === 0 ? ml : i % 3 === 1 ? m : md;
    hline(c, b.handR.x - 2 + off, b.handR.y - 3 - i, w, col);
  }
  // Blade tip
  px(c, b.handR.x - 1, b.handR.y - 25, 2, 1, ml);
  // Blade edge highlight
  px(c, b.handR.x - 1, b.handR.y - 20, 1, 18, ml);

  // Small shield on left arm
  const sx = b.shoulderL.x - 4, sy = b.shoulderL.y + 2;
  outline(c, sx, sy, 8, 11, m, md);
  px(c, sx + 1, sy + 1, 6, 3, ml);
  // Shield emblem
  px(c, sx + 2, sy + 5, 4, 4, p.armorLight);
  px(c, sx + 3, sy + 6, 2, 2, ml);
}

function equipTank(c: C, p: Palette, b: BodyRef) {
  const m = p.metal, md = p.metalDark, ml = p.metalLight;
  // Large tower shield covering body front
  const sx = b.bodyCx - 11, sy = b.shoulderL.y + 1;
  outline(c, sx, sy, 22, 28, m, md);
  // Shield face highlight
  px(c, sx + 2, sy + 2, 18, 2, ml);
  // Shield border detail
  outline(c, sx + 2, sy + 4, 18, 20, p.armorLight, p.armorDark);
  // Cross emblem on shield
  hline(c, sx + 9, sy + 8, 4, ml);
  px(c, sx + 10, sy + 6, 2, 8, ml);
  // Shield rivets
  px(c, sx + 3, sy + 3, 2, 2, ml);
  px(c, sx + 17, sy + 3, 2, 2, ml);

  // Helmet — covers head more
  // (head was drawn, this is extra plating)
  const hx = b.bodyCx - 10, hy = b.shoulderL.y - 12;
  outline(c, hx, hy, 20, 8, m, md);
  px(c, hx + 2, hy + 1, 16, 1, ml);
  // Helmet plume
  px(c, hx + 8, hy - 4, 4, 5, '#e03030');
  px(c, hx + 9, hy - 3, 2, 4, '#ff5050');

  // Mace/hammer in right hand
  const h = b.handR;
  outline(c, h.x - 1, h.y - 4, 4, 10, '#5c3a1a', '#3a2210');
  // Hammer head
  outline(c, h.x - 3, h.y - 8, 8, 6, md, '#111');
  px(c, h.x - 2, h.y - 7, 6, 1, ml);
}

function equipAssassin(c: C, p: Palette, b: BodyRef) {
  // Hood/mask — dark, covers head
  const hx = b.bodyCx - 13;
  const hy = b.shoulderL.y - 14;
  px(c, hx, hy, 26, 18, p.armorDark);
  px(c, hx + 2, hy + 2, 22, 14, '#1a1a2e');
  // Hood highlight
  px(c, hx + 2, hy + 1, 22, 1, p.armor);
  // Eye slit (menacing)
  px(c, hx + 7, hy + 7, 3, 2, p.eye);
  px(c, hx + 16, hy + 7, 3, 2, p.eye);
  // Hood point (top)
  px(c, hx + 11, hy - 3, 4, 3, p.armorDark);
  px(c, hx + 12, hy - 4, 2, 1, p.armor);

  const m = p.metal, md = p.metalDark, ml = p.metalLight;

  // Dual daggers — left hand
  outline(c, b.handL.x - 1, b.handL.y - 2, 3, 8, m, md);
  px(c, b.handL.x, b.handL.y - 7, 1, 6, ml); // blade edge

  // Right hand dagger (reverse grip)
  outline(c, b.handR.x + 1, b.handR.y - 2, 3, 8, m, md);
  px(c, b.handR.x + 2, b.handR.y - 7, 1, 6, ml);

  // Dark cape on back
  px(c, b.bodyCx - 8, b.shoulderL.y + 5, 16, 24, p.armorDark);
  px(c, b.bodyCx - 6, b.shoulderL.y + 5, 12, 24, '#151530');
  // Cape bottom jagged edge
  for (let i = 0; i < 10; i++) {
    const pxY = b.feetY - 2 + (i % 2);
    px(c, b.bodyCx - 5 + i, pxY, 1, 1, '#151530');
  }
}

function equipMage(c: C, p: Palette, b: BodyRef) {
  // Long robe over legs (instead of legs)
  const rx = b.bodyCx - 8;
  const ry = b.waistY;
  outline(c, rx, ry, 16, 24, p.armor, p.armorDark);
  // Robe folds
  px(c, rx + 4, ry + 2, 2, 20, p.armorDark);
  px(c, rx + 10, ry + 2, 2, 20, p.armorDark);
  // Robe hem highlight
  hline(c, rx + 2, ry + 21, 12, p.armorLight);

  // Wizard hat (pointed)
  const hx = b.bodyCx - 7;
  const hy = b.shoulderL.y - 16;
  px(c, hx, hy, 5, 16, p.armorDark);
  px(c, hx + 5, hy + 1, 8, 15, p.armor);
  px(c, hx + 4, hy, 6, 3, p.armorDark);
  // Hat brim
  hline(c, hx - 2, hy + 14, 18, p.armorDark);
  hline(c, hx, hy + 14, 14, p.armor);
  // Hat tip star
  px(c, hx + 2, hy + 1, 1, 1, p.eye);

  // Staff in left hand — tall
  const sx = b.handL.x - 2;
  const sy = b.handL.y - 30;
  outline(c, sx, sy, 4, 36, '#6b3a1a', '#3a1a08');
  // Staff orb
  px(c, sx - 1, sy - 3, 6, 5, '#3090ff');
  px(c, sx, sy - 2, 4, 3, '#80d0ff');
  px(c, sx + 1, sy - 1, 2, 1, '#ffffff');
  // Staff glow
  px(c, sx - 2, sy - 1, 1, 3, 'rgba(48,144,255,0.5)');
  px(c, sx + 6, sy - 1, 1, 3, 'rgba(48,144,255,0.5)');
  // Orb ring
  hline(c, sx - 1, sy + 2, 6, '#2060c0');

  // Magic particles around right hand
  const hx2 = b.handR.x, hy2 = b.handR.y;
  px(c, hx2 + 5, hy2 - 2, 2, 2, '#80d0ff');
  px(c, hx2 + 8, hy2, 1, 1, '#c0e8ff');
  px(c, hx2 + 3, hy2 + 3, 2, 1, '#3090ff');
  px(c, hx2 + 6, hy2 + 4, 1, 2, '#80d0ff');
}

function equipHealer(c: C, p: Palette, b: BodyRef) {
  // White/gold robes
  const rx = b.bodyCx - 8;
  const ry = b.waistY;
  outline(c, rx, ry, 16, 24, '#e8e0c8', '#b0a880');
  // Inner robe
  px(c, rx + 5, ry + 2, 6, 20, '#f8f4e8');
  // Gold trim
  hline(c, rx + 1, ry + 2, 14, '#d4b830');
  hline(c, rx + 1, ry + 20, 14, '#d4b830');
  // Robe bottom
  hline(c, rx + 2, ry + 21, 12, '#c0a828');

  // Headband / circlet
  const hx = b.bodyCx - 8;
  const hy = b.shoulderL.y - 13;
  hline(c, hx, hy, 16, '#d4b830');
  px(c, hx + 7, hy - 1, 2, 1, '#f8e878');
  // Small gem on forehead
  px(c, hx + 7, hy, 2, 2, '#ff6090');
  px(c, hx + 8, hy, 1, 1, '#ffb0c0');

  // Healing staff — tall with cross top
  const sx = b.handL.x - 2;
  const sy = b.handL.y - 28;
  outline(c, sx, sy, 3, 34, '#8b6b3a', '#5a3a10');
  // Cross on top
  hline(c, sx - 3, sy - 3, 9, '#d4b830');
  px(c, sx + 1, sy - 7, 1, 9, '#d4b830');
  // Cross center gem
  px(c, sx + 1, sy - 3, 1, 1, '#ffffff');

  // Healing glow on right hand
  const hx2 = b.handR.x, hy2 = b.handR.y;
  px(c, hx2 + 4, hy2 - 2, 4, 4, 'rgba(100,255,180,0.6)');
  px(c, hx2 + 5, hy2 - 1, 2, 2, '#80ffb0');
  px(c, hx2 + 3, hy2 + 2, 2, 2, 'rgba(100,255,180,0.4)');
  px(c, hx2 + 7, hy2 + 1, 2, 1, 'rgba(100,255,180,0.4)');
}

function equipArcher(c: C, p: Palette, b: BodyRef) {
  // Light armor — leather look
  const rx = b.bodyCx - 8;
  px(c, rx + 1, b.waistY + 1, 14, 6, p.armorDark); // tunic bottom

  // Quiver on back (right shoulder)
  const qx = b.shoulderR.x + 2;
  const qy = b.shoulderR.y + 2;
  outline(c, qx, qy, 6, 14, '#6b3a1a', '#3a1a08');
  // Arrows sticking out
  for (let i = 0; i < 4; i++) {
    px(c, qx + 1 + i, qy - 3, 1, 5, '#d4c8a0');
    px(c, qx + 1 + i, qy - 4, 1, 1, '#ff6060'); // fletching
  }

  // Bow in left hand — large curved shape
  const bx = b.handL.x - 3;
  const by = b.handL.y - 18;
  const m = '#8b5a2a', md = '#5a3a10', ml = '#b08040';
  // Bow curve (left side arc)
  for (let i = 0; i < 20; i++) {
    const curve = Math.round(Math.sin((i / 19) * Math.PI) * 8);
    px(c, bx - curve, by + i, 3, 1, i % 5 === 0 ? ml : m);
  }
  // Bow tips
  px(c, bx - 1, by - 2, 2, 3, ml);
  px(c, bx - 1, by + 19, 2, 3, ml);
  // Bowstring
  for (let i = 0; i < 18; i++) {
    const curve = Math.round(Math.sin((i / 17) * Math.PI) * 8);
    px(c, bx - curve + 2, by + 1 + i, 1, 1, '#ddd');
  }

  // Arrow nocked
  hline(c, bx + 1, by + 9, 7, '#d4c8a0');
  px(c, bx + 7, by + 9, 2, 1, '#ff6060'); // fletching
  px(c, bx - 1, by + 9, 2, 1, '#808080'); // tip

  // Arm guard on right arm
  px(c, b.handR.x - 1, b.handR.y - 8, 6, 5, p.metalDark);
  px(c, b.handR.x, b.handR.y - 7, 4, 3, p.metal);
}

// ═══════════════════════════════════════════════════════════
// Class equipment map
// ═══════════════════════════════════════════════════════════
type EquipFn = (c: C, p: Palette, b: BodyRef) => void;
const EQUIP: Record<Class, EquipFn> = {
  Warrior:  equipWarrior,
  Tank:     equipTank,
  Assassin: equipAssassin,
  Mage:     equipMage,
  Healer:   equipHealer,
  Archer:   equipArcher,
};

// ═══════════════════════════════════════════════════════════
// Main compositor
// ═══════════════════════════════════════════════════════════
const spriteCache = new Map<string, HTMLCanvasElement>();

export function generateUnitSprite(definitionId: string): HTMLCanvasElement {
  const cached = spriteCache.get(definitionId);
  if (cached) return cached;

  const def = getUnitDefinition(definitionId);
  const race: Race = def?.race ?? 'Human';
  const cls: Class = def?.class ?? 'Warrior';
  const p = P[race];

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const c = canvas.getContext('2d')!;
  c.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  // ── Ground shadow ──
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.beginPath();
  c.ellipse(32, 60, 16, 4, 0, 0, Math.PI * 2);
  c.fill();

  // ── Draw body ──
  const head = drawHead(c, p, race, 16, 8);
  const body = drawTorso(c, p, race, head.cx, head.by);

  // ── Draw class equipment ──
  const equipFn = EQUIP[cls];
  if (equipFn) equipFn(c, p, body);

  spriteCache.set(definitionId, canvas);
  return canvas;
}

export function clearSpriteCache() {
  spriteCache.clear();
}
