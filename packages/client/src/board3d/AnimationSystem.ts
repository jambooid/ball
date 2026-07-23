import * as THREE from 'three';
import type { BattleEvent } from '@ball/engine';

export type AnimationState = 'idle' | 'walking' | 'attacking' | 'damaged' | 'dying' | 'dead' | 'celebrating';

interface UnitAnimationState {
  state: AnimationState;
  progress: number;
  duration: number;
  attackTargetId: string | null;
  hitFlashTime: number;
}

export class AnimationSystem {
  private unitStates = new Map<string, UnitAnimationState>();
  private unitGroups = new Map<string, THREE.Group>();
  private time = 0;

  registerUnit(unitId: string, group: THREE.Group): void {
    this.unitGroups.set(unitId, group);
    if (!this.unitStates.has(unitId)) {
      this.unitStates.set(unitId, {
        state: 'idle',
        progress: 0,
        duration: 1,
        attackTargetId: null,
        hitFlashTime: 0
      });
    }
  }

  unregisterUnit(unitId: string): void {
    this.unitGroups.delete(unitId);
  }

  handleBattleEvent(event: BattleEvent): void {
    if (event.sourceId) {
      const sourceState = this.unitStates.get(event.sourceId);
      if (sourceState && (event.type === 'damage_dealt' || event.type === 'crit_damage' || event.type === 'attack')) {
        this.triggerAttack(event.sourceId, event.targetId || null);
      }
    }

    if (event.targetId) {
      const targetState = this.unitStates.get(event.targetId);
      if (targetState) {
        if (event.type === 'damage_dealt' || event.type === 'crit_damage') {
          this.triggerDamage(event.targetId);
        } else if (event.type === 'dodge') {
          this.triggerDodge(event.targetId);
        } else if (event.type === 'death') {
          this.triggerDeath(event.targetId);
        }
      }
    }
  }

  triggerAttack(unitId: string, targetId: string | null): void {
    const state = this.unitStates.get(unitId);
    if (state && (state.state === 'idle' || state.state === 'walking' || state.progress > 0.6)) {
      state.state = 'attacking';
      state.progress = 0;
      state.duration = 0.55;
      state.attackTargetId = targetId;
    }
  }

  triggerDamage(unitId: string): void {
    const state = this.unitStates.get(unitId);
    if (state && state.state !== 'dying' && state.state !== 'dead') {
      state.state = 'damaged';
      state.progress = 0;
      state.duration = 0.35;
      state.hitFlashTime = 0.22;
    }
  }

  triggerDodge(unitId: string): void {
    const state = this.unitStates.get(unitId);
    if (state && state.state !== 'dying' && state.state !== 'dead') {
      state.state = 'damaged';
      state.progress = 0;
      state.duration = 0.45;
    }
  }

  triggerDeath(unitId: string): void {
    const state = this.unitStates.get(unitId);
    if (state && state.state !== 'dying' && state.state !== 'dead') {
      state.state = 'dying';
      state.progress = 0;
      state.duration = 1.1;
    }
  }

  update(delta: number): void {
    this.time += delta;

    for (const [unitId, state] of this.unitStates) {
      const group = this.unitGroups.get(unitId);
      if (!group) continue;

      state.progress += delta;

      if (state.progress >= state.duration) {
        if (state.state === 'dying') {
          state.state = 'dead';
          state.progress = 0;
          state.duration = 999999;
        } else if (state.state !== 'dead' && state.state !== 'idle') {
          state.state = 'idle';
          state.progress = 0;
          state.duration = 1;
        }
      }

      this.applyAnimation(group, state);
    }
  }

  private applyAnimation(group: THREE.Group, state: UnitAnimationState): void {
    const t = state.progress / state.duration;

    switch (state.state) {
      case 'idle':
        this.applyQIdleAnimation(group, t);
        break;
      case 'walking':
        this.applyQWalkingAnimation(group, t);
        break;
      case 'attacking':
        this.applyQAttackAnimation(group, t);
        break;
      case 'damaged':
        this.applyQDamagedAnimation(group, t, state.hitFlashTime);
        break;
      case 'dying':
        this.applyQDyingAnimation(group, t);
        break;
      case 'dead':
        group.visible = false;
        break;
    }
  }

  // ==========================================
  // Q版闲置动画 - 活泼可爱!
  // ==========================================
  private applyQIdleAnimation(group: THREE.Group, t: number): void {
    group.visible = true;

    // 身体弹性呼吸 (Q版特色!)
    const breathe = Math.sin(this.time * 2.2) * 0.025;
    group.position.y = breathe;

    // 轻微左右摇摆
    group.rotation.y = Math.sin(this.time * 1.4) * 0.1;

    group.traverse((obj) => {
      // 头部跟着呼吸轻微晃动
      if (obj.userData.isHead) {
        obj.position.y = 1.0 + Math.sin(this.time * 2.2) * 0.015;
        obj.rotation.z = Math.sin(this.time * 1.8) * 0.04;
      }

      // 浮动法球 - 活泼跳动
      if (obj.userData.isFloatingOrb) {
        obj.position.y = 1.15 + Math.sin(this.time * 3.2) * 0.08;
        obj.rotation.y += 0.045;
        obj.scale.setScalar(1 + Math.sin(this.time * 2.5) * 0.12);
      }

      // 光环 - 脉冲发光
      if (obj.userData.isHalo) {
        obj.rotation.z += 0.02;
        const s = 1 + Math.sin(this.time * 2.8) * 0.08;
        obj.scale.setScalar(s);
      }

      // 星星 - 上下弹跳
      if (obj.userData.isStars) {
        obj.rotation.z = Math.sin(this.time * 2.2) * 0.12;
        obj.children.forEach((star, i) => {
          star.position.y = 1.55 + Math.sin(this.time * 3.0 + i * 1.2) * 0.04;
          star.rotation.z += 0.025;
        });
      }

      // 法杖水晶 - 旋转发光
      if (obj.userData.isOrb) {
        obj.rotation.y += 0.035;
        obj.rotation.x += 0.015;
      }

      // 眼睛 - 偶尔眨眼!
      if (obj.userData.isPupil) {
        const blinkCycle = this.time % 4.0;
        if (blinkCycle > 3.85 && blinkCycle < 3.95) {
          obj.scale.y = 0.1 + Math.sin((blinkCycle - 3.85) * Math.PI * 10) * 0.9;
        } else {
          obj.scale.y = 1;
        }
      }
    });
  }

  // ==========================================
  // Q版走路动画 - 蹦蹦跳跳!
  // ==========================================
  private applyQWalkingAnimation(group: THREE.Group, t: number): void {
    group.visible = true;

    const walkCycle = Math.sin(this.time * 7.5);

    // 身体上下弹跳 (Q版!)
    group.position.y = Math.abs(walkCycle) * 0.05;

    // 身体前倾
    group.rotation.x = 0.06;

    // 左右摇摆配合步伐
    group.rotation.z = walkCycle * 0.08;

    group.traverse((obj) => {
      if (obj.userData.isLeftLeg) {
        obj.rotation.x = walkCycle * 0.45;
      }
      if (obj.userData.isRightLeg) {
        obj.rotation.x = -walkCycle * 0.45;
      }
      if (obj.userData.isLeftArm) {
        obj.rotation.z = 0.2 - walkCycle * 0.25;
      }
      if (obj.userData.isRightArm) {
        obj.rotation.z = -0.2 + walkCycle * 0.25;
      }
    });
  }

  // ==========================================
  // Q版攻击动画 - 夸张有力!
  // ==========================================
  private applyQAttackAnimation(group: THREE.Group, t: number): void {
    group.visible = true;

    let attackCurve: number;
    let bodyLean: number;

    if (t < 0.18) {
      // 蓄力 - 向后倾斜
      const localT = t / 0.18;
      attackCurve = -easeOutQuad(localT) * 0.07;
      bodyLean = -easeOutQuad(localT) * 0.15;
    } else if (t < 0.4) {
      // 快速出击!
      const localT = (t - 0.18) / 0.22;
      attackCurve = -0.07 + easeOutBack(localT) * 0.35;
      bodyLean = -0.15 + easeOutBack(localT) * 0.4;
    } else if (t < 0.7) {
      // 保持姿势
      const localT = (t - 0.4) / 0.3;
      attackCurve = 0.28 - easeInOutQuad(localT) * 0.1;
      bodyLean = 0.25 - easeInOutQuad(localT) * 0.15;
    } else {
      // 恢复
      const localT = (t - 0.7) / 0.3;
      attackCurve = 0.18 * (1 - easeOutQuad(localT));
      bodyLean = 0.1 * (1 - easeOutQuad(localT));
    }

    group.position.z = attackCurve;
    group.rotation.x = bodyLean;

    // 武器挥舞 - 夸张角度
    const swingT = Math.max(0, Math.min(1, (t - 0.12) / 0.35));
    const swingAngle = Math.sin(swingT * Math.PI) * 1.1;

    group.traverse((obj) => {
      if (obj.userData.isWeapon) {
        obj.rotation.z = swingAngle;
        obj.rotation.x = Math.sin(swingT * Math.PI) * 0.4;
      }
      if (obj.userData.isRightArm) {
        obj.rotation.z = -0.2 - swingAngle * 0.55;
      }
    });
  }

  // ==========================================
  // Q版受击动画 - 夸张弹跳!
  // ==========================================
  private applyQDamagedAnimation(group: THREE.Group, t: number, flashTime: number): void {
    group.visible = true;

    // 向后弹跳 - Q版效果
    const bounce = Math.sin(t * Math.PI) * 0.18;
    const sideStep = Math.sin(t * Math.PI) * Math.sin(this.time * 5) * 0.1;
    group.position.z = -bounce;
    group.position.x = sideStep;

    // 身体旋转
    group.rotation.y = Math.sin(t * Math.PI) * 0.25;
    group.rotation.z = Math.sin(t * Math.PI) * 0.12;

    const flashIntensity = Math.max(0, 1 - t / (flashTime / 0.3));
    this.setEmissive(group, flashIntensity, 0xffffff);
  }

  // ==========================================
  // Q版死亡动画 - 戏剧性倒下!
  // ==========================================
  private applyQDyingAnimation(group: THREE.Group, t: number): void {
    group.visible = true;

    if (t < 0.15) {
      const localT = t / 0.15;
      group.rotation.x = easeOutQuad(localT) * 0.35;
      group.position.y = Math.sin(localT * Math.PI) * 0.05;
    } else if (t < 0.4) {
      const localT = (t - 0.15) / 0.25;
      group.rotation.x = 0.35 + easeOutQuad(localT) * 1.0;
      group.position.y = -easeOutQuad(localT) * 0.35;
    } else if (t < 0.7) {
      const localT = (t - 0.4) / 0.3;
      group.rotation.x = 1.35 + easeOutQuad(localT) * 0.35;
      group.position.y = -0.35 - easeOutQuad(localT) * 0.2;
      group.rotation.z = Math.sin(localT * Math.PI) * 0.2;
    } else {
      const localT = (t - 0.7) / 0.3;
      group.rotation.x = 1.7;
      group.position.y = -0.55;
    }

    const fadeStart = 0.55;
    const fadeT = Math.max(0, (t - fadeStart) / (1 - fadeStart));
    this.setOpacity(group, 1 - fadeT);
  }

  private setEmissive(group: THREE.Group, intensity: number, color: number = 0xffffff): void {
    const materials = group.userData.materials as THREE.Material[];
    if (!materials) return;

    for (const mat of materials) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (intensity > 0) {
          mat.emissive.setHex(color);
          mat.emissiveIntensity = intensity * 2.2;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
    }
  }

  private setOpacity(group: THREE.Group, opacity: number): void {
    const materials = group.userData.materials as THREE.Material[];
    if (!materials) return;

    for (const mat of materials) {
      mat.transparent = true;
      mat.opacity = opacity;
    }
  }

  resetUnit(unitId: string): void {
    const state = this.unitStates.get(unitId);
    const group = this.unitGroups.get(unitId);

    if (state) {
      state.state = 'idle';
      state.progress = 0;
      state.duration = 1;
      state.hitFlashTime = 0;
    }

    if (group) {
      group.visible = true;
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      this.setOpacity(group, 1);
      this.setEmissive(group, 0);
    }
  }

  resetAll(): void {
    for (const unitId of this.unitStates.keys()) {
      this.resetUnit(unitId);
    }
  }

  getTime(): number {
    return this.time;
  }
}

function easeOutQuad(t: number): number {
  return t * (2 - t);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
