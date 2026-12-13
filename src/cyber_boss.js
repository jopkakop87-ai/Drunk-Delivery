import * as THREE from 'three';

export class CyberBoss {
  constructor(scene, roadLength, config = {}) {
    this.scene = scene;
    this.roadLength = roadLength;
    this.z = 0;
    this.x = 3;
    this.group = new THREE.Group();
    this.traps = [];
    this.discs = [];
    this.particles = [];
    this._discTimer = config.boss2 ? 1.9 : 2.8;
    this.finished = false;
    this.baseSpeed = config.boss2 ? 4.6 : 3.7;
    this.nitroSpeed = config.boss2 ? 6.6 : 5.4;

    const lanes = [-3.8, 0, 3.8];
    this.lanes = lanes;
    this.targetX = lanes[1];
    this._laneTimer = 2.2;

    this._nitroActive = false;
    this._nitroLeft = 0;
    this._nitroCooldown = config.boss2 ? 3.4 : 4.5;
    this._particleTimer = 0;

    this.runPhase = 0;
    this._throwAnim = 0;

    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x1a237e });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const visorMat = new THREE.MeshLambertMaterial({ color: 0xff1744, emissive: 0xd50000 });

    this.bodyGroup = new THREE.Group();
    this.group.add(this.bodyGroup);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.8), bodyMat);
    torso.position.y = 1.4;
    this.bodyGroup.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), bodyMat);
    head.position.y = 2.6;
    this.bodyGroup.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.2), visorMat);
    visor.position.set(0, 2.75, -0.4);
    this.bodyGroup.add(visor);

    for (const side of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.9, 2.2, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 0.35), bodyMat);
      arm.position.y = -0.7;
      armPivot.add(arm);
      this.bodyGroup.add(armPivot);

      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.35, 1.6, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.6, 0.4), bodyMat);
      leg.position.y = -0.8;
      legPivot.add(leg);
      this.bodyGroup.add(legPivot);

      if (side === -1) {
        this.leftArm = armPivot;
        this.rightArm = armPivot;
        this.leftLeg = legPivot;
        this.rightLeg = legPivot;
      } else {
        this.rightArm = armPivot;
        this.rightLeg = legPivot;
      }
    }

    for (let i = 0; i < 5; i++) {
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.6), neonMat);
      glow.position.set((Math.random() - 0.5) * 1.2, 0.8 + Math.random() * 2, 0.5 + i * 0.3);
      this.bodyGroup.add(glow);
    }

    const backTrail = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.5), neonMat.clone());
    backTrail.material.transparent = true;
    backTrail.material.opacity = 0.6;
    backTrail.position.set(0, 1.8, 0.7);
    this.bodyGroup.add(backTrail);

    const shieldGeo = new THREE.SphereGeometry(2.2, 24, 16);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x00cfff,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldMesh.position.y = 1.5;
    this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);

    const shieldGlow = new THREE.PointLight(0x00cfff, 3, 8);
    shieldGlow.position.y = 2;
    this.shieldGlow = shieldGlow;
    this.shieldGlow.visible = false;
    this.group.add(this.shieldGlow);

    this.group.position.set(this.x, 0, this.z);
    this.scene.add(this.group);
  }

  spawnTrap(playerZ) {
    const trapGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.075, 8);
    const trapMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const trapMesh = new THREE.Mesh(trapGeo, trapMat);

    const ringGeo = new THREE.RingGeometry(0.15, 0.3, 16);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff1744, side: THREE.DoubleSide });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    trapMesh.add(ringMesh);

    const z = playerZ - 8 - Math.random() * 12;
    const x = (Math.random() - 0.5) * 4;
    trapMesh.position.set(x, 0.075, z);
    this.scene.add(trapMesh);

    this.traps.push({ mesh: trapMesh, life: 6 });
  }

  checkTrapCollision(playerPos) {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const trap = this.traps[i];
      const dx = playerPos.x - trap.mesh.position.x;
      const dz = playerPos.z - trap.mesh.position.z;
      const distSq = dx * dx + dz * dz;

      if (distSq < 0.5) {
        return true;
      }
    }
    return false;
  }

  spawnDisc(playerZ, onHit) {
    const discGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.25, 24);
    const discMat = new THREE.MeshBasicMaterial({ color: 0xff007f });
    const discMesh = new THREE.Mesh(discGeo, discMat);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.12, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff9ff5 })
    );
    glowRing.rotation.x = Math.PI / 2;
    discMesh.add(glowRing);

    const z = this.z - 2;
    if (z <= playerZ) return;
    discMesh.position.set(this.targetX, 1.1, z);
    discMesh.rotation.z = Math.PI / 2;
    this.scene.add(discMesh);

    this.discs.push({ mesh: discMesh, onHit });
  }

  checkDiscCollision(playerPos) {
    for (const disc of this.discs) {
      const dx = playerPos.x - disc.mesh.position.x;
      const dz = playerPos.z - disc.mesh.position.z;
      if (Math.abs(dx) < 1.3 && Math.abs(dz) < 1.2 && playerPos.y < 1.1) {
        return true;
      }
    }
    return false;
  }

  spawnBoostParticle() {
    const geo = new THREE.SphereGeometry(0.22, 8, 8);
    const mat = new THREE.MeshBasicMaterial({ color: 0x33ccff, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      this.group.position.x + (Math.random() - 0.5) * 1.2,
      0.6 + Math.random() * 2.2,
      this.z + 1.2
    );
    this.scene.add(mesh);
    this.particles.push({ mesh, life: 0.9 });
  }

  update(dt, playerPos) {
    const playerZ = (playerPos && typeof playerPos === 'number') ? playerPos : playerPos.z;
    if (!playerPos || typeof playerPos === 'number') {
      playerPos = { x: this.group.position.x, y: 0, z: playerZ };
    }

    let hitPlayer = false;

    if (this.finished) return true;

    this._laneTimer -= dt;
    if (this._laneTimer <= 0) {
      const options = this.lanes.filter((lx) => lx !== this.targetX);
      this.targetX = options[Math.floor(Math.random() * options.length)];
      this._laneTimer = 2.2;
    }
    this.x += (this.targetX - this.x) * Math.min(1, dt * 4);

    if (this._nitroActive) {
      this._nitroLeft -= dt;
      if (this._nitroLeft <= 0) {
        this._nitroActive = false;
        this.shieldMesh.visible = false;
        this.shieldGlow.visible = false;
      }
    } else {
      this._nitroCooldown -= dt;
      if (this._nitroCooldown <= 0) {
        this._nitroActive = true;
        this._nitroLeft = 1.5;
        this._nitroCooldown = 4.5;
        this.shieldMesh.visible = true;
        this.shieldGlow.visible = true;
      }
    }

    let speed = this.baseSpeed;
    if (this._nitroActive) {
      speed = this.nitroSpeed;
      this.shieldMesh.material.opacity = 0.25 + Math.sin(performance.now() * 0.02) * 0.12;

      this._particleTimer -= dt;
      if (this._particleTimer <= 0) {
        this.spawnBoostParticle();
        this._particleTimer = 0.04;
      }
    }

    this.z -= dt * speed;
    this.group.position.z = this.z;
    this.group.position.x = this.x;
    this.group.rotation.y = Math.sin(this.z * 0.3) * 0.12;

    const runSpeedMult = this._nitroActive ? 1.5 : 1;
    this.runPhase += dt * speed * 1.6 * runSpeedMult;
    const swingAmp = this._nitroActive ? 0.7 * 1.35 : 0.7;
    const legSwing = Math.sin(this.runPhase) * swingAmp;

    if (this.rightLeg && this.leftLeg) {
      this.rightLeg.rotation.x = legSwing;
      this.leftLeg.rotation.x = -legSwing;
      this.bodyGroup.position.y = Math.abs(Math.sin(this.runPhase)) * 0.12;
    }

    const laneDelta = this.targetX - this.x;
    const leanTarget = THREE.MathUtils.clamp(laneDelta * 0.35, -0.45, 0.45);
    this.bodyGroup.rotation.z += (leanTarget - this.bodyGroup.rotation.z) * Math.min(1, dt * 8);

    if (this.rightArm && this.leftArm) {
      if (this._throwAnim > 0) {
        this._throwAnim -= dt;
        const snap = Math.min(1, dt * 20);
        this.rightArm.rotation.x += (-Math.PI * 0.5 - this.rightArm.rotation.x) * snap;
      } else if (this._discTimer <= 0.3 && !this.finished && playerZ < this.z) {
        const windup = Math.min(1, dt * (6 + ((0.3 - this._discTimer) / 0.3) * 24));
        this.rightArm.rotation.x += (Math.PI * 0.85 - this.rightArm.rotation.x) * windup;
      } else {
        const armSwing = legSwing;
        this.rightArm.rotation.x += (-armSwing - this.rightArm.rotation.x) * Math.min(1, dt * 8);
      }

      if (!(this._throwAnim > 0)) {
        this.leftArm.rotation.x += (legSwing - this.leftArm.rotation.x) * Math.min(1, dt * 8);
      } else {
        this.leftArm.rotation.x += (-legSwing - this.leftArm.rotation.x) * Math.min(1, dt * 6);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        this.particles.splice(i, 1);
      } else {
        p.mesh.scale.setScalar(Math.max(0.1, p.life));
      }
    }

    for (let i = this.traps.length - 1; i >= 0; i--) {
      const trap = this.traps[i];
      trap.life -= dt;
      if (trap.life <= 0) {
        this.scene.remove(trap.mesh);
        trap.mesh.geometry.dispose();
        this.traps.splice(i, 1);
      } else {
        trap.mesh.rotation.y += dt * 2;
      }
    }

    this._trapTimer = (this._trapTimer || 3.5) - dt;
    if (!this.finished && this._trapTimer <= 0) {
      this.spawnTrap(playerZ);
      this._trapTimer = 3.5;
    }

    for (let i = this.discs.length - 1; i >= 0; i--) {
      const disc = this.discs[i];
      disc.mesh.position.z += 11 * dt;
      disc.mesh.rotation.x -= dt * 8;

      const dx = playerPos.x - disc.mesh.position.x;
      const dz = playerPos.z - disc.mesh.position.z;
      if (Math.abs(dx) < 1.3 && Math.abs(dz) < 1.2 && playerPos.y < 1.1) {
        hitPlayer = true;
        this.scene.remove(disc.mesh);
        disc.mesh.geometry.dispose();
        this.discs.splice(i, 1);
        continue;
      }

      if (disc.mesh.position.z > playerZ + 20) {
        this.scene.remove(disc.mesh);
        disc.mesh.geometry.dispose();
        this.discs.splice(i, 1);
      }
    }

    this._discTimer -= dt;
    if (!this.finished && this._discTimer <= 0 && playerZ < this.z) {
      this.spawnDisc(playerZ, (pos) => {
        pos.x += (Math.random() - 0.5) * 2;
      });
      this._throwAnim = 0.3;
      this._discTimer = 2.8;
    }

    if (this.z <= -this.roadLength) {
      this.finished = true;
      this.z = -this.roadLength;
      return true;
    }

    return hitPlayer ? 'hit' : false;
  }

  dispose() {
    this.scene.remove(this.group);
    for (const trap of this.traps) {
      this.scene.remove(trap.mesh);
      trap.mesh.geometry.dispose();
    }
    this.traps.length = 0;
    for (const disc of this.discs) {
      this.scene.remove(disc.mesh);
      disc.mesh.geometry.dispose();
    }
    this.discs.length = 0;
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
    }
    this.particles.length = 0;
  }
}