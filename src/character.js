import * as THREE from 'three';
import * as CANNON from 'cannon-es';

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

    this.walkPhase = 0;
    this.wobbleTimer = Math.random() * 2;
    this.drunkDir = new THREE.Vector2();
    this.grounded = false;
    this.tumbleTime = 0;
    this.energyTime = 0;
    this.knockbackTimer = 0;
    this.knockbackVel = { x: 0, z: 0 };
  }

  get position() { return this.physicsBody.position; }

  setGrounded(v) { this.grounded = v; }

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
        const blend = Math.min(1, dt * 6);
        v.x += (move.x - v.x) * blend;
        v.z += (move.z - v.z) * blend;

        this.wobbleTimer -= dt;
        if (this.wobbleTimer <= 0) {
          this.wobbleTimer = 0.7 + Math.random() * 1.3;
          const a = Math.random() * Math.PI * 2;
          this.drunkDir.set(Math.cos(a), Math.sin(a));
        }
        const wobbleScale = this.energyTime > 0 ? 2 : 1;
        body.applyForce(new CANNON.Vec3(this.drunkDir.x * 9 * wobbleScale, 0, this.drunkDir.y * 9 * wobbleScale), body.position);
        this.walkPhase += dt * 10;
      } else {
        const damp = Math.max(0, 1 - dt * 4);
        body.velocity.x *= damp;
        body.velocity.z *= damp;
        this.walkPhase += dt * 2.5;
      }
    }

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

    const lean = Math.sin(time * 2.1) * (this.energyTime > 0 ? 0.16 : 0.08) + Math.sin(time * 5.3) * 0.04;
    if (this.tumbleTime <= 0) {
      this.bodyMesh.rotation.z = lean;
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
  }
}