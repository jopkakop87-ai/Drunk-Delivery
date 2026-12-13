import * as THREE from 'three';
import { addCoins } from './coins.js';
import { saveProgressToDesktop } from './skins.js';

const SECRETS_KEY = 'drunkdelivery-secrets';

function loadFound() {
  try {
    const raw = localStorage.getItem(SECRETS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((i) => Number.isInteger(i) && i >= 0 && i <= 11) : [];
  } catch (e) {
    return [];
  }
}

function saveFound(found) {
  localStorage.setItem(SECRETS_KEY, JSON.stringify(found));
}

export function isSecretFound(levelIndex) {
  return loadFound().includes(levelIndex);
}

export class SecretManager {
  constructor(scene) {
    this.scene = scene;
    this.mesh = null;
    this.levelIndex = -1;
    this.found = false;
    this.time = 0;
  }

  spawnForLevel(levelIndex, roadLength) {
    this.clearMesh();
    this.levelIndex = levelIndex;
    this.found = false;

    const alreadyFound = isSecretFound(levelIndex);
    const materialOptions = {
      color: 0xffd700,
      metalness: 0.8,
      roughness: 0.25,
      emissive: 0xffaa00,
      emissiveIntensity: alreadyFound ? 0.1 : 0.45,
    };
    if (alreadyFound) {
      materialOptions.transparent = true;
      materialOptions.opacity = 0.35;
    }

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.45, 0.9),
      new THREE.MeshStandardMaterial(materialOptions)
    );
    mesh.position.set(
      ((levelIndex % 3) - 1) * 4.2,
      2.0,
      -roadLength * (0.35 + (levelIndex % 5) * 0.11)
    );
    this.scene.add(mesh);
    this.mesh = mesh;
    this.time = 0;
  }

  update(dt, playerPos, onFind) {
    if (!this.mesh || this.found) return;
    this.time += dt;
    this.mesh.rotation.y += dt * 2.5;
    this.mesh.position.y = 2.0 + Math.sin(this.time * 3) * 0.15;

    const dx = playerPos.x - this.mesh.position.x;
    const dz = playerPos.z - this.mesh.position.z;
    if (Math.hypot(dx, dz) < 1.5 && Math.abs(playerPos.y - 1.5) < 1.6) {
      this.found = true;

      const foundSet = loadFound();
      if (!foundSet.includes(this.levelIndex)) {
        foundSet.push(this.levelIndex);
        saveFound(foundSet);
      }

      addCoins(50);
      try {
        saveProgressToDesktop({ secrets: foundSet });
      } catch (e) {}

      this.mesh.material.transparent = true;
      this.mesh.material.opacity = 0.35;

      if (onFind) onFind();
    }
  }

  clearMesh() {
    if (!this.mesh) return;
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh = null;
  }

  clear() {
    this.clearMesh();
    this.levelIndex = -1;
    this.found = false;
  }
}