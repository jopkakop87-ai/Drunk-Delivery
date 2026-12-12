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

    const deckPuGeo = new THREE.BoxGeometry(0.55, 0.07, 1.5);
    const gripPuGeo = new THREE.BoxGeometry(0.48, 0.02, 1.35);
    const wheelPuGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.08, 8);
    const horseshoeGeo = new THREE.TorusGeometry(0.42, 0.15, 10, 20, Math.PI);
    const legPuGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.35, 10);
    const tipPuGeo = new THREE.BoxGeometry(0.3, 0.14, 0.3);

    const spots = [];
    for (let z = -14; z > -roadLength + 6; z -= 18) {
      spots.push([(this.rng() - 0.5) * 8, z - this.rng() * 6]);
    }

    const buildSkateboard = () => {
      const group = new THREE.Group();
      const deckMat = new THREE.MeshLambertMaterial({ color: 0xff7043 });
      const gripMat = new THREE.MeshLambertMaterial({ color: 0x263238 });
      const wheelMat = new THREE.MeshLambertMaterial({ color: 0xfdd835 });
      const deck = new THREE.Mesh(deckPuGeo, deckMat);
      deck.castShadow = true;
      group.add(deck);
      const grip = new THREE.Mesh(gripPuGeo, gripMat);
      grip.position.y = 0.045;
      group.add(grip);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const wheel = new THREE.Mesh(wheelPuGeo, wheelMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(sx * 0.22, -0.08, sz * 0.5);
          group.add(wheel);
        }
      }
      return group;
    };

    const buildMagnet = () => {
      const group = new THREE.Group();
      const shoeMat = new THREE.MeshLambertMaterial({ color: 0xe53935 });
      const legBlueMat = new THREE.MeshLambertMaterial({ color: 0x1e88e5 });
      const shoe = new THREE.Mesh(horseshoeGeo, shoeMat);
      shoe.rotation.z = Math.PI;
      shoe.position.y = 0.15;
      shoe.castShadow = true;
      group.add(shoe);
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(legPuGeo, s < 0 ? shoeMat : legBlueMat);
        leg.position.set(s * 0.42, -0.05, 0);
        group.add(leg);
        const tip = new THREE.Mesh(tipPuGeo, legBlueMat);
        tip.position.set(s * 0.42, -0.28, 0);
        group.add(tip);
      }
      return group;
    };

    for (const [x, z0] of spots) {
      const roll = this.rng();
      let type;
      let z = z0;
      if (z0 > -15) {
        z = -15;
        type = roll < 0.5 ? 'skateboard' : 'magnet';
      } else if (roll < 1 / 3) {
        type = 'energy';
      } else if (roll < 2 / 3) {
        type = 'skateboard';
      } else {
        type = 'magnet';
      }

      const group = new THREE.Group();
      let baseY;
      if (type === 'energy') {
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
        baseY = 0.55;
      } else if (type === 'skateboard') {
        const board = buildSkateboard();
        group.add(board);
        baseY = 1.0;
      } else {
        const magnet = buildMagnet();
        group.add(magnet);
        baseY = 1.2;
      }

      group.position.set(x, baseY, z);
      scene.add(group);
      this.items.push({ mesh: group, taken: false, phase: this.rng() * Math.PI * 2, type, baseY });
    }

    this.geometries = [bottleGeo, neckGeo, capGeo, deckPuGeo, gripPuGeo, wheelPuGeo, horseshoeGeo, legPuGeo, tipPuGeo];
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
          const z = Math.min(item.mesh.position.z + (this.rng() - 0.5) * 6, -15);
          item.mesh.position.set(x, item.baseY, z);
          this.scene.add(item.mesh);
        }
        continue;
      }
      const t = now * 0.001 * this.speed + item.phase;
      item.mesh.rotation.y += dt * 2 * this.speed;
      item.mesh.position.y = item.baseY + Math.sin(t * 2) * 0.12;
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
        return item.type;
      }
    }
    return null;
  }

  dispose() {
    for (const item of this.items) {
      this.scene.remove(item.mesh);
    }
    for (const geo of this.geometries) geo.dispose();
    this.items.length = 0;
  }
}