import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { createBoardTiles, getUnitDefinition } from '@ball/engine';
import type { GameState, Unit, HexCoord } from '@ball/engine';
import { hexToPixel, getHexCorners, HEX_SIZE } from './HexUtils';

export class BoardRenderer {
  private app: Application;
  private boardLayer: Container;
  private unitLayer: Container;
  private overlayLayer: Container;

  constructor(private canvas: HTMLCanvasElement) {
    this.app = new Application();
    this.boardLayer = new Container();
    this.unitLayer = new Container();
    this.overlayLayer = new Container();
  }

  async init() {
    await this.app.init({
      preference: 'webgl',
      canvas: this.canvas,
      width: 560,
      height: 560,
      backgroundColor: 0x1a1a2e,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });
    this.app.stage.addChild(this.boardLayer);
    this.app.stage.addChild(this.unitLayer);
    this.app.stage.addChild(this.overlayLayer);

    // DIAGNOSTIC: draw a bright red rect to verify rendering works
    const test = new Graphics();
    test.rect(10, 10, 100, 60);
    test.fill({ color: 0xff0000, alpha: 1 });
    this.app.stage.addChild(test);
    const test2 = new Graphics();
    test2.rect(120, 10, 100, 60);
    test2.fill({ color: 0x00ff00, alpha: 1 });
    this.app.stage.addChild(test2);
    console.log('[BoardRenderer] init complete, test rects drawn, stage children:', this.app.stage.children.length);

    this.drawBoard();
  }

  private drawBoard() {
    this.boardLayer.removeChildren();
    const tiles = createBoardTiles();
    for (const tile of tiles) {
      const { x, y } = hexToPixel(tile);
      const px = x + 280;
      const py = y + 40;
      const corners = getHexCorners({ x: px, y: py });
      const hex = new Graphics();
      hex.poly(corners.flatMap(c => [c.x, c.y]));
      hex.fill({ color: 0x16213e, alpha: 0.8 });
      hex.stroke({ color: 0x0f3460, width: 1 });
      this.boardLayer.addChild(hex);
    }
  }

  render(gameState: GameState, selectedUnitId: string | null) {
    this.unitLayer.removeChildren();
    this.overlayLayer.removeChildren();

    const human = gameState.players.find(p => p.isHuman);
    if (human) this.renderUnits(human.board, 0x3498db);

    const opponent = gameState.players.find(p => !p.isHuman && p.status === 'alive');
    if (opponent) this.renderUnits(opponent.board, 0xe74c3c);

    // Highlight selected unit
    if (selectedUnitId) {
      const allUnits = gameState.players.flatMap(p => [...p.board, ...p.bench]);
      const selected = allUnits.find(u => u.id === selectedUnitId);
      if (selected?.position) {
        const { x, y } = hexToPixel(selected.position);
        const highlight = new Graphics();
        highlight.circle(x + 280, y + 40, HEX_SIZE * 0.8);
        highlight.stroke({ color: 0xffd700, width: 2 });
        this.overlayLayer.addChild(highlight);
      }
    }
  }

  private renderUnits(units: Unit[], color: number) {
    for (const unit of units) {
      if (!unit.position || unit.currentHp <= 0) continue;
      const { x, y } = hexToPixel(unit.position);
      const px = x + 280;
      const py = y + 40;

      const circle = new Graphics();
      circle.circle(px, py, HEX_SIZE * 0.7);
      circle.fill({ color, alpha: 0.9 });
      circle.stroke({ color: 0xffffff, width: 1 });
      this.unitLayer.addChild(circle);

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

      const stars = '★'.repeat(unit.starLevel);
      const starText = new Text({
        text: stars,
        style: new TextStyle({ fontSize: 8, fill: 0xffd700 }),
      });
      starText.anchor.set(0.5);
      starText.position.set(px, py - HEX_SIZE * 0.7 - 6);
      this.unitLayer.addChild(starText);

      const def = getUnitDefinition(unit.definitionId);
      const classLetter = (def?.class ?? '?')[0];
      const label = new Text({
        text: classLetter,
        style: new TextStyle({ fontSize: 10, fill: 0xffffff, fontWeight: 'bold' }),
      });
      label.anchor.set(0.5);
      label.position.set(px, py);
      this.unitLayer.addChild(label);
    }
  }

  destroy() { this.app.destroy(false); }
}
