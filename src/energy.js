import * as THREE from 'three';
import { createRng } from './obstacles.js';

export class EnergyPickups {
  constructor(scene, roadLength, speed, seed = 0) {
    this.scene = scene;
    this.items = [];
    this.speed = speed;
    this.rng = createRng(seed);

    const bottleGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.7, 8);
    const neckGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.25, 6);
    const capGeo = new THREE.SphereGeometry(0.1, 6, 6);

    const spots = [];
    for (let z = -14; z > -roadLength + 6; z -= 18) {
      spots.push([(this.rng() - 0.5) * 8, z - this.rng() * 6]);
    }

    for (const [x, z] of spots) {
      const group = new THREE.Group();
      const glowMat = new THREE.MeshLambertMaterial({ color: 0x76ff03, emissive: 0x33aa00 });

      const bottle = new THREE.Mesh(bottleGeo, glowMat);
      group.add(bottle);
      const neck = new THREE.Mesh(neckGeo, glowMat);
      neck.position.y = 0.45;
      group.add(neck);
      const cap = new THREE.Mesh(capGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }));
      cap.position.y = 0.62;
      group.add(cap);

      const halo = new THREE.PointLight(0x76ff03, 3, 5);
      halo.position.y = 0.4;
      group.add(halo);

      group.position.set(x, 0.55, z);
      scene.add(group);
      this.items.push({ mesh: group, taken: false, phase: this.rng() * Math.PI * 2 });
    }

    this.geometries = [bottleGeo, neckGeo, capGeo];
  }

  update(dt) {
    const now = performance.now();
    for (const item of this.items) {
      if (item.taken) {
        if (!item.respawnAt) continue;
        if (now >= item.respawnAt) {
          item.respawnAt = null;
          item.taken = false;
          const x = (this.rng() - 0.5) * 8;
          const z = item.mesh.position.z + (this.rng() - 0.5) * 6;
          item.mesh.position.set(x, 0.55, z);
          this.scene.add(item.mesh);
        }
        continue;
      }
      const t = now * 0.001 * this.speed + item.phase;
      item.mesh.rotation.y += dt * 2 * this.speed;
      item.mesh.position.y = 0.55 + Math.sin(t * 2) * 0.12;
    }
  }

  check(pos) {
    for (const item of this.items) {
      if (item.taken || !this.scene.children.includes(item.mesh)) continue;
      const dx = pos.x - item.mesh.position.x;
      const dz = pos.z - item.mesh.position.z;
      const dy = Math.abs((pos.y + 0.6) - item.mesh.position.y);
      if (dx * dx + dz * dz < 1.4 && dy < 1.5) {
        item.taken = true;
        item.respawnAt = performance.now() + 8000;
        this.scene.remove(item.mesh);
        return true;
      }
    }
    return false;
  }

  dispose() {
    for (const item of this.items) {
      this.scene.remove(item.mesh);
    }
    for (const geo of this.geometries) geo.dispose();
    this.items.length = 0;
  }
}