import * as THREE from 'three';
import { CATALOG_ITEMS, CHARACTERS, WEAPONS } from '../game/catalog';
import { EquippedLoadout, ScopeId } from '../game/types';
import { makeBoneBumpTexture, makeBoneTexture, makeContactShadowTexture } from './threeHelpers';

let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedBoneTex: THREE.CanvasTexture | null = null;
let sharedBoneBumpTex: THREE.CanvasTexture | null = null;

function getContactShadowTexture() {
  if (!sharedShadowTex) sharedShadowTex = makeContactShadowTexture();
  return sharedShadowTex;
}

function getBoneTextures() {
  if (!sharedBoneTex) sharedBoneTex = makeBoneTexture();
  if (!sharedBoneBumpTex) sharedBoneBumpTex = makeBoneBumpTexture();
  return { boneMap: sharedBoneTex, boneBump: sharedBoneBumpTex };
}

export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material?.dispose();
      }
    }
  });
}

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  weaponMount: THREE.Group;
  backpackMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
}

export function createWeaponMesh(
  weaponId: string,
  weaponSkinId = 'wskin_factory',
  scopeId: ScopeId = 'none'
): THREE.Group {
  const def = WEAPONS[weaponId] || WEAPONS.vx47;
  const skin = CATALOG_ITEMS.find((i) => i.id === weaponSkinId);
  const primaryHex = skin ? new THREE.Color(skin.primaryColor) : new THREE.Color(def.colorPrimary);
  const accentHex = skin ? new THREE.Color(skin.accentColor) : new THREE.Color(def.colorAccent);

  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.35,
    metalness: 0.72,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.85,
    metalness: 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.25,
    metalness: 0.65,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.7,
    roughness: 0.1,
    metalness: 0.85,
  });
  const redDotMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
    roughness: 0.15,
    metalness: 0.5,
  });

  if (def.category === 'Melee') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.18, 10), gripMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.04), accentMat);
    guard.position.y = 0.095;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.42, 0.065), metalMat);
    blade.position.y = 0.31;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.41, 0.015), accentMat);
    edge.position.set(0, 0.31, 0.036);
    group.add(hilt, guard, blade, edge);
    group.rotation.x = Math.PI / 2;
    return group;
  }

  if (def.category === 'Throwable') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.16, 12), metalMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.01, 8, 16), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), gripMat);
    cap.position.y = 0.095;
    group.add(body, ring, cap);
    return group;
  }

  const mountOptic = (targetGroup: THREE.Group, yRail: number, zRail: number) => {
    const effectiveScope =
      scopeId !== 'none' && def.compatibleScopes.includes(scopeId) ? scopeId : 'none';
    if (effectiveScope === 'none') {
      // Iron sights
      const rear = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.016, 0.02), gripMat);
      rear.position.set(0, yRail, zRail - 0.08);
      const front = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.015), accentMat);
      front.position.set(0, yRail, zRail + 0.18);
      targetGroup.add(rear, front);
      return;
    }

    const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.1), gripMat);
    railBase.position.set(0, yRail, zRail);
    targetGroup.add(railBase);

    if (effectiveScope === 'scope_1x') {
      // Open Red Dot Reflex Hood
      const hoodL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.055), gripMat);
      hoodL.position.set(-0.018, yRail + 0.022, zRail);
      const hoodR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.055), gripMat);
      hoodR.position.set(0.018, yRail + 0.022, zRail);
      const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.008, 0.055), gripMat);
      hoodTop.position.set(0, yRail + 0.04, zRail);
      const dotGlass = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.006), redDotMat);
      dotGlass.position.set(0, yRail + 0.022, zRail + 0.01);
      targetGroup.add(hoodL, hoodR, hoodTop, dotGlass);
    } else if (effectiveScope === 'scope_2x') {
      // 2x Compact Prism Tube
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10), gripMat);
      body.rotation.x = Math.PI / 2;
      body.position.set(0, yRail + 0.026, zRail);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), accentMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, yRail + 0.026, zRail + 0.03);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, yRail + 0.026, zRail + 0.055);
      targetGroup.add(body, ring, lens);
    } else if (effectiveScope === 'scope_3x') {
      // 3x Tactical Mid Scope + Turret
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.17, 12), gripMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, yRail + 0.028, zRail + 0.01);
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 8), accentMat);
      turret.position.set(0, yRail + 0.052, zRail);
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.023, 0.05, 12), gripMat);
      bell.rotation.x = Math.PI / 2;
      bell.position.set(0, yRail + 0.028, zRail + 0.09);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, yRail + 0.028, zRail + 0.115);
      targetGroup.add(tube, turret, bell, lens);
    } else {
      // 4x Precision Long ACOG Scope + Sunshade
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.026, 0.23, 12), gripMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, yRail + 0.03, zRail + 0.02);
      const ringA = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 12), accentMat);
      ringA.rotation.x = Math.PI / 2;
      ringA.position.set(0, yRail + 0.03, zRail - 0.03);
      const ringB = ringA.clone();
      ringB.position.z = zRail + 0.05;
      const objBell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.07, 12), gripMat);
      objBell.rotation.x = Math.PI / 2;
      objBell.position.set(0, yRail + 0.03, zRail + 0.14);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, yRail + 0.03, zRail + 0.175);
      targetGroup.add(tube, ringA, ringB, objBell, lens);
    }
  };

  if (def.category === 'Pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.24), metalMat);
    slide.position.set(0, 0.04, 0.06);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.03, 0.21), gripMat);
    frame.position.set(0, 0.005, 0.05);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.12, 0.055), gripMat);
    grip.position.set(0, -0.06, -0.03);
    grip.rotation.x = 0.22;
    const mag = new THREE.Group();
    mag.name = 'magazine';
    const magMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.045), accentMat);
    magMesh.position.set(0, -0.065, -0.03);
    mag.add(magMesh);
    group.add(slide, frame, grip, mag);
    mountOptic(group, 0.072, 0.05);
    return group;
  }

  // Long guns: AR, SMG, Shotgun, Sniper
  const lengthScale =
    def.category === 'Sniper' ? 1.38 : def.category === 'Shotgun' ? 1.1 : def.category === 'SMG' ? 0.72 : 1.0;

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.34 * lengthScale), metalMat);
  receiver.position.set(0, 0.02, 0.08);

  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.07, 0.28 * lengthScale), accentMat);
  handguard.position.set(0, 0.025, 0.36 * lengthScale);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.34 * lengthScale, 10), metalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, 0.56 * lengthScale);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.24), gripMat);
  stock.position.set(0, 0.0, -0.19);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.055), gripMat);
  grip.position.set(0, -0.075, -0.02);
  grip.rotation.x = 0.26;

  const magGroup = new THREE.Group();
  magGroup.name = 'magazine';
  const magMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, def.category === 'SMG' ? 0.19 : 0.15, 0.065),
    gripMat
  );
  magMesh.position.set(0, -0.09, 0.15);
  magMesh.rotation.x = -0.18;
  magGroup.add(magMesh);

  group.add(receiver, handguard, barrel, stock, grip, magGroup);
  mountOptic(group, 0.074, 0.09);

  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });
  return group;
}

/**
 * Builds a complete anatomical Humanoid Barebone Skeleton rig integrated with Character & Vault loadout gear.
 */
export function createCharacterRig(equipped: EquippedLoadout, isTeammate = false): CharacterRig {
  const charDef = CHARACTERS.find((c) => c.id === equipped.characterId) || CHARACTERS[0];
  const topItem = CATALOG_ITEMS.find((i) => i.id === equipped.topId);
  const pantsItem = CATALOG_ITEMS.find((i) => i.id === equipped.pantsId);
  const shoesItem = CATALOG_ITEMS.find((i) => i.id === equipped.shoesId);
  const hatItem = CATALOG_ITEMS.find((i) => i.id === equipped.hatId);
  const packItem = CATALOG_ITEMS.find((i) => i.id === equipped.backpackId);

  const isRawBarebone = equipped.topId === 'top_barebone_raw';
  const topColor = topItem?.primaryColor || charDef.primaryColor;
  const accentColor = topItem?.accentColor || charDef.accentColor;
  const pantsColor = pantsItem?.primaryColor || '#1f2937';
  const bootColor = shoesItem?.primaryColor || '#111827';

  const { boneMap, boneBump } = getBoneTextures();

  // Consistent PBR Bone Material + Joint Socket Material
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: boneMap,
    bumpMap: boneBump,
    bumpScale: 0.038,
    roughness: 0.56,
    metalness: 0.06,
  });
  const marrowMat = new THREE.MeshStandardMaterial({
    color: 0x26211c,
    roughness: 0.78,
    metalness: 0.1,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(topColor),
    roughness: 0.54,
    metalness: 0.28,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isTeammate ? '#38bdf8' : accentColor),
    roughness: 0.26,
    metalness: 0.72,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pantsColor),
    roughness: 0.82,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bootColor),
    roughness: 0.72,
    metalness: 0.16,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isTeammate ? '#38bdf8' : charDef.visorColor),
    emissive: new THREE.Color(isTeammate ? '#0ea5e9' : charDef.visorColor),
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.82,
  });

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Ground Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 24),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);

  // Pelvis / Hip Pivot (y = 0.92)
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  bodyPivot.add(pelvis);

  const sacrum = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 8), boneMat);
  sacrum.position.y = 0.02;
  const iliacL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.17), boneMat);
  iliacL.position.set(-0.11, 0.04, 0);
  iliacL.rotation.z = 0.22;
  const iliacR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.17), boneMat);
  iliacR.position.set(0.11, 0.04, 0);
  iliacR.rotation.z = -0.22;
  const utilityBelt = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.065, 0.23), bootMat);
  utilityBelt.position.y = 0.03;
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.25), accentMat);
  beltBuckle.position.y = 0.03;
  pelvis.add(sacrum, iliacL, iliacR, utilityBelt, beltBuckle);

  // Torso (Lumbar + Thoracic Spine + Ribcage + Clavicles)
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  // Vertebral column (7 visible stacked vertebrae)
  for (let v = 0; v < 7; v++) {
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.052, 8), boneMat);
    vert.position.set(0, 0.04 + v * 0.072, -0.06);
    const spinous = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 0.05), boneMat);
    spinous.position.set(0, 0.04 + v * 0.072, -0.1);
    torso.add(vert, spinous);
  }

  // Dark inner thoracic core so ribcage reads with genuine depth
  const ribCore = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.095, 0.32, 10), marrowMat);
  ribCore.position.set(0, 0.34, 0.0);
  torso.add(ribCore);

  // Sternum + 5 Sculpted Rib Pairs
  const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.27, 0.035), boneMat);
  sternum.position.set(0, 0.35, 0.125);
  torso.add(sternum);

  for (let r = 0; r < 5; r++) {
    const ry = 0.22 + r * 0.062;
    const rw = r === 0 ? 0.115 : r === 4 ? 0.135 : 0.155;
    const ribL = new THREE.Mesh(new THREE.TorusGeometry(rw, 0.016, 6, 12, Math.PI * 0.85), boneMat);
    ribL.rotation.x = Math.PI / 2 + 0.16;
    ribL.rotation.z = Math.PI * 0.56;
    ribL.position.set(-0.025, ry, 0.01);
    const ribR = new THREE.Mesh(new THREE.TorusGeometry(rw, 0.016, 6, 12, Math.PI * 0.85), boneMat);
    ribR.rotation.x = Math.PI / 2 + 0.16;
    ribR.rotation.z = -Math.PI * 0.41;
    ribR.position.set(0.025, ry, 0.01);
    torso.add(ribL, ribR);
  }

  // Clavicles & Scapulae
  const clavL = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.21, 8), boneMat);
  clavL.rotation.z = Math.PI / 2 - 0.14;
  clavL.position.set(-0.12, 0.49, 0.075);
  const clavR = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.21, 8), boneMat);
  clavR.rotation.z = -Math.PI / 2 + 0.14;
  clavR.position.set(0.12, 0.49, 0.075);
  torso.add(clavL, clavR);

  // Tactical Harness / Styled Full Jackets for Lucky Royale Event Sets
  const isShadowJacket =
    equipped.topId === 'top_shadow_strike' ||
    equipped.topId === 'top_valkyrie_violet' ||
    equipped.topId === 'top_incubator_prism' ||
    equipped.topId === 'top_booyah_sakura';
  const isFullPants = equipped.pantsId === 'pants_shadow_strike' || isShadowJacket;

  if (!isRawBarebone) {
    if (isShadowJacket) {
      const neonGlowMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentColor),
        emissive: new THREE.Color(accentColor),
        emissiveIntensity: 1.05,
        roughness: 0.22,
        metalness: 0.55,
      });
      const innerShirtMat = new THREE.MeshStandardMaterial({
        color: 0x0f0d18,
        roughness: 0.78,
        metalness: 0.12,
      });
      // Full inner dark compression shirt + sleek open tactical leather jacket panels
      const innerChest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.24), innerShirtMat);
      innerChest.position.set(0, 0.28, 0.0);
      const jacketBack = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.49, 0.12), armorMat);
      jacketBack.position.set(0, 0.29, -0.075);
      const jacketL = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.48, 0.255), armorMat);
      jacketL.position.set(-0.125, 0.29, 0.01);
      const jacketR = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.48, 0.255), armorMat);
      jacketR.position.set(0.125, 0.29, 0.01);
      // High flared jacket collar + choker clasp
      const collarBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), armorMat);
      collarBack.position.set(0, 0.54, -0.11);
      collarBack.rotation.x = -0.22;
      const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.145, 0.2), armorMat);
      collarL.position.set(-0.145, 0.53, -0.01);
      collarL.rotation.z = 0.26;
      const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.145, 0.2), armorMat);
      collarR.position.set(0.145, 0.53, -0.01);
      collarR.rotation.z = -0.26;
      // Glowing violet / accent lightning trims on jacket front & chest
      const lapelTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.03), neonGlowMat);
      lapelTrimL.position.set(-0.115, 0.31, 0.135);
      lapelTrimL.rotation.z = 0.14;
      const lapelTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.03), neonGlowMat);
      lapelTrimR.position.set(0.115, 0.31, 0.135);
      lapelTrimR.rotation.z = -0.14;
      const chestFlame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.025), neonGlowMat);
      chestFlame.position.set(0.13, 0.29, 0.14);
      chestFlame.rotation.z = 0.35;
      const choker = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.055, 10), innerShirtMat);
      choker.position.set(0, 0.54, 0.0);

      torso.add(
        innerChest,
        jacketBack,
        jacketL,
        jacketR,
        collarBack,
        collarL,
        collarR,
        lapelTrimL,
        lapelTrimR,
        chestFlame,
        choker
      );

      if (equipped.topId === 'top_shadow_strike') {
        // Signature white/silver asymmetrical right shoulder & chest panel from Shadow Strike
        const whiteShoulderMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.36,
          metalness: 0.25,
        });
        const whiteShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.265), whiteShoulderMat);
        whiteShoulder.position.set(-0.13, 0.41, 0.012);
        const whiteCollar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.21), whiteShoulderMat);
        whiteCollar.position.set(-0.148, 0.532, -0.008);
        whiteCollar.rotation.z = 0.26;
        torso.add(whiteShoulder, whiteCollar);
      }
    } else {
      const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.43, 0.28), armorMat);
      strapL.position.set(-0.145, 0.29, 0.0);
      const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.43, 0.28), armorMat);
      strapR.position.set(0.145, 0.29, 0.0);
      const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.03), accentMat);
      chestBadge.position.set(0, 0.39, 0.148);
      const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.065), bootMat);
      pouchL.position.set(-0.13, 0.12, 0.15);
      const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.065), bootMat);
      pouchR.position.set(0.13, 0.12, 0.15);
      torso.add(strapL, strapR, chestBadge, pouchL, pouchR);
    }
  }

  // Backpack Mount
  const backpackMount = new THREE.Group();
  backpackMount.position.set(0, 0.31, -0.17);
  torso.add(backpackMount);

  const packMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(packItem?.primaryColor || '#374151'),
    roughness: 0.55,
    metalness: 0.32,
  });
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.14), packMat);
  const packTop = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 10), packMat);
  packTop.rotation.z = Math.PI / 2;
  packTop.position.y = 0.2;
  const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.065, 0.16), accentMat);
  packTrim.position.y = 0.09;
  backpackMount.add(packBody, packTop, packTrim);

  if (equipped.backpackId === 'pack_shadow_aura') {
    const wingMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(packItem?.accentColor || '#a855f7'),
      emissive: new THREE.Color(packItem?.accentColor || '#a855f7'),
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.7,
    });
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.04), wingMat);
    wingL.position.set(-0.19, 0.12, -0.05);
    wingL.rotation.z = 0.38;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.04), wingMat);
    wingR.position.set(0.19, 0.12, -0.05);
    wingR.rotation.z = -0.38;
    backpackMount.add(wingL, wingR);
  } else if (equipped.backpackId === 'pack_token_cube') {
    const cubeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.82,
    });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), cubeMat);
    cube.position.set(0, 0.05, -0.04);
    cube.rotation.set(0.45, 0.65, 0);
    backpackMount.add(cube);
  }

  // Cervical Spine (Neck) -> Anatomical Skull Head + Articulated Jaw
  const neck = new THREE.Group();
  neck.position.set(0, 0.52, 0);
  torso.add(neck);

  for (let c = 0; c < 3; c++) {
    const cVert = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.036, 8), boneMat);
    cVert.position.y = 0.02 + c * 0.034;
    neck.add(cVert);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.11, 0.01);
  neck.add(head);

  // Cranium dome
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 12), boneMat);
  cranium.scale.set(0.92, 1.05, 1.04);
  cranium.position.set(0, 0.14, -0.01);

  // Upper maxilla + zygomatic cheek ridge
  const maxilla = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.12), boneMat);
  maxilla.position.set(0, 0.065, 0.07);
  const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.06), boneMat);
  cheekL.position.set(-0.075, 0.095, 0.078);
  const cheekR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.06), boneMat);
  cheekR.position.set(0.075, 0.095, 0.078);

  // Dark orbital sockets + glowing tactical Barebone eyes
  const socketL = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.025, 0.04, 8), marrowMat);
  socketL.rotation.x = Math.PI / 2;
  socketL.position.set(-0.046, 0.13, 0.118);
  const socketR = socketL.clone();
  socketR.position.x = 0.046;

  const eyeGlowL = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), visorMat);
  eyeGlowL.position.set(-0.046, 0.13, 0.134);
  const eyeGlowR = eyeGlowL.clone();
  eyeGlowR.position.x = 0.046;

  const nasalCavity = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.04, 4), marrowMat);
  nasalCavity.position.set(0, 0.095, 0.134);

  // Articulated lower mandible (Jaw + dental ridge)
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.055, 0.02);
  const mandible = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.052, 0.115), boneMat);
  mandible.position.set(0, -0.025, 0.045);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.022, 0.022), boneMat);
  teeth.position.set(0, 0.005, 0.095);
  jaw.add(mandible, teeth);

  // Optional Vault Headgear (Beret or Tactical Ear Comms sitting cleanly above skull)
  const helmetMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hatItem?.primaryColor || '#1e293b'),
    roughness: 0.42,
    metalness: 0.45,
  });
  const earCommL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.075, 0.055), accentMat);
  earCommL.position.set(-0.135, 0.135, 0);
  const earCommR = earCommL.clone();
  earCommR.position.x = 0.135;

  head.add(cranium, maxilla, cheekL, cheekR, socketL, socketR, eyeGlowL, eyeGlowR, nasalCavity, jaw, earCommL, earCommR);

  if (hatItem && hatItem.id !== 'hat_none') {
    if (hatItem.id === 'hat_shadow_hair') {
      // Styled Tactical Hero Face + Silver Spiked Hair + Black Face Mask
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xe8c5b0,
        roughness: 0.58,
        metalness: 0.05,
      });
      const faceCore = new THREE.Mesh(new THREE.SphereGeometry(0.139, 14, 12), skinMat);
      faceCore.scale.set(0.93, 1.04, 1.04);
      faceCore.position.set(0, 0.135, -0.004);
      const heroEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, 0.014), visorMat);
      heroEyeL.position.set(-0.044, 0.138, 0.132);
      const heroEyeR = heroEyeL.clone();
      heroEyeR.position.x = 0.044;
      const hairMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.4,
        metalness: 0.22,
      });
      const spikeAngles = [
        [-0.08, 0.26, 0.04, 0.38, -0.25],
        [0.08, 0.26, 0.04, 0.38, 0.25],
        [0, 0.29, 0.02, 0.2, 0],
        [-0.06, 0.25, -0.08, -0.45, -0.28],
        [0.06, 0.25, -0.08, -0.45, 0.28],
        [-0.04, 0.22, 0.11, 0.72, -0.15],
        [0.05, 0.22, 0.11, 0.72, 0.18],
      ];
      spikeAngles.forEach(([sx, sy, sz, rx, rz]) => {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.165, 6), hairMat);
        spike.position.set(sx, sy, sz);
        spike.rotation.set(rx, 0, rz);
        head.add(spike);
      });
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.146, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat
      );
      hairCap.position.set(0, 0.155, -0.018);
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.105, 0.125), marrowMat);
      mask.position.set(0, 0.052, 0.072);
      const maskGlow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.014, 0.016), accentMat);
      maskGlow.position.set(0, 0.052, 0.136);
      head.add(faceCore, heroEyeL, heroEyeR, hairCap, mask, maskGlow);
    } else if (hatItem.id === 'hat_valkyrie_ponytail') {
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xe8c5b0,
        roughness: 0.58,
        metalness: 0.05,
      });
      const faceCore = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 12), skinMat);
      faceCore.scale.set(0.91, 1.04, 1.03);
      faceCore.position.set(0, 0.135, -0.004);
      const heroEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.015, 0.014), visorMat);
      heroEyeL.position.set(-0.042, 0.138, 0.131);
      const heroEyeR = heroEyeL.clone();
      heroEyeR.position.x = 0.042;
      const darkHairMat = new THREE.MeshStandardMaterial({
        color: 0x1a102b,
        roughness: 0.45,
        metalness: 0.2,
      });
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.146, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        darkHairMat
      );
      hairCap.position.set(0, 0.15, -0.015);
      const ponyBand = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), accentMat);
      ponyBand.position.set(0, 0.24, -0.13);
      ponyBand.rotation.x = 0.65;
      const ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.36, 8), darkHairMat);
      ponytail.position.set(0, 0.11, -0.22);
      ponytail.rotation.x = 2.65;
      head.add(faceCore, heroEyeL, heroEyeR, hairCap, ponyBand, ponytail);
    } else if (hatItem.id === 'hat_incubator_crown') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 20), accentMat);
      halo.rotation.x = Math.PI / 2 - 0.18;
      halo.position.set(0, 0.26, -0.01);
      const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 0.12), visorMat);
      visorBand.position.set(0, 0.135, 0.095);
      head.add(halo, visorBand);
    } else {
      const beret = new THREE.Mesh(
        new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46),
        helmetMat
      );
      beret.position.set(0.015, 0.185, -0.01);
      beret.rotation.z = -0.18;
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.02), accentMat);
      badge.position.set(-0.04, 0.24, 0.115);
      head.add(beret, badge);
    }
  }

  // Helper to construct articulated Skeletal Arm (Shoulder -> Humerus -> Elbow -> Forearm -> Hand)
  const buildBareboneArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.255, 0.47, 0);
    torso.add(arm);

    const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), boneMat);
    const pauldron = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.09, 10), accentMat);
    pauldron.position.y = -0.01;
    const humerus = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.028, 0.25, 8), boneMat);
    humerus.position.y = -0.145;
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), marrowMat);
    elbowJoint.position.y = -0.28;
    arm.add(shoulderJoint, humerus, elbowJoint);
    if (!isRawBarebone) arm.add(pauldron);
    if (isShadowJacket) {
      const sleeveMat =
        equipped.topId === 'top_shadow_strike' && side === -1
          ? new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.22 })
          : armorMat;
      const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.26, 10), sleeveMat);
      upperSleeve.position.y = -0.135;
      arm.add(upperSleeve);
    }

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.28, 0);
    arm.add(forearm);

    // Paired radius & ulna bones
    const radiusBone = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.017, 0.23, 8), boneMat);
    radiusBone.position.set(side * 0.014, -0.125, 0.008);
    const ulnaBone = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.23, 8), boneMat);
    ulnaBone.position.set(-side * 0.014, -0.125, -0.008);
    const wristWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.05, 8), bootMat);
    wristWrap.position.y = -0.235;
    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(0.062, 0.085, 0.055),
      isShadowJacket ? marrowMat : boneMat
    );
    hand.position.y = -0.285;
    forearm.add(radiusBone, ulnaBone, wristWrap, hand);
    if (isShadowJacket) {
      const lowerSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.044, 0.22, 10), armorMat);
      lowerSleeve.position.y = -0.115;
      const cuffAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.045, 0.03, 10), accentMat);
      cuffAccent.position.y = -0.21;
      forearm.add(lowerSleeve, cuffAccent);
    }

    return { arm, forearm };
  };

  const { arm: leftArm, forearm: leftForearm } = buildBareboneArm(-1);
  const { arm: rightArm, forearm: rightForearm } = buildBareboneArm(1);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.04, -0.26, 0.13);
  rightForearm.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.04, 0.72);
  weaponMount.add(muzzlePoint);

  // Helper to construct articulated Skeletal Leg (Hip -> Femur -> Knee -> Tibia/Fibula -> Foot)
  const buildBareboneLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.125, -0.02, 0);
    pelvis.add(leg);

    const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), marrowMat);
    const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.4, 8), boneMat);
    femur.position.y = -0.21;
    // Tactical thigh strap or Full Cargo Pants
    const thighStrap = new THREE.Mesh(
      new THREE.CylinderGeometry(isFullPants ? 0.082 : 0.052, isFullPants ? 0.072 : 0.048, isFullPants ? 0.41 : 0.11, 10),
      pantsMat
    );
    thighStrap.position.y = isFullPants ? -0.21 : -0.19;
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), boneMat);
    kneeCap.position.set(0, -0.43, 0.015);
    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.055), bootMat);
    kneePad.position.set(0, -0.43, 0.042);
    leg.add(hipBall, femur, thighStrap, kneeCap, kneePad);
    if (isFullPants) {
      const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.09), accentMat);
      cargoPocket.position.set(side * 0.072, -0.24, 0.01);
      leg.add(cargoPocket);
    }

    const shin = new THREE.Group();
    shin.position.set(0, -0.43, 0);
    leg.add(shin);

    const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.026, 0.36, 8), boneMat);
    tibia.position.set(0, -0.19, 0.008);
    const fibula = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.35, 6), boneMat);
    fibula.position.set(side * 0.026, -0.19, -0.012);
    const ankleJoint = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), marrowMat);
    ankleJoint.position.y = -0.37;
    const isNeonBoot = equipped.shoesId === 'shoes_shadow_strike';
    const footBones = new THREE.Mesh(
      new THREE.BoxGeometry(isNeonBoot ? 0.118 : 0.105, isNeonBoot ? 0.092 : 0.075, isNeonBoot ? 0.225 : 0.21),
      isNeonBoot ? bootMat : boneMat
    );
    footBones.position.set(0, -0.41, 0.04);
    const bootSoleMat = isNeonBoot
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(shoesItem?.accentColor || '#c084fc'),
          emissive: new THREE.Color(shoesItem?.accentColor || '#a855f7'),
          emissiveIntensity: 1.05,
          roughness: 0.25,
          metalness: 0.4,
        })
      : bootMat;
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.042, 0.24), bootSoleMat);
    bootSole.position.set(0, -0.455, 0.04);
    shin.add(tibia, fibula, ankleJoint, footBones, bootSole);
    if (isFullPants) {
      const lowerPant = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.056, 0.37, 10), pantsMat);
      lowerPant.position.y = -0.185;
      const shinStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.3, 0.03), accentMat);
      shinStripe.position.set(side * 0.06, -0.18, 0.02);
      shin.add(lowerPant, shinStripe);
    }

    return { leg, shin };
  };

  const { leg: leftLeg, shin: leftShin } = buildBareboneLeg(-1);
  const { leg: rightLeg, shin: rightShin } = buildBareboneLeg(1);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj !== shadowPlane) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyPivot,
    pelvis,
    torso,
    neck,
    head,
    jaw,
    leftArm,
    leftForearm,
    rightArm,
    rightForearm,
    leftLeg,
    leftShin,
    rightLeg,
    rightShin,
    weaponMount,
    backpackMount,
    muzzlePoint,
  };
}

function dampRot(
  obj: THREE.Object3D,
  tx: number,
  ty: number,
  tz: number,
  lambda: number,
  dt: number
) {
  obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, tx, lambda, dt);
  obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, ty, lambda, dt);
  obj.rotation.z = THREE.MathUtils.damp(obj.rotation.z, tz, lambda, dt);
}

export function updateCharacterPose(
  rig: CharacterRig,
  params: {
    mode:
      | 'lobbyIdle'
      | 'select'
      | 'emote'
      | 'walk'
      | 'run'
      | 'jump'
      | 'crouch'
      | 'prone'
      | 'downed'
      | 'victory';
    time: number;
    dt?: number;
    distancePhase?: number;
    aiming?: boolean;
    equipProgress?: number; // 0 = just equipped, 1 = complete
    reloadProgress?: number; // 0 = not reloading, 0..1 = active reload cycle
  }
) {
  const t = params.time;
  const dt = Math.min(params.dt ?? 0.016, 0.05);
  const phase = params.distancePhase ?? t * 6;
  const blend = 16;

  // Target joint transforms
  let bodyY = 0;
  let bodyRx = 0;
  let pelvisY = 0.92;
  let torsoRx = 0;
  let torsoRy = 0;
  let torsoRz = 0;
  let headRx = 0;
  let headRy = 0;
  let jawRx = 0.02;

  let lLegRx = 0;
  let lShinRx = 0.04;
  let rLegRx = 0;
  let rShinRx = 0.04;

  let lArmRx = -0.15;
  let lArmRz = 0.12;
  let lForeRx = -0.35;
  let rArmRx = -0.42;
  let rArmRz = -0.12;
  let rForeRx = -0.45;
  let weaponRx = 0;
  let weaponRy = 0;
  let weaponRz = 0;

  switch (params.mode) {
    case 'lobbyIdle':
      pelvisY = 0.92 + Math.sin(t * 2.1) * 0.012;
      torsoRx = Math.sin(t * 2.1) * 0.022;
      headRy = Math.sin(t * 0.85) * 0.14;
      jawRx = 0.03 + Math.max(0, Math.sin(t * 2.1)) * 0.03;
      rArmRx = -0.32 + Math.sin(t * 2.1) * 0.03;
      rForeRx = -0.72;
      rArmRz = -0.14;
      lArmRx = -0.22;
      lForeRx = -0.52;
      lArmRz = 0.14;
      break;
    case 'select':
      pelvisY = 0.94 + Math.sin(t * 6) * 0.022;
      torsoRy = Math.sin(t * 4) * 0.16;
      rArmRx = -0.78;
      rForeRx = -0.95;
      lArmRx = -0.35;
      lForeRx = -0.65;
      lArmRz = 0.22;
      jawRx = 0.08;
      break;
    case 'emote':
      pelvisY = 0.92 + Math.abs(Math.sin(t * 5)) * 0.045;
      rArmRx = -1.45 + Math.sin(t * 6) * 0.2;
      rForeRx = -1.1;
      lArmRz = 0.42 + Math.cos(t * 6) * 0.18;
      lForeRx = -0.35;
      break;
    case 'victory':
      bodyY = Math.abs(Math.sin(t * 4)) * 0.12;
      rArmRx = -1.85;
      rForeRx = -0.55;
      lArmRx = -1.75;
      lForeRx = -0.55;
      lArmRz = 0.28;
      rArmRz = -0.28;
      break;
    case 'walk':
    case 'run': {
      const isRun = params.mode === 'run';
      const amp = isRun ? 0.82 : 0.46;
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      bodyY = Math.abs(s) * (isRun ? 0.065 : 0.03);
      torsoRx = isRun ? 0.18 : 0.06;
      torsoRy = -s * (isRun ? 0.12 : 0.06);

      lLegRx = s * amp;
      rLegRx = -s * amp;
      // Natural knee bend during stride recovery (never hyperextends forward)
      lShinRx = Math.max(0.08, -c * (isRun ? 0.95 : 0.55) + 0.25);
      rShinRx = Math.max(0.08, c * (isRun ? 0.95 : 0.55) + 0.25);

      if (params.aiming) {
        lArmRx = -0.78;
        lForeRx = -0.82;
        rArmRx = -0.85;
        rForeRx = -0.88;
      } else {
        lArmRx = -s * (amp * 0.65) - 0.18;
        lForeRx = -0.45 - Math.max(0, s) * 0.35;
        rArmRx = -0.48 + s * 0.16;
        rForeRx = -0.78;
      }
      break;
    }
    case 'jump':
      lLegRx = -0.52;
      lShinRx = 0.95;
      rLegRx = 0.28;
      rShinRx = 0.45;
      lArmRz = 0.48;
      lForeRx = -0.55;
      rArmRx = -0.68;
      rForeRx = -0.72;
      break;
    case 'crouch': {
      const movingCrouch = params.distancePhase ? Math.sin(phase) * 0.22 : 0;
      pelvisY = 0.54;
      torsoRx = 0.26;
      headRx = -0.14;
      lLegRx = -0.95 + movingCrouch;
      lShinRx = 1.48;
      rLegRx = -0.62 - movingCrouch;
      rShinRx = 1.15;
      rArmRx = -0.82;
      rForeRx = -0.88;
      lArmRx = -0.65;
      lForeRx = -0.78;
      break;
    }
    case 'prone':
      bodyY = 0.22;
      bodyRx = Math.PI / 2 - 0.08;
      torsoRx = -0.18;
      headRx = -0.78;
      lLegRx = 0.1 + Math.sin(phase * 0.5) * 0.08;
      rLegRx = 0.1 - Math.sin(phase * 0.5) * 0.08;
      lShinRx = 0.18;
      rShinRx = 0.18;
      rArmRx = -1.15;
      rForeRx = -0.75;
      lArmRx = -1.05;
      lForeRx = -0.85;
      break;
    case 'downed':
      bodyY = 0.18;
      bodyRx = 1.25;
      torsoRz = Math.sin(t * 3) * 0.08;
      lShinRx = 0.65;
      rShinRx = 0.45;
      break;
  }

  // Layer ADS cheek-weld aim pose when grounded & aiming
  if (params.aiming && params.mode !== 'prone' && params.mode !== 'downed') {
    rArmRx = -0.92;
    rForeRx = -0.98;
    rArmRz = 0.05;
    lArmRx = -0.86;
    lForeRx = -0.95;
    lArmRz = -0.06;
    weaponRx = 0.08;
  }

  // Layer Weapon Equip Arc (smooth draw from hip/holster -> ready position)
  const equipP = params.equipProgress ?? 1;
  if (equipP < 1) {
    const drawArc = Math.sin(equipP * Math.PI);
    rArmRx += drawArc * 0.55;
    rForeRx += drawArc * 0.45;
    weaponRx += drawArc * 0.52;
    weaponRz -= drawArc * 0.42;
  }

  // Layer Weapon Reload Cycle (tilt rifle, detach & re-insert mag with left hand, rack bolt)
  const reloadP = params.reloadProgress ?? 0;
  let magDropY = 0;
  if (reloadP > 0 && reloadP < 1) {
    const tiltEnv = Math.sin(Math.min(1, reloadP / 0.85) * Math.PI);
    weaponRz += tiltEnv * 0.48;
    weaponRy += tiltEnv * 0.24;
    rArmRx = -0.68;
    rForeRx = -0.92;

    if (reloadP < 0.72) {
      // Left hand reaches down to pull mag out and slam fresh mag back in
      const magReach = Math.sin((reloadP / 0.72) * Math.PI);
      lArmRx = -0.35 - magReach * 0.42;
      lForeRx = -0.75 - magReach * 0.55;
      lArmRz = 0.14;
      magDropY = -magReach * 0.18;
    } else {
      // Chamber bolt rack
      const rack = Math.sin(((reloadP - 0.72) / 0.28) * Math.PI);
      lArmRx = -0.82;
      lForeRx = -1.15 - rack * 0.28;
      weaponRx -= rack * 0.16;
    }
  }

  // Smooth exponential damping across every joint (no snapping)
  rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, bodyY, blend, dt);
  dampRot(rig.bodyPivot, bodyRx, 0, 0, blend, dt);

  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, pelvisY, blend, dt);
  dampRot(rig.torso, torsoRx, torsoRy, torsoRz, blend, dt);
  dampRot(rig.head, headRx, headRy, 0, blend, dt);
  dampRot(rig.jaw, jawRx, 0, 0, blend, dt);

  dampRot(rig.leftLeg, lLegRx, 0, 0, blend, dt);
  dampRot(rig.leftShin, lShinRx, 0, 0, blend, dt);
  dampRot(rig.rightLeg, rLegRx, 0, 0, blend, dt);
  dampRot(rig.rightShin, rShinRx, 0, 0, blend, dt);

  dampRot(rig.leftArm, lArmRx, 0, lArmRz, blend, dt);
  dampRot(rig.leftForearm, lForeRx, 0, 0, blend, dt);
  dampRot(rig.rightArm, rArmRx, 0, rArmRz, blend, dt);
  dampRot(rig.rightForearm, rForeRx, 0, 0, blend, dt);
  dampRot(rig.weaponMount, weaponRx, weaponRy, weaponRz, blend + 4, dt);

  // Animate 3D magazine mesh during reload if present
  const magObj = rig.weaponMount.getObjectByName('magazine');
  if (magObj) {
    magObj.position.y = THREE.MathUtils.damp(magObj.position.y, magDropY, 22, dt);
  }
}

export function createBuggyMesh(vehicleSkinId = 'veh_sandrunner'): THREE.Group {
  const skin = CATALOG_ITEMS.find((i) => i.id === vehicleSkinId);
  const bodyColor = new THREE.Color(skin?.primaryColor || '#3f3f46');
  const accentColor = new THREE.Color(skin?.accentColor || '#f59e0b');

  const buggy = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.5, metalness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.7 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.8 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 3.8), bodyMat);
  chassis.position.y = 0.65;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.32, 1.3), accentMat);
  hood.position.set(0, 0.95, 1.05);
  const cageTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 1.9), accentMat);
  cageTop.position.set(0, 1.85, -0.2);

  // Roll cage pillars
  const pillarGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8);
  [
    [-0.82, 1.35, 0.65],
    [0.82, 1.35, 0.65],
    [-0.82, 1.35, -1.05],
    [0.82, 1.35, -1.05],
  ].forEach(([x, y, z]) => {
    const p = new THREE.Mesh(pillarGeo, bodyMat);
    p.position.set(x, y, z);
    buggy.add(p);
  });

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.48, 0.06), glassMat);
  windshield.position.set(0, 1.42, 0.65);
  windshield.rotation.x = -0.35;

  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.38, 12);
  rimGeo.rotateZ(Math.PI / 2);

  [
    [-1.12, 0.48, 1.25],
    [1.12, 0.48, 1.25],
    [-1.12, 0.48, -1.25],
    [1.12, 0.48, -1.25],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(x, y, z);
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.position.set(x, y, z);
    buggy.add(w, r);
  });

  buggy.add(chassis, hood, cageTop, windshield);
  buggy.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return buggy;
}

export function createTransportAircraftMesh(): {
  group: THREE.Group;
  propellers: THREE.Object3D[];
} {
  const group = new THREE.Group();
  const propellers: THREE.Object3D[] = [];

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.65,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.45,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.35,
    metalness: 0.5,
  });
  const cockpitMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.85,
  });
  const cargoLightMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 13.5), bellyMat);
  floor.position.set(0, -1.1, 0);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.4, 12.6), hullMat);
  roof.position.set(0, 1.35, 0.4);

  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 12.2), hullMat);
  sideL.position.set(-1.8, 0.15, 0.4);

  const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 12.2), hullMat);
  sideR.position.set(1.8, 0.15, 0.4);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.85, 3.6, 12), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.0, 8.2);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 1.3), cockpitMat);
  windshield.position.set(0, 0.75, 7.6);
  windshield.rotation.x = 0.35;

  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 3.2), stripeMat);
  ramp.position.set(0, -1.65, -7.8);
  ramp.rotation.x = -0.35;

  const wing = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.36, 3.2), hullMat);
  wing.position.set(0, 1.2, 1.4);
  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.12, 0.65), stripeMat);
  wingStripe.position.set(0, 1.38, 1.4);

  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8, 2.6), hullMat);
  vTail.position.set(0, 3.0, -5.2);
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.25, 1.8), hullMat);
  hTail.position.set(0, 1.6, -5.6);

  const bayLight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 8.5), cargoLightMat);
  bayLight.position.set(0, 1.1, 0);
  group.add(floor, roof, sideL, sideR, nose, windshield, ramp, wing, wingStripe, vTail, hTail, bayLight);

  // 4 Barebone Operators seated inside transport bay
  const { boneMap } = getBoneTextures();
  const seatBoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: boneMap, roughness: 0.6 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85 });
  const soldierPositions: [number, number][] = [
    [-1.15, -2.6],
    [-1.15, -0.4],
    [1.15, -2.6],
    [1.15, -0.4],
  ];
  soldierPositions.forEach(([sx, sz]) => {
    const op = new THREE.Group();
    op.position.set(sx, -0.6, sz);
    op.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.58, 0.22), seatBoneMat);
    torso.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), seatBoneMat);
    head.position.y = 0.94;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.08), visorMat);
    visor.position.set(0, 0.94, 0.12);
    op.add(torso, head, visor);
    group.add(op);
  });

  [-6.8, -3.6, 3.6, 6.8].forEach((ex) => {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 2.2, 10), bellyMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(ex, 0.95, 2.5);
    const propPivot = new THREE.Group();
    propPivot.position.set(ex, 0.95, 3.7);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.05), stripeMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.05), stripeMat);
    propPivot.add(bladeA, bladeB);
    propellers.push(propPivot);
    group.add(nacelle, propPivot);
  });

  return { group, propellers };
}

export function createParachuteMesh(parachuteSkinId = 'chute_vanguard'): THREE.Group {
  const skin = CATALOG_ITEMS.find((i) => i.id === parachuteSkinId);
  const primary = new THREE.Color(skin?.primaryColor || '#1e293b');
  const accent = new THREE.Color(skin?.accentColor || '#f59e0b');

  const chute = new THREE.Group();
  const canopyMat = new THREE.MeshStandardMaterial({
    color: primary,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accent,
    roughness: 0.5,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    canopyMat
  );
  canopy.scale.set(1.25, 0.65, 0.95);
  canopy.position.y = 2.85;

  const band = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.08, 6, 20), trimMat);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1.25, 0.95, 1);
  band.position.y = 2.85;

  chute.add(canopy, band);

  [
    [-1.8, -0.9],
    [1.8, -0.9],
    [-1.8, 0.9],
    [1.8, 0.9],
  ].forEach(([cx, cz]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.6, 4), cordMat);
    cord.position.set(cx * 0.45, 1.85, cz * 0.45);
    cord.rotation.z = cx > 0 ? 0.34 : -0.34;
    cord.rotation.x = cz > 0 ? -0.18 : 0.18;
    chute.add(cord);
  });

  return chute;
}
