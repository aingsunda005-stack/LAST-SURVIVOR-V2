import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EquippedLoadout, PartyMember, PlayerSettings } from '../game/types';
import {
  afterDraw,
  applyEnvironmentMap,
  createConfiguredRenderer,
  detectSoftwareWebGL,
  makeCorrugatedMetalTexture,
} from './threeHelpers';
import { CharacterRig, createCharacterRig, createWeaponMesh, disposeObject3D, updateCharacterPose } from './threeModels';

interface LobbyScene3DProps {
  equipped: EquippedLoadout;
  partyMembers: PartyMember[];
  localUid: string;
  settings: PlayerSettings;
  previewWeaponId?: string;
  triggerActionPulse?: number; // increment when selecting character/emote
  onCharacterTap?: () => void;
}

export const LobbyScene3D: React.FC<LobbyScene3DProps> = ({
  equipped,
  partyMembers,
  localUid,
  settings,
  previewWeaponId = 'vx47',
  triggerActionPulse = 0,
  onCharacterTap,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const equippedRef = useRef(equipped);
  const partyRef = useRef(partyMembers);
  const localUidRef = useRef(localUid);
  const previewWeaponRef = useRef(previewWeaponId);
  const pulseEndRef = useRef(0);
  const tapCbRef = useRef(onCharacterTap);
  const rebuildFlagRef = useRef(true);

  equippedRef.current = equipped;
  partyRef.current = partyMembers;
  localUidRef.current = localUid;
  previewWeaponRef.current = previewWeaponId;
  tapCbRef.current = onCharacterTap;

  useEffect(() => {
    rebuildFlagRef.current = true;
  }, [
    equipped.characterId,
    equipped.topId,
    equipped.pantsId,
    equipped.shoesId,
    equipped.hatId,
    equipped.backpackId,
    equipped.weaponSkinId,
    previewWeaponId,
    partyMembers.length,
    partyMembers.map((m) => `${m.uid}:${m.characterId}`).join(','),
  ]);

  useEffect(() => {
    if (triggerActionPulse > 0) {
      pulseEndRef.current = performance.now() + 1800;
    }
  }, [triggerActionPulse]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createConfiguredRenderer(container, settings, isSoftwareGl);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b101b);
    scene.fog = new THREE.FogExp2(0x0b101b, 0.032);

    const envTex = applyEnvironmentMap(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      120
    );
    camera.position.set(0, 2.05, 5.4);
    camera.lookAt(0, 1.08, 0);

    // Three-point futuristic hangar lighting
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe4c4, 2.0);
    keyLight.position.set(4, 7, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    const d = 5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-4, 4, -5);
    scene.add(rimLight);

    // Futuristic Hangar Stage
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const metalTex = makeCorrugatedMetalTexture();
    metalTex.repeat.set(3, 3);
    metalTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const floorMat = new THREE.MeshStandardMaterial({
      map: metalTex,
      color: 0x475569,
      roughness: 0.62,
      metalness: 0.55,
    });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.3, 48), floorMat);
    floor.position.y = -0.15;
    floor.receiveShadow = true;
    stageGroup.add(floor);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.8,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 0.16, 32), plinthMat);
    plinth.position.y = 0.08;
    plinth.receiveShadow = true;
    stageGroup.add(plinth);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.9,
    });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.035, 10, 48), ringMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.165;
    stageGroup.add(outerRing);

    const holoRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.02, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
    );
    holoRing.rotation.x = Math.PI / 2;
    holoRing.position.y = 0.04;
    stageGroup.add(holoRing);

    // Background futuristic command bulkhead, arch, & glowing beacons
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x111a2b, roughness: 0.65, metalness: 0.5 });
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(24, 9, 0.6), wallMat);
    rearWall.position.set(0, 4.5, -10.5);
    stageGroup.add(rearWall);

    const archFrame = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.16, 10, 40, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 })
    );
    archFrame.position.set(0, 1.2, -9.8);
    stageGroup.add(archFrame);

    const archGlow = new THREE.Mesh(
      new THREE.TorusGeometry(3.85, 0.04, 8, 40, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    archGlow.position.set(0, 1.2, -9.7);
    stageGroup.add(archGlow);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x162032, roughness: 0.5, metalness: 0.6 });
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      if (Math.cos(ang) > 0.3 && Math.sin(ang) > 0.3) continue;
      const px = Math.sin(ang) * 9.5;
      const pz = -Math.abs(Math.cos(ang) * 7.5) - 2.5;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7.5, 0.9), pillarMat);
      pillar.position.set(px, 3.75, pz);
      pillar.lookAt(0, 3.75, 0);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.2, 0.94), stripMat);
      pillar.add(strip);
      stageGroup.add(pillar);
    }

    // Squad character container (rotatable via pointer drag)
    const squadRoot = new THREE.Group();
    scene.add(squadRoot);

    let mainRig: CharacterRig | null = null;
    const teammateRigs: CharacterRig[] = [];

    const rebuildSquad = () => {
      while (squadRoot.children.length > 0) {
        const child = squadRoot.children[0];
        squadRoot.remove(child);
        disposeObject3D(child);
      }
      teammateRigs.length = 0;

      mainRig = createCharacterRig(equippedRef.current, false);
      mainRig.root.position.set(0, 0.16, 0);
      const weapon = createWeaponMesh(previewWeaponRef.current, equippedRef.current.weaponSkinId, 'scope_1x');
      mainRig.weaponMount.add(weapon);
      squadRoot.add(mainRig.root);

      const others = partyRef.current.filter((m) => m.uid !== localUidRef.current).slice(0, 3);
      const offsets = [
        [-1.85, 0, -0.75],
        [1.85, 0, -0.75],
        [-3.2, 0, -1.65],
      ];
      others.forEach((m, idx) => {
        const off = offsets[idx] || [2.8, 0, -1.5];
        const rig = createCharacterRig(
          {
            ...equippedRef.current,
            characterId: m.characterId || 'char_nyx',
            topId: idx === 0 ? 'top_arctic_ops' : 'top_vanguard',
          },
          true
        );
        rig.root.position.set(off[0], 0.02, off[2]);
        rig.root.rotation.y = off[0] < 0 ? 0.25 : -0.25;
        const w = createWeaponMesh('kestrel9', 'wskin_factory');
        rig.weaponMount.add(w);
        squadRoot.add(rig.root);
        teammateRigs.push(rig);
      });
      rebuildFlagRef.current = false;
    };

    rebuildSquad();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let dragActive = false;
    let dragMoved = false;
    let lastX = 0;
    let targetYaw = 0.18;
    let currentYaw = 0.18;

    const canvas = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragActive = true;
      dragMoved = false;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragActive) return;
      const dx = e.clientX - lastX;
      if (Math.abs(dx) > 3) dragMoved = true;
      targetYaw += dx * 0.011;
      lastX = e.clientX;
    };
    const onPointerUp = () => {
      if (dragActive && !dragMoved) {
        pulseEndRef.current = performance.now() + 1400;
        tapCbRef.current?.();
      }
      dragActive = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (rebuildFlagRef.current) {
        rebuildSquad();
      }

      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 10, dt);
      if (mainRig) {
        mainRig.root.rotation.y = currentYaw;
        const isPulsing = performance.now() < pulseEndRef.current;
        updateCharacterPose(mainRig, {
          mode: isPulsing ? 'select' : 'lobbyIdle',
          time: elapsed,
          dt,
        });
      }
      teammateRigs.forEach((rig, idx) => {
        updateCharacterPose(rig, {
          mode: 'lobbyIdle',
          time: elapsed + idx * 1.1,
          dt,
        });
      });

      holoRing.rotation.z = elapsed * 0.25;
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(renderer, tick, (id) => {
        frameId = id;
      });
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      disposeObject3D(scene);
      envTex.dispose();
      renderer.dispose();
    };
  }, [settings.antiAliasing, settings.graphicsPreset, settings.resolutionScale, settings.shadowQuality]);

  return (
    <div
      ref={mountRef}
      data-testid="lobby-3d-canvas"
      className="fixed inset-0 w-full h-full cursor-grab active:cursor-grabbing"
    />
  );
};
