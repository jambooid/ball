import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Race, Class } from '@ball/engine';

export interface UnitModelConfig {
  modelPath: string;
  scale: number;
  yOffset: number;
  animationClips: {
    idle: string;
    walk: string;
    attack: string;
    death: string;
  };
}

export interface LoadedUnitAsset {
  group: THREE.Group;
  animations: Map<string, THREE.AnimationClip>;
  mixer: THREE.AnimationMixer | null;
}

export class AssetManager {
  private gltfLoader: GLTFLoader;
  private loadingManager: THREE.LoadingManager;
  private modelCache = new Map<string, LoadedUnitAsset>();
  private loadPromises = new Map<string, Promise<LoadedUnitAsset>>();
  ready = false;

  private modelConfigs: Record<string, UnitModelConfig> = {
    human_warrior: {
      modelPath: '/assets/models/human_warrior.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    human_archer: {
      modelPath: '/assets/models/human_archer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Shoot', death: 'Death' }
    },
    human_mage: {
      modelPath: '/assets/models/human_mage.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    human_healer: {
      modelPath: '/assets/models/human_healer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    human_tank: {
      modelPath: '/assets/models/human_tank.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    human_assassin: {
      modelPath: '/assets/models/human_assassin.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Stab', death: 'Death' }
    },
    elf_warrior: {
      modelPath: '/assets/models/elf_warrior.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    elf_archer: {
      modelPath: '/assets/models/elf_archer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Shoot', death: 'Death' }
    },
    elf_mage: {
      modelPath: '/assets/models/elf_mage.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    elf_healer: {
      modelPath: '/assets/models/elf_healer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    elf_tank: {
      modelPath: '/assets/models/elf_tank.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    elf_assassin: {
      modelPath: '/assets/models/elf_assassin.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Stab', death: 'Death' }
    },
    orc_warrior: {
      modelPath: '/assets/models/orc_warrior.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    orc_archer: {
      modelPath: '/assets/models/orc_archer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Shoot', death: 'Death' }
    },
    orc_mage: {
      modelPath: '/assets/models/orc_mage.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    orc_healer: {
      modelPath: '/assets/models/orc_healer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    orc_tank: {
      modelPath: '/assets/models/orc_tank.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    orc_assassin: {
      modelPath: '/assets/models/orc_assassin.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Stab', death: 'Death' }
    },
    undead_warrior: {
      modelPath: '/assets/models/undead_warrior.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    undead_archer: {
      modelPath: '/assets/models/undead_archer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Shoot', death: 'Death' }
    },
    undead_mage: {
      modelPath: '/assets/models/undead_mage.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    undead_healer: {
      modelPath: '/assets/models/undead_healer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    undead_tank: {
      modelPath: '/assets/models/undead_tank.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    undead_assassin: {
      modelPath: '/assets/models/undead_assassin.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Stab', death: 'Death' }
    },
    beast_warrior: {
      modelPath: '/assets/models/beast_warrior.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    beast_archer: {
      modelPath: '/assets/models/beast_archer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Shoot', death: 'Death' }
    },
    beast_mage: {
      modelPath: '/assets/models/beast_mage.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    beast_healer: {
      modelPath: '/assets/models/beast_healer.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    },
    beast_tank: {
      modelPath: '/assets/models/beast_tank.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    beast_assassin: {
      modelPath: '/assets/models/beast_assassin.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Stab', death: 'Death' }
    },
    dragon_warrior: {
      modelPath: '/assets/models/dragon_warrior.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
    },
    phoenix_mage: {
      modelPath: '/assets/models/phoenix_mage.glb',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Cast', death: 'Death' }
    }
  };

  constructor() {
    this.loadingManager = new THREE.LoadingManager();
    this.gltfLoader = new GLTFLoader(this.loadingManager);

    this.loadingManager.onLoad = () => {
      this.ready = true;
      console.log('[AssetManager] All assets loaded');
    };

    this.loadingManager.onProgress = (url, loaded, total) => {
      console.log(`[AssetManager] Loading ${url}: ${loaded}/${total}`);
    };

    this.loadingManager.onError = (url) => {
      console.warn(`[AssetManager] Failed to load ${url}, will use procedural fallback`);
    };
  }

  registerModelConfig(unitId: string, config: UnitModelConfig): void {
    this.modelConfigs[unitId] = config;
  }

  getModelConfig(definitionId: string, race: Race, cls: Class): UnitModelConfig {
    if (this.modelConfigs[definitionId]) {
      return this.modelConfigs[definitionId];
    }

    const genericId = `${race.toLowerCase()}_${cls.toLowerCase()}`;
    if (this.modelConfigs[genericId]) {
      return this.modelConfigs[genericId];
    }

    return {
      modelPath: '',
      scale: 0.8,
      yOffset: 0,
      animationClips: { idle: 'idle', walk: 'walk', attack: 'attack', death: 'death' }
    };
  }

  async loadUnitModel(
    definitionId: string,
    race: Race,
    cls: Class
  ): Promise<LoadedUnitAsset> {
    if (this.modelCache.has(definitionId)) {
      return this.cloneFromCache(definitionId);
    }

    if (this.loadPromises.has(definitionId)) {
      const loaded = await this.loadPromises.get(definitionId)!;
      return this.cloneFromCache(definitionId);
    }

    const config = this.getModelConfig(definitionId, race, cls);

    if (!config.modelPath) {
      const placeholder = this.createPlaceholderAsset();
      this.modelCache.set(definitionId, placeholder);
      return placeholder;
    }

    const loadPromise = this.loadGLTFModel(config.modelPath, config.scale)
      .then(asset => {
        this.modelCache.set(definitionId, asset);
        this.loadPromises.delete(definitionId);
        return asset;
      })
      .catch(err => {
        console.warn(`[AssetManager] Using procedural fallback for ${definitionId}:`, err.message);
        this.loadPromises.delete(definitionId);
        const placeholder = this.createPlaceholderAsset();
        this.modelCache.set(definitionId, placeholder);
        return placeholder;
      });

    this.loadPromises.set(definitionId, loadPromise);
    return loadPromise;
  }

  private cloneFromCache(definitionId: string): LoadedUnitAsset {
    const cached = this.modelCache.get(definitionId)!;
    const group = cached.group.clone();
    const mixer = cached.mixer ? new THREE.AnimationMixer(group) : null;

    const animations = new Map<string, THREE.AnimationClip>();
    cached.animations.forEach((clip, name) => {
      animations.set(name, clip.clone());
    });

    return { group, animations, mixer };
  }

  private async loadGLTFModel(path: string, scale: number): Promise<LoadedUnitAsset> {
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        path,
        (gltf) => {
          const group = new THREE.Group();
          const model = gltf.scene;
          model.scale.setScalar(scale);
          model.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
            }
          });
          group.add(model);

          const animations = new Map<string, THREE.AnimationClip>();
          if (gltf.animations && gltf.animations.length > 0) {
            for (const clip of gltf.animations) {
              animations.set(clip.name, clip);
            }
          }

          const mixer = animations.size > 0 ? new THREE.AnimationMixer(group) : null;

          resolve({ group, animations, mixer });
        },
        undefined,
        (err) => reject(err)
      );
    });
  }

  private createPlaceholderAsset(): LoadedUnitAsset {
    return {
      group: new THREE.Group(),
      animations: new Map(),
      mixer: null
    };
  }

  getCachedModel(definitionId: string): LoadedUnitAsset | undefined {
    return this.modelCache.get(definitionId);
  }

  clear(): void {
    this.modelCache.clear();
  }
}

export const assetManager = new AssetManager();
