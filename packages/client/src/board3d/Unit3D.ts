import * as THREE from 'three';
import { getUnitDefinition } from '@ball/engine';
import type { Race, Class } from '@ball/engine';
import { RACE_COLORS } from './HexUtils3D';

interface UnitModelOptions {
  definitionId: string;
  teamColor: number;
  starLevel: number;
}

/**
 * Create a stylized low-poly unit model
 */
export function createUnitModel({ definitionId, teamColor, starLevel }: UnitModelOptions): THREE.Group {
  const def = getUnitDefinition(definitionId);
  const group = new THREE.Group();
  group.userData.definitionId = definitionId;

  const race = (def?.race ?? 'Human') as Race;
  const cls = (def?.class ?? 'Warrior') as Class;
  const raceColor = RACE_COLORS[race] ?? RACE_COLORS.Human;

  // Body - different shapes for different races
  const body = createBody(race, raceColor);
  group.add(body);

  // Head
  const head = createHead(race, raceColor);
  group.add(head);

  // Class-specific weapon/accessories
  const accessories = createClassAccessories(cls, raceColor);
  for (const accessory of accessories) {
    group.add(accessory);
  }

  // Team indicator ring
  const teamRing = createTeamRing(teamColor);
  group.add(teamRing);

  // Star level indicators
  if (starLevel > 1) {
    const stars = createStars(starLevel);
    group.add(stars);
  }

  // Scale up units to be more visible
  group.scale.setScalar(0.9);

  // Store original materials for animation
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

  return group;
}

/**
 * Create body geometry based on race
 */
function createBody(race: Race, color: number): THREE.Mesh {
  let geometry: THREE.BufferGeometry;

  switch (race) {
    case 'Orc':
      geometry = new THREE.CylinderGeometry(0.28, 0.35, 0.7, 8);
      break;
    case 'Beast':
      geometry = new THREE.CapsuleGeometry(0.22, 0.4, 6, 8);
      break;
    case 'Undead':
      geometry = new THREE.BoxGeometry(0.45, 0.65, 0.45);
      break;
    case 'Elf':
      geometry = new THREE.CylinderGeometry(0.2, 0.26, 0.7, 8);
      break;
    default:
      geometry = new THREE.CylinderGeometry(0.23, 0.3, 0.7, 8);
  }

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.7,
    metalness: 0.1
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0.5;
  mesh.castShadow = true;
  mesh.userData.isBody = true;
  return mesh;
}

/**
 * Create head geometry based on race
 */
function createHead(race: Race, color: number): THREE.Mesh {
  let geometry: THREE.BufferGeometry;
  let scale = 1;

  switch (race) {
    case 'Orc':
      geometry = new THREE.BoxGeometry(0.35, 0.35, 0.35);
      scale = 1.1;
      break;
    case 'Beast':
      geometry = new THREE.SphereGeometry(0.18, 8, 6);
      break;
    case 'Undead':
      geometry = new THREE.BoxGeometry(0.26, 0.26, 0.26);
      break;
    case 'Elf':
      geometry = new THREE.SphereGeometry(0.16, 8, 6);
      break;
    default:
      geometry = new THREE.SphereGeometry(0.17, 8, 6);
  }

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.6,
    metalness: 0.05
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 1.05;
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  mesh.userData.isHead = true;
  return mesh;
}

/**
 * Create class-specific accessories
 */
function createClassAccessories(cls: Class, raceColor: number): THREE.Object3D[] {
  const accessories: THREE.Object3D[] = [];

  switch (cls) {
    case 'Warrior':
      accessories.push(createSword());
      accessories.push(createShield());
      break;
    case 'Archer':
      accessories.push(createBow());
      break;
    case 'Mage':
      accessories.push(createStaff());
      accessories.push(createFloatingOrb(raceColor));
      break;
    case 'Healer':
      accessories.push(createMace());
      accessories.push(createHalo());
      break;
    case 'Assassin':
      accessories.push(createDagger(0.18, 0));
      accessories.push(createDagger(-0.18, 0));
      break;
    case 'Tank':
      accessories.push(createBigShield());
      accessories.push(createHelmet());
      break;
  }

  return accessories;
}

/**
 * Create a sword
 */
function createSword(): THREE.Group {
  const group = new THREE.Group();

  // Blade
  const bladeGeo = new THREE.BoxGeometry(0.06, 0.5, 0.02);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x8899aa, metalness: 0.8, roughness: 0.2 });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0.3, 0.7, 0);
  blade.castShadow = true;
  group.add(blade);

  // Guard
  const guardGeo = new THREE.BoxGeometry(0.18, 0.04, 0.06);
  const guardMat = new THREE.MeshStandardMaterial({ color: 0x664422, metalness: 0.4, roughness: 0.6 });
  const guard = new THREE.Mesh(guardGeo, guardMat);
  guard.position.set(0.3, 0.4, 0);
  guard.castShadow = true;
  group.add(guard);

  // Handle
  const handleGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.15, 6);
  const handle = new THREE.Mesh(handleGeo, guardMat);
  handle.position.set(0.3, 0.3, 0);
  handle.castShadow = true;
  group.add(handle);

  group.userData.isWeapon = true;
  return group;
}

/**
 * Create a shield
 */
function createShield(): THREE.Group {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(0, -0.25);
  shape.lineTo(0.15, -0.15);
  shape.lineTo(0.2, 0.05);
  shape.lineTo(0.15, 0.25);
  shape.lineTo(0, 0.3);
  shape.lineTo(-0.15, 0.25);
  shape.lineTo(-0.2, 0.05);
  shape.lineTo(-0.15, -0.15);
  shape.closePath();

  const shieldGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
  const shieldMat = new THREE.MeshStandardMaterial({ color: 0x667788, metalness: 0.5, roughness: 0.4 });
  const shield = new THREE.Mesh(shieldGeo, shieldMat);
  shield.position.set(-0.28, 0.55, 0);
  shield.castShadow = true;
  group.add(shield);

  // Boss
  const bossGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8);
  const bossMat = new THREE.MeshStandardMaterial({ color: 0xccaa33, metalness: 0.9, roughness: 0.1 });
  const boss = new THREE.Mesh(bossGeo, bossMat);
  boss.position.set(-0.28, 0.55, 0.03);
  boss.rotation.x = Math.PI / 2;
  group.add(boss);

  return group;
}

/**
 * Create a bow
 */
function createBow(): THREE.Group {
  const group = new THREE.Group();

  // Bow curve
  const points = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const angle = (t - 0.5) * Math.PI * 0.7;
    const x = 0.3 + Math.sin(angle) * 0.05;
    const y = 0.4 + Math.cos(angle) * 0.35;
    points.push(new THREE.Vector3(x, y, 0));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.012, 8, false);
  const bowMat = new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.8 });
  const bow = new THREE.Mesh(tubeGeo, bowMat);
  bow.castShadow = true;
  group.add(bow);

  // Bow string
  const stringGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0.3, 0.75, 0),
    new THREE.Vector3(0.3, 0.05, 0)
  ]);
  const stringMat = new THREE.LineBasicMaterial({ color: 0xdddddd });
  const string = new THREE.Line(stringGeo, stringMat);
  group.add(string);

  group.userData.isWeapon = true;
  return group;
}

/**
 * Create a staff
 */
function createStaff(): THREE.Group {
  const group = new THREE.Group();

  // Staff pole
  const staffGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.1, 8);
  const staffMat = new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.7 });
  const staff = new THREE.Mesh(staffGeo, staffMat);
  staff.position.set(0.25, 0.6, 0);
  staff.castShadow = true;
  group.add(staff);

  // Orb on top
  const orbGeo = new THREE.SphereGeometry(0.08, 8, 8);
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x66aaff, emissive: 0x224488, metalness: 0.3, roughness: 0.2 });
  const orb = new THREE.Mesh(orbGeo, orbMat);
  orb.position.set(0.25, 1.2, 0);
  orb.castShadow = true;
  group.add(orb);

  group.userData.isWeapon = true;
  return group;
}

/**
 * Create a floating orb for mage
 */
function createFloatingOrb(raceColor: number): THREE.Mesh {
  const orbGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const orbMat = new THREE.MeshStandardMaterial({
    color: raceColor,
    emissive: (raceColor >> 1) & 0x7f7f7f,
    metalness: 0.5,
    roughness: 0.2,
    transparent: true,
    opacity: 0.9
  });
  const orb = new THREE.Mesh(orbGeo, orbMat);
  orb.position.set(-0.25, 1.1, 0);
  orb.userData.isFloatingOrb = true;
  return orb;
}

/**
 * Create a mace
 */
function createMace(): THREE.Group {
  const group = new THREE.Group();

  const handleGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6);
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.7 });
  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.position.set(0.28, 0.6, 0);
  handle.castShadow = true;
  group.add(handle);

  const headGeo = new THREE.IcosahedronGeometry(0.1, 0);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x8899aa, metalness: 0.7, roughness: 0.3 });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.set(0.28, 0.95, 0);
  head.castShadow = true;
  group.add(head);

  group.userData.isWeapon = true;
  return group;
}

/**
 * Create a halo
 */
function createHalo(): THREE.Mesh {
  const ringGeo = new THREE.TorusGeometry(0.15, 0.015, 8, 16);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffdd88,
    emissive: 0x443311,
    metalness: 0.2,
    roughness: 0.3,
    transparent: true,
    opacity: 0.8
  });
  const halo = new THREE.Mesh(ringGeo, ringMat);
  halo.position.y = 1.35;
  halo.rotation.x = Math.PI / 2;
  halo.userData.isHalo = true;
  return halo;
}

/**
 * Create a dagger
 */
function createDagger(offsetX: number, offsetZ: number): THREE.Group {
  const group = new THREE.Group();

  const bladeGeo = new THREE.BoxGeometry(0.03, 0.3, 0.015);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x8899aa, metalness: 0.8, roughness: 0.2 });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(offsetX, 0.65, offsetZ);
  blade.castShadow = true;
  group.add(blade);

  const handleGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.08, 6);
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x443322, roughness: 0.7 });
  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.position.set(offsetX, 0.46, offsetZ);
  handle.castShadow = true;
  group.add(handle);

  group.userData.isWeapon = true;
  return group;
}

/**
 * Create a big shield for tank
 */
function createBigShield(): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.35);
  shape.lineTo(0.22, -0.2);
  shape.lineTo(0.28, 0.05);
  shape.lineTo(0.2, 0.35);
  shape.lineTo(0, 0.42);
  shape.lineTo(-0.2, 0.35);
  shape.lineTo(-0.28, 0.05);
  shape.lineTo(-0.22, -0.2);
  shape.closePath();

  const shieldGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
  const shieldMat = new THREE.MeshStandardMaterial({ color: 0x556677, metalness: 0.6, roughness: 0.4 });
  const shield = new THREE.Mesh(shieldGeo, shieldMat);
  shield.position.set(-0.3, 0.55, 0);
  shield.castShadow = true;

  const rimGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.01 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xccaa33, metalness: 0.9, roughness: 0.2 });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(-0.3, 0.55, 0.03);
  shield.add(rim);

  return shield;
}

/**
 * Create a helmet
 */
function createHelmet(): THREE.Mesh {
  const helmetGeo = new THREE.SphereGeometry(0.2, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0x667788, metalness: 0.7, roughness: 0.3 });
  const helmet = new THREE.Mesh(helmetGeo, helmetMat);
  helmet.position.y = 1.08;
  helmet.castShadow = true;
  return helmet;
}

/**
 * Create team indicator ring
 */
function createTeamRing(color: number): THREE.Mesh {
  const ringGeo = new THREE.TorusGeometry(0.3, 0.03, 8, 24);
  const ringMat = new THREE.MeshStandardMaterial({
    color,
    emissive: (color >> 2) & 0x3f3f3f,
    metalness: 0.3,
    roughness: 0.5,
    transparent: true,
    opacity: 0.7
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  return ring;
}

/**
 * Create star indicators
 */
function createStars(starLevel: number): THREE.Group {
  const group = new THREE.Group();
  const positions = starLevel === 2 ? [-0.1, 0.1] : [-0.16, 0, 0.16];

  for (let i = 0; i < starLevel; i++) {
    const star = createSingleStar();
    star.position.set(positions[i], 1.55, 0);
    group.add(star);
  }

  group.userData.isStars = true;
  return group;
}

/**
 * Create a single star
 */
function createSingleStar(): THREE.Mesh {
  const shape = new THREE.Shape();
  const outerRadius = 0.08;
  const innerRadius = 0.035;

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005 });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0x443300,
    metalness: 0.6,
    roughness: 0.2
  });
  const star = new THREE.Mesh(starGeo, starMat);
  star.rotation.x = -Math.PI / 2;
  star.castShadow = true;
  return star;
}
