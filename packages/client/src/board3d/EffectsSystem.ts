import * as THREE from 'three';
import type { GameState, BattleEvent, HexCoord, Unit } from '@ball/engine';
import { hexTo3DPosition } from './HexUtils3D';

interface FloatingText {
  mesh: THREE.Sprite;
  life: number;
  maxLife: number;
  startY: number;
}

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class EffectsSystem {
  private scene: THREE.Scene;
  private floatingTexts: FloatingText[] = [];
  private particles: Particle[] = [];
  private canvasCache = new Map<string, HTMLCanvasElement>();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /**
   * Handle battle events to spawn effects
   */
  handleBattleEvent(event: BattleEvent, gameState: GameState): void {
    const targetUnit = this.findUnitById(event.targetId, gameState);
    if (!targetUnit?.position) return;

    const pos = hexTo3DPosition(targetUnit.position, 0.5);

    switch (event.type) {
      case 'damage_dealt':
        this.spawnDamageNumber(pos, event.value ?? 0, false);
        this.spawnHitParticles(pos, 0xe74c3c, 8);
        break;
      case 'crit_damage':
        this.spawnDamageNumber(pos, event.value ?? 0, true);
        this.spawnHitParticles(pos, 0xffd700, 15);
        break;
      case 'dodge':
        this.spawnMissText(pos);
        break;
      case 'death':
        this.spawnDeathEffect(pos);
        break;
    }
  }

  /**
   * Find a unit by ID from game state
   */
  private findUnitById(unitId: string | undefined, gameState: GameState): Unit | null {
    if (!unitId) return null;

    for (const player of gameState.players) {
      const unit = [...player.board, ...player.bench].find(u => u.id === unitId);
      if (unit) return unit;
    }
    return null;
  }

  /**
   * Spawn floating damage number
   */
  spawnDamageNumber(pos: { x: number; y: number; z: number }, value: number, isCrit: boolean): void {
    const text = isCrit ? `-${value} CRIT!` : `-${value}`;
    const color = isCrit ? '#ffd700' : '#e74c3c';
    const scale = isCrit ? 1.3 : 1;

    const sprite = this.createTextSprite(text, color, scale);
    sprite.position.set(pos.x, pos.y + 1.2, pos.z);

    this.scene.add(sprite);
    this.floatingTexts.push({
      mesh: sprite,
      life: 0,
      maxLife: 1.2,
      startY: pos.y + 1.2
    });
  }

  /**
   * Spawn "MISS" text
   */
  spawnMissText(pos: { x: number; y: number; z: number }): void {
    const sprite = this.createTextSprite('MISS', '#aaaaaa', 1);
    sprite.position.set(pos.x, pos.y + 1.2, pos.z);

    this.scene.add(sprite);
    this.floatingTexts.push({
      mesh: sprite,
      life: 0,
      maxLife: 1,
      startY: pos.y + 1.2
    });
  }

  /**
   * Spawn death effect
   */
  spawnDeathEffect(pos: { x: number; y: number; z: number }): void {
    this.spawnHitParticles(pos, 0xff4444, 20);

    // Add a skull emoji via text sprite
    const sprite = this.createTextSprite('💀', '#ff6666', 1.5);
    sprite.position.set(pos.x, pos.y + 1.3, pos.z);
    this.scene.add(sprite);
    this.floatingTexts.push({
      mesh: sprite,
      life: 0,
      maxLife: 1.5,
      startY: pos.y + 1.3
    });
  }

  /**
   * Create a text sprite using canvas
   */
  private createTextSprite(text: string, color: string, scale: number = 1): THREE.Sprite {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;

    // Double resolution for sharpness
    canvas.width = 512;
    canvas.height = 256;

    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Outline for readability
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);

    // Fill
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true
    });

    const sprite = new THREE.Sprite(material);
    sprite.scale.set(1.5 * scale, 0.75 * scale, 1);

    return sprite;
  }

  /**
   * Spawn hit particles
   */
  spawnHitParticles(pos: { x: number; y: number; z: number }, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const geometry = new THREE.BoxGeometry(0.05, 0.05, 0.05);
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(pos.x, pos.y + 0.8, pos.z);

      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 3,
        Math.random() * 2 + 1,
        (Math.random() - 0.5) * 3
      );

      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.3
      });
    }
  }

  /**
   * Update effects
   */
  update(delta: number): void {
    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += delta;

      const t = ft.life / ft.maxLife;
      const easeOut = 1 - Math.pow(1 - t, 3);

      // Rise up
      ft.mesh.position.y = ft.startY + easeOut * 0.8;

      // Fade out
      const material = ft.mesh.material as THREE.SpriteMaterial;
      material.opacity = 1 - t;

      // Scale up then down
      const scaleT = Math.sin(t * Math.PI);
      const baseScale = 1 + scaleT * 0.3;
      ft.mesh.scale.set(1.5 * baseScale, 0.75 * baseScale, 1);

      if (ft.life >= ft.maxLife) {
        this.scene.remove(ft.mesh);
        const mat = ft.mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach(m => m.dispose());
        } else {
          mat.dispose();
        }
        this.floatingTexts.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += delta;

      // Apply gravity
      p.velocity.y -= 5 * delta;

      // Move
      p.mesh.position.addScaledVector(p.velocity, delta);

      // Rotate
      p.mesh.rotation.x += delta * 5;
      p.mesh.rotation.y += delta * 3;

      // Fade out and shrink
      const t = p.life / p.maxLife;
      const material = p.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = 1 - t;
      p.mesh.scale.setScalar(1 - t * 0.5);

      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        const mat = p.mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach(m => m.dispose());
        } else {
          mat.dispose();
        }
        this.particles.splice(i, 1);
      }
    }
  }

  /**
   * Clear all effects
   */
  clearAll(): void {
    for (const ft of this.floatingTexts) {
      this.scene.remove(ft.mesh);
      const mat = ft.mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach(m => m.dispose());
      } else {
        mat.dispose();
      }
    }
    this.floatingTexts = [];

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      const mat = p.mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach(m => m.dispose());
      } else {
        mat.dispose();
      }
    }
    this.particles = [];
  }
}
