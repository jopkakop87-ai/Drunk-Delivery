import * as THREE from 'three';

const RAMP_COUNT = 5;
const RAMP_SPACING = 55;
const RING_RADIUS = 2.6;

export class RampParkMode {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.ramps = [];
    this.rings = [];
    this.time = 0;

    const rampMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.7 });
    const ringGeo = new THREE.TorusGeometry(RING_RADIUS, 0.22, 16, 48);

    for (let i = 0; i < RAMP_COUNT; i++) {
      const zBase = -(i + 1) * RAMP_SPACING;

      const RAMP_W = 6;
      const RAMP_H = 0.4;
      const RAMP_D = 8;
      const RAMP_ANGLE = 0.30;
      const centerY = (RAMP_D / 2) * Math.sin(RAMP_ANGLE) - (RAMP_H / 2) * Math.cos(RAMP_ANGLE);

      const rampGeo = new THREE.BoxGeometry(RAMP_W, RAMP_H, RAMP_D);
      const rampMesh = new THREE.Mesh(rampGeo, rampMat.clone());
      rampMesh.castShadow = true;
      rampMesh.receiveShadow = true;
      rampMesh.position.set(0, centerY, zBase - 5);
      rampMesh.rotation.x = RAMP_ANGLE;
      this.group.add(rampMesh);

      this.ramps.push({ mesh: rampMesh, launched: false });

      const ringCount = 2 + Math.floor(Math.random() * 2);
      for (let r = 0; r < ringCount; r++) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xff7b00,
          emissive: 0xffa400,
          emissiveIntensity: 1.2,
          roughness: 0.35,
          metalness: 0.1,
        });
        const ringMesh = new THREE.Mesh(ringGeo.clone(), mat);
        ringMesh.position.set(
          (Math.random() - 0.5) * 4,
          3.2 + r * 1.0,
          zBase - 16 - r * 7
        );
        ringMesh.rotation.x = Math.PI / 10;
        this.group.add(ringMesh);

        const light = new THREE.PointLight(0xff8c00, 0.9, 14);
        light.position.copy(ringMesh.position);
        this.group.add(light);

        this.rings.push({
          index: this.rings.length,
          mesh: ringMesh,
          light,
          spin: 0.8 + Math.random() * 0.7,
          passed: false,
        });
      }
    }

    scene.add(this.group);
  }

  update(dt, playerBody, onRingPass) {
    this.time += dt;

    const pos = playerBody.position;

    for (const ramp of this.ramps) {
      const p = ramp.mesh.position;
      if (Math.abs(pos.x - p.x) < 3.0 && Math.abs(pos.z - p.z) < 4.0) {
        const t = Math.max(0, Math.min(1, (p.z + 4.0 - pos.z) / 8.0));
        pos.y = Math.max(pos.y, 0.75 + t * 2.4);
        if (t > 0.7 && !ramp.launched) {
          ramp.launched = true;
          playerBody.velocity.x *= 0.8;
          playerBody.velocity.y = 5.8;
          playerBody.velocity.z = -15.5;
        }
      } else if (pos.z > p.z + 4.0) {
        ramp.launched = false;
      }
    }

    for (const ring of this.rings) {
      if (!ring.passed) {
        ring.mesh.rotation.y += ring.spin * dt;
        ring.light.intensity = 0.8 + Math.sin(this.time * 6 + ring.index) * 0.3;
      }

      const dx = pos.x - ring.mesh.position.x;
      const dy = pos.y - ring.mesh.position.y;
      const dz = pos.z - ring.mesh.position.z;

      if (!ring.passed && Math.hypot(dx, dy) < 2.6 && Math.abs(dz) < 1.5) {
        ring.passed = true;
        ring.mesh.material.color.setHex(0x2ecc40);
        ring.mesh.material.emissive.setHex(0x1db954);
        ring.light.color.setHex(0x2ecc40);
        if (typeof onRingPass === 'function') onRingPass(ring.index);
      }
    }
  }

  dispose() {
    for (const ramp of this.ramps) {
      this.group.remove(ramp.mesh);
      ramp.mesh.geometry.dispose();
      ramp.mesh.material.dispose();
    }
    this.ramps.length = 0;

    for (const ring of this.rings) {
      this.group.remove(ring.mesh);
      ring.mesh.geometry.dispose();
      ring.mesh.material.dispose();
      this.group.remove(ring.light);
    }
    this.rings.length = 0;

    if (this.group.parent) this.group.parent.remove(this.group);
  }
}