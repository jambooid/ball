import * as THREE from 'three';
import type { GameState, HexCoord, Unit } from '@ball/engine';
import { createHexGrid, createSelectionHighlight } from './HexGrid3D';
import { createUnitModel } from './Unit3D';
import { AnimationSystem } from './AnimationSystem';
import { EffectsSystem } from './EffectsSystem';
import { hexTo3DPosition, TEAM_COLORS, HEX_TILE_HEIGHT } from './HexUtils3D';
import { pixelToHex } from '../board/HexUtils';

export class ThreeRenderer {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private hexTiles: Map<string, THREE.Mesh> = new Map();
  private unitMeshes = new Map<string, THREE.Group>();
  private boardGroup: THREE.Group;
  private highlight: THREE.Mesh;
  private animationSystem: AnimationSystem;
  private effectsSystem: EffectsSystem;
  private lastEventCount = 0;
  private lastPhase: string | null = null;
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    this.camera.position.set(0, 9, 7);
    this.camera.lookAt(0, 0.2, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true
    });
    this.renderer.setSize(560, 560, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Lights
    this.setupLights();

    // Create hex grid
    const { group, tiles } = createHexGrid();
    this.boardGroup = group;
    this.hexTiles = tiles;
    this.scene.add(this.boardGroup);

    // Create highlight
    this.highlight = createSelectionHighlight();
    this.scene.add(this.highlight);

    // Systems
    this.animationSystem = new AnimationSystem();
    this.effectsSystem = new EffectsSystem(this.scene);

    // Raycasting
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
  }

  /**
   * Setup scene lighting
   */
  private setupLights(): void {
    // Ambient light
    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambient);

    // Main directional light (sun)
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 50;
    dirLight.shadow.camera.left = -15;
    dirLight.shadow.camera.right = 15;
    dirLight.shadow.camera.top = 15;
    dirLight.shadow.camera.bottom = -15;
    this.scene.add(dirLight);

    // Fill light from opposite side
    const fillLight = new THREE.DirectionalLight(0x6688cc, 0.3);
    fillLight.position.set(-8, 10, -8);
    this.scene.add(fillLight);
  }

  /**
   * Initialize the renderer
   */
  async init(): Promise<void> {
    // Initial render
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Main render function - called on every game state update
   */
  render(gameState: GameState, selectedUnitId: string | null, delta: number = 1 / 60): void {
    // Check for phase transitions
    if (gameState.phase === 'PREPARATION' && this.lastPhase !== 'PREPARATION') {
      // Entering PREPARATION - reset effects
      this.effectsSystem.clearAll();
      this.animationSystem.resetAll();
    }
    this.lastPhase = gameState.phase;

    // Sync units from game state
    this.syncUnits(gameState);

    // Process battle events
    this.processBattleEvents(gameState);

    // Update animations
    this.animationSystem.update(delta, gameState);

    // Update effects
    this.effectsSystem.update(delta);

    // Update selection highlight
    this.updateSelectionHighlight(gameState, selectedUnitId);

    // Render the scene
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Sync unit meshes with game state
   */
  private syncUnits(gameState: GameState): void {
    const human = gameState.players.find(p => p.isHuman);
    const opponent = gameState.players.find(p => !p.isHuman && p.status === 'alive');

    const allUnits: Array<{ unit: Unit; teamColor: number }> = [];

    // Add human units
    if (human) {
      for (const unit of human.board) {
        if (unit.position && unit.currentHp > 0) {
          allUnits.push({ unit, teamColor: TEAM_COLORS.human });
        }
      }
    }

    // Add opponent units only during battle/result
    if (gameState.phase === 'BATTLE' || gameState.phase === 'RESULT') {
      if (opponent) {
        for (const unit of opponent.board) {
          if (unit.position && unit.currentHp > 0) {
            allUnits.push({ unit, teamColor: TEAM_COLORS.opponent });
          }
        }
      }
    }

    const currentUnitIds = new Set(allUnits.map(u => u.unit.id));

    // Remove units that are no longer present
    for (const [unitId, mesh] of this.unitMeshes) {
      if (!currentUnitIds.has(unitId)) {
        this.scene.remove(mesh);
        this.unitMeshes.delete(unitId);
        this.animationSystem.unregisterUnit(unitId);
      }
    }

    // Add or update units
    for (const { unit, teamColor } of allUnits) {
      let mesh = this.unitMeshes.get(unit.id);

      // Create mesh if it doesn't exist
      if (!mesh) {
        mesh = createUnitModel({
          definitionId: unit.definitionId,
          teamColor,
          starLevel: unit.starLevel
        });
        this.unitMeshes.set(unit.id, mesh);
        this.scene.add(mesh);
        this.animationSystem.registerUnit(unit.id, mesh);
      }

      // Update position
      const pos3d = hexTo3DPosition(unit.position!, HEX_TILE_HEIGHT);
      mesh.position.x = pos3d.x;
      mesh.position.z = pos3d.z;
      // Note: Y is controlled by animations
    }
  }

  /**
   * Process battle events to trigger effects and animations
   */
  private processBattleEvents(gameState: GameState): void {
    const newEvents = gameState.battleEvents.slice(this.lastEventCount);
    this.lastEventCount = gameState.battleEvents.length;

    for (const event of newEvents) {
      this.effectsSystem.handleBattleEvent(event, gameState);
      this.animationSystem.handleBattleEvent(event);
    }
  }

  /**
   * Update the selection highlight
   */
  private updateSelectionHighlight(gameState: GameState, selectedUnitId: string | null): void {
    if (!selectedUnitId) {
      this.highlight.visible = false;
      return;
    }

    // Find selected unit
    const human = gameState.players.find(p => p.isHuman);
    const selectedUnit = human
      ? [...human.board, ...human.bench].find(u => u.id === selectedUnitId)
      : null;

    if (selectedUnit?.position) {
      const pos3d = hexTo3DPosition(selectedUnit.position, 0);
      this.highlight.position.x = pos3d.x;
      this.highlight.position.z = pos3d.z;
      this.highlight.visible = true;

      // Pulse animation
      const time = performance.now() / 1000;
      const pulse = 0.8 + Math.sin(time * 4) * 0.2;
      this.highlight.scale.setScalar(pulse);
    } else {
      this.highlight.visible = false;
    }
  }

  /**
   * Convert screen coordinates to hex coordinates
   * Uses raycasting for accurate 3D picking
   */
  screenToHex(clientX: number, clientY: number): HexCoord | null {
    const rect = this.canvas.getBoundingClientRect();

    // Convert to normalized device coordinates (-1 to +1)
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.mouse.set(x, y);
    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Get all tile meshes for raycasting
    const tileMeshes: THREE.Mesh[] = [];
    this.hexTiles.forEach(tile => tileMeshes.push(tile));

    // Raycast
    const intersects = this.raycaster.intersectObjects(tileMeshes, false);

    if (intersects.length > 0) {
      const tile = intersects[0].object as THREE.Mesh;
      return tile.userData.hexCoord as HexCoord;
    }

    return null;
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.effectsSystem.clearAll();
    this.renderer.dispose();

    // Dispose geometries and materials
    this.hexTiles.forEach(tile => {
      tile.geometry.dispose();
      if (Array.isArray(tile.material)) {
        tile.material.forEach(m => m.dispose());
      } else {
        tile.material.dispose();
      }
    });
  }
}
