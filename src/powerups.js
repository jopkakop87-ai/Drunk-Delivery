import * as THREE from 'three';
import { createRng } from './obstacles.js';

const POWERUP_TYPES = {
  magnet: { duration: 8, color: 0x2979ff },
  shield: { duration: 6, color: 0xffd54f },
  jetpack: { duration: 3.5, color: 0xff7043 },
};

const TYPE_KEYS = Object.keys(POWERUP_TYPES);

export class PowerupManager {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.activeEffects = {};
    this.time = 0;
    this.group = new THREE.Group();
    scene.add(this.group);
  }

  _buildMesh(type) {
    const def = POWERUP_TYPES[type];
    let geo;
    switch (type) {
      case 'magnet':
        geo = new THREE.OctahedronGeometry(0.55, 0);
        break;
      case 'shield':
        geo = new THREE.SphereGeometry(0.6, 24, 18);
        break;
      default:
        geo = new THREE.CylinderGeometry(0.38, 0.38, 0.95, 20, 1);
        break;
    }
    const mat = type === 'shield'
      ? new THREE.MeshStandardMaterial({
          color: def.color,
          metalness: 0.7,
          roughness: 0.2,
          transparent: true,
          opacity: 0.55,
          emissive: 0x8a6d00,
          emissiveIntensity: 0.45,
        })
      : new THREE.MeshStandardMaterial({
          color: def.color,
          metalness: 0.5,
          roughness: 0.35,
          emissive: def.color,
          emissiveIntensity: 0.35,
        });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  spawnForLevel(roadLength) {
    this.clear();
    if (!Number.isFinite(roadLength) || roadLength < 20) return;

    const rng = createRng(`powerups-${roadLength}`);
    const count = 4 + Math.floor(rng() * 2);
    let lastType = null;
    for (let i = 0; i < count; i++) {
      let type = TYPE_KEYS[Math.floor(rng() * TYPE_KEYS.length)];
      if (type === lastType) {
        type = TYPE_KEYS[(TYPE_KEYS.indexOf(type) + 1) % TYPE_KEYS.length];
      }
      lastType = type;

      const z = -20 - ((i + rng()) / count) * (roadLength - 40);
      const x = (rng() - 0.5) * 6;
      const baseY = 1.2 + rng() * 0.5;
      const mesh = this._buildMesh(type);
      mesh.position.set(x, baseY, z);
      this.group.add(mesh);
      this.items.push({ type, mesh, taken: false, phase: rng() * Math.PI * 2, baseY });
    }
  }

  update(dt, playerPos, coinsArray, onCollect) {
    this.time += dt;

    for (const item of this.items) {
      if (item.taken) continue;
      item.mesh.rotation.y += dt * 2.2;
      item.mesh.position.y = item.baseY + Math.sin(this.time * 2.6 + item.phase) * 0.18;

      const dx = playerPos.x - item.mesh.position.x;
      const dz = playerPos.z - item.mesh.position.z;
      if (Math.hypot(dx, dz) < 1.5 && onCollect) {
        item.taken = true;
        this.group.remove(item.mesh);
        item.mesh.geometry.dispose();
        item.mesh.material.dispose();
        this._activate(item.type);
        onCollect(item.type);
      }
    }

    if (this.activeEffects.magnet > 0 && Array.isArray(coinsArray)) {
      for (const coin of coinsArray) {
        if (!coin || coin.taken || !coin.mesh) continue;
        const cp = coin.mesh.position;
        const dx = playerPos.x - cp.x;
        const dz = playerPos.z - cp.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 12) continue;
        const pull = Math.min(1, dt * 6);
        coin.mesh.position.x += dx * pull;
        coin.mesh.position.z += dz * pull;
      }
    }

    for (const key of Object.keys(this.activeEffects)) {
      this.activeEffects[key] -= dt;
      if (this.activeEffects[key] <= 0) delete this.activeEffects[key];
    }

    return this.getActive();
  }

  _activate(type) {
    const def = POWERUP_TYPES[type];
    if (!def) return;
    this.activeEffects[type] = (this.activeEffects[type] || 0) + def.duration;
  }

  getActive() {
    const result = {};
    for (const key of Object.keys(this.activeEffects)) {
      if (this.activeEffects[key] > 0) result[key] = this.activeEffects[key];
    }
    return result;
  }

  hasShield() {
    return (this.activeEffects.shield || 0) > 0;
  }

  getSpeedMultiplier() {
    return (this.activeEffects.jetpack || 0) > 0 ? 1.6 : 1;
  }

  clear() {
    for (const item of this.items) {
      if (item.mesh.parent === this.group) this.group.remove(item.mesh);
      item.mesh.geometry?.dispose();
      item.mesh.material?.dispose();
    }
    this.items.length = 0;
    this.activeEffects = {};
  }

  dispose() {
    this.clear();
    if (this.group.parent === this.scene) this.scene.remove(this.group);
  }
}