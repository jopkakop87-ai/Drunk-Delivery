import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function createRng(seed) {
  if (typeof seed === 'function') return seed;
  let a = hashSeed(String(seed ?? ''));
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CAR_WRAP_START = -140;
export const CAR_WRAP_END = 25;

export class Obstacles {
  constructor(scene, world, defaultMat, config, seed = 0) {
    this.scene = scene;
    this.world = world;
    this.config = config;
    this.endless = !!config.endless;
    this.rng = createRng(seed);
    this.bodies = [];
    this.root = new THREE.Group();
    scene.add(this.root);
    this.barrels = [];
    this.bananas = [];
    this.cars = [];

    const roadWidth = config.roadWidth;
    if (config.ice) {
      for (const cm of this.world.contactmaterials) {
        if (cm.friction > 0.1) {
          cm.friction = 0.02;
          cm.restitution = 0.15;
        }
      }
    }
    this.buildBananas(roadWidth);
    if (!config.bridge && !config.highway) this.buildBenches(world, roadWidth);
    this.buildBarrels(world, roadWidth);
    if (config.highway) this.buildCars(world, roadWidth);

    this._windTime = 0;
    this._windPhase = this.rng() * Math.PI * 2;
    this._windAmp = config.wind ? 6 + this.rng() * 4 : 0;
    this._windPeriod = 5 + this.rng() * 4;
  }

  buildCars(world, roadWidth) {
    const laneXs = [-roadWidth / 2 + 3, -1.2, 1.2, roadWidth / 2 - 3];
    const bodyGeo = new THREE.BoxGeometry(1.9, 1.0, 3.6);
    const cabinGeo = new THREE.BoxGeometry(1.7, 0.7, 1.8);
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.25, 10);
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x212121 });
    const palette = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa, 0xfb8c00];

    for (let i = 0; i < laneXs.length; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const color = palette[Math.floor(this.rng() * palette.length)];

      const group = new THREE.Group();
      const bodyMesh = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color }));
      bodyMesh.position.y = 0.75;
      bodyMesh.castShadow = true;
      group.add(bodyMesh);
      const cabin = new THREE.Mesh(cabinGeo, new THREE.MeshLambertMaterial({ color: 0xcfe8f5 }));
      cabin.position.set(0, 1.6, dir * -0.3);
      group.add(cabin);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const wheel = new THREE.Mesh(wheelGeo, wheelMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(sx * 0.95, 0.32, sz * 1.1);
          group.add(wheel);
        }
      }
      this.root.add(group);

      const body = new CANNON.Body({ mass: 0 });
      body.addShape(new CANNON.Box(new CANNON.Vec3(1.05, 0.95, 1.8)));
      body.position.set(laneXs[i], 0.95, -25 - i * 30);
      world.addBody(body);
      this.bodies.push(body);

      this.cars.push({ group, body, dir, speed: (14 + this.rng() * 8) });
    }
    this._carGeos = [bodyGeo, cabinGeo, wheelGeo];
  }

  updateCars(dt) {
    for (const car of this.cars) {
      const p = car.body.position;
      p.z += car.dir * car.speed * dt;
      if (p.z < CAR_WRAP_START) p.z = CAR_WRAP_END;
      else if (p.z > CAR_WRAP_END) p.z = CAR_WRAP_START;
      car.group.position.set(p.x, 0, p.z);
    }
  }

  updateWind(dt) {
    this._windTime += dt;
    const gust = Math.sin((this._windTime * Math.PI * 2) / this._windPeriod + this._windPhase);
    const fx = this._windAmp * gust * (0.6 + 0.4 * Math.abs(gust));
    for (const body of this.world.bodies) {
      if (body.mass <= 0 || body.type !== CANNON.Body.DYNAMIC) continue;
      body.applyForce(new CANNON.Vec3(fx, 0, 0), body.position);
    }
  }

  addBody(body) {
    this.world.addBody(body);
    this.bodies.push(body);
  }

  buildBananas(roadWidth) {
    const peelGeo = new THREE.TorusGeometry(0.45, 0.13, 8, 16, Math.PI * 1.7);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffee00 });

    const step = this.config.roof ? 8 : 14;
    for (let z = -12; z > -115; z -= step) {
      const x = (this.rng() - 0.5) * roadWidth * 0.7;
      const mesh = new THREE.Mesh(peelGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = this.rng() * Math.PI * 2;
      mesh.position.set(x, 0.13, z);
      mesh.castShadow = true;
      this.root.add(mesh);

      const body = new CANNON.Body({ mass: 0 });
      body.addShape(new CANNON.Sphere(0.7), new CANNON.Vec3(0, -0.4, 0));
      body.position.set(x, 0.5, z);
      body.collisionResponse = false;
      this.addBody(body);

      this.bananas.push({ mesh, body });
    }
    this._peelGeo = peelGeo;
  }

  buildBenches(world, roadWidth) {
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63 });
    const swX = roadWidth / 2 + 2;

    const spots = [
      [-swX, -22, 0], [swX, -46, 0], [-swX, -70, 0], [swX, -95, 0],
      [4, -35, Math.PI / 8], [-3, -85, -Math.PI / 10],
    ];

    for (const [x, z, rot] of spots) {
      const group = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 0.7), woodMat);
      seat.position.y = 0.55;
      seat.castShadow = true;
      group.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.12), woodMat);
      back.position.set(0, 0.95, -0.3);
      back.castShadow = true;
      group.add(back);
      for (const s of [-1, 1]) {
        const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.6), woodMat);
        legMesh.position.set(s * 1.0, 0.28, 0);
        group.add(legMesh);
      }
      group.position.set(x, 0, z);
      group.rotation.y = rot;
      this.root.add(group);

      const body = new CANNON.Body({ mass: 0 });
      body.addShape(new CANNON.Box(new CANNON.Vec3(1.2, 0.55, 0.4)), new CANNON.Vec3(0, 0.55, 0));
      body.position.set(x, 0, z);
      body.quaternion.setFromEuler(0, rot, 0);
      this.addBody(body);
    }
  }

  buildBarrels(world, roadWidth) {
    const barrelGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.4, 14);
    let matA, matB;
    
    if (this.config.ice) {
      matA = new THREE.MeshLambertMaterial({ color: 0xd4f1ff });
      matB = new THREE.MeshLambertMaterial({ color: 0xffffff });
    } else {
      matA = new THREE.MeshLambertMaterial({ color: 0xef6c00 });
      matB = new THREE.MeshLambertMaterial({ color: 0x757575 });
    }

    const count = this.config.bridge ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(barrelGeo, i % 2 ? matA : matB);
      mesh.castShadow = true;
      this.root.add(mesh);

      const body = new CANNON.Body({
        mass: 3,
        shape: new CANNON.Cylinder(0.6, 0.6, 1.4, 10),
        linearDamping: 0.05,
        angularDamping: 0.05,
      });
      world.addBody(body);
      this.bodies.push(body);

      const barrel = {
        mesh, body,
        z: -20 - i * (this.config.bridge ? 22 : 27),
        dir: i % 2 ? 1 : -1,
        speed: (3 + this.rng() * 2) * this.config.barrelSpeed,
      };
      this.resetBarrel(barrel);
      this.barrels.push(barrel);
    }
    this._barrelGeo = barrelGeo;
  }

  resetBarrel(b) {
    b.body.position.set(-b.dir * (this.config.roadWidth / 2 + 3), 0.75, b.z);
    b.body.velocity.set(b.dir * b.speed, 0, 0);
    b.body.angularVelocity.set(0, 0, -b.dir * b.speed / 0.6);
    b.body.quaternion.setFromEuler(0, 0, Math.PI / 2);
  }

  update(dt) {
    const limit = this.config.bridge ? 10 : 14;
    for (const b of this.barrels) {
      if (Math.abs(b.body.position.x) > limit || b.body.position.y < -5) this.resetBarrel(b);
      b.mesh.position.copy(b.body.position);
      b.mesh.quaternion.copy(b.body.quaternion);
    }
    if (this.cars.length) this.updateCars(dt);
    if (this.config.wind) this.updateWind(dt);
  }

  segmentIndexAt(z, segLen = 50) {
    return Math.max(0, Math.floor(-z / segLen));
  }

  ensureAhead(playerZ, road) {
    if (!this.endless || !road) return;
    const idx = this.segmentIndexAt(playerZ);
    if (idx === this._lastSegIndex) return;
    this._lastSegIndex = idx;
    const seg = road.segments[idx] || road.segments[road.segments.length - 1];
    this._recycle(idx, seg ? seg.theme : null);
  }

  _recycle(segIdx, theme) {
    const segLen = 50;
    const baseZ = -segIdx * segLen - 12;
    const difficulty = Math.min(6, Math.floor(segIdx / 7));
    const roadWidth = (theme && theme.roadWidth) || this.config.roadWidth || 14;

    for (const banana of this.bananas) {
      const z = baseZ - this.rng() * segLen;
      const x = (this.rng() - 0.5) * roadWidth * 0.7;
      banana.mesh.position.set(x, 0.13, z);
      banana.body.position.set(x, 0.5, z);
    }

    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      b.z = baseZ - 8 - ((i + segIdx) % 4) * (segLen / 4.5);
      b.dir = i % 2 ? 1 : -1;
      b.speed = (3 + this.rng() * 2) * (this.config.barrelSpeed || 1) * (1 + difficulty * 0.2);
      this.resetBarrel(b);
    }

    if (theme && theme.bridge) {
      for (const car of this.cars) {
        const p = car.body.position;
        p.x = -roadWidth / 4 + this.rng() * roadWidth / 2;
        p.z = baseZ - this.rng() * segLen;
      }
    }
  }

  checkBanana(pos) {
    for (const banana of this.bananas) {
      const dx = pos.x - banana.body.position.x;
      const dz = pos.z - banana.body.position.z;
      if (dx * dx + dz * dz < 0.8 && pos.y < 1.2) return true;
    }
    return false;
  }

  dispose() {
    this.scene.remove(this.root);
    for (const body of this.bodies) this.world.removeBody(body);
    this.bodies.length = 0;
    const geometries = new Set();
    this.root.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (!obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) m.dispose();
    });
    for (const geo of geometries) geo.dispose();
    this._peelGeo?.dispose();
    if (this._barrelGeo) this._barrelGeo.dispose();
    for (const g of this._carGeos ?? []) g.dispose();
    this.barrels.length = 0;
    this.bananas.length = 0;
    this.cars.length = 0;
  }
}