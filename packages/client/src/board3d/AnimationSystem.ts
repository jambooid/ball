import * as THREE from 'three';
import type { GameState, BattleEvent, Unit } from '@ball/engine';

export type AnimationState = 'idle' | 'walking' | 'attacking' | 'damaged' | 'dying' | 'dead';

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

  /**
   * Register a unit for animation
   */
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

  /**
   * Unregister a unit
   */
  unregisterUnit(unitId: string): void {
    this.unitGroups.delete(unitId);
  }

  /**
   * Handle battle events to trigger animations
   */
  handleBattleEvent(event: BattleEvent): void {
    if (event.sourceId) {
      const sourceState = this.unitStates.get(event.sourceId);
      if (sourceState && event.type === 'damage_dealt' || event.type === 'crit_damage') {
        this.triggerAttack(event.sourceId, event.targetId || null);
      }
    }

    if (event.targetId) {
      const targetState = this.unitStates.get(event.targetId);
      if (targetState) {
        if (event.type === 'damage_dealt' || event.type === 'crit_damage' || event.type === 'dodge') {
          this.triggerDamage(event.targetId);
        } else if (event.type === 'death') {
          this.triggerDeath(event.targetId);
        }
      }
    }
  }

  /**
   * Trigger attack animation
   */
  triggerAttack(unitId: string, targetId: string | null): void {
    const state = this.unitStates.get(unitId);
    if (state && (state.state === 'idle' || state.progress > 0.5)) {
      state.state = 'attacking';
      state.progress = 0;
      state.duration = 0.4;
      state.attackTargetId = targetId;
    }
  }

  /**
   * Trigger damage animation
   */
  triggerDamage(unitId: string): void {
    const state = this.unitStates.get(unitId);
    if (state && state.state !== 'dying' && state.state !== 'dead') {
      state.state = 'damaged';
      state.progress = 0;
      state.duration = 0.25;
      state.hitFlashTime = 0.15;
    }
  }

  /**
   * Trigger death animation
   */
  triggerDeath(unitId: string): void {
    const state = this.unitStates.get(unitId);
    if (state && state.state !== 'dying' && state.state !== 'dead') {
      state.state = 'dying';
      state.progress = 0;
      state.duration = 0.8;
    }
  }

  /**
   * Update animations
   */
  update(delta: number, gameState: GameState | null): void {
    this.time += delta;

    // Update all registered units
    for (const [unitId, state] of this.unitStates) {
      const group = this.unitGroups.get(unitId);
      if (!group) continue;

      state.progress += delta;

      // Handle state transitions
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

      // Apply animation based on state
      this.applyAnimation(unitId, group, state, delta);
    }
  }

  /**
   * Apply animation to a unit group
   */
  private applyAnimation(unitId: string, group: THREE.Group, state: UnitAnimationState, delta: number): void {
    const t = state.progress / state.duration;

    switch (state.state) {
      case 'idle':
        this.applyIdleAnimation(group, t);
        break;
      case 'attacking':
        this.applyAttackAnimation(group, t);
        break;
      case 'damaged':
        this.applyDamagedAnimation(group, t, state.hitFlashTime);
        break;
      case 'dying':
        this.applyDyingAnimation(group, t);
        break;
      case 'dead':
        group.visible = false;
        break;
    }
  }

  /**
   * Idle animation - subtle breathing and rotation
   */
  private applyIdleAnimation(group: THREE.Group, t: number): void {
    group.visible = true;
    const bobAmount = Math.sin(this.time * 2) * 0.02;
    const rotateAmount = Math.sin(this.time * 1.5) * 0.05;

    group.position.y = bobAmount;
    group.rotation.y = rotateAmount;

    // Animate floating orb if present
    group.traverse((obj) => {
      if (obj.userData.isFloatingOrb) {
        obj.position.y = 1.1 + Math.sin(this.time * 3) * 0.05;
        obj.rotation.y += 0.03;
      }
      if (obj.userData.isHalo) {
        obj.rotation.z += 0.01;
      }
      if (obj.userData.isStars) {
        obj.rotation.z = Math.sin(this.time * 2) * 0.1;
      }
    });
  }

  /**
   * Attack animation - lunge forward and swing
   */
  private applyAttackAnimation(group: THREE.Group, t: number): void {
    group.visible = true;

    // Attack curve: forward then back
    const attackCurve = t < 0.3
      ? t / 0.3
      : t < 0.6
        ? 1 - (t - 0.3) / 0.3
        : 0;

    group.position.z = attackCurve * 0.15;

    // Swing weapon
    const swingAngle = Math.sin(t * Math.PI) * 0.5;
    group.traverse((obj) => {
      if (obj.userData.isWeapon) {
        obj.rotation.z = swingAngle;
      }
    });
  }

  /**
   * Damaged animation - flash white and flinch
   */
  private applyDamagedAnimation(group: THREE.Group, t: number, flashTime: number): void {
    group.visible = true;

    // Flinch backward
    const flinch = Math.sin(t * Math.PI) * 0.08;
    group.position.z = -flinch;

    // Flash white
    const flashIntensity = Math.max(0, 1 - t / (flashTime / 0.25));
    this.setEmissive(group, flashIntensity);
  }

  /**
   * Dying animation - collapse to ground
   */
  private applyDyingAnimation(group: THREE.Group, t: number): void {
    group.visible = true;

    // Collapse and sink
    const collapse = Math.min(1, t * 2);
    group.rotation.x = collapse * 0.8;
    group.position.y = -collapse * 0.3;

    // Fade out
    const fadeStart = 0.5;
    const fadeT = Math.max(0, (t - fadeStart) / (1 - fadeStart));
    this.setOpacity(group, 1 - fadeT);
  }

  /**
   * Set emissive intensity for hit flash effect
   */
  private setEmissive(group: THREE.Group, intensity: number): void {
    const materials = group.userData.materials as THREE.Material[];
    if (!materials) return;

    for (const mat of materials) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (intensity > 0) {
          mat.emissive.setHex(0xffffff);
          mat.emissiveIntensity = intensity * 2;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
    }
  }

  /**
   * Set opacity for fade effect
   */
  private setOpacity(group: THREE.Group, opacity: number): void {
    const materials = group.userData.materials as THREE.Material[];
    if (!materials) return;

    for (const mat of materials) {
      mat.transparent = true;
      mat.opacity = opacity;
    }
  }

  /**
   * Reset a unit to idle state (when respawning after battle)
   */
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

  /**
   * Reset all units
   */
  resetAll(): void {
    for (const unitId of this.unitStates.keys()) {
      this.resetUnit(unitId);
    }
  }
}
