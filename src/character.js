import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { getOutfitById, OUTFITS } from './skins.js';

export class Courier {
  constructor(scene, world, colorScheme = 'blue') {
    this.scene = scene;
    this.colorScheme = colorScheme;
    this.group = new THREE.Group();
    scene.add(this.group);

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xffcc99 });
    const shirtColor = colorScheme === 'orange' ? 0xff7f1c : 0x1e88e5;
    const pantsColor = colorScheme === 'orange' ? 0x37474f : 0x455a64;
    this.shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor });
    this.pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });

    const shirtMat = this.shirtMat;
    const pantsMat = this.pantsMat;

    this.bodyMesh = new THREE.Group();
    this.group.add(this.bodyMesh);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 6, 12), shirtMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    this.bodyMesh.add(torso);

    // Backpack (термосумка)
    const backpackGroup = new THREE.Group();
    const bpMat = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
    this.backpackMat = bpMat;
    const bpBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.4), bpMat);
    bpBox.position.set(0, 1.05, 0.36);
    bpBox.castShadow = true;
    backpackGroup.add(bpBox);

    const strapGeo = new THREE.BoxGeometry(0.06, 0.7, 0.06);
    const strapMatL = new THREE.MeshLambertMaterial({ color: 0x333333 });
    const s1 = new THREE.Mesh(strapGeo, strapMatL);
    s1.position.set(-0.28, 1.15, 0.06);
    backpackGroup.add(s1);
    const s2 = new THREE.Mesh(strapGeo, strapMatL);
    s2.position.set(0.28, 1.15, 0.06);
    backpackGroup.add(s2);

    // Reflective strip on backpack
    const reflStrip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 0.42), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    reflStrip.position.set(0, 1.28, 0.57);
    backpackGroup.add(reflStrip);

    this.bodyMesh.add(backpackGroup);

    // Head pivot for bobbing animation
    this.headPivot = new THREE.Group();
    this.headPivot.position.y = 1.95;
    this.bodyMesh.add(this.headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), skinMat);
    head.castShadow = true;
    this.headPivot.add(head);

    // Eyes (whites + pupils) on face front (-Z direction)
    const eyeWhiteGeo = new THREE.SphereGeometry(0.055, 8, 6);
    const eyeWhiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const pupilGeo = new THREE.SphereGeometry(0.03, 6, 4);
    const pupilMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });

    this.leftEyeWhite = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
    this.leftEyeWhite.position.set(-0.12, 0.05, -0.3);
    this.headPivot.add(this.leftEyeWhite);
    this.leftEyePupil = new THREE.Mesh(pupilGeo, pupilMat);
    this.leftEyePupil.position.set(-0.12, 0.05, -0.34);
    this.headPivot.add(this.leftEyePupil);

    this.rightEyeWhite = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
    this.rightEyeWhite.position.set(0.12, 0.05, -0.3);
    this.headPivot.add(this.rightEyeWhite);
    this.rightEyePupil = new THREE.Mesh(pupilGeo, pupilMat);
    this.rightEyePupil.position.set(0.12, 0.05, -0.34);
    this.headPivot.add(this.rightEyePupil);

    // Eyelids for blink (thin boxes that slide down to cover eyes)
    const eyelidMat = new THREE.MeshLambertMaterial({ color: 0xffcc99 });
    this.leftEyelid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.04), eyelidMat);
    this.leftEyelid.position.set(-0.12, 0.13, -0.32);
    this.headPivot.add(this.leftEyelid);
    this.rightEyelid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.04), eyelidMat);
    this.rightEyelid.position.set(0.12, 0.13, -0.32);
    this.headPivot.add(this.rightEyelid);

    // Nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshLambertMaterial({ color: 0xff7043 }));
    nose.position.set(0, -0.02, -0.32);
    this.headPivot.add(nose);

    // Cap + visor (козырёк) on front of head
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.14, 12), shirtMat);
    cap.position.y = 0.25;
    this.headPivot.add(cap);

    // Visor / козырёк — flat half-disc sticking out the front of the cap
    const visorShape = new THREE.Shape();
    visorShape.absarc(0, 0, 0.34, -Math.PI * 0.55, Math.PI * 0.55, false);
    visorShape.lineTo(-0.08, 0);
    visorShape.closePath();
    const visorGeo = new THREE.ExtrudeGeometry(visorShape, { depth: 0.04, bevelEnabled: false });
    const visorMat = new THREE.MeshLambertMaterial({ color: shirtColor });
    this.visorMat = visorMat;
    const capVisor = new THREE.Mesh(visorGeo, visorMat);
    capVisor.rotation.x = -Math.PI / 2;
    capVisor.position.set(0, 0.18, -0.3);
    this.headPivot.add(capVisor);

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

      const legPivot = new THREE.Group();
      legPivot.position.set(s * 0.2, 0.68, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 4, 8), pantsMat);
      leg.position.y = -0.3;
      leg.castShadow = true;
      legPivot.add(leg);
      this.bodyMesh.add(legPivot);
      this.limbs[side + 'Leg'] = legPivot;
    }

    const shape = new CANNON.Sphere(0.55);
    this.physicsBody = new CANNON.Body({ mass: 6, shape });
    this.physicsBody.position.set(0, 1.2, 0);
    this.physicsBody.linearDamping = 0.6;
    this.physicsBody.angularDamping = 0.9;
    world.addBody(this.physicsBody);

    // Animation state
    this.walkPhase = 0;
    this.wobbleTimer = Math.random() * 2;
    this.drunkDir = new THREE.Vector2();
    this.grounded = false;
    this.tumbleTime = 0;
    this.energyTime = 0;
    this.knockbackTimer = 0;
    this.knockbackVel = { x: 0, z: 0 };

    // Blink state
    this.blinkTimer = 3 + Math.random() * 1.5;
    this.isBlinking = false;
    this.blinkElapsed = 0;
    const BLINK_DURATION = 0.12;
    this.BLINK_DURATION = BLINK_DURATION;

    // Landing squash & stretch state
    this.squashTimer = 0;
    this.wasGrounded = true;

    // Head bob phase (synced to walk)
    this.headBobPhase = 0;

    // Tilt / lean interpolation targets
    this.targetLeanX = 0;
    this.targetLeanZ = 0;
    this.currentLeanX = 0;
    this.currentLeanZ = 0;

    // Previous velocity for acceleration detection
    this.prevSpeed = 0;
    this.accelSmooth = 0;

    this.hatGroup = null;
    this.currentHatId = 'none';
    this.propellerAngle = 0;
  }

  hideCapBrims(hidden) {
    const isHat = !!this.currentHatId && this.currentHatId !== 'none' && this.currentHatId !== 'default';
    const visible = isHat ? false : !hidden;
    for (const child of [...this.headPivot.children]) {
      const name = String(child.name || '').toLowerCase();
      if (child.isMesh && (name === 'cap' || name === 'captop' || name === 'capbrim' || name.includes('visor') || name.includes('brim'))) {
        child.visible = visible;
      } else if (child.material === this.visorMat) {
        child.visible = visible;
      } else if (child.geometry?.type === 'CylinderGeometry') {
        child.visible = visible;
      }
    }
  }

  setHat(hatId) {
    if (this.hatGroup) {
      this.headPivot.remove(this.hatGroup);
      this.hatGroup.traverse((obj) => { obj.geometry?.dispose(); obj.material?.dispose(); });
      this.hatGroup = null;
    }
    this.currentHatId = hatId || 'none';
    if (this.currentHatId === 'none') {
      this.hideCapBrims(false);
      return;
    }
    this.hideCapBrims(true);

    const g = new THREE.Group();
    if (this.currentHatId === 'chef') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.16, 14), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      band.position.y = 0.4;
      g.add(band);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), new THREE.MeshLambertMaterial({ color: 0xfafafa }));
      puff.scale.set(1.15, 0.9, 1.15);
      puff.position.y = 0.56;
      g.add(puff);
    } else if (this.currentHatId === 'cowboy') {
      const brown = new THREE.MeshLambertMaterial({ color: 0x7b4a21 });
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.26, 12), brown);
      top.position.y = 0.5;
      g.add(top);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.05, 16), brown);
      brim.scale.z = 1.25;
      brim.position.y = 0.37;
      g.add(brim);
    } else if (this.currentHatId === 'propeller') {
      const capMat = new THREE.MeshLambertMaterial({ color: 0xd32f2f });
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.16, 12), capMat);
      capTop.position.y = 0.38;
      g.add(capTop);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 6), new THREE.MeshLambertMaterial({ color: 0x9e9e9e }));
      stick.position.y = 0.55;
      g.add(stick);
      const blades = new THREE.Group();
      blades.name = 'propellerBlades';
      const bladeMat = new THREE.MeshLambertMaterial({ color: 0xffc107 });
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.08), bladeMat);
        blade.rotation.y = (i * Math.PI * 2) / 3;
        blades.add(blade);
      }
      blades.position.y = 0.68;
      g.add(blades);
    } else if (this.currentHatId === 'crown') {
      const goldMat = new THREE.MeshLambertMaterial({ color: 0xffd700, emissive: 0x9a7b00, emissiveIntensity: 0.4 });
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.16, 12, 1, true), goldMat);
      ring.position.y = 0.42;
      g.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), goldMat);
        spike.position.set(Math.cos(a) * 0.27, 0.56, Math.sin(a) * 0.27);
        g.add(spike);
      }
    } else {
      return;
    }

    this.headPivot.add(g);
    this.hatGroup = g;
  }

  get position() { return this.physicsBody.position; }

  setGrounded(v) {
    if (v && !this.grounded && !this.wasGrounded) {
      // Just landed — trigger squash
      this.squashTimer = 0.25;
    }
    this.wasGrounded = v;
    this.grounded = v;
  }

  activateEnergy(seconds) {
    this.energyTime = Math.max(this.energyTime, seconds);
  }

  reset(x = 0, z = 1.5) {
    const body = this.physicsBody;
    body.position.set(x, 2, z);
    body.velocity.setZero();
    body.angularVelocity.setZero();
    body.quaternion.set(0, 0, 0, 1);
    this.tumbleTime = 0;
    this.energyTime = 0;
    this.grounded = false;
    this.squashTimer = 0;
    this.wasGrounded = true;
    this.accelSmooth = 0;
    this.currentLeanX = 0;
    this.currentLeanZ = 0;
    this.blinkTimer = 3 + Math.random() * 1.5;
    this.isBlinking = false;
  }

  jump() {
    if (!this.grounded || this.tumbleTime > 0) return;
    const p = this.physicsBody.position;
    this.physicsBody.applyImpulse(new CANNON.Vec3(
      (Math.random() - 0.5) * 6,
      28 + Math.random() * 4,
      (Math.random() - 0.5) * 6
    ), new CANNON.Vec3(p.x, p.y + 0.3, p.z));
    this.tumbleTime = 0.6;
  }

  kick(x, y, z) {
    const p = this.physicsBody.position;
    this.physicsBody.applyImpulse(new CANNON.Vec3(x * 6, y * 6, z * 6), new CANNON.Vec3(p.x, p.y + 0.4, p.z));
    this.tumbleTime = Math.max(this.tumbleTime, 1.2);
  }

  applyKnockback(vx, vy, vz, duration = 0.45) {
    this.knockbackTimer = Math.max(this.knockbackTimer, duration);
    this.knockbackVel.x = vx;
    this.knockbackVel.z = vz;
    if (vy !== undefined && vy !== 0) {
      this.physicsBody.velocity.y = vy;
    }
    this.tumbleTime = Math.max(this.tumbleTime, duration);
  }

  update(dt, input, camYaw) {
    const body = this.physicsBody;
    if (this.tumbleTime > 0) this.tumbleTime -= dt;
    if (this.energyTime > 0) this.energyTime -= dt;

    // --- Blink timer ---
    if (!this.isBlinking) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.isBlinking = true;
        this.blinkElapsed = 0;
        this.blinkTimer = 3 + Math.random() * 1.5;
      }
    } else {
      this.blinkElapsed += dt;
      if (this.blinkElapsed >= this.BLINK_DURATION) {
        this.isBlinking = false;
      }
    }

    // --- Landing squash timer ---
    if (this.squashTimer > 0) this.squashTimer -= dt;

    if (this.hatGroup && this.currentHatId === 'propeller') {
      const blades = this.hatGroup.getObjectByName('propellerBlades');
      if (blades) {
        this.propellerAngle += dt * 12;
        blades.rotation.y = this.propellerAngle;
      }
    }

    if (this.knockbackTimer > 0) {
      this.knockbackTimer -= dt;
      const decay = Math.max(0, this.knockbackTimer / 0.45);
      body.velocity.x = this.knockbackVel.x * decay;
      body.velocity.z = this.knockbackVel.z * decay;
    } else {
      const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
      const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));

      const move = new THREE.Vector3();
      if (input.forward) move.add(forward);
      if (input.backward) move.sub(forward);
      if (input.left) move.sub(right);
      if (input.right) move.add(right);

      const speed = this.energyTime > 0 ? 9 : 5.5;
      if (move.lengthSq() > 0 && this.tumbleTime <= 0) {
        move.normalize().multiplyScalar(speed);
        const v = body.velocity;
        const blendBase = Math.min(1, dt * 6);
        const blend = this.onIce ? Math.min(1, dt * (this.vehicleId === 'hoverboard' ? 5 : 2)) : blendBase;
        v.x += (move.x - v.x) * blend;
        v.z += (move.z - v.z) * blend;

        this.wobbleTimer -= dt;
        if (this.wobbleTimer <= 0) {
          this.wobbleTimer = 0.7 + Math.random() * 1.3;
          const a = Math.random() * Math.PI * 2;
          this.drunkDir.set(Math.cos(a), Math.sin(a));
        }
        const wobbleScale = (this.energyTime > 0 ? 2 : 1) * (this.vehicleWobbleMult || 1);
        body.applyForce(new CANNON.Vec3(this.drunkDir.x * 9 * wobbleScale, 0, this.drunkDir.y * 9 * wobbleScale), body.position);
        this.walkPhase += dt * 10;
      } else {
        const damp = Math.max(0, 1 - dt * (this.onIce && this.vehicleId !== 'hoverboard' ? 0.8 : 4));
        body.velocity.x *= damp;
        body.velocity.z *= damp;
        this.walkPhase += dt * 2.5;
      }
    }

    // --- Acceleration detection for forward lean ---
    const vx = body.velocity.x;
    const vz = body.velocity.z;
    const currentSpeed = Math.hypot(vx, vz);
    const accel = (currentSpeed - this.prevSpeed) / Math.max(dt, 0.001);
    this.prevSpeed = currentSpeed;
    // Smooth acceleration value for lean target
    this.accelSmooth += (accel - this.accelSmooth) * Math.min(1, dt * 4);

    const uprightTorque = this.tumbleTime > 0 ? 0 : 40;
    const q = body.quaternion;
    const up = new CANNON.Vec3(0, 1, 0);
    const rotatedUp = q.vmult(up);
    const axis = rotatedUp.cross(new CANNON.Vec3(0, 1, 0));
    body.torque.x += axis.x * uprightTorque;
    body.torque.z += axis.z * uprightTorque;

    if (body.position.y < -10) {
      body.position.set(0, 2, Math.max(body.position.z, -5));
      body.velocity.setZero();
    }
  }

  syncMesh(time) {
    this.group.position.copy(this.physicsBody.position);
    const yaw = Math.atan2(-this.physicsBody.velocity.x, -this.physicsBody.velocity.z);
    if (Math.hypot(this.physicsBody.velocity.x, this.physicsBody.velocity.z) > 0.5 || this.tumbleTime > 0) {
      this.bodyMesh.rotation.y += (yaw - this.bodyMesh.rotation.y) * 0.1;
    }
    this.facingYaw = this.bodyMesh.rotation.y;

    const sway = Math.sin(time * 3) * 0.06 + Math.sin(this.walkPhase) * 0.25;
    this.limbs.leftArm.rotation.x = Math.sin(this.walkPhase) * 0.9;
    this.limbs.rightArm.rotation.x = -Math.sin(this.walkPhase) * 0.9;
    this.limbs.leftArm.rotation.z = 0.3 + sway;
    this.limbs.rightArm.rotation.z = -0.3 - sway;
    this.limbs.leftLeg.rotation.x = -Math.sin(this.walkPhase) * 0.7;
    this.limbs.rightLeg.rotation.x = Math.sin(this.walkPhase) * 0.7;

    // --- Head bob in sync with steps ---
    const speed2D = Math.hypot(this.physicsBody.velocity.x, this.physicsBody.velocity.z);
    this.headBobPhase += (speed2D > 1 ? 8 : 3) * (1 / 60);
    const headBobY = Math.sin(this.headBobPhase) * (speed2D > 1 ? 0.04 : 0.015);
    this.headPivot.position.y = 1.95 + headBobY;

    // --- Blink animation: scale eyelids Y to cover eyes ---
    if (this.isBlinking) {
      const t = this.blinkElapsed / this.BLINK_DURATION;
      // Quick close then open — cubic ease
      const blinkScale = t < 0.5 ? 1 + t * 2 : 3 - (t - 0.5) * 4;
      this.leftEyelid.scale.y = Math.max(0.1, blinkScale);
      this.rightEyelid.scale.y = Math.max(0.1, blinkScale);
      // Move eyelids down to cover eyes during blink
      const lidDrop = t < 0.5 ? t * 2 : (1 - (t - 0.5) * 2);
      this.leftEyelid.position.y = 0.13 - lidDrop * 0.06;
      this.rightEyelid.position.y = 0.13 - lidDrop * 0.06;
    } else {
      this.leftEyelid.scale.y = 0.1;
      this.rightEyelid.scale.y = 0.1;
      this.leftEyelid.position.y = 0.13;
      this.rightEyelid.position.y = 0.13;
    }

    // --- Squash & stretch on landing ---
    let squashY = 1;
    let squashXZ = 1;
    if (this.squashTimer > 0) {
      const st = this.squashTimer / 0.25;
      // Elastic ease-out: compress then overshoot slightly
      squashY = 1 - 0.3 * Math.sin(st * Math.PI);
      squashXZ = 1 + 0.15 * Math.sin(st * Math.PI);
    }

    const lean = Math.sin(time * 2.1) * (this.energyTime > 0 ? 0.16 : 0.08) + Math.sin(time * 5.3) * 0.04;

    if (this.tumbleTime <= 0) {
      // Forward lean based on acceleration (clamped to avoid extreme values)
      const forwardLean = THREE.MathUtils.clamp(this.accelSmooth * 0.012, -0.15, 0.2);

      // Lateral tilt from turning — use difference between facing and velocity direction
      const velYaw = Math.atan2(-this.physicsBody.velocity.x, -this.physicsBody.velocity.z);
      let turnDelta = velYaw - this.bodyMesh.rotation.y;
      while (turnDelta > Math.PI) turnDelta -= 2 * Math.PI;
      while (turnDelta < -Math.PI) turnDelta += 2 * Math.PI;
      const turnTilt = THREE.MathUtils.clamp(turnDelta * 0.15, -0.18, 0.18);

      // Smooth interpolation for lean angles
      this.targetLeanX = forwardLean + lean;
      this.targetLeanZ = turnTilt;
      this.currentLeanX += (this.targetLeanX - this.currentLeanX) * Math.min(1, 6 / 60);
      this.currentLeanZ += (this.targetLeanZ - this.currentLeanZ) * Math.min(1, 6 / 60);

      // Apply squash & stretch to body scale and lean rotations
      this.bodyMesh.scale.set(squashXZ, squashY, squashXZ);
      this.bodyMesh.rotation.x = this.currentLeanX;
      this.bodyMesh.rotation.z = this.currentLeanZ;
    } else {
      this.bodyMesh.scale.set(1, 1, 1);
    }
  }

  headWorldPos() {
    return new THREE.Vector3(
      this.physicsBody.position.x,
      this.physicsBody.position.y + 1.4,
      this.physicsBody.position.z
    );
  }

  setColorScheme(scheme) {
    if (scheme === this.colorScheme) return;
    this.colorScheme = scheme;
    const shirtColor = scheme === 'orange' ? 0xff7f1c : 0x1e88e5;
    const pantsColor = scheme === 'orange' ? 0x37474f : 0x455a64;
    this.shirtMat.color.setHex(shirtColor);
    this.pantsMat.color.setHex(pantsColor);
    if (this.visorMat) {
      this.visorMat.color.setHex(scheme === 'orange' ? 0xe65100 : 0x1565c0);
    }
  }

  getShirtParts() {
    return [
      { material: this.shirtMat },
    ];
  }

  applyOutfit(outfitId, hat = null) {
    const raw = String(outfitId || 'standard').toLowerCase().replace(/-/g, '_');
    const id = (raw === 'astronaut' || raw === 'golden_vip') ? 'astronaut' : raw;
    this.currentOutfitId = outfitId;

    if (!this.astronautDecor) {
      const visorMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb8860b, emissiveIntensity: 0.75, metalness: 1.0, roughness: 0.1 });
      const faceVisor = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), visorMat);
      faceVisor.name = 'astronautFaceVisor';
      faceVisor.position.set(0, 0.02, -0.12);
      faceVisor.visible = false;
      this.headPivot.add(faceVisor);

      const tankMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.15, roughness: 0.4 });
      const tanks = [];
      for (const s of [-1, 1]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 12), tankMat);
        tank.position.set(s * 0.17, 1.15, 0.55);
        tank.visible = false;
        this.bodyMesh.add(tank);
        const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), tankMat);
        capTop.position.set(s * 0.17, 1.42, 0.55);
        capTop.visible = false;
        this.bodyMesh.add(capTop);
        tanks.push(tank, capTop);
      }
      this.astronautDecor = { faceVisor, tanks };
    }

    const isAstronaut = id === 'astronaut';
    const outfit = getOutfitById(outfitId) || OUTFITS[0];
    if (isAstronaut) {
      this.shirtMat.color.setHex(0xf8fafc);
      this.pantsMat?.color.setHex(0xf8fafc);
      this.backpackMat?.color.setHex(0xf8fafc);
    } else {
      this.shirtMat.color.setHex(outfit.jacket);
      if (this.pantsMat) {
        this.pantsMat.color.setHex(outfit.pants);
      }
    }

    for (const mesh of [this.astronautDecor.faceVisor, ...this.astronautDecor.tanks]) {
      mesh.visible = isAstronaut;
    }
    
    const hasHat = (() => {
      const h = (hat === null || hat === undefined) ? this.currentHatId : hat;
      return !!h && h !== 'none' && h !== 'default';
    })();
    if (hasHat) {
      const capVisor = this.headPivot.children.find(child => child === this.visorMat || (child.geometry && child.material === this.visorMat));
      if (capVisor) capVisor.visible = false;

      const children = [...this.headPivot.children];
      for (const child of children) {
        if (child.geometry?.type === 'CylinderGeometry') {
          child.visible = false;
        }
      }
    } else {
      const capVisor = this.headPivot.children.find(child => child === this.visorMat || (child.geometry && child.material === this.visorMat));
      if (capVisor) capVisor.visible = true;
      
      const children = [...this.headPivot.children];
      for (const child of children) {
        if (child.geometry?.type === 'CylinderGeometry') {
          child.visible = true;
        }
      }
    }
  }
}