import * as THREE from 'three';
import { applySkinToModel, saveSelectedSkinId } from './skins.js';

const COLORS = {
  blue: { shirt: 0x1e88e5, pants: 0x455a64 },
  orange: { shirt: 0xff7f1c, pants: 0x37474f },
};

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

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 6, 12), shirtMat);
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

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.14, 12), shirtMat);
    cap.position.y = 2.2;
    this.bodyMesh.add(cap);
    this.shirtParts.push(cap);

    this.limbs = {};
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
    
    if (this.limbs.leftArm && this.limbs.rightArm) {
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
    if (persist) saveSelectedSkinId(skinId);
    applySkinToModel(this, skinId);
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