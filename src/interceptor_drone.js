import * as THREE from 'three';

const ATTACK_INTERVAL = 4.0;
const AIM_DURATION = 1.2;
const ZONE_RADIUS = 2.6;

export class InterceptorDrone {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.propellers = [];
    this.state = 'idle';
    this.attackTimer = ATTACK_INTERVAL * 0.55;
    this.aimLeft = 0;
    this.zoneX = 0;
    this.hoverX = 0;
    this.heightY = 3.5;
    this._t = Math.random() * 100;

    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x1a1d23, specular: 0x444444, shininess: 50 });
    const darkMat = new THREE.MeshPhongMaterial({ color: 0x0f1116, specular: 0x333333, shininess: 30 });
    const accentMat = new THREE.MeshLambertMaterial({ color: 0xd32f2f });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 1.5), bodyMat);
    body.castShadow = true;
    this.group.add(body);

    const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), darkMat);
    topDome.position.y = 0.2;
    this.group.add(topDome);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff1744 });
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), eyeMat);
    eye.position.set(0, 0.05, -0.78);
    this.group.add(eye);
    this.eyeMesh = eye;

    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.35, depthWrite: false });
    const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), glowMat);
    eyeGlow.position.copy(eye.position);
    eyeGlow.castShadow = false;
    eyeGlow.receiveShadow = false;
    this.group.add(eyeGlow);
    this.eyeGlow = eyeGlow;

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.16), darkMat);
        arm.position.set(sx * 1.0, 0.05, sz * 0.55);
        arm.rotation.y = -sx * sz * 0.5;
        this.group.add(arm);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.22, 8), accentMat);
        hub.position.set(sx * 1.35, 0.14, sz * 0.75);
        this.group.add(hub);

        const propGroup = new THREE.Group();
        propGroup.position.set(sx * 1.35, 0.28, sz * 0.75);
        for (let b = 0; b < 2; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.1), darkMat);
          blade.rotation.y = b * Math.PI / 2;
          propGroup.add(blade);
        }
        this.group.add(propGroup);
        this.propellers.push({ mesh: propGroup, dir: sx * sz });
      }
    }

    const beamGeo = new THREE.ConeGeometry(ZONE_RADIUS * 0.85, 1, 24, 1, true);
    beamGeo.translate(0, -0.5, 0);
    this.beam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    this.scene.add(this.beam);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(ZONE_RADIUS * 0.82, ZONE_RADIUS, 40),
      new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.zoneRing = ring;

    const pulseGeo = new THREE.CylinderGeometry(ZONE_RADIUS, ZONE_RADIUS * 0.4, 1, 28, 1, true);
    pulseGeo.translate(0, -0.5, 0);
    this.pulse = new THREE.Mesh(
      pulseGeo,
      new THREE.MeshBasicMaterial({ color: 0xff5252, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    this.scene.add(this.pulse);
    this.pulseLeft = 0;

    scene.add(this.group);
    this.group.scale.setScalar(1.5);
    this.group.visible = true;
  }

  start(x, z) {
    this.group.visible = true;
    this.hoverX = x;
    this.zoneX = x;
    this.state = 'idle';
    this.attackTimer = ATTACK_INTERVAL * 0.55;
    this.pulseLeft = 0;
  }

  dispose() {
    this.scene.remove(this.group);
    this.scene.remove(this.beam);
    this.scene.remove(this.zoneRing);
    this.scene.remove(this.pulse);
    this.group.traverse((obj) => obj.geometry?.dispose());
    for (const m of [this.beam, this.zoneRing, this.pulse]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }

  update(dt, playerPos, roadWidth) {
    if (!this.group.visible) return null;
    this._t += dt;

    for (const p of this.propellers) p.mesh.rotation.y += dt * 26 * p.dir;

    const halfW = Math.max(1.5, roadWidth / 2 - 1);
    const driftX = playerPos.x + Math.sin(this._t * 0.8) * (halfW * 0.4);
    this.hoverX += (Math.max(-halfW, Math.min(halfW, driftX)) - this.hoverX) * Math.min(1, dt * 2.2);

    const targetZ = playerPos.z - 10;
    this.group.position.x = this.hoverX;
    this.group.position.y += ((this.heightY + Math.sin(this._t * 2.4) * 0.25) - this.group.position.y) * Math.min(1, dt * 3);
    this.group.position.z += (targetZ - this.group.position.z) * Math.min(1, dt * 3);

    const eyePulse = this.state === 'aiming' ? 0.6 + Math.abs(Math.sin(this._t * 14)) : 0;
    this.eyeGlow.material.opacity = 0.35 + eyePulse * 0.25;
    this.eyeGlow.scale.setScalar(1 + eyePulse * 0.5);

    if (this.state === 'idle') {
      this.attackTimer -= dt;
      this._hideAttackFx();
      if (this.attackTimer <= 0) {
        this.state = 'aiming';
        this.zoneX = playerPos.x;
        this.aimLeft = AIM_DURATION;
        return 'lock';
      }
      return null;
    }

    if (this.state === 'aiming') {
      const k = 1 - this.aimLeft / AIM_DURATION;
      this._placeAttackFx(k, false);
      this.aimLeft -= dt;
      if (this.aimLeft <= 0) {
        this.state = 'firing';
        this.pulseLeft = 0.45;
        this._fireDone = false;
        return 'fire';
      }
      return null;
    }

    if (this.state === 'firing') {
      this._placeAttackFx(1, true);
      const fired = !this._fireDone;
      this.pulseLeft -= dt;
      if (this.pulseLeft <= 0) {
        this.state = 'idle';
        this.attackTimer = ATTACK_INTERVAL;
        this._hideAttackFx();
      } else if (this.pulseLeft > 0.45 - 1e-6 || !fired) {
        this._fireDone = true;
      }
      return fired ? 'pulse' : null;
    }

    return null;
  }

  inZone(playerPos, roadWidth) {
    const halfW = Math.max(1.5, roadWidth / 2);
    if (Math.abs(playerPos.x - this.zoneX) > ZONE_RADIUS) return false;
    return playerPos.z <= this.group.position.z + ZONE_RADIUS && playerPos.z >= this.group.position.z - ZONE_RADIUS - halfW * 0.4;
  }

  _placeAttackFx(k, firing) {
    const groupY = this.group.position.y;
    const floorY = 0.06;
    const height = Math.max(1, groupY - floorY);
    const spread = firing ? 1 : 0.35 + k * 0.65;

    this.beam.visible = true;
    this.beam.position.set(this.zoneX, groupY, this.group.position.z);
    this.beam.scale.set(spread, height, spread);
    this.beam.material.opacity = firing ? 0.5 : 0.12 + k * 0.3;

    this.zoneRing.visible = true;
    this.zoneRing.position.set(this.zoneX, floorY, this.group.position.z);
    const ringScale = firing ? 1 : 0.6 + k * 0.4;
    this.zoneRing.scale.set(ringScale, ringScale, 1);
    this.zoneRing.material.opacity = firing ? 0.85 : 0.25 + k * 0.55;

    if (firing) {
      const prog = 1 - Math.max(0, this.pulseLeft) / 0.45;
      this.pulse.visible = true;
      this.pulse.position.set(this.zoneX, groupY, this.group.position.z);
      this.pulse.scale.set(0.5 + prog * 0.7, height * (1 - prog), 0.5 + prog * 0.7);
      this.pulse.material.opacity = Math.max(0, 0.75 * (1 - prog));
    } else {
      this.pulse.visible = false;
    }
  }

  _hideAttackFx() {
    this.beam.visible = false;
    this.zoneRing.visible = false;
    this.pulse.visible = false;
  }
}

export const DRONE_ZONE_RADIUS = ZONE_RADIUS;