import * as THREE from 'three';
import { createRng } from './obstacles.js';
import { saveProgressToDesktop } from './skins.js';

const COINS_KEY = 'drunkdelivery-coins';

export function getCoins() {
  try {
    const v = parseInt(localStorage.getItem(COINS_KEY), 10);
    return Number.isFinite(v) && v >= 0 ? v : 0;
  } catch (e) {
    return 0;
  }
}

export function syncCoinsFromStorage() {
  const current = getCoins();
  try {
    const el = document.getElementById('coins-counter');
    if (el) el.textContent = `🪙 ${current}`;
  } catch (e) {}
  return current;
}

export function addCoins(amount) {
  const sum = getCoins() + Math.max(0, amount | 0);
  localStorage.setItem(COINS_KEY, String(sum));
  saveProgressToDesktop();
  return sum;
}

export function spendCoins(amount) {
  const cost = Math.max(0, amount | 0);
  const current = getCoins();
  if (current < cost) return false;
  localStorage.setItem(COINS_KEY, String(current - cost));
  saveProgressToDesktop();
  return true;
}

export class CoinPickups {
  constructor(scene, roadLength, seed = 0) {
    this.scene = scene;
    this.items = [];
    this.rng = createRng(`coins-${seed}`);

    const coinGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.08, 24);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 1.0,
      roughness: 0.25,
      emissive: 0x9a7b00,
      emissiveIntensity: 0.35,
    });

    const lineCount = Math.max(4, Math.floor(roadLength / 16));
    for (let i = 0; i < lineCount; i++) {
      const z = -8 - this.rng() * (roadLength - 16);
      const x = (this.rng() - 0.5) * 6;
      const baseY = 0.9 + this.rng() * 0.4;
      const mesh = new THREE.Mesh(coinGeo, goldMat);
      mesh.position.set(x, baseY, z);
      scene.add(mesh);
      this.items.push({ mesh, taken: false, phase: this.rng() * Math.PI * 2, baseY });
    }

    const arcCount = Math.max(1, Math.floor(roadLength / 60));
    for (let i = 0; i < arcCount; i++) {
      const zCenter = -14 - this.rng() * (roadLength - 28);
      const xCenter = (this.rng() - 0.5) * 5;
      const radius = 2.5 + this.rng() * 1.5;
      const perArc = 7;
      for (let j = 0; j < perArc; j++) {
        const t = j / (perArc - 1);
        const angle = Math.PI * t;
        const x = xCenter + Math.cos(angle) * radius * (this.rng() > 0.5 ? 1 : -1);
        const z = zCenter + Math.sin(angle * 2) * 4;
        const y = 0.8 + Math.sin(angle) * 1.6;
        const mesh = new THREE.Mesh(coinGeo, goldMat);
        mesh.position.set(x, y, z);
        scene.add(mesh);
        this.items.push({ mesh, taken: false, phase: this.rng() * Math.PI * 2, baseY: y });
      }
    }

    this.geometry = coinGeo;
    this.material = goldMat;
  }

  update(dt) {
    for (const item of this.items) {
      if (item.taken) continue;
      const t = performance.now() * 0.001 + item.phase;
      item.mesh.rotation.y += dt * 3.2;
      item.mesh.position.y = item.baseY + Math.sin(t * 2.4) * 0.15;
    }
  }

  checkPickup(playerPos) {
    for (const item of this.items) {
      if (item.taken || !this.scene.children.includes(item.mesh)) continue;
      const dx = playerPos.x - item.mesh.position.x;
      const dz = playerPos.z - item.mesh.position.z;
      const dy = Math.abs((playerPos.y + 0.6) - item.mesh.position.y);
      if (dx * dx + dz * dz < 1.2 && dy < 1.4) {
        item.taken = true;
        this.scene.remove(item.mesh);
        return true;
      }
    }
    return false;
  }

  dispose() {
    for (const item of this.items) {
      if (item.mesh.parent === this.scene) this.scene.remove(item.mesh);
    }
    this.geometry.dispose();
    this.material.dispose();
    this.items.length = 0;
  }
}