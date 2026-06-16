import { Application, Container, Graphics, Text, TextStyle, Sprite, Texture } from 'pixi.js';
import { createBoardTiles, getUnitDefinition } from '@ball/engine';
import type { GameState, Unit } from '@ball/engine';
import { hexToBoardPixel, getHexCorners, HEX_SIZE } from './HexUtils';
import { generateUnitSprite, clearSpriteCache, SPRITE_SIZE } from './UnitSprite';

interface FloatingText {
  x: number; y: number; text: string; color: string; life: number;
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
          const half = HEX_SIZE * 0.55 + 3;
          ctx.strokeStyle = '#ffd700';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(px - half, py - half, half * 2, half * 2, 4);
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
        const half = HEX_SIZE * 0.55 + 3;
        const highlight = new Graphics();
        highlight.roundRect(px - half, py - half, half * 2, half * 2, 4);
        highlight.stroke({ color: 0xffd700, width: 2 });
        this.overlayLayer.addChild(highlight);
      }
    }
    this.renderFloatingTextsWebGL();
  }

  private spriteTextures = new Map<string, Texture>();
  private lastTextureCanvas = new Map<string, HTMLCanvasElement | null>();

  private getSpriteTexture(definitionId: string): Texture {
    const canvas = generateUnitSprite(definitionId);
    // Check if canvas changed (e.g. from fallback to real PNG)
    const prevCanvas = this.lastTextureCanvas.get(definitionId);
    if (canvas !== prevCanvas) {
      // Canvas changed — destroy old texture and create new one
      const oldTex = this.spriteTextures.get(definitionId);
      if (oldTex) oldTex.destroy();
      const newTex = Texture.from(canvas);
      this.spriteTextures.set(definitionId, newTex);
      this.lastTextureCanvas.set(definitionId, canvas);
    }
    return this.spriteTextures.get(definitionId)!;
  }

  private renderUnits(units: Unit[], teamColor: number) {
    const SPRITE_DISPLAY_SIZE = HEX_SIZE * 1.1; // ~44px — crisp 3x-ish from 16px sprite

    for (const unit of units) {
      if (!unit.position || unit.currentHp <= 0) continue;
      const { x: px, y: py } = hexToBoardPixel(unit.position);

      // ── Team-colored background frame ──
      const bg = new Graphics();
      bg.roundRect(
        px - SPRITE_DISPLAY_SIZE / 2 - 3,
        py - SPRITE_DISPLAY_SIZE / 2 - 3,
        SPRITE_DISPLAY_SIZE + 6,
        SPRITE_DISPLAY_SIZE + 6,
        4,
      );
      bg.fill({ color: teamColor, alpha: 0.35 });
      this.unitLayer.addChild(bg);

      // ── Pixel-art sprite ──
      const texture = this.getSpriteTexture(unit.definitionId);
      const sprite = new Sprite(texture);
      sprite.width = SPRITE_DISPLAY_SIZE;
      sprite.height = SPRITE_DISPLAY_SIZE;
      sprite.x = px - SPRITE_DISPLAY_SIZE / 2;
      sprite.y = py - SPRITE_DISPLAY_SIZE / 2;
      this.unitLayer.addChild(sprite);

      // ── HP bar ──
      const hpPct = Math.max(0, unit.currentHp / unit.maxHp);
      const hpColor = hpPct > 0.5 ? 0x2ecc71 : hpPct > 0.25 ? 0xf39c12 : 0xe74c3c;
      const barW = SPRITE_DISPLAY_SIZE + 2;
      const barY = py + SPRITE_DISPLAY_SIZE / 2 + 3;
      const hpBg = new Graphics();
      hpBg.rect(px - barW / 2, barY, barW, 4);
      hpBg.fill({ color: 0x333333, alpha: 0.8 });
      this.unitLayer.addChild(hpBg);
      const hpBar = new Graphics();
      hpBar.rect(px - barW / 2, barY, barW * hpPct, 4);
      hpBar.fill({ color: hpColor, alpha: 1 });
      this.unitLayer.addChild(hpBar);

      // ── Star level ──
      const stars = '★'.repeat(unit.starLevel);
      const starText = new Text({
        text: stars,
        style: new TextStyle({ fontSize: 9, fill: 0xffd700 }),
      });
      starText.anchor.set(0.5);
      starText.position.set(px, py - SPRITE_DISPLAY_SIZE / 2 - 10);
      this.unitLayer.addChild(starText);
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
    const SPRITE_DISPLAY_SIZE = HEX_SIZE * 1.1;

    for (const unit of units) {
      if (!unit.position || unit.currentHp <= 0) continue;
      const { x: px, y: py } = hexToBoardPixel(unit.position);

      // ── Team-colored background frame ──
      const half = SPRITE_DISPLAY_SIZE / 2 + 3;
      ctx.fillStyle = teamColor;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.roundRect(px - half, py - half, SPRITE_DISPLAY_SIZE + 6, SPRITE_DISPLAY_SIZE + 6, 4);
      ctx.fill();
      ctx.globalAlpha = 1;

      // ── Pixel-art sprite (64×64 native, downscaled smoothly to ~44px) ──
      const spriteCanvas = generateUnitSprite(unit.definitionId);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(
        spriteCanvas,
        px - SPRITE_DISPLAY_SIZE / 2,
        py - SPRITE_DISPLAY_SIZE / 2,
        SPRITE_DISPLAY_SIZE,
        SPRITE_DISPLAY_SIZE,
      );
      ctx.imageSmoothingEnabled = true;

      // ── HP bar ──
      const barW = SPRITE_DISPLAY_SIZE + 2;
      const barY = py + SPRITE_DISPLAY_SIZE / 2 + 3;
      ctx.fillStyle = 'rgba(51, 51, 51, 0.8)';
      ctx.fillRect(px - barW / 2, barY, barW, 4);

      const hpPct = Math.max(0, unit.currentHp / unit.maxHp);
      const hpColor = hpPct > 0.5 ? '#2ecc71' : hpPct > 0.25 ? '#f39c12' : '#e74c3c';
      ctx.fillStyle = hpColor;
      ctx.fillRect(px - barW / 2, barY, barW * hpPct, 4);

      // ── Star level ──
      const stars = '★'.repeat(unit.starLevel);
      ctx.fillStyle = '#ffd700';
      ctx.font = '9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stars, px, py - SPRITE_DISPLAY_SIZE / 2 - 10);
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

  destroy() {
    clearSpriteCache();
    for (const tex of this.spriteTextures.values()) tex.destroy();
    this.spriteTextures.clear();
    this.lastTextureCanvas.clear();
    this.app.destroy(false);
  }
}
