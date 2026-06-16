import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { createBoardTiles, getUnitDefinition } from '@ball/engine';
import type { GameState, Unit } from '@ball/engine';
import type { Race, Class } from '@ball/engine';
import { hexToBoardPixel, getHexCorners, HEX_SIZE } from './HexUtils';

interface FloatingText {
  x: number; y: number; text: string; color: string; life: number;
}

// ── Race → Color + Icon ────────────────────────────
const RACE_COLORS: Record<Race, number> = {
  Human: 0x3498db,
  Elf: 0x2ecc71,
  Undead: 0x9b59b6,
  Orc: 0xe74c3c,
  Beast: 0xe67e22,
};
const RACE_COLORS_HEX: Record<Race, string> = {
  Human: '#3498db',
  Elf: '#2ecc71',
  Undead: '#9b59b6',
  Orc: '#e74c3c',
  Beast: '#e67e22',
};
const RACE_ICONS: Record<Race, string> = {
  Human: '\u{1F9D1}',    // 🧑
  Elf: '\u{1F9DD}',      // 🧝
  Undead: '\u{1F480}',   // 💀
  Orc: '\u{1F479}',      // 👹
  Beast: '\u{1F43A}',    // 🐺
};

// ── Class Icon ──────────────────────────────────────
const CLASS_ICONS: Record<Class, string> = {
  Warrior: '⚔️',   // ⚔️
  Tank: '\u{1F6E1}️',   // 🛡️
  Assassin: '\u{1F5E1}️', // 🗡️
  Mage: '\u{1F52E}',          // 🔮
  Healer: '\u{1F49A}',        // 💚
  Archer: '\u{1F3F9}️',  // 🏹
};

function getUnitRaceColor(definitionId: string): number {
  const def = getUnitDefinition(definitionId);
  if (!def) return 0x888888;
  return RACE_COLORS[def.race] ?? 0x888888;
}

function getUnitRaceColorHex(definitionId: string): string {
  const def = getUnitDefinition(definitionId);
  if (!def) return '#888888';
  return RACE_COLORS_HEX[def.race] ?? '#888888';
}

export class BoardRenderer {
  private app: Application;
  private boardLayer: Container;
  private unitLayer: Container;
  private overlayLayer: Container;
  private damageLayer: Container;
  private use2DFallback = false;
  private floatingTexts: FloatingText[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    this.app = new Application();
    this.boardLayer = new Container();
    this.unitLayer = new Container();
    this.overlayLayer = new Container();
    this.damageLayer = new Container();
  }

  async init() {
    const dpr = window.devicePixelRatio || 1;

    // Watch for WebGL context loss/restore
    const onContextLost = (e: Event) => {
      console.warn('[BoardRenderer] WebGL context lost');
      e.preventDefault();
    };
    const onContextRestored = () => {
      console.log('[BoardRenderer] WebGL context restored');
    };
    this.canvas.addEventListener('webglcontextlost', onContextLost);
    this.canvas.addEventListener('webglcontextrestored', onContextRestored);

    try {
      await this.app.init({
        preference: ['webgl'],
        canvas: this.canvas,
        width: 560,
        height: 560,
        backgroundColor: 0x1a1a2e,
        backgroundAlpha: 1,
        antialias: true,
        resolution: dpr,
        autoDensity: true,
        webgl: {
          preferWebGLVersion: 2,
          preserveDrawingBuffer: true,
          failIfMajorPerformanceCaveat: false,
          powerPreference: 'high-performance',
        },
      });
    } catch (err) {
      console.warn('[BoardRenderer] WebGL init failed, using Canvas 2D fallback:', err);
      this.canvas.removeEventListener('webglcontextlost', onContextLost);
      this.canvas.removeEventListener('webglcontextrestored', onContextRestored);
      this.use2DFallback = true;
      this.renderBoard2D();
      return;
    }

    this.app.stage.addChild(this.boardLayer);
    this.app.stage.addChild(this.unitLayer);
    this.app.stage.addChild(this.overlayLayer);
    this.app.stage.addChild(this.damageLayer);
    this.drawBoard();
  }

  /** Canvas 2D fallback when WebGL is unavailable (e.g., Safari) */
  private renderBoard2D() {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      console.error('[BoardRenderer] Cannot get 2D context');
      return;
    }

    // Background
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, 560, 560);

    // Board hexes
    const tiles = createBoardTiles();
    for (const tile of tiles) {
      const { x: px, y: py } = hexToBoardPixel(tile);
      const corners = getHexCorners({ x: px, y: py });

      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < corners.length; i++) {
        ctx.lineTo(corners[i].x, corners[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(22, 33, 62, 0.8)';
      ctx.fill();
      ctx.strokeStyle = '#0f3460';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  private drawBoard() {
    this.boardLayer.removeChildren();
    const tiles = createBoardTiles();
    for (const tile of tiles) {
      const { x: px, y: py } = hexToBoardPixel(tile);
      const corners = getHexCorners({ x: px, y: py });
      const hex = new Graphics();
      hex.poly(corners.flatMap(c => [c.x, c.y]));
      hex.fill({ color: 0x16213e, alpha: 0.8 });
      hex.stroke({ color: 0x0f3460, width: 1 });
      this.boardLayer.addChild(hex);
    }
  }

  render(gameState: GameState, selectedUnitId: string | null) {
    if (this.use2DFallback) {
      const ctx = this.canvas.getContext('2d');
      if (!ctx) return;
      this.renderBoard2D();
      this.renderUnits2D(gameState, ctx);
      if (selectedUnitId) {
        const allUnits = gameState.players.flatMap(p => [...p.board, ...p.bench]);
        const selected = allUnits.find(u => u.id === selectedUnitId);
        if (selected?.position) {
          const { x: px, y: py } = hexToBoardPixel(selected.position);
          ctx.beginPath();
          ctx.arc(px, py, HEX_SIZE * 0.8, 0, Math.PI * 2);
          ctx.strokeStyle = '#ffd700';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      this.renderFloatingTexts2D(ctx);
      return;
    }

    // WebGL rendering
    this.unitLayer.removeChildren();
    this.overlayLayer.removeChildren();

    const human = gameState.players.find(p => p.isHuman);
    if (human) this.renderUnits(human.board, 0x3498db);

    // Only show opponent during battle/result phases (not during preparation)
    if (gameState.phase === 'BATTLE' || gameState.phase === 'RESULT') {
      const opponent = gameState.players.find(p => !p.isHuman && p.status === 'alive');
      if (opponent) this.renderUnits(opponent.board, 0xe74c3c);
    }

    if (selectedUnitId) {
      const allUnits = gameState.players.flatMap(p => [...p.board, ...p.bench]);
      const selected = allUnits.find(u => u.id === selectedUnitId);
      if (selected?.position) {
        const { x: px, y: py } = hexToBoardPixel(selected.position);
        const highlight = new Graphics();
        highlight.circle(px, py, HEX_SIZE * 0.8);
        highlight.stroke({ color: 0xffd700, width: 2 });
        this.overlayLayer.addChild(highlight);
      }
    }
    this.renderFloatingTextsWebGL();
  }

  private renderUnits(units: Unit[], teamColor: number) {
    for (const unit of units) {
      if (!unit.position || unit.currentHp <= 0) continue;
      const { x: px, y: py } = hexToBoardPixel(unit.position);
      const def = getUnitDefinition(unit.definitionId);
      const raceColor = getUnitRaceColor(unit.definitionId);

      // Race-colored outer ring
      const ring = new Graphics();
      ring.circle(px, py, HEX_SIZE * 0.72);
      ring.fill({ color: raceColor, alpha: 0.4 });
      this.unitLayer.addChild(ring);

      // Team-colored main circle
      const circle = new Graphics();
      circle.circle(px, py, HEX_SIZE * 0.6);
      circle.fill({ color: teamColor, alpha: 0.9 });
      circle.stroke({ color: 0xffffff, width: 1 });
      this.unitLayer.addChild(circle);

      // HP bar
      const hpPct = unit.currentHp / unit.maxHp;
      const hpColor = hpPct > 0.5 ? 0x2ecc71 : hpPct > 0.25 ? 0xf39c12 : 0xe74c3c;
      const hpBg = new Graphics();
      hpBg.rect(px - 20, py + HEX_SIZE * 0.7 + 2, 40, 4);
      hpBg.fill({ color: 0x333333, alpha: 0.8 });
      this.unitLayer.addChild(hpBg);
      const hpBar = new Graphics();
      hpBar.rect(px - 20, py + HEX_SIZE * 0.7 + 2, 40 * hpPct, 4);
      hpBar.fill({ color: hpColor, alpha: 1 });
      this.unitLayer.addChild(hpBar);

      // Star level
      const stars = '★'.repeat(unit.starLevel);
      const starText = new Text({
        text: stars,
        style: new TextStyle({ fontSize: 8, fill: 0xffd700 }),
      });
      starText.anchor.set(0.5);
      starText.position.set(px, py - HEX_SIZE * 0.7 - 6);
      this.unitLayer.addChild(starText);

      // Race icon (center, larger)
      const raceIcon = def ? (RACE_ICONS[def.race] ?? '?') : '?';
      const raceText = new Text({
        text: raceIcon,
        style: new TextStyle({ fontSize: 14, fill: 0xffffff }),
      });
      raceText.anchor.set(0.5);
      raceText.position.set(px, py - 2);
      this.unitLayer.addChild(raceText);

      // Class icon (small, below race icon)
      const classIcon = def ? (CLASS_ICONS[def.class] ?? '?') : '?';
      const classText = new Text({
        text: classIcon,
        style: new TextStyle({ fontSize: 9, fill: 0xdddddd }),
      });
      classText.anchor.set(0.5);
      classText.position.set(px, py + HEX_SIZE * 0.35);
      this.unitLayer.addChild(classText);
    }
  }

  private renderUnits2D(gameState: GameState, ctx: CanvasRenderingContext2D) {
    const human = gameState.players.find(p => p.isHuman);
    if (human) this.drawUnits2D(ctx, human.board, '#3498db');

    // Only show opponent during battle/result phases
    if (gameState.phase === 'BATTLE' || gameState.phase === 'RESULT') {
      const opponent = gameState.players.find(p => !p.isHuman && p.status === 'alive');
      if (opponent) this.drawUnits2D(ctx, opponent.board, '#e74c3c');
    }
  }

  private drawUnits2D(ctx: CanvasRenderingContext2D, units: Unit[], teamColor: string) {
    for (const unit of units) {
      if (!unit.position || unit.currentHp <= 0) continue;
      const { x: px, y: py } = hexToBoardPixel(unit.position);
      const def = getUnitDefinition(unit.definitionId);
      const raceColor = getUnitRaceColorHex(unit.definitionId);

      // Race-colored outer ring
      ctx.beginPath();
      ctx.arc(px, py, HEX_SIZE * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = raceColor;
      ctx.globalAlpha = 0.4;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Team-colored main circle
      ctx.beginPath();
      ctx.arc(px, py, HEX_SIZE * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = teamColor;
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // HP bar
      const barX = px - 20;
      const barY = py + HEX_SIZE * 0.7 + 2;
      ctx.fillStyle = 'rgba(51, 51, 51, 0.8)';
      ctx.fillRect(barX, barY, 40, 4);

      const hpPct = unit.currentHp / unit.maxHp;
      const hpColor = hpPct > 0.5 ? '#2ecc71' : hpPct > 0.25 ? '#f39c12' : '#e74c3c';
      ctx.fillStyle = hpColor;
      ctx.fillRect(barX, barY, 40 * hpPct, 4);

      // Star level
      const stars = '★'.repeat(unit.starLevel);
      ctx.fillStyle = '#ffd700';
      ctx.font = '8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stars, px, py - HEX_SIZE * 0.7 - 6);

      // Race icon (center, larger)
      const raceIcon = def ? (RACE_ICONS[def.race] ?? '?') : '?';
      ctx.fillStyle = '#ffffff';
      ctx.font = '14px sans-serif';
      ctx.fillText(raceIcon, px, py + 3);

      // Class icon (small, below race icon)
      const classIcon = def ? (CLASS_ICONS[def.class] ?? '?') : '?';
      ctx.fillStyle = '#dddddd';
      ctx.font = '9px sans-serif';
      ctx.fillText(classIcon, px, py + HEX_SIZE * 0.35 + 4);
    }
  }

  /** Add a floating damage/heal number at a hex position */
  addFloatingText(hexQ: number, hexR: number, text: string, color: string) {
    const { x, y } = hexToBoardPixel({ q: hexQ, r: hexR });
    this.floatingTexts.push({ x, y: y - HEX_SIZE * 0.5, text, color, life: 40 });
  }

  /** Update and render floating texts (2D path) */
  private renderFloatingTexts2D(ctx: CanvasRenderingContext2D) {
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life--;
      ft.y -= 0.5;
      if (ft.life <= 0) { this.floatingTexts.splice(i, 1); continue; }
      const alpha = Math.min(1, ft.life / 20);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  /** Update and render floating texts (WebGL path) */
  private renderFloatingTextsWebGL() {
    this.damageLayer.removeChildren();
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life--;
      ft.y -= 0.5;
      if (ft.life <= 0) { this.floatingTexts.splice(i, 1); continue; }
      const alpha = Math.min(1, ft.life / 20);
      const label = new Text({
        text: ft.text,
        style: new TextStyle({ fontSize: 13, fill: ft.color, fontWeight: 'bold' }),
      });
      label.anchor.set(0.5);
      label.position.set(ft.x, ft.y);
      label.alpha = alpha;
      this.damageLayer.addChild(label);
    }
  }

  destroy() { this.app.destroy(false); }
}
