import * as THREE from 'three';

export class CyberBoss {
  constructor(scene, roadLength) {
    this.scene = scene;
    this.roadLength = roadLength;
    this.z = 0;
    this.x = 3;
    this.group = new THREE.Group();
    this.traps = [];
    this.finished = false;

    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x1a237e });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const visorMat = new THREE.MeshLambertMaterial({ color: 0xff1744, emissive: 0xd50000 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.8), bodyMat);
    torso.position.y = 1.4;
    this.group.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), bodyMat);
    head.position.y = 2.6;
    this.group.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.2), visorMat);
    visor.position.set(0, 2.75, -0.4);
    this.group.add(visor);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 0.35), bodyMat);
      arm.position.set(side * 0.9, 1.5, 0);
      this.group.add(arm);

      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.6, 0.4), bodyMat);
      leg.position.set(side * 0.35, 0.8, 0);
      this.group.add(leg);
    }

    for (let i = 0; i < 5; i++) {
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.6), neonMat);
      glow.position.set((Math.random() - 0.5) * 1.2, 0.8 + Math.random() * 2, 0.5 + i * 0.3);
      this.group.add(glow);
    }

    const backTrail = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.5), neonMat.clone());
    backTrail.material.transparent = true;
    backTrail.material.opacity = 0.6;
    backTrail.position.set(0, 1.8, 0.7);
    this.group.add(backTrail);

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

  update(dt, playerZ) {
    if (this.finished) return true;
    this.z -= dt * 4.6;
    this.group.position.z = this.z;

    const wobble = Math.sin(this.z * 0.3) * 0.2;
    this.group.rotation.y = wobble;
    this.group.position.x = this.x + wobble;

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

    if (this.z <= -this.roadLength) {
      this.finished = true;
      this.z = -this.roadLength;
      return true;
    }

    return false;
  }

  dispose() {
    this.scene.remove(this.group);
    for (const trap of this.traps) {
      this.scene.remove(trap.mesh);
      trap.mesh.geometry.dispose();
    }
    this.traps.length = 0;
  }
}