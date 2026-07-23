import * as THREE from 'three';
import type { GameState, BattleEvent, HexCoord, Unit } from '@ball/engine';
import { hexTo3DPosition } from './HexUtils3D';

interface FloatingText {
  mesh: THREE.Sprite;
  life: number;
  maxLife: number;
  startY: number;
  startPos: THREE.Vector3;
  velocity: THREE.Vector3;
}

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  rotationVelocity: THREE.Vector3;
}

export class EffectsSystem {
  private scene: THREE.Scene;
  private floatingTexts: FloatingText[] = [];
  private particles: Particle[] = [];
  private persistentEffects: Map<string, THREE.Object3D> = new Map();
  private time = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  handleBattleEvent(event: BattleEvent, gameState: GameState): void {
    const targetUnit = this.findUnitById(event.targetId, gameState);
    const sourceUnit = this.findUnitById(event.sourceId, gameState);

    switch (event.type) {
      case 'damage_dealt':
        if (targetUnit?.position) {
          const pos = hexTo3DPosition(targetUnit.position, 0.5);
          this.spawnQDamageNumber(pos, event.value ?? 0, false);
          this.spawnQHitParticles(pos, 0xe74c3c, 18);
          this.spawnQImpactRing(pos, 0xe74c3c);
        }
        if (sourceUnit?.position) {
          const sourcePos = hexTo3DPosition(sourceUnit.position, 0.5);
          this.spawnQAttackTrail(sourcePos, targetUnit?.position ?? undefined);
        }
        break;

      case 'crit_damage':
        if (targetUnit?.position) {
          const pos = hexTo3DPosition(targetUnit.position, 0.5);
          this.spawnQDamageNumber(pos, event.value ?? 0, true);
          this.spawnQHitParticles(pos, 0xffd700, 30);
          this.spawnQImpactRing(pos, 0xffd700);
          this.spawnQStarBurst(pos, 0xffd700);
        }
        break;

      case 'dodge':
        if (targetUnit?.position) {
          const pos = hexTo3DPosition(targetUnit.position, 0.5);
          this.spawnQMissText(pos);
          this.spawnQDodgeEffect(pos);
        }
        break;

      case 'death':
        if (targetUnit?.position) {
          const pos = hexTo3DPosition(targetUnit.position, 0.5);
          this.spawnQDeathEffect(pos);
          this.spawnQExplosion(pos);
        }
        break;

      case 'ability_cast':
        if (sourceUnit?.position) {
          const pos = hexTo3DPosition(sourceUnit.position, 0.5);
          this.spawnQCastEffect(pos);
        }
        break;

      case 'heal':
        if (targetUnit?.position) {
          const pos = hexTo3DPosition(targetUnit.position, 0.5);
          this.spawnQHealEffect(pos, event.value ?? 0);
        }
        break;
    }
  }

  private findUnitById(unitId: string | undefined, gameState: GameState): Unit | null {
    if (!unitId) return null;
    for (const player of gameState.players) {
      const unit = [...player.board, ...player.bench].find(u => u.id === unitId);
      if (unit) return unit;
    }
    return null;
  }

  // ==========================================
  // Q版伤害数字 - 大! 活泼!
  // ==========================================
  private createQTextSprite(text: string, color: string, scale: number = 1, fontSize: number = 72): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 加粗描边 - Q版风格
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 多层描边增加立体感
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(text, canvas.width / 2 + 2, canvas.height / 2 + 2);

    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);

    // 主填充
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillText(text, canvas.width / 2 - 1, canvas.height / 2 - 1);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false
    });

    const sprite = new THREE.Sprite(material);
    sprite.scale.set(1.6 * scale, 0.8 * scale, 1);

    return sprite;
  }

  spawnQDamageNumber(pos: { x: number; y: number; z: number }, value: number, isCrit: boolean): void {
    const text = isCrit ? `${value}!` : `-${value}`;
    const color = isCrit ? '#ffd700' : '#ff5555';
    const scale = isCrit ? 1.6 : 1.1;
    const fontSize = isCrit ? 90 : 70;

    const sprite = this.createQTextSprite(text, color, scale, fontSize);
    sprite.position.set(
      pos.x + (Math.random() - 0.5) * 0.35,
      pos.y + 1.2,
      pos.z
    );

    this.scene.add(sprite);
    this.floatingTexts.push({
      mesh: sprite,
      life: 0,
      maxLife: isCrit ? 1.3 : 1.0,
      startY: pos.y + 1.2,
      startPos: new THREE.Vector3(pos.x, pos.y + 1.2, pos.z),
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 0.4,
        0,
        (Math.random() - 0.5) * 0.2
      )
    });
  }

  spawnQMissText(pos: { x: number; y: number; z: number }): void {
    const sprite = this.createQTextSprite('MISS!', '#88ccff', 1.3, 80);
    sprite.position.set(pos.x, pos.y + 1.2, pos.z);

    this.scene.add(sprite);
    this.floatingTexts.push({
      mesh: sprite,
      life: 0,
      maxLife: 1.0,
      startY: pos.y + 1.2,
      startPos: new THREE.Vector3(pos.x, pos.y + 1.2, pos.z),
      velocity: new THREE.Vector3(0, 0, 0)
    });
  }

  spawnQHealEffect(pos: { x: number; y: number; z: number }, value: number): void {
    const sprite = this.createQTextSprite(`+${value}`, '#44ff88', 1.2, 75);
    sprite.position.set(pos.x, pos.y + 1.0, pos.z);

    this.scene.add(sprite);
    this.floatingTexts.push({
      mesh: sprite,
      life: 0,
      maxLife: 1.2,
      startY: pos.y + 1.0,
      startPos: new THREE.Vector3(pos.x, pos.y + 1.0, pos.z),
      velocity: new THREE.Vector3(0, 0, 0)
    });

    // 上升的爱心粒子
    for (let i = 0; i < 15; i++) {
      const delay = i * 0.05;
      setTimeout(() => {
        this.spawnQParticle(
          new THREE.Vector3(
            pos.x + (Math.random() - 0.5) * 0.4,
            pos.y + 0.4 + Math.random() * 0.2,
            pos.z + (Math.random() - 0.5) * 0.4
          ),
          new THREE.Vector3(
            (Math.random() - 0.5) * 0.8,
            1.5 + Math.random() * 1.5,
            (Math.random() - 0.5) * 0.8
          ),
          0x44ff88,
          0.8 + Math.random() * 0.4,
          0.06 + Math.random() * 0.04
        );
      }, delay * 1000);
    }
  }

  // ==========================================
  // Q版粒子效果 - 圆润!
  // ==========================================
  spawnQHitParticles(pos: { x: number; y: number; z: number }, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 3;
      const ySpeed = 1.5 + Math.random() * 3;

      this.spawnQParticle(
        new THREE.Vector3(pos.x, pos.y + 0.8, pos.z),
        new THREE.Vector3(
          Math.cos(angle) * speed,
          ySpeed,
          Math.sin(angle) * speed
        ),
        color,
        0.5 + Math.random() * 0.4,
        0.05 + Math.random() * 0.07
      );
    }
  }

  private spawnQParticle(
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    color: number,
    lifetime: number,
    size: number
  ): void {
    // 用圆球粒子 - Q版
    const geoTypes = [
      () => new THREE.IcosahedronGeometry(size, 0),
      () => new THREE.SphereGeometry(size, 10, 10),
      () => new THREE.CylinderGeometry(size * 0.6, size * 0.6, size * 1.5, 10)
    ];
    const geometry = geoTypes[Math.floor(Math.random() * geoTypes.length)]();

    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);

    this.scene.add(mesh);
    this.particles.push({
      mesh,
      velocity: velocity.clone(),
      life: 0,
      maxLife: lifetime,
      startScale: 1,
      rotationVelocity: new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      )
    });
  }

  // ==========================================
  // Q版冲击环 - 扩散!
  // ==========================================
  spawnQImpactRing(pos: { x: number; y: number; z: number }, color: number): void {
    const ringGeo = new THREE.RingGeometry(0.08, 0.2, 40);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(pos.x, pos.y + 0.08, pos.z);
    ring.rotation.x = -Math.PI / 2;

    this.scene.add(ring);

    const startTime = this.time;
    const animate = () => {
      const elapsed = this.time - startTime;
      const t = Math.min(1, elapsed / 0.55);

      ring.scale.setScalar(1 + t * 4.5);
      ringMat.opacity = 0.9 * (1 - t);

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        this.scene.remove(ring);
        ring.geometry.dispose();
        ringMat.dispose();
      }
    };
    animate();
  }

  // ==========================================
  // Q版暴击星爆 - 大!
  // ==========================================
  spawnQStarBurst(pos: { x: number; y: number; z: number }, color: number): void {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const sparkGeo = new THREE.BoxGeometry(0.025, 0.025, 0.28);
      const sparkMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1
      });
      const spark = new THREE.Mesh(sparkGeo, sparkMat);
      spark.position.set(pos.x, pos.y + 1.0, pos.z);
      spark.rotation.z = angle;

      this.scene.add(spark);

      const startTime = this.time;
      const startY = pos.y + 1.0;
      const animate = () => {
        const elapsed = this.time - startTime;
        const t = Math.min(1, elapsed / 0.55);

        const dist = t * 1.5;
        spark.position.x = pos.x + Math.cos(angle) * dist;
        spark.position.y = startY + Math.sin(angle) * dist * 0.4 + t * 0.4;
        spark.position.z = pos.z + Math.sin(angle) * dist;
        spark.scale.setScalar(1 - t * 0.75);
        sparkMat.opacity = 1 - t;

        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          this.scene.remove(spark);
          spark.geometry.dispose();
          sparkMat.dispose();
        }
      };
      animate();
    }
  }

  // ==========================================
  // Q版闪避效果 - 咻!
  // ==========================================
  spawnQDodgeEffect(pos: { x: number; y: number; z: number }): void {
    const ghostGeo = new THREE.SphereGeometry(0.45, 18, 14);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x88ccff,
      transparent: true,
      opacity: 0.55,
      wireframe: true
    });
    const ghost = new THREE.Mesh(ghostGeo, ghostMat);
    ghost.position.set(pos.x, pos.y + 0.8, pos.z);

    this.scene.add(ghost);

    const startTime = this.time;
    const animate = () => {
      const elapsed = this.time - startTime;
      const t = Math.min(1, elapsed / 0.45);

      ghost.scale.setScalar(1 + t * 0.8);
      ghostMat.opacity = 0.55 * (1 - t);

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        this.scene.remove(ghost);
        ghost.geometry.dispose();
        ghostMat.dispose();
      }
    };
    animate();

    for (let i = 0; i < 25; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 2.5;
      this.spawnQParticle(
        new THREE.Vector3(pos.x, pos.y + 0.8, pos.z),
        new THREE.Vector3(
          Math.cos(angle) * speed,
          Math.random() * 2.5,
          Math.sin(angle) * speed
        ),
        0x88ccff,
        0.45,
        0.055
      );
    }
  }

  // ==========================================
  // Q版死亡效果 - 啊!
  // ==========================================
  spawnQDeathEffect(pos: { x: number; y: number; z: number }): void {
    const sprite = this.createQTextSprite('💀', '#ff4444', 2.0, 100);
    sprite.position.set(pos.x, pos.y + 1.35, pos.z);

    this.scene.add(sprite);
    this.floatingTexts.push({
      mesh: sprite,
      life: 0,
      maxLife: 1.6,
      startY: pos.y + 1.35,
      startPos: new THREE.Vector3(pos.x, pos.y + 1.35, pos.z),
      velocity: new THREE.Vector3(0, 0, 0)
    });
  }

  // ==========================================
  // Q版爆炸效果 - 轰!
  // ==========================================
  spawnQExplosion(pos: { x: number; y: number; z: number }): void {
    for (let k = 0; k < 3; k++) {
      setTimeout(() => {
        const ringGeo = new THREE.TorusGeometry(0.3, 0.03, 14, 36);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xff4444,
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(pos.x, pos.y + 0.4 + k * 0.25, pos.z);
        ring.rotation.x = -Math.PI / 2;

        const startTime = this.time;
        const animate = () => {
          const elapsed = this.time - startTime;
          const t = Math.min(1, elapsed / 0.6);
          ring.scale.setScalar(1 + t * 5);
          ringMat.opacity = 0.7 * (1 - t);
          if (t < 1) requestAnimationFrame(animate);
        };
        animate();
      }, k * 80);
    }

    for (let i = 0; i < 50; i++) {
      const phi = Math.acos(-1 + (2 * i) / 50);
      const theta = Math.sqrt(50 * Math.PI) * phi;
      const speed = 2.5 + Math.random() * 3.5;

      this.spawnQParticle(
        new THREE.Vector3(pos.x, pos.y + 0.8, pos.z),
        new THREE.Vector3(
          Math.cos(theta) * Math.sin(phi) * speed,
          Math.sin(theta) * Math.sin(phi) * speed + 2,
          Math.cos(phi) * speed
        ),
        i % 3 === 0 ? 0xff4444 : i % 3 === 1 ? 0xffaa00 : 0xff6600,
        0.7 + Math.random() * 0.4,
        0.07 + Math.random() * 0.08
      );
    }
  }

  // ==========================================
  // Q版攻击轨迹 - 咻!
  // ==========================================
  spawnQAttackTrail(fromPos: { x: number; y: number; z: number }, toHex: HexCoord | undefined): void {
    if (!toHex) return;

    const toPos = hexTo3DPosition(toHex, 0.5);
    const trailCount = 12;

    for (let i = 0; i < trailCount; i++) {
      const t = i / trailCount;
      const particleGeo = new THREE.SphereGeometry(0.06, 10, 10);
      const particleMat = new THREE.MeshBasicMaterial({
        color: 0xffee88,
        transparent: true,
        opacity: 0.85
      });
      const particle = new THREE.Mesh(particleGeo, particleMat);

      particle.position.set(
        fromPos.x + (toPos.x - fromPos.x) * t,
        fromPos.y + 0.8 + (toPos.y - fromPos.y) * t,
        fromPos.z + (toPos.z - fromPos.z) * t
      );

      const startTime = this.time;
      const delay = i * 0.02;
      const animate = () => {
        const elapsed = Math.max(0, this.time - startTime - delay);
        const t = Math.min(1, elapsed / 0.35);

        particle.scale.setScalar(1 - t);
        particleMat.opacity = 0.85 * (1 - t);

        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          this.scene.remove(particle);
          particle.geometry.dispose();
          particleMat.dispose();
        }
      };
      animate();
    }
  }

  // ==========================================
  // Q版施法效果 - 嘭!
  // ==========================================
  spawnQCastEffect(pos: { x: number; y: number; z: number }): void {
    const circleGeo = new THREE.RingGeometry(0.35, 0.5, 50);
    const circleMat = new THREE.MeshBasicMaterial({
      color: 0xaa66ff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    const circle = new THREE.Mesh(circleGeo, circleMat);
    circle.position.set(pos.x, pos.y + 0.05, pos.z);
    circle.rotation.x = -Math.PI / 2;

    this.scene.add(circle);

    const startTime = this.time;
    const animate = () => {
      const elapsed = this.time - startTime;
      const t = Math.min(1, elapsed / 0.85);

      circle.position.y = pos.y + 0.05 + t * 1.4;
      circle.scale.setScalar(1 + t);
      circle.rotation.z += 0.06;
      circleMat.opacity = 0.9 * (1 - t);

      if (t < 1) requestAnimationFrame(animate);
    };
    animate();

    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 0.5;
      this.spawnQParticle(
        new THREE.Vector3(
          pos.x + Math.cos(angle) * radius,
          pos.y + 0.2 + Math.random() * 0.2,
          pos.z + Math.sin(angle) * radius
        ),
        new THREE.Vector3(
          (Math.random() - 0.5) * 0.7,
          2.0 + Math.random() * 2.5,
          (Math.random() - 0.5) * 0.7
        ),
        0xaa66ff,
        0.9,
        0.06
      );
    }
  }

  update(delta: number): void {
    this.time += delta;

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += delta;

      const t = ft.life / ft.maxLife;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const easeOutCubic = t * t * t;

      ft.mesh.position.y = ft.startY + easeOut * 1.3;
      ft.mesh.position.x = ft.startPos.x + ft.velocity.x * easeOutCubic;
      ft.mesh.position.z = ft.startPos.z + ft.velocity.z * easeOutCubic;

      const material = ft.mesh.material as THREE.SpriteMaterial;
      material.opacity = 1 - t;

      const scaleT = Math.sin(t * Math.PI);
      const baseScale = 1 + scaleT * 0.25;
      ft.mesh.scale.set(1.6 * baseScale, 0.8 * baseScale, 1);

      if (ft.life >= ft.maxLife) {
        this.scene.remove(ft.mesh);
        const mat = ft.mesh.material;
        if (Array.isArray(mat)) mat.forEach(m => m.dispose());
        else mat.dispose();
        this.floatingTexts.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += delta;

      p.velocity.y -= 7 * delta;
      p.mesh.position.addScaledVector(p.velocity, delta);
      p.mesh.rotation.x += p.rotationVelocity.x * delta;
      p.mesh.rotation.y += p.rotationVelocity.y * delta;
      p.mesh.rotation.z += p.rotationVelocity.z * delta;

      const t = p.life / p.maxLife;
      const material = p.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = 1 - t;
      p.mesh.scale.setScalar(1 - t * 0.5);

      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        const mat = p.mesh.material;
        if (Array.isArray(mat)) mat.forEach(m => m.dispose());
        else mat.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  clearAll(): void {
    for (const ft of this.floatingTexts) {
      this.scene.remove(ft.mesh);
      const mat = ft.mesh.material;
      if (Array.isArray(mat)) mat.forEach(m => m.dispose());
      else mat.dispose();
    }
    this.floatingTexts = [];

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
    }
    this.particles = [];

    for (const effect of this.persistentEffects.values()) {
      this.scene.remove(effect);
    }
    this.persistentEffects.clear();
  }
}
