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
    this.trampolines = [];
    this.manholes = [];
    this.dogs = [];
    this.powerUps = [];
    this.tumbleweeds = [];
    this.pits = [];
    this.boostPads = [];
    this.laserGates = [];
    this.iceBarriers = [];
    this.snowRamps = [];
    this.hasSkateboard = false;

    const roadWidth = config.roadWidth;
    if (config.ice) {
      for (const cm of this.world.contactmaterials) {
        if (cm.friction > 0.1) {
          cm.friction = config.snow ? 0.012 : 0.02;
          cm.restitution = 0.15;
        }
      }
    }
    this.buildBananas(roadWidth);
    if (!config.bridge && !config.highway) this.buildBenches(world, roadWidth);
    this.buildBarrels(world, roadWidth);
    this.buildPowerUps(roadWidth);
    if (config.specials) this.buildSpecials(roadWidth);
    if (config.highway) this.buildCars(world, roadWidth);
    if (config.desert) this.buildTumbleweeds(world, roadWidth);
    if (config.construction && !this.endless) this.buildConstructionPits(roadWidth);
    if (config.boss2 && !this.endless) this.buildBoostPads(roadWidth);
    if (config.neonBoostPads && !this.endless) this.buildNeonBoostPads(roadWidth);
    if (config.laserGates) this.buildLaserGates(roadWidth);
    if (config.winterIce && !this.endless) {
      this.buildIceBarriers(world, roadWidth);
      this.buildSnowRamps(roadWidth);
    }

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

  buildTumbleweeds(world, roadWidth) {
    const colors = [0x8d6e3f, 0xa1793f, 0x7a5c30];
    for (let i = 0; i < 4; i++) {
      const r = 0.5 + this.rng() * 0.25;
      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r, 1),
        new THREE.MeshLambertMaterial({ color: colors[i % colors.length], flatShading: true })
      );
      mesh.castShadow = true;
      this.root.add(mesh);

      const body = new CANNON.Body({
        mass: 2.5,
        shape: new CANNON.Sphere(r * 0.9),
        linearDamping: 0.01,
        angularDamping: 0.1,
      });
      world.addBody(body);
      this.bodies.push(body);

      const tw = { mesh, body, r };
      this.resetTumbleweed(tw);
      this.tumbleweeds.push(tw);
    }
  }

  resetTumbleweed(tw) {
    const fromLeft = this.rng() < 0.5;
    const dir = fromLeft ? 1 : -1;
    tw.body.position.set(
      dir * (this.config.roadWidth / 2 + 4),
      0.6,
      -20 - this.rng() * 90
    );
    tw.speed = 4 + this.rng() * 3;
    tw.dir = dir;
    tw.body.velocity.set(dir * tw.speed, 1 + this.rng() * 2, (this.rng() - 0.5) * 2);
    tw.bounceTimer = 0.6 + this.rng() * 1.4;
  }

  updateTumbleweeds(dt) {
    for (const tw of this.tumbleweeds) {
      const p = tw.body.position;
      if (p.y <= tw.r + 0.25 && Math.abs(p.y - tw.r) < 0.3) {
        tw.bounceTimer -= dt;
        if (tw.bounceTimer <= 0) {
          tw.bounceTimer = 0.6 + this.rng() * 1.4;
          tw.body.velocity.y = 2.5 + this.rng() * 2.5;
        }
      }
      const vx = Math.sign(tw.dir) * tw.speed;
      if (Math.abs(p.x) > this.config.roadWidth / 2 + 6 || p.z > 10 || p.y < -5) {
        this.resetTumbleweed(tw);
        continue;
      }
      const hSpeed = Math.hypot(tw.body.velocity.x, tw.body.velocity.z);
      if (hSpeed < tw.speed * 0.6) {
        tw.body.velocity.x += (vx - tw.body.velocity.x) * Math.min(1, dt * 2);
        tw.body.velocity.z *= 0.95;
      }
      tw.mesh.position.set(p.x, p.y, p.z);
      tw.mesh.quaternion.copy(tw.body.quaternion);
    }
  }

  checkTumbleweedHit(pos) {
    for (const tw of this.tumbleweeds) {
      const dx = pos.x - tw.body.position.x;
      const dz = pos.z - tw.body.position.z;
      const dy = pos.y + 0.9 - tw.body.position.y;
      const reach = tw.r + 1.0;
      if (dx * dx + dz * dz < reach * reach && Math.abs(dy) < 1.5) return tw;
    }
    return null;
  }

  buildSpecials(roadWidth) {
    this.buildTrampolines(roadWidth);
    this.buildManholes(roadWidth);
    this.buildDogs(roadWidth);
  }

  buildTrampolines(roadWidth) {
    const baseGeo = new THREE.CylinderGeometry(1.3, 1.4, 0.25, 20);
    const topGeo = new THREE.CircleGeometry(1.15, 20);
    const rimGeo = new THREE.TorusGeometry(1.3, 0.12, 8, 24);

    for (let z = -26; z > -118; z -= 22 + this.rng() * 18) {
      const x = (this.rng() - 0.5) * roadWidth * 0.55;

      const group = new THREE.Group();
      const base = new THREE.Mesh(baseGeo, new THREE.MeshLambertMaterial({ color: 0x1e88e5 }));
      base.position.y = 0.12;
      base.castShadow = true;
      group.add(base);
      const top = new THREE.Mesh(topGeo, new THREE.MeshLambertMaterial({ color: 0xfdd835 }));
      top.rotation.x = -Math.PI / 2;
      top.position.y = 0.26;
      group.add(top);
      const rim = new THREE.Mesh(rimGeo, new THREE.MeshLambertMaterial({ color: 0xfdd835 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.24;
      group.add(rim);
      group.position.set(x, 0, z);
      this.root.add(group);

      this.trampolines.push({ x, z });
    }
    this._trampolineGeos = [baseGeo, topGeo, rimGeo];
  }

  checkTrampoline(pos) {
    for (const t of this.trampolines) {
      const dx = pos.x - t.x;
      const dz = pos.z - t.z;
      if (dx * dx + dz * dz < 1.4 * 1.4 && pos.y < 0.9) return true;
    }
    return false;
  }

  buildIceBarriers(world, roadWidth) {
    const chunkMat = new THREE.MeshLambertMaterial({ color: 0x9fd8f0, transparent: true, opacity: 0.85 });
    for (let z = -30; z > -116; z -= 24 + this.rng() * 20) {
      const count = 1 + Math.floor(this.rng() * 2);
      for (let i = 0; i < count; i++) {
        const x = (this.rng() - 0.5) * roadWidth * 0.8;
        const w = 1.4 + this.rng() * 1.6;
        const h = 0.9 + this.rng() * 0.7;

        const group = new THREE.Group();
        const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), chunkMat);
        baseMesh.position.y = h / 2;
        baseMesh.castShadow = true;
        group.add(baseMesh);
        const topGeo = new THREE.IcosahedronGeometry(0.4 + this.rng() * 0.3, 0);
        const top = new THREE.Mesh(topGeo, chunkMat);
        top.position.set((this.rng() - 0.5) * w * 0.6, h + 0.2, (this.rng() - 0.5) * 0.4);
        group.add(top);
        group.position.set(x, 0, z);
        this.root.add(group);

        const body = new CANNON.Body({ mass: 0 });
        body.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, 0.3)));
        body.position.set(x, h / 2, z);
        world.addBody(body);
        this.bodies.push(body);

        this.iceBarriers.push({ x, z });
      }
    }
    this._iceBarrierGeo = chunkMat;
  }

  checkIceBarrier(pos) {
    for (const b of this.iceBarriers) {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      if (dx * dx + dz * dz < 1.6 && pos.y < 1.2) return true;
    }
    return false;
  }

  buildSnowRamps(roadWidth) {
    for (let z = -28; z > -118; z -= 30 + this.rng() * 24) {
      const x = (this.rng() - 0.5) * roadWidth * 0.6;
      const group = new THREE.Group();

      const rampGeo = new THREE.BoxGeometry(2.6, 0.3, 2.0);
      const rampMat = new THREE.MeshLambertMaterial({ color: 0xf4f9fc });
      const ramp = new THREE.Mesh(rampGeo, rampMat);
      ramp.position.y = 0.15;
      ramp.rotation.x = -0.35;
      ramp.castShadow = true;
      group.add(ramp);

      const pileMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      for (let i = 0; i < 4; i++) {
        const puffGeo = new THREE.SphereGeometry(0.5 + this.rng() * 0.3, 8, 6);
        const puff = new THREE.Mesh(puffGeo, pileMat);
        puff.position.set((this.rng() - 0.5) * 2.4, 0.1 + this.rng() * 0.3, (this.rng() - 0.5) * 1.6);
        group.add(puff);
      }

      group.position.set(x, 0, z);
      this.root.add(group);

      this.snowRamps.push({ x, z });
    }
  }

  checkSnowRamp(pos) {
    for (const r of this.snowRamps) {
      const dx = pos.x - r.x;
      const dz = pos.z - r.z;
      if (dx * dx + dz * dz < 1.8 && pos.y < 0.9) return true;
    }
    return false;
  }

  buildManholes(roadWidth) {
    const holeGeo = new THREE.CircleGeometry(0.85, 20);
    const lidGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.1, 20);
    const rimGeo = new THREE.TorusGeometry(0.9, 0.09, 8, 24);
    const holeMat = new THREE.MeshLambertMaterial({ color: 0x14100c });
    const lidMat = this.config.neonNight
      ? new THREE.MeshLambertMaterial({ color: 0x37474f, emissive: 0x00e5ff, emissiveIntensity: 0.7 })
      : new THREE.MeshLambertMaterial({ color: 0x5d534a });

    for (let z = -36; z > -118; z -= 27 + this.rng() * 20) {
      const x = (this.rng() - 0.5) * roadWidth * 0.65;

      const hole = new THREE.Mesh(holeGeo, holeMat);
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(x, 0.02, z);
      this.root.add(hole);

      const rim = new THREE.Mesh(rimGeo, lidMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(x, 0.06, z);
      this.root.add(rim);

      const side = x > 0 ? -1 : 1;
      const lid = new THREE.Mesh(lidGeo, lidMat);
      lid.rotation.z = side * Math.PI / 2.4;
      lid.position.set(x + side * 1.5, 0.62, z + 0.3);
      lid.castShadow = true;
      this.root.add(lid);

      this.manholes.push({ x, z });
    }
    this._manholeGeos = [holeGeo, lidGeo, rimGeo];
  }

  checkManhole(pos) {
    if (this.hasSkateboard) return false;
    for (const m of this.manholes) {
      const dx = pos.x - m.x;
      const dz = pos.z - m.z;
      if (dx * dx + dz * dz < 0.85 * 0.85 && pos.y < 1.0) return true;
    }
    return false;
  }

  buildConstructionPits(roadWidth) {
    const pitGeo = new THREE.CircleGeometry(1.2, 24);
    const rimGeo = new THREE.TorusGeometry(1.25, 0.16, 8, 28);
    const pitMat = new THREE.MeshLambertMaterial({ color: 0x2b1d0e });
    const rimMat = new THREE.MeshLambertMaterial({ color: 0xffa726 });
    const coneGeo = new THREE.ConeGeometry(0.35, 0.95, 12);
    const coneMat = new THREE.MeshLambertMaterial({ color: 0xff6d00 });
    const stripeGeo = new THREE.TorusGeometry(0.24, 0.05, 6, 14);
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

    for (let z = -34; z > -118; z -= 26 + this.rng() * 20) {
      const x = (this.rng() - 0.5) * roadWidth * 0.55;

      const pit = new THREE.Mesh(pitGeo, pitMat);
      pit.rotation.x = -Math.PI / 2;
      pit.position.set(x, 0.02, z);
      this.root.add(pit);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(x, 0.14, z);
      this.root.add(rim);

      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + this.rng();
        const cx = x + Math.cos(a) * 2.1;
        const cz = z + Math.sin(a) * 2.1;
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(cx, 0.48, cz);
        cone.castShadow = true;
        this.root.add(cone);

        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.position.set(cx, 0.62, cz);
        this.root.add(stripe);
      }

      this.pits.push({ x, z });
    }
    this._pitGeos = [pitGeo, rimGeo, coneGeo, stripeGeo];
  }

  checkPit(pos) {
    for (const p of this.pits) {
      const dx = pos.x - p.x;
      const dz = pos.z - p.z;
      if (dx * dx + dz * dz < 1.15 * 1.15 && pos.y < 0.9) return true;
    }
    return false;
  }

  buildBoostPads(roadWidth) {
    const padGeo = new THREE.PlaneGeometry(2.4, 4);
    const arrowGeo = new THREE.BufferGeometry();
    arrowGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      -0.9, 0.01, -1.2, 0.9, 0.01, -1.2, 0, 0.01, 1.2,
    ], 3));
    const padMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.5 });
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xd4fff8, side: THREE.DoubleSide });

    for (let z = -24; z > -116; z -= 30 + this.rng() * 16) {
      const x = (this.rng() - 0.5) * roadWidth * 0.5;

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0.03, z);
      this.root.add(pad);

      const arrow = new THREE.Mesh(arrowGeo, arrowMat);
      arrow.position.set(x, 0.04, z);
      this.root.add(arrow);

      this.boostPads.push({ x, z });
    }
    this._boostPadGeos = [padGeo, arrowGeo];
  }

  checkBoostPad(pos) {
    for (const b of this.boostPads) {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      if (dx * dx < 1.2 * 1.2 && Math.abs(dz) < 2 && pos.y < 0.9) return true;
    }
    return false;
  }

  buildNeonBoostPads(roadWidth) {
    const padGeo = new THREE.PlaneGeometry(2.6, 4.5);
    const arrowGeo = new THREE.BufferGeometry();
    arrowGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      -1.0, 0.01, -1.4, 1.0, 0.01, -1.4, 0, 0.01, 1.4,
    ], 3));
    const padMat = new THREE.MeshBasicMaterial({ color: 0xd946ef, transparent: true, opacity: 0.55 });
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xf8e7ff, side: THREE.DoubleSide });

    for (let z = -22; z > -116; z -= 24 + this.rng() * 14) {
      const x = (this.rng() - 0.5) * roadWidth * 0.5;

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0.03, z);
      this.root.add(pad);

      for (let i = 0; i < 3; i++) {
        const arrow = new THREE.Mesh(arrowGeo, arrowMat);
        arrow.position.set(x, 0.04 + i * 0.005, z - 1.6 + i * 1.6);
        this.root.add(arrow);
      }

      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(padGeo.parameters.width * 0.6, padGeo.parameters.height * 0.5),
        new THREE.MeshBasicMaterial({ color: 0xd946ef, transparent: true, opacity: 0.35, depthWrite: false })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(x, 0.05, z);
      glow.castShadow = false;
      glow.receiveShadow = false;
      this.root.add(glow);

      this.boostPads.push({ x, z });
    }
    this._neonPadGeos = [padGeo, arrowGeo];
  }

  buildLaserGates(roadWidth) {
    const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 3.2, 10);
    const postMat = new THREE.MeshLambertMaterial({ color: 0x1f2937 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 2.5 });
    const beamGeo = new THREE.CylinderGeometry(0.05, 0.05, roadWidth - 2.4, 8);
    const emitterMat = new THREE.MeshBasicMaterial({ color: 0xff1744 });

    for (let z = -26; z > -114; z -= 22 + this.rng() * 12) {
      const halfSpan = roadWidth / 2 - 1.2;
      const group = new THREE.Group();

      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(side * halfSpan, 1.6, z);
        post.castShadow = true;
        group.add(post);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), capMat);
        cap.position.set(side * halfSpan, 3.3, z);
        cap.castShadow = false;
        cap.receiveShadow = false;
        group.add(cap);
      }

      const beamGroup = new THREE.Group();
      for (const beamY of [0.6, 1.4, 2.2]) {
        const beam = new THREE.Mesh(beamGeo, emitterMat.clone());
        beam.rotation.z = Math.PI / 2;
        beam.position.set(0, beamY, z);
        beam.castShadow = false;
        beam.receiveShadow = false;
        beamGroup.add(beam);
      }
      group.add(beamGroup);
      beamGroup.visible = false;
      this.root.add(group);

      this.laserGates.push({
        z,
        halfSpan,
        beamGroup,
        period: 2.4 + this.rng() * 1.6,
        onTime: 1.0 + this.rng() * 0.5,
        phase: this.rng() * 3,
        active: false,
      });
    }
    this._laserGeos = [postGeo, beamGeo];
  }

  updateLasers(dt) {
    if (!this.laserGates.length) return;
    this._laserT = (this._laserT || 0) + dt;
    for (const gate of this.laserGates) {
      const t = (this._laserT + gate.phase) % gate.period;
      const active = t < gate.onTime;
      if (active !== gate.active) {
        gate.active = active;
        gate.beamGroup.visible = active;
      }
    }
  }

  checkLaserHit(pos) {
    for (const gate of this.laserGates) {
      if (!gate.active) continue;
      if (Math.abs(pos.z - gate.z) < 0.9 && Math.abs(pos.x) < gate.halfSpan + 0.4 && pos.y < 2.6) return gate;
    }
    return null;
  }

  buildPowerUps(roadWidth) {
    const deckGeo = new THREE.BoxGeometry(0.55, 0.07, 1.5);
    const gripGeo = new THREE.BoxGeometry(0.48, 0.02, 1.35);
    const wheelPUGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.08, 8);
    const deckMat = new THREE.MeshLambertMaterial({ color: 0xff7043 });
    const gripMat = new THREE.MeshLambertMaterial({ color: 0x263238 });
    const wheelPuMat = new THREE.MeshLambertMaterial({ color: 0xfdd835 });

    const horseshoeGeo = new THREE.TorusGeometry(0.42, 0.15, 10, 20, Math.PI);
    const legGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.35, 10);
    const tipGeo = new THREE.BoxGeometry(0.3, 0.14, 0.3);
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0xe53935 });
    const legBlueMat = new THREE.MeshLambertMaterial({ color: 0x1e88e5 });

    for (let i = 0; i < 6; i++) {
      const type = i % 2 === 0 ? 'skateboard' : 'magnet';
      const x = (this.rng() - 0.5) * roadWidth * 0.6;
      const z = -30 - i * (14 + this.rng() * 8);

      const group = new THREE.Group();
      if (type === 'skateboard') {
        const deck = new THREE.Mesh(deckGeo, deckMat);
        deck.castShadow = true;
        group.add(deck);
        const grip = new THREE.Mesh(gripGeo, gripMat);
        grip.position.y = 0.045;
        group.add(grip);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const wheel = new THREE.Mesh(wheelPUGeo, wheelPuMat);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(sx * 0.22, -0.08, sz * 0.5);
            group.add(wheel);
          }
        }
      } else {
        const shoe = new THREE.Mesh(horseshoeGeo, shoeMat);
        shoe.rotation.z = Math.PI;
        shoe.position.y = 0.15;
        shoe.castShadow = true;
        group.add(shoe);
        for (const s of [-1, 1]) {
          const leg = new THREE.Mesh(legGeo, s < 0 ? shoeMat : legBlueMat);
          leg.position.set(s * 0.42, -0.05, 0);
          group.add(leg);
          const tip = new THREE.Mesh(tipGeo, legBlueMat);
          tip.position.set(s * 0.42, -0.28, 0);
          group.add(tip);
        }
      }

      group.position.set(x, type === 'skateboard' ? 1.0 : 1.2, z);
      this.root.add(group);
      this.powerUps.push({ type, mesh: group, x, z, taken: false });
    }

    this._powerUpGeos = [deckGeo, gripGeo, wheelPUGeo, horseshoeGeo, legGeo, tipGeo];
  }

  checkPickup(pos) {
    for (const pu of this.powerUps) {
      if (pu.taken) continue;
      const dx = pos.x - pu.mesh.position.x;
      const dz = pos.z - pu.mesh.position.z;
      if (dx * dx + dz * dz < 1.2 * 1.2 && Math.abs(pos.y + 0.9 - pu.mesh.position.y) < 1.6) {
        pu.taken = true;
        pu.mesh.visible = false;
        return pu.type;
      }
    }
    return null;
  }

  updatePowerUps(dt, time) {
    for (const pu of this.powerUps) {
      if (pu.taken) continue;
      pu.mesh.rotation.y += dt * 2.5;
      const baseY = pu.type === 'skateboard' ? 1.0 : 1.2;
      pu.mesh.position.y = baseY + Math.sin(time * 3 + pu.z) * 0.15;
    }
  }

  buildDogs(roadWidth) {
    const furMat = new THREE.MeshLambertMaterial({ color: 0x6d4c2f });
    const darkFurMat = new THREE.MeshLambertMaterial({ color: 0x4e3620 });
    const bodyGeo = new THREE.BoxGeometry(0.5, 0.42, 0.9);
    const headGeo = new THREE.BoxGeometry(0.38, 0.36, 0.4);
    const snoutGeo = new THREE.BoxGeometry(0.2, 0.16, 0.25);
    const earGeo = new THREE.BoxGeometry(0.1, 0.22, 0.06);
    const legGeo = new THREE.BoxGeometry(0.11, 0.4, 0.11);
    const tailGeo = new THREE.BoxGeometry(0.09, 0.34, 0.09);

    for (let z = -32; z > -118; z -= 30 + this.rng() * 22) {
      const group = new THREE.Group();

      const body = new THREE.Mesh(bodyGeo, furMat);
      body.position.y = 0.55;
      body.castShadow = true;
      group.add(body);
      const head = new THREE.Mesh(headGeo, furMat);
      head.position.set(0, 0.78, 0.6);
      group.add(head);
      const snout = new THREE.Mesh(snoutGeo, darkFurMat);
      snout.position.set(0, 0.7, 0.85);
      group.add(snout);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, darkFurMat);
        ear.position.set(s * 0.14, 1.02, 0.55);
        group.add(ear);
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(legGeo, darkFurMat);
          leg.position.set(sx * 0.18, 0.2, sz * 0.3);
          group.add(leg);
        }
      }
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.75, -0.45);
      const tail = new THREE.Mesh(tailGeo, furMat);
      tail.position.y = 0.16;
      tail.rotation.x = -0.6;
      tailPivot.add(tail);
      group.add(tailPivot);

      this.root.add(group);

      this.dogs.push({
        group, tailPivot,
        z,
        x: (this.rng() - 0.5) * roadWidth * 0.6,
        mode: this.rng() < 0.5 ? 'patrol' : 'charge',
        dir: this.rng() < 0.5 ? 1 : -1,
        speed: 2 + this.rng() * 1.5,
        chargeSpeed: 6 + this.rng() * 3,
        phase: this.rng() * Math.PI * 2,
        barkCooldown: this.rng() * 2,
        halfWidth: roadWidth / 2 - 1,
      });
    }
    this._dogGeos = [bodyGeo, headGeo, snoutGeo, earGeo, legGeo, tailGeo];
  }

  updateDogs(dt, playerPos) {
    for (const dog of this.dogs) {
      const dzToPlayer = playerPos.z - dog.z;
      const charging = dog.mode === 'charge' && Math.abs(dzToPlayer) < 24;

      if (charging) {
        const dirZ = dzToPlayer >= 0 ? 1 : -1;
        dog.z += dirZ * dog.chargeSpeed * dt;
        if (dog.z > playerPos.z + 3) dog.mode = 'patrol';
      } else {
        dog.x += dog.dir * dog.speed * dt;
        if (Math.abs(dog.x) > dog.halfWidth) {
          dog.x = Math.sign(dog.x) * dog.halfWidth;
          dog.dir *= -1;
        }
      }

      const targetYaw = charging ? Math.atan2(0, 1) : (dog.dir > 0 ? Math.PI / 2 + Math.PI : -Math.PI / 2 - Math.PI);
      if (!charging) {
        dog.group.rotation.y += (targetYaw - dog.group.rotation.y) * Math.min(1, dt * 6);
      } else {
        const faceYaw = dzToPlayer >= 0 ? Math.PI : 0;
        dog.group.rotation.y += (faceYaw - dog.group.rotation.y) * Math.min(1, dt * 8);
      }

      dog.phase += dt * (charging ? 22 : 14);
      dog.tailPivot.rotation.z = Math.sin(dog.phase) * 0.7;
      dog.group.position.set(dog.x, charging ? Math.abs(Math.sin(dog.phase)) * 0.15 : 0, dog.z);

      dog.barkCooldown -= dt;
    }
  }

  checkDogHit(pos) {
    for (const dog of this.dogs) {
      const dx = pos.x - dog.x;
      const dz = pos.z - dog.z;
      if (dx * dx + dz * dz < 1.0 && pos.y < 1.2) return dog;
    }
    return null;
  }

  barkDog(dog) {
    if (dog.barkCooldown > 0) return false;
    dog.barkCooldown = 2.5;
    return true;
  }

  update(dt) {
    const limit = this.config.bridge ? 10 : 14;
    for (const b of this.barrels) {
      if (Math.abs(b.body.position.x) > limit || b.body.position.y < -5) this.resetBarrel(b);
      b.mesh.position.copy(b.body.position);
      b.mesh.quaternion.copy(b.body.quaternion);
    }
    if (this.cars.length) this.updateCars(dt);
    this._puT = (this._puT || 0) + dt;
    this.updatePowerUps(dt, this._puT);
    if (this.dogs.length && this._playerPos) {
      this.updateDogs(dt, this._playerPos);
    }
    if (this.tumbleweeds.length) this.updateTumbleweeds(dt);
    this.updateLasers(dt);
    if (this.config.wind) this.updateWind(dt);
  }

  setPlayerPos(pos) {
    this._playerPos = pos;
  }

  setSkateboard(active) {
    this.hasSkateboard = !!active;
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

    if (this.trampolines.length) {
      for (const t of this.trampolines) {
        t.x = (this.rng() - 0.5) * roadWidth * 0.55;
        t.z = baseZ - this.rng() * segLen;
      }
    }

    if (this.manholes.length) {
      for (const m of this.manholes) {
        m.x = (this.rng() - 0.5) * roadWidth * 0.65;
        m.z = baseZ - this.rng() * segLen;
      }
    }

    if (this.dogs.length) {
      for (const dog of this.dogs) {
        dog.x = (this.rng() - 0.5) * roadWidth * 0.6;
        dog.z = baseZ - this.rng() * segLen;
        dog.mode = this.rng() < 0.5 ? 'patrol' : 'charge';
        dog.dir = this.rng() < 0.5 ? 1 : -1;
        dog.speed = 2 + this.rng() * 1.5;
        dog.chargeSpeed = 6 + this.rng() * 3;
        dog.halfWidth = roadWidth / 2 - 1;
      }
    }

    for (const pu of this.powerUps) {
      pu.taken = false;
      pu.mesh.visible = true;
      pu.x = (this.rng() - 0.5) * roadWidth * 0.6;
      pu.z = baseZ - this.rng() * segLen;
      pu.mesh.position.set(pu.x, pu.type === 'skateboard' ? 1.0 : 1.2, pu.z);
    }

    for (const tw of this.tumbleweeds) {
      if (theme && theme.desert) this.resetTumbleweed(tw);
    }

    if (this.pits.length) {
      for (const p of this.pits) {
        p.x = (this.rng() - 0.5) * roadWidth * 0.55;
        p.z = baseZ - this.rng() * segLen;
      }
    }

    if (this.boostPads.length) {
      for (const b of this.boostPads) {
        b.x = (this.rng() - 0.5) * roadWidth * 0.5;
        b.z = baseZ - this.rng() * segLen;
      }
    }
  }

  checkBanana(pos) {
    if (this.hasSkateboard) return false;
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
    for (const g of this._trampolineGeos ?? []) g.dispose();
    for (const g of this._manholeGeos ?? []) g.dispose();
    for (const g of this._dogGeos ?? []) g.dispose();
    for (const g of this._powerUpGeos ?? []) g.dispose();
    for (const g of this._pitGeos ?? []) g.dispose();
    for (const g of this._boostPadGeos ?? []) g.dispose();
    for (const g of this._neonPadGeos ?? []) g.dispose();
    for (const g of this._laserGeos ?? []) g.dispose();
    if (this._iceBarrierGeo && this._iceBarrierGeo.dispose) this._iceBarrierGeo.dispose();
    this.barrels.length = 0;
    this.bananas.length = 0;
    this.cars.length = 0;
    this.trampolines.length = 0;
    this.manholes.length = 0;
    this.dogs.length = 0;
    this.powerUps.length = 0;
    this.tumbleweeds.length = 0;
    this.pits.length = 0;
    this.boostPads.length = 0;
    this.laserGates.length = 0;
    this.iceBarriers.length = 0;
    this.snowRamps.length = 0;
  }
}