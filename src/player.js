import * as THREE from 'three';
import { applySkinToModel, saveSelectedSkinId } from './skins.js';
import { createVehicleMesh, getVehicleById } from './vehicles.js';

const _baseApplySkinToModel = applySkinToModel;
function applySkinThenOutfit(model, skinId) {
  const result = _baseApplySkinToModel(model, skinId);
  if (model instanceof CourierModel && model.currentOutfitId && model.currentOutfitId !== 'standard') {
    model.applyOutfit(model.currentOutfitId, model.lastHat);
  }
  return result;
}

const COLORS = {
  blue: { shirt: 0x1e88e5, pants: 0x455a64 },
  orange: { shirt: 0xff7f1c, pants: 0x37474f },
};

const OUTFIT_ALIASES = { golden_vip: 'astronaut' };

export function setVehicleOnModel(model, vehicleId) {
  const id = vehicleId === undefined || vehicleId === null ? 'none' : String(vehicleId);
  if (id === model.vehicleId && model.vehicleRig) return;
  if (model.vehicleRig) {
    model.group.remove(model.vehicleRig.group);
    model.vehicleRig.group.traverse((obj) => { if (obj.geometry) obj.geometry.dispose(); });
    model.vehicleRig = null;
  }
  model.hoverPhase = model.hoverPhase || Math.random() * Math.PI * 2;
  model.vehicleId = id && id !== 'none' ? id : 'none';
  if (model.vehicleId === 'none') return;
  const built = createVehicleMesh(model.vehicleId);
  if (!built) { model.vehicleId = 'none'; return; }
  built.group.position.y = 0;
  model.bodyMesh.add(built.group);
  model.vehicleRig = built;
}

export function updateVehicleRig(model, dt, speed2D) {
  const rig = model.vehicleRig;
  if (!rig) return;
  const def = getVehicleById(model.vehicleId || 'none');
  if (def.hover) {
    model.hoverPhase += dt * 2.5;
    rig.group.position.y = Math.sin(model.hoverPhase) * 0.12 + 0.06;
    for (const blade of rig.turbines || []) blade.rotation.y += dt * 18;
  } else {
    const wheelSpin = speed2D * dt / 0.34;
    for (const wheel of rig.wheels || []) wheel.rotation.x -= wheelSpin;
  }
}

export function applyVehiclePose(model, skateBoostActive = false) {
  if (!model || !model.limbs || model.vehicleId === 'none' || !model.vehicleRig) return;
  model.skateBoostActive = !!skateBoostActive;
  const riding = (model.vehicleId === 'scooter' || model.vehicleId === 'bmx') && !skateBoostActive;
  if (!riding) return;
  if (model.limbs.leftArm) {
    model.limbs.leftArm.rotation.x += (-1.1 - model.limbs.leftArm.rotation.x) * 0.35;
    model.limbs.rightArm.rotation.x += (-1.1 - model.limbs.rightArm.rotation.x) * 0.35;
    model.limbs.leftArm.rotation.z += (0.15 - model.limbs.leftArm.rotation.z) * 0.35;
    model.limbs.rightArm.rotation.z += (-0.15 - model.limbs.rightArm.rotation.z) * 0.35;
  }
  if (model.limbs.leftLeg && model.limbs.rightLeg) {
    model.limbs.leftLeg.rotation.x *= 0.6;
    model.limbs.rightLeg.rotation.x *= 0.6;
  }
}

export class CourierModel {
  constructor(scene, colorScheme = 'blue') {
    this.group = new THREE.Group();
    scene.add(this.group);

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xffcc99 });
    const shirtColor = COLORS[colorScheme]?.shirt || COLORS.blue.shirt;
    const pantsColor = COLORS[colorScheme]?.pants || COLORS.blue.pants;
    const shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor });
    const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });

    this.bodyMesh = new THREE.Group();
    this.group.add(this.bodyMesh);

    this.limbs = {};
    this.shirtParts = [];
    this.pantsParts = [];

    this.shirtMat = shirtMat;
    this.pantsMat = pantsMat;
    const defaultShirtHex = COLORS.blue.shirt;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 6, 12), shirtMat.clone());
    torso.position.y = 1.05;
    torso.castShadow = true;
    this.bodyMesh.add(torso);
    this.shirtParts.push(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), skinMat);
    head.position.y = 1.95;
    head.castShadow = true;
    this.bodyMesh.add(head);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshLambertMaterial({ color: 0xff7043 }));
    nose.position.set(0, 1.92, -0.32);
    this.bodyMesh.add(nose);

    const capMat = new THREE.MeshLambertMaterial({ color: defaultShirtHex });
    const capGroup = new THREE.Group();
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
    capTop.position.y = 2.14;
    capGroup.add(capTop);
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.28), capMat);
    capBrim.position.set(0, 2.13, -0.42);
    capGroup.add(capBrim);
    this.bodyMesh.add(capGroup);
    this.defaultCapGroup = capGroup;

    const armGeo = new THREE.CapsuleGeometry(0.11, 0.55, 4, 8);
    for (const side of ['left', 'right']) {
      const s = side === 'left' ? -1 : 1;
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.52, 1.45, 0);
      const arm = new THREE.Mesh(armGeo, shirtMat);
      arm.position.y = -0.35;
      arm.castShadow = true;
      pivot.add(arm);
      this.bodyMesh.add(pivot);
      this.limbs[side + 'Arm'] = pivot;
      this.shirtParts.push(arm);

      const legPivot = new THREE.Group();
      legPivot.position.set(s * 0.2, 0.68, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 4, 8), pantsMat);
      leg.position.y = -0.3;
      leg.castShadow = true;
      legPivot.add(leg);
      this.bodyMesh.add(legPivot);
      this.limbs[side + 'Leg'] = legPivot;
      this.pantsParts.push(leg);
    }

    const boxMat = new THREE.MeshLambertMaterial({ color: 0xc98a3d });
    const lidMat = new THREE.MeshLambertMaterial({ color: 0xa85c2a });
    this.pizzaBoxes = [];
    for (let i = 0; i < 6; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.13, 0.6), i % 2 ? lidMat : boxMat);
      box.position.y = 2.38 + i * 0.15;
      box.rotation.y = (Math.random() - 0.5) * 0.5;
      box.castShadow = true;
      this.bodyMesh.add(box);
      this.pizzaBoxes.push(box);
    }

    const label = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.32, 8),
      new THREE.MeshLambertMaterial({ color: 0xffd600 })
    );
    label.position.y = 3.3;
    this.bodyMesh.add(label);
    this.label = label;

    for (const box of this.pizzaBoxes) box.visible = false;

    this.walkPhase = Math.random() * Math.PI * 2;
    this.prevX = 0;
    this.prevZ = 0;
    this.hasInitPos = false;
    this.dashLeanTime = 0;
    this.knockbackTimer = 0;
    this.knockbackVel = new THREE.Vector3();

    this.currentOutfitId = 'standard';
    this.lastHat = null;
    this.outfitDecor = {};
    for (const id of ['cyber_neon', 'firefighter', 'astronaut']) {
      const decor = this.buildOutfitDecor(id);
      decor.group.visible = false;
      this.bodyMesh.add(decor.group);
      for (const mesh of decor.limbMeshes) mesh.visible = false;
      this.outfitDecor[id] = decor;
    }

    this.vehicleId = 'none';
    this.vehicleRig = null;
    this.hoverPhase = Math.random() * Math.PI * 2;
  }

  updateVehicle(dt, time, speed2D) {
    updateVehicleRig(this, dt, speed2D);
    void time;
  }

  buildOutfitDecor(id) {
    if (id === 'cyber_neon') return this.buildCyberNeonDecor();
    if (id === 'firefighter') return this.buildFirefighterDecor();
    if (id === 'astronaut') return this.buildAstronautDecor();
    return { group: new THREE.Group(), limbMeshes: [] };
  }

  buildCyberNeonDecor() {
    const group = new THREE.Group();
    const limbMeshes = [];
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.6 });
    const magentaMat = new THREE.MeshStandardMaterial({ color: 0xd500f9, emissive: 0xd500f9, emissiveIntensity: 1.4 });

    const ringGeo = new THREE.TorusGeometry(0.43, 0.025, 6, 20);
    for (const y of [0.85, 1.15]) {
      const ring = new THREE.Mesh(ringGeo, cyanMat);
      ring.position.y = y;
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
    }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.65, 0.03), magentaMat);
    strip.position.set(-0.18, 1.05, -0.4);
    group.add(strip);
    const strip2 = strip.clone();
    strip2.position.x = 0.18;
    group.add(strip2);

    for (const side of ['left', 'right']) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 14), cyanMat);
      band.position.y = -0.3;
      band.rotation.x = Math.PI / 2;
      this.limbs[side + 'Arm'].add(band);
      limbMeshes.push(band);

      const legBand = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 14), magentaMat);
      legBand.position.y = -0.3;
      legBand.rotation.x = Math.PI / 2;
      this.limbs[side + 'Leg'].add(legBand);
      limbMeshes.push(legBand);
    }

    return { group, limbMeshes };
  }

  buildFirefighterDecor() {
    const group = new THREE.Group();
    const limbMeshes = [];
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd4e157, emissive: 0x9ccc65, emissiveIntensity: 0.35 });

    const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.09, 0.86), stripeMat);
    chestBand.position.y = 1.0;
    group.add(chestBand);
    const chestBand2 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 0.84), stripeMat);
    chestBand2.position.y = 0.82;
    group.add(chestBand2);

    for (const side of ['left', 'right']) {
      const sleeveBand = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.045, 6, 14), stripeMat);
      sleeveBand.position.y = -0.32;
      sleeveBand.rotation.x = Math.PI / 2;
      this.limbs[side + 'Arm'].add(sleeveBand);
      limbMeshes.push(sleeveBand);

      const legBand = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.045, 6, 14), stripeMat);
      legBand.position.y = -0.28;
      legBand.rotation.x = Math.PI / 2;
      this.limbs[side + 'Leg'].add(legBand);
      limbMeshes.push(legBand);
    }

    return { group, limbMeshes };
  }

  buildAstronautDecor() {
    const group = new THREE.Group();
    const limbMeshes = [];

    const visorMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb8860b, emissiveIntensity: 0.75, metalness: 1.0, roughness: 0.1 });
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), visorMat);
    visor.position.set(0, 1.98, -0.14);
    group.add(visor);

    const suitMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

    const chestPanelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.5 });
    const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.1), chestPanelMat);
    chestPanel.position.set(0, 1.1, -0.44);
    group.add(chestPanel);
    const buttonColors = [0xef4444, 0x22c55e, 0x3b82f6, 0xfbbf24];
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 8, 8),
        new THREE.MeshStandardMaterial({ color: buttonColors[i], emissive: buttonColors[i], emissiveIntensity: 0.6 })
      );
      btn.position.set(-0.1 + (i % 2) * 0.14, 1.15 - Math.floor(i / 2) * 0.1, -0.5);
      group.add(btn);
    }

    const backpackMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 12), backpackMat);
      tank.position.set(s * 0.17, 1.15, 0.5);
      group.add(tank);
      const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), backpackMat);
      capTop.position.set(s * 0.17, 1.42, 0.5);
      group.add(capTop);
    }

    return { group, limbMeshes };
  }

  applyOutfit(outfitId, hat = null) {
    const raw = String(outfitId || 'standard').toLowerCase().replace(/-/g, '_');
    const id = OUTFIT_ALIASES[raw] || raw;
    this.currentOutfitId = id;
    this.lastHat = hat !== undefined ? hat : this.lastHat;

    for (const part of this.shirtParts) {
      if (part.material.emissive) part.material.emissive.setHex(0x000000);
      part.material.color.setHex(COLORS.blue.shirt);
    }
    for (const part of this.pantsParts) {
      if (part.material.emissive) part.material.emissive.setHex(0x000000);
      part.material.color.setHex(COLORS.blue.pants);
    }

    const outfitColors = {
      astronaut: { shirt: 0xf8fafc, pants: 0xf8fafc },
      firefighter: { shirt: 0xd92626, pants: 0x37474f },
      cyber_neon: { shirt: 0x1a0b2e, pants: 0x141418 },
    };
    if (outfitColors[id]) {
      for (const part of this.shirtParts) part.material.color.setHex(outfitColors[id].shirt);
      for (const part of this.pantsParts) part.material.color.setHex(outfitColors[id].pants);
    }

    const decorLimbSet = new Set();
    for (const d of Object.values(this.outfitDecor)) {
      for (const mesh of d.limbMeshes) decorLimbSet.add(mesh);
    }
    for (let i = 0; i < 2; i++) {
      const pivot = this.limbs[(i === 0 ? 'left' : 'right') + 'Arm'];
      if (!pivot) continue;
      pivot.traverse((child) => {
        if (!child.isMesh || decorLimbSet.has(child)) return;
        child.material.color.setHex(outfitColors[id] ? outfitColors[id].shirt : COLORS.blue.shirt);
      });
    }

    if (id === 'cyber_neon') {
      const setEmissive = (mesh) => {
        if ('emissive' in mesh.material) {
          mesh.material.emissive.setHex(0x7c4dff);
          mesh.material.emissiveIntensity = 1.2;
        }
      };
      for (const part of this.shirtParts) setEmissive(part);
    }

    for (const [key, d] of Object.entries(this.outfitDecor)) {
      const active = key === id;
      d.group.visible = active;
      for (const mesh of d.limbMeshes) mesh.visible = active;
    }

    this.updatePlayerHat(hat !== undefined ? hat : 'none', id);
  }

  updatePlayerHat(hat, outfitId = null) {
    const hasHat = !!hat && hat !== 'none' && hat !== 'default';
    const capVisible = !hasHat;

    if (this.defaultCapGroup) {
      this.defaultCapGroup.visible = capVisible;
      this.defaultCapGroup.traverse((obj) => {
        if (obj.isMesh) obj.visible = capVisible;
      });
    }

    for (const part of [...(this.shirtParts || []), ...(this.pantsParts || [])]) {
      const name = String(part.name || '').toLowerCase();
      if (name === 'cap' || name === 'captop' || name === 'capbrim' || name.includes('visor')) {
        part.visible = capVisible;
      }
    }

    for (const side of ['left', 'right']) {
      const pivot = this.limbs[side + 'Arm'];
      if (!pivot) continue;
      pivot.traverse((child) => {
        if (child.isMesh && String(child.name || '').toLowerCase().includes('visor')) child.visible = capVisible;
      });
    }

    void outfitId;
  }

  startKnockback(dirX, dirZ, speed = 8.0, duration = 0.45) {
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.001) return;
    const MAX_HORIZONTAL_SPEED = 22;
    let vx = (dirX / len) * speed;
    let vz = (dirZ / len) * speed;
    if (vx > MAX_HORIZONTAL_SPEED) vx = MAX_HORIZONTAL_SPEED;
    else if (vx < -MAX_HORIZONTAL_SPEED) vx = -MAX_HORIZONTAL_SPEED;
    if (vz > MAX_HORIZONTAL_SPEED) vz = MAX_HORIZONTAL_SPEED;
    else if (vz < -MAX_HORIZONTAL_SPEED) vz = -MAX_HORIZONTAL_SPEED;
    this.knockbackVel.set(vx, 0, vz);
    this.knockbackTimer = duration;
  }

  applyKnockback(dt) {
    if (this.knockbackTimer <= 0) return false;
    const MAX_HORIZONTAL_STEP = 22 * dt;
    this.knockbackTimer -= dt;
    const decay = Math.max(0, this.knockbackTimer / 0.45);
    let stepX = this.knockbackVel.x * decay * dt;
    let stepZ = this.knockbackVel.z * decay * dt;
    if (stepX > MAX_HORIZONTAL_STEP) stepX = MAX_HORIZONTAL_STEP;
    else if (stepX < -MAX_HORIZONTAL_STEP) stepX = -MAX_HORIZONTAL_STEP;
    if (stepZ > MAX_HORIZONTAL_STEP) stepZ = MAX_HORIZONTAL_STEP;
    else if (stepZ < -MAX_HORIZONTAL_STEP) stepZ = -MAX_HORIZONTAL_STEP;
    this.group.position.x += stepX;
    this.group.position.z += stepZ;
    if (this.knockbackTimer <= 0) {
      this.knockbackVel.set(0, 0, 0);
    }
    return true;
  }

  startDash(leanDuration = 0.35) {
    this.dashLeanTime = Math.max(this.dashLeanTime, leanDuration);
  }

  setPizzaCount(count) {
    const n = Math.min(6, Math.max(0, Math.round(count)));
    for (let i = 0; i < this.pizzaBoxes.length; i++) {
      this.pizzaBoxes[i].visible = i < n;
    }
    this.label.position.y = 2.38 + n * 0.15 + 0.1;
  }

  updateLimbs(dt, time) {
    if (!this.hasInitPos) {
      this.prevX = this.group.position.x;
      this.prevZ = this.group.position.z;
      this.hasInitPos = true;
    }
    const speed = Math.hypot(this.group.position.x - this.prevX, this.group.position.z - this.prevZ) / Math.max(dt, 0.001);
    const movingBlend = Math.min(1, dt * 8);
    
    if (speed > 0.5) {
      this.walkPhase += dt * 10;
    } else {
      this.walkPhase *= (1 - movingBlend);
    }

    this.prevX = this.group.position.x;
    this.prevZ = this.group.position.z;

    const sway = Math.sin(time * 3) * 0.06 + Math.sin(this.walkPhase) * 0.25 * Math.min(1, speed / 5);

    if (this.vehicleId && this.vehicleId !== 'none' && !this.skateBoostActive) {
      if ((this.vehicleId === 'scooter' || this.vehicleId === 'bmx') && this.limbs.leftArm && this.limbs.rightArm) {
        this.limbs.leftArm.rotation.x = -1.15;
        this.limbs.rightArm.rotation.x = -1.15;
      } else if (this.vehicleId === 'hoverboard' && this.limbs.leftArm && this.limbs.rightArm) {
        this.limbs.leftArm.rotation.z = 0.35;
        this.limbs.rightArm.rotation.z = -0.35;
      }
      if (this.limbs.leftLeg && this.limbs.rightLeg) {
        this.limbs.leftLeg.rotation.x = 0;
        this.limbs.rightLeg.rotation.x = 0;
      }
    } else if (this.limbs.leftArm && this.limbs.rightArm) {
      this.limbs.leftArm.rotation.x = Math.sin(this.walkPhase) * 0.9 * Math.min(1, speed / 3);
      this.limbs.rightArm.rotation.x = -Math.sin(this.walkPhase) * 0.9 * Math.min(1, speed / 3);
      this.limbs.leftArm.rotation.z = 0.3 + sway;
      this.limbs.rightArm.rotation.z = -0.3 - sway;
    }
    
    if (this.limbs.leftLeg && this.limbs.rightLeg) {
      this.limbs.leftLeg.rotation.x = -Math.sin(this.walkPhase) * 0.7 * Math.min(1, speed / 3);
      this.limbs.rightLeg.rotation.x = Math.sin(this.walkPhase) * 0.7 * Math.min(1, speed / 3);
    }

    const leanAmount = Math.min(1, speed / 5);
    let lean = Math.sin(time * 2.1) * 0.08 * leanAmount + Math.sin(time * 5.3) * 0.04;

    if (this.dashLeanTime > 0) {
      this.dashLeanTime -= dt;
      const k = Math.max(0, Math.min(1, this.dashLeanTime / 0.35));
      lean += -0.3 * k;
      this.bodyMesh.rotation.x += (-0.25 * k - this.bodyMesh.rotation.x) * movingBlend;
    } else {
      this.bodyMesh.rotation.x *= (1 - movingBlend);
    }

    this.bodyMesh.rotation.z += (lean - this.bodyMesh.rotation.z) * movingBlend;
  }

  setColorScheme(colorScheme) {
    const palette = COLORS[colorScheme] || COLORS.blue;
    for (const mesh of this.shirtParts) {
      mesh.material.color.setHex(palette.shirt);
    }
    for (const mesh of this.pantsParts) {
      mesh.material.color.setHex(palette.pants);
    }
  }

  applySkin(skinId, { persist = true } = {}) {
    this.applyOutfit('standard');
    if (persist) saveSelectedSkinId(skinId);
    applySkinThenOutfit(this, skinId);
  }

  traverse(cb) {
    this.group.traverse(cb);
  }

  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
  }
}