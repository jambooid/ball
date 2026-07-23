import * as THREE from 'three';
import { getUnitDefinition } from '@ball/engine';
import type { Race, Class } from '@ball/engine';
import { RACE_COLORS } from './HexUtils3D';
import { assetManager } from './AssetManager';

interface UnitModelOptions {
  definitionId: string;
  teamColor: number;
  starLevel: number;
}

export async function createUnitModelAsync(options: UnitModelOptions): Promise<THREE.Group> {
  const def = getUnitDefinition(options.definitionId);
  const race = (def?.race ?? 'Human') as Race;
  const cls = (def?.class ?? 'Warrior') as Class;

  try {
    const loadedAsset = await assetManager.loadUnitModel(options.definitionId, race, cls);

    if (loadedAsset && loadedAsset.group.children.length > 0) {
      const group = loadedAsset.group.clone();
      group.userData.definitionId = options.definitionId;
      group.userData.useExternalModel = true;
      group.userData.animations = loadedAsset.animations;
      group.userData.mixer = loadedAsset.mixer ? new THREE.AnimationMixer(group) : null;

      const teamRing = createTeamRing(options.teamColor);
      group.add(teamRing);

      if (options.starLevel > 1) {
        const stars = createQStars(options.starLevel, options.teamColor);
        group.add(stars);
      }

      collectMaterials(group);
      return group;
    }
  } catch (e) {
    console.log('[Unit3D] Using procedural fallback');
  }

  return createProceduralUnitModel(options);
}

export function createUnitModel(options: UnitModelOptions): THREE.Group {
  return createProceduralUnitModel(options);
}

function createProceduralUnitModel(options: UnitModelOptions): THREE.Group {
  const def = getUnitDefinition(options.definitionId);
  const group = new THREE.Group();
  group.userData.definitionId = options.definitionId;
  group.userData.useExternalModel = false;

  const race = (def?.race ?? 'Human') as Race;
  const cls = (def?.class ?? 'Warrior') as Class;
  const raceColor = RACE_COLORS[race] ?? RACE_COLORS.Human;

  const body = createQBody(race, raceColor);
  group.add(body);

  const head = createQHead(race, raceColor);
  group.add(head);

  const gear = createQGear(cls, raceColor);
  for (const item of gear) {
    group.add(item);
  }

  const legs = createQLegs(raceColor);
  group.add(legs);

  const baseRing = createTeamRing(options.teamColor);
  group.add(baseRing);

  if (options.starLevel > 1) {
    const starDisplay = createQStars(options.starLevel, options.teamColor);
    group.add(starDisplay);
  }

  group.scale.setScalar(0.95);
  collectMaterials(group);

  return group;
}

function createQBody(race: Race, color: number): THREE.Group {
  const group = new THREE.Group();
  group.userData.isBody = true;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: color,
    roughness: 0.85,
    metalness: 0.05
  });

  const bodyGeo = new THREE.CapsuleGeometry(0.26, 0.28, 8, 16);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.55;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  if (race === 'Orc') {
    body.scale.set(1.1, 1.05, 1.1);
  } else if (race === 'Elf') {
    body.scale.set(0.9, 1.0, 0.9);
  } else if (race === 'Beast') {
    body.scale.set(1.0, 0.95, 1.15);
  }

  const bellyGeo = new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI);
  const bellyMat = new THREE.MeshStandardMaterial({
    color: adjustColor(color, 20),
    roughness: 0.7
  });
  const belly = new THREE.Mesh(bellyGeo, bellyMat);
  belly.position.set(0, 0.55, 0.23);
  group.add(belly);

  return group;
}

function createQHead(race: Race, color: number): THREE.Group {
  const group = new THREE.Group();
  group.userData.isHead = true;

  const headGeo = new THREE.SphereGeometry(0.32, 20, 16);
  const headMat = new THREE.MeshStandardMaterial({
    color: color,
    roughness: 0.75,
    metalness: 0.05
  });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.0;
  head.castShadow = true;
  group.add(head);

  switch (race) {
    case 'Human':
      addHumanFeatures(group);
      break;
    case 'Elf':
      addElfFeatures(group);
      break;
    case 'Orc':
      addOrcFeatures(group);
      break;
    case 'Undead':
      addUndeadFeatures(group);
      break;
    case 'Beast':
      addBeastFeatures(group);
      break;
  }

  addQEyes(group, race);

  return group;
}

function addHumanFeatures(group: THREE.Group): void {
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x4a3728,
    roughness: 0.9
  });
  const hairGeo = new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 1.2, 0.05);
  hair.scale.set(1.6, 1.2, 1.4);
  group.add(hair);
}

function addElfFeatures(group: THREE.Group): void {
  const earMat = new THREE.MeshStandardMaterial({
    color: 0xd4a5a5,
    roughness: 0.75
  });

  const leftEarGeo = new THREE.ConeGeometry(0.08, 0.25, 12);
  const leftEar = new THREE.Mesh(leftEarGeo, earMat);
  leftEar.position.set(-0.3, 1.05, 0.05);
  leftEar.rotation.z = Math.PI / 2 + 0.4;
  leftEar.rotation.y = 0.2;
  group.add(leftEar);

  const rightEar = leftEar.clone();
  rightEar.position.x = 0.3;
  rightEar.rotation.z = -Math.PI / 2 - 0.4;
  rightEar.rotation.y = -0.2;
  group.add(rightEar);
}

function addOrcFeatures(group: THREE.Group): void {
  const tuskMat = new THREE.MeshStandardMaterial({
    color: 0xffffd0,
    roughness: 0.6
  });

  const leftTuskGeo = new THREE.CylinderGeometry(0.03, 0.055, 0.18, 10);
  const leftTusk = new THREE.Mesh(leftTuskGeo, tuskMat);
  leftTusk.position.set(-0.12, 0.88, 0.26);
  leftTusk.rotation.x = 0.5;
  leftTusk.rotation.z = -0.3;
  group.add(leftTusk);

  const rightTusk = leftTusk.clone();
  rightTusk.position.x = 0.12;
  rightTusk.rotation.z = 0.3;
  group.add(rightTusk);

  const browMat = new THREE.MeshStandardMaterial({
    color: 0x2d1f1f,
    roughness: 0.9
  });
  const browGeo = new THREE.BoxGeometry(0.16, 0.035, 0.05);
  const leftBrow = new THREE.Mesh(browGeo, browMat);
  leftBrow.position.set(-0.1, 1.08, 0.27);
  leftBrow.rotation.z = 0.15;
  group.add(leftBrow);
  const rightBrow = leftBrow.clone();
  rightBrow.position.x = 0.1;
  rightBrow.rotation.z = -0.15;
  group.add(rightBrow);
}

function addUndeadFeatures(group: THREE.Group): void {
  const skullMat = new THREE.MeshStandardMaterial({
    color: 0xe8e0d0,
    roughness: 0.85
  });

  const cheekGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const leftCheek = new THREE.Mesh(cheekGeo, skullMat);
  leftCheek.position.set(-0.15, 0.95, 0.26);
  group.add(leftCheek);
  const rightCheek = leftCheek.clone();
  rightCheek.position.x = 0.15;
  group.add(rightCheek);

  const jawGeo = new THREE.BoxGeometry(0.2, 0.06, 0.06);
  const jaw = new THREE.Mesh(jawGeo, skullMat);
  jaw.position.set(0, 0.83, 0.28);
  group.add(jaw);
}

function addBeastFeatures(group: THREE.Group): void {
  const snoutMat = new THREE.MeshStandardMaterial({
    color: 0x8b6b4a,
    roughness: 0.85
  });

  const snoutGeo = new THREE.CapsuleGeometry(0.09, 0.08, 6, 12);
  const snout = new THREE.Mesh(snoutGeo, snoutMat);
  snout.position.set(0, 0.96, 0.3);
  snout.rotation.x = Math.PI / 2;
  group.add(snout);

  const earMat = new THREE.MeshStandardMaterial({
    color: 0x7a5a3a,
    roughness: 0.8
  });
  const earGeo = new THREE.SphereGeometry(0.1, 12, 12);
  const leftEar = new THREE.Mesh(earGeo, earMat);
  leftEar.position.set(-0.28, 1.12, 0);
  leftEar.scale.set(1, 1.4, 0.8);
  group.add(leftEar);
  const rightEar = leftEar.clone();
  rightEar.position.x = 0.28;
  group.add(rightEar);

  const noseMat = new THREE.MeshStandardMaterial({
    color: 0x2a1a0a,
    roughness: 0.7
  });
  const noseGeo = new THREE.SphereGeometry(0.035, 8, 8);
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.95, 0.38);
  group.add(nose);
}

function addQEyes(group: THREE.Group, race: Race): void {
  const eyeWhiteGeo = new THREE.SphereGeometry(0.075, 12, 12);
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5
  });

  const leftEyeWhite = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
  leftEyeWhite.position.set(-0.1, 1.0, 0.27);
  group.add(leftEyeWhite);

  const rightEyeWhite = leftEyeWhite.clone();
  rightEyeWhite.position.x = 0.1;
  group.add(rightEyeWhite);

  const pupilColor = race === 'Undead' ? 0x00ff88 :
                     race === 'Orc' ? 0xff4444 :
                     0x2244aa;
  const pupilGeo = new THREE.SphereGeometry(0.045, 12, 12);
  const pupilMat = new THREE.MeshStandardMaterial({
    color: pupilColor,
    roughness: 0.3,
    emissive: race === 'Undead' ? 0x004422 : 0x000000,
    emissiveIntensity: race === 'Undead' ? 0.8 : 0
  });

  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  leftPupil.position.set(-0.1, 1.0, 0.33);
  leftPupil.userData.isPupil = true;
  group.add(leftPupil);

  const rightPupil = leftPupil.clone();
  rightPupil.position.x = 0.1;
  rightPupil.userData.isPupil = true;
  group.add(rightPupil);

  const highlightGeo = new THREE.SphereGeometry(0.016, 8, 8);
  const highlightMat = new THREE.MeshBasicMaterial({
    color: 0xffffff
  });
  const leftHl = new THREE.Mesh(highlightGeo, highlightMat);
  leftHl.position.set(-0.07, 1.03, 0.35);
  group.add(leftHl);
  const rightHl = leftHl.clone();
  rightHl.position.x = 0.13;
  group.add(rightHl);
}

function createQLegs(color: number): THREE.Group {
  const group = new THREE.Group();

  const legMat = new THREE.MeshStandardMaterial({
    color: adjustColor(color, -10),
    roughness: 0.85
  });

  const leftLeg = createQLeg(legMat);
  leftLeg.position.set(-0.12, 0.18, 0);
  leftLeg.userData.isLeftLeg = true;
  group.add(leftLeg);

  const rightLeg = createQLeg(legMat);
  rightLeg.position.set(0.12, 0.18, 0);
  rightLeg.userData.isRightLeg = true;
  group.add(rightLeg);

  return group;
}

function createQLeg(material: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();

  const legGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.2, 14);
  const leg = new THREE.Mesh(legGeo, material);
  leg.position.y = -0.08;
  leg.castShadow = true;
  group.add(leg);

  const footGeo = new THREE.SphereGeometry(0.09, 12, 12);
  const foot = new THREE.Mesh(footGeo, material);
  foot.position.set(0, -0.22, 0.04);
  foot.scale.set(1.2, 0.6, 1.6);
  foot.castShadow = true;
  group.add(foot);

  return group;
}

function createQGear(cls: Class, raceColor: number): THREE.Object3D[] {
  const items: THREE.Object3D[] = [];

  switch (cls) {
    case 'Warrior':
      items.push(createQSword());
      items.push(createQShield());
      break;
    case 'Archer':
      items.push(createQBow());
      items.push(createQArrow());
      break;
    case 'Mage':
      items.push(createQStaff());
      items.push(createQOrb());
      break;
    case 'Healer':
      items.push(createQMace());
      items.push(createQHalo());
      break;
    case 'Assassin':
      items.push(createQDagger(0.22, 0.1));
      items.push(createQDagger(-0.22, -0.05));
      break;
    case 'Tank':
      items.push(createQBigShield());
      items.push(createQHelmet());
      break;
  }

  return items;
}

function createQSword(): THREE.Group {
  const group = new THREE.Group();
  group.userData.isWeapon = true;

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xaabbcc,
    metalness: 0.85,
    roughness: 0.25
  });
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x8b7355,
    metalness: 0.4,
    roughness: 0.6
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x4a3020,
    roughness: 0.85
  });

  const bladeGeo = new THREE.BoxGeometry(0.08, 0.42, 0.03);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0.28, 0.7, 0);
  group.add(blade);

  const guardGeo = new THREE.BoxGeometry(0.18, 0.035, 0.06);
  const guard = new THREE.Mesh(guardGeo, guardMat);
  guard.position.set(0.28, 0.46, 0);
  group.add(guard);

  const handleGeo = new THREE.CylinderGeometry(0.035, 0.04, 0.14, 12);
  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.position.set(0.28, 0.37, 0);
  group.add(handle);

  return group;
}

function createQShield(): THREE.Group {
  const group = new THREE.Group();

  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x5a7a9a,
    metalness: 0.5,
    roughness: 0.5
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.8,
    roughness: 0.35
  });

  const shieldGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.05, 24);
  const shield = new THREE.Mesh(shieldGeo, shieldMat);
  shield.position.set(-0.28, 0.6, 0);
  shield.rotation.y = Math.PI / 2;
  shield.castShadow = true;
  group.add(shield);

  const rimGeo = new THREE.TorusGeometry(0.24, 0.015, 12, 32);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(-0.28, 0.6, 0);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);

  const bossGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.04, 16);
  const boss = new THREE.Mesh(bossGeo, rimMat);
  boss.position.set(-0.28, 0.6, 0.02);
  boss.rotation.y = Math.PI / 2;
  group.add(boss);

  return group;
}

function createQBow(): THREE.Group {
  const group = new THREE.Group();
  group.userData.isWeapon = true;

  const bowMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    roughness: 0.85
  });
  const stringMat = new THREE.LineBasicMaterial({
    color: 0xe8dcc0
  });

  const bowPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const angle = (t - 0.5) * Math.PI * 0.8;
    const x = 0.28 + Math.sin(angle) * 0.05;
    const y = 0.4 + Math.cos(angle) * 0.4;
    bowPoints.push(new THREE.Vector3(x, y, 0));
  }
  const bowCurve = new THREE.CatmullRomCurve3(bowPoints);
  const bowGeo = new THREE.TubeGeometry(bowCurve, 32, 0.018, 10, false);
  const bow = new THREE.Mesh(bowGeo, bowMat);
  bow.castShadow = true;
  group.add(bow);

  const stringGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0.28, 0.75, 0),
    new THREE.Vector3(0.28, 0.05, 0)
  ]);
  const string = new THREE.Line(stringGeo, stringMat);
  group.add(string);

  return group;
}

function createQArrow(): THREE.Group {
  const group = new THREE.Group();

  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0x8b6914,
    roughness: 0.85
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0x9ab,
    metalness: 0.7,
    roughness: 0.3
  });

  const shaftGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.3, 8);
  const shaft = new THREE.Mesh(shaftGeo, arrowMat);
  shaft.position.set(0.28, 0.4, 0.02);
  group.add(shaft);

  const tipGeo = new THREE.ConeGeometry(0.035, 0.08, 10);
  const tip = new THREE.Mesh(tipGeo, tipMat);
  tip.position.set(0.28, 0.59, 0.02);
  group.add(tip);

  return group;
}

function createQStaff(): THREE.Group {
  const group = new THREE.Group();
  group.userData.isWeapon = true;

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5a4020,
    roughness: 0.85
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x4488ff,
    emissive: 0x2244aa,
    emissiveIntensity: 0.5,
    metalness: 0.3,
    roughness: 0.15,
    transparent: true,
    opacity: 0.95
  });

  const staffGeo = new THREE.CylinderGeometry(0.02, 0.028, 1.0, 14);
  const staff = new THREE.Mesh(staffGeo, woodMat);
  staff.position.set(0.25, 0.65, 0);
  group.add(staff);

  const crystalGeo = new THREE.IcosahedronGeometry(0.12, 1);
  const crystal = new THREE.Mesh(crystalGeo, crystalMat);
  crystal.position.set(0.25, 1.22, 0);
  crystal.userData.isOrb = true;
  group.add(crystal);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    metalness: 0.8,
    roughness: 0.3
  });
  const ringGeo = new THREE.TorusGeometry(0.035, 0.01, 10, 20);
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0.25, 1.05 + i * 0.06, 0);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
  }

  return group;
}

function createQOrb(): THREE.Mesh {
  const orbGeo = new THREE.IcosahedronGeometry(0.08, 1);
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0x66aaff,
    emissive: 0x3355aa,
    emissiveIntensity: 0.4,
    metalness: 0.4,
    roughness: 0.2,
    transparent: true,
    opacity: 0.9
  });
  const orb = new THREE.Mesh(orbGeo, orbMat);
  orb.position.set(-0.25, 1.15, 0);
  orb.userData.isFloatingOrb = true;
  return orb;
}

function createQMace(): THREE.Group {
  const group = new THREE.Group();
  group.userData.isWeapon = true;

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5a4020,
    roughness: 0.85
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x8899aa,
    metalness: 0.75,
    roughness: 0.35
  });

  const staffGeo = new THREE.CylinderGeometry(0.028, 0.035, 0.45, 12);
  const staff = new THREE.Mesh(staffGeo, woodMat);
  staff.position.set(0.28, 0.58, 0);
  group.add(staff);

  const headGeo = new THREE.IcosahedronGeometry(0.12, 0);
  const head = new THREE.Mesh(headGeo, metalMat);
  head.position.set(0.28, 0.88, 0);
  group.add(head);

  const spikeGeo = new THREE.ConeGeometry(0.025, 0.06, 8);
  const spikeCount = 8;
  for (let i = 0; i < spikeCount; i++) {
    const phi = Math.acos(-1 + (2 * i) / spikeCount);
    const theta = Math.sqrt(spikeCount * Math.PI) * phi;
    const spike = new THREE.Mesh(spikeGeo, metalMat);
    spike.position.set(
      0.28 + Math.cos(theta) * Math.sin(phi) * 0.12,
      0.88 + Math.sin(theta) * Math.sin(phi) * 0.12,
      Math.cos(phi) * 0.12
    );
    spike.lookAt(
      0.28 + Math.cos(theta) * Math.sin(phi) * 0.3,
      0.88 + Math.sin(theta) * Math.sin(phi) * 0.3,
      Math.cos(phi) * 0.3
    );
    group.add(spike);
  }

  return group;
}

function createQHalo(): THREE.Group {
  const group = new THREE.Group();

  const haloMat = new THREE.MeshStandardMaterial({
    color: 0xffe866,
    emissive: 0xffcc22,
    emissiveIntensity: 0.6,
    metalness: 0.2,
    roughness: 0.35,
    transparent: true,
    opacity: 0.9
  });

  const haloGeo = new THREE.TorusGeometry(0.16, 0.018, 12, 32);
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.y = 1.4;
  halo.rotation.x = Math.PI / 2;
  halo.userData.isHalo = true;
  group.add(halo);

  const innerGeo = new THREE.TorusGeometry(0.1, 0.01, 10, 24);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffffaa,
    transparent: true,
    opacity: 0.4
  });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.y = 1.4;
  inner.rotation.x = Math.PI / 2;
  group.add(inner);

  return group;
}

function createQDagger(offsetX: number, offsetZ: number): THREE.Group {
  const group = new THREE.Group();
  group.userData.isWeapon = true;

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xaab,
    metalness: 0.8,
    roughness: 0.3
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x321,
    roughness: 0.9
  });

  const bladeGeo = new THREE.BoxGeometry(0.04, 0.25, 0.02);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(offsetX, 0.68, offsetZ);
  group.add(blade);

  const handleGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.07, 10);
  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.position.set(offsetX, 0.52, offsetZ);
  group.add(handle);

  return group;
}

function createQBigShield(): THREE.Group {
  const group = new THREE.Group();

  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x556677,
    metalness: 0.6,
    roughness: 0.5
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xccaa44,
    metalness: 0.85,
    roughness: 0.35
  });

  const shieldGeo = new THREE.CapsuleGeometry(0.24, 0.28, 8, 20);
  const shield = new THREE.Mesh(shieldGeo, shieldMat);
  shield.position.set(-0.32, 0.6, 0);
  shield.rotation.y = Math.PI / 2;
  shield.scale.set(1.1, 1.1, 0.25);
  shield.castShadow = true;
  group.add(shield);

  const rimGeo = new THREE.TorusGeometry(0.28, 0.018, 12, 32);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(-0.32, 0.6, 0);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);

  const bossGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20);
  const boss = new THREE.Mesh(bossGeo, rimMat);
  boss.position.set(-0.32, 0.6, 0.03);
  boss.rotation.y = Math.PI / 2;
  group.add(boss);

  return group;
}

function createQHelmet(): THREE.Group {
  const group = new THREE.Group();

  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0x667788,
    metalness: 0.75,
    roughness: 0.4
  });

  const helmetGeo = new THREE.SphereGeometry(0.3, 20, 16, 0, Math.PI * 2, 0, Math.PI / 1.5);
  const helmet = new THREE.Mesh(helmetGeo, helmetMat);
  helmet.position.y = 1.02;
  helmet.scale.set(1.1, 1.05, 1.1);
  helmet.castShadow = true;
  group.add(helmet);

  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x1a2a3a,
    metalness: 0.5,
    roughness: 0.6,
    emissive: 0xff4400,
    emissiveIntensity: 0.5
  });
  const visorGeo = new THREE.BoxGeometry(0.24, 0.07, 0.08);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.96, 0.23);
  group.add(visor);

  return group;
}

function createTeamRing(color: number): THREE.Mesh {
  const ringGeo = new THREE.TorusGeometry(0.32, 0.03, 14, 36);
  const ringMat = new THREE.MeshStandardMaterial({
    color: color,
    emissive: (color >> 2) & 0x3f3f3f,
    emissiveIntensity: 0.35,
    metalness: 0.4,
    roughness: 0.55,
    transparent: true,
    opacity: 0.85
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  return ring;
}

function createQStars(starLevel: number, teamColor: number): THREE.Group {
  const group = new THREE.Group();
  group.userData.isStars = true;

  const positions = starLevel === 2 ? [-0.1, 0.1] : [-0.16, 0, 0.16];
  const baseColor = starLevel === 2 ? 0xffd700 : 0xff4444;

  const starMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: starLevel === 2 ? 0xaa8800 : 0xaa2222,
    emissiveIntensity: 0.55,
    metalness: 0.6,
    roughness: 0.25
  });

  const glowMat = new THREE.MeshBasicMaterial({
    color: baseColor,
    transparent: true,
    opacity: 0.35
  });

  for (let i = 0; i < starLevel; i++) {
    const star = createQSingleStar(starMat, glowMat);
    star.position.set(positions[i], 1.55, 0);
    group.add(star);
  }

  return group;
}

function createQSingleStar(starMat: THREE.Material, glowMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  const outerR = 0.09;
  const innerR = 0.04;
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2
  });
  const star = new THREE.Mesh(starGeo, starMat);
  star.rotation.x = -Math.PI / 2;
  star.castShadow = true;
  group.add(star);

  const glowGeo = new THREE.SphereGeometry(0.12, 16, 16);
  const glow = new THREE.Mesh(glowGeo, glowMat);
  group.add(glow);

  return group;
}

function collectMaterials(group: THREE.Group): void {
  const materials: THREE.Material[] = [];
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      if (Array.isArray(obj.material)) {
        materials.push(...obj.material);
      } else {
        materials.push(obj.material);
      }
    }
  });
  group.userData.materials = materials;
}

function adjustColor(color: number, amount: number): number {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 0xff) + amount));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (color & 0xff) + amount));
  return (r << 16) | (g << 8) | b;
}
