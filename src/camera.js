import * as THREE from 'three';

const SENS_KEY = 'drunkdelivery-sens';

export class FollowCamera {
  constructor(camera, domElement) {
    this.camera = camera;
    this.yaw = Math.PI;
    this.pitch = 0.35;
    this.distance = 7;
    const savedSens = parseFloat(localStorage.getItem(SENS_KEY));
    this.sensitivity = Number.isFinite(savedSens) ? Math.min(2, Math.max(0.2, savedSens)) : 1;
    this.target = new THREE.Vector3();
    this.smoothTarget = new THREE.Vector3(0, 1.2, 0);
    this.dragging = false;
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeStrength = 0;

    domElement.addEventListener('mousedown', () => { this.dragging = true; });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.dragging) return;
      this.yaw -= e.movementX * 0.005 * this.sensitivity;
      this.pitch = Math.max(0.05, Math.min(1.2, this.pitch + e.movementY * 0.004 * this.sensitivity));
    });
    domElement.addEventListener('wheel', (e) => {
      this.distance = Math.max(4, Math.min(12, this.distance + e.deltaY * 0.005));
    }, { passive: true });
  }

  setSensitivity(s) {
    this.sensitivity = Math.min(2, Math.max(0.2, s));
    localStorage.setItem(SENS_KEY, String(this.sensitivity));
  }

  shake(duration = 0.3, strength = 0.25) {
    this.shakeDuration = Math.max(this.shakeDuration - this.shakeTime, duration);
    this.shakeTime = this.shakeDuration;
    this.shakeStrength = strength;
  }

  update(pos, dt) {
    const desiredTarget = pos.clone().add(new THREE.Vector3(0, 1.5, 0));
    this.smoothTarget.lerp(desiredTarget, Math.min(1, dt * 8));

    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).multiplyScalar(this.distance);

    const desiredPos = this.smoothTarget.clone().add(offset);
    if (desiredPos.y < 0.5) desiredPos.y = 0.5;

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 6));

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const k = this.shakeStrength * (this.shakeTime / this.shakeDuration);
      this.camera.position.x += (Math.random() - 0.5) * 2 * k;
      this.camera.position.y += (Math.random() - 0.5) * 2 * k;
      this.camera.position.z += (Math.random() - 0.5) * 2 * k;
    }

    this.camera.lookAt(this.smoothTarget);
  }
}