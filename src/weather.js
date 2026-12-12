import * as THREE from 'three';

const DAY_COLOR = new THREE.Color(0x87ceeb);
const SUNSET_COLOR = new THREE.Color(0xff8c42);
const NIGHT_COLOR = new THREE.Color(0x0a0e1e);
const RAIN_COLOR = new THREE.Color(0x3b4654);

export class WeatherSystem {
  constructor(scene, playerMesh) {
    this.scene = scene;
    this.playerMesh = playerMesh;

    if (!scene.background || !scene.background.isColor) {
      scene.background = DAY_COLOR.clone();
    }
    if (!scene.fog) {
      scene.fog = new THREE.Fog(DAY_COLOR.getHex(), 30, 140);
    }

    this.index = 0;
    this.nextIndex = 0;
    this.blend = 1;
    this.segment = 150;
    this.distanceAccum = 0;

    this.flashlight = new THREE.SpotLight(0xfff2c4, 0, 30, Math.PI / 6, 0.4, 1.2);
    this.flashlightTarget = new THREE.Object3D();
    scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    const dropCount = 900;
    const positions = new Float32Array(dropCount * 3);
    for (let i = 0; i < dropCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = Math.random() * 22;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMat = new THREE.PointsMaterial({
      color: 0x9fc4e8,
      size: 0.12,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rain = new THREE.Points(geo, this.rainMat);
    this.rain.visible = false;
    scene.add(this.rain);

    this._fromBg = new THREE.Color();
    this._toBg = new THREE.Color();
    this._fogColor = new THREE.Color();
  }

  _applyState(index) {
    const state = [
      { bg: DAY_COLOR, fogFar: 140 },
      { bg: SUNSET_COLOR, fogFar: 120 },
      { bg: NIGHT_COLOR, fogFar: 70 },
      { bg: RAIN_COLOR, fogFar: 95 },
    ][index];
    return state;
  }

  _startTransition(nextIndex) {
    this._fromBg.copy(this.scene.background);
    this.index = nextIndex;
    this.nextIndex = -1;
    this.blend = 0;
  }

  update(dt, distance, isEndless) {
    if (!isEndless) return;

    const targetSegment = Math.floor(distance / this.segment);
    if (targetSegment > this.index && this.blend >= 1) {
      this._startTransition(targetSegment % 4);
    }

    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / 3.5);
      const k = this.blend * this.blend * (3 - 2 * this.blend);
      const toState = this._applyState(this.index);
      this._toBg.copy(toState.bg);
      this.scene.background.copy(this._fromBg).lerp(this._toBg, k);
      if (!this.scene.fog.color) {
        this.scene.fog = new THREE.Fog(0x87ceeb, 30, toState.fogFar);
      }
      this.scene.fog.color.copy(this._fromBg).lerp(this._toBg, k);
      const fromFar = this._applyState((this.index + 3) % 4).fogFar;
      this.scene.fog.far = fromFar + (toState.fogFar - fromFar) * k;
    }

    const isNightOrRain = this.blend >= 1 && (this.index === 2 || this.index === 3);
    const nightTarget = isNightOrRain ? (this.index === 3 ? 0.6 : 1) : 0;
    this.flashlight.intensity += (nightTarget * 45 - this.flashlight.intensity) * Math.min(1, dt * 2.5);

    const meshPos = this.playerMesh?.position;
    if (meshPos) {
      this.flashlight.position.set(meshPos.x, meshPos.y + 1.6, meshPos.z);
      this.flashlightTarget.position.set(meshPos.x, meshPos.y - 0.2, meshPos.z - 5);
    }

    const rainOn = this.blend >= 1 && this.index === 3;
    if (rainOn) {
      if (!this.rain.visible) {
        this.rain.visible = true;
        this.rain.position.set(meshPos?.x ?? 0, meshPos?.y ?? 0, meshPos?.z ?? 0);
      } else if (meshPos) {
        const dx = meshPos.x - this.rain.position.x;
        const dz = meshPos.z - this.rain.position.z;
        this.rain.position.set(meshPos.x, meshPos.y, meshPos.z);
        const posAttr = this.rain.geometry.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          let y = posAttr.getY(i) - dt * (14 + (i % 7));
          if (y < -2) y += 24;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }
    }
    const rainOpacityTarget = rainOn ? 0.75 : 0;
    this.rainMat.opacity += (rainOpacityTarget - this.rainMat.opacity) * Math.min(1, dt * 2);
    if (!rainOn && this.rainMat.opacity < 0.02 && this.rain.visible) {
      this.rain.visible = false;
    }
  }

  reset() {
    this.index = 0;
    this.nextIndex = -1;
    this.blend = 1;
    if (this.scene.background && this.scene.background.isColor) {
      this.scene.background.copy(DAY_COLOR);
    } else {
      this.scene.background = DAY_COLOR.clone();
    }
    if (!this.scene.fog) {
      this.scene.fog = new THREE.Fog(DAY_COLOR.getHex(), 30, 140);
    }
    this.scene.fog.color.copy(DAY_COLOR);
    this.scene.fog.far = 140;
    this.flashlight.intensity = 0;
    this.rain.visible = false;
    this.rainMat.opacity = 0;
  }

  dispose() {
    this.scene.remove(this.flashlight, this.flashlightTarget, this.rain);
    this.rain.geometry.dispose();
    this.rainMat.dispose();
  }
}