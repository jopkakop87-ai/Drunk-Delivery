import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createRng } from './obstacles.js';
import { createAsphaltMaterial, createSurfaceMaterial } from './materials.js';

export const ROAD_LENGTH = 120;
export const SEGMENT_LENGTH = 50;

export const LEVELS = [
  { name: 'Дневная улица', roadWidth: 14, bridge: false, night: false, barrelSpeed: 1, pigeonSpeed: 1 },
  { name: 'Узкий мост', roadWidth: 7, bridge: true, night: false, barrelSpeed: 1.25, pigeonSpeed: 1.1 },
  { name: 'Ночной город', roadWidth: 14, bridge: false, night: true, barrelSpeed: 1.6, pigeonSpeed: 1.8 },
  { name: 'Ледяной каток', roadWidth: 14, bridge: false, night: false, ice: true, barrelSpeed: 1.35, pigeonSpeed: 1.2, cargoType: 'aquarium' },
  { name: 'Оживлённое шоссе', roadWidth: 20, bridge: false, highway: true, night: false, barrelSpeed: 1.4, pigeonSpeed: 1.3 },
  { name: 'Крыша небоскрёба', roadWidth: 8, bridge: false, roof: true, wind: true, night: false, barrelSpeed: 2, pigeonSpeed: 2.6 },
  { name: 'Дикий Запад', roadWidth: 14, bridge: false, night: false, desert: true, barrelSpeed: 1.5, pigeonSpeed: 1.2, cargoType: 'watermelon' },
  { name: 'Кибер-город', roadWidth: 14, bridge: false, night: true, barrelSpeed: 1.3, pigeonSpeed: 1.8, cargoType: 'firework', cyber: true },
];

export const ENDLESS_THEMES = [0, 3, 4, 5, 6, 1, 2];

function skyFor(scene, level) {
  let skyColor;
  if (level.roof) {
    skyColor = new THREE.Color(0xbfe8ff);
  } else if (level.night) {
    skyColor = new THREE.Color(0x0a1030);
  } else if (level.ice) {
    skyColor = new THREE.Color(0xcfeeff);
  } else if (level.desert) {
    skyColor = new THREE.Color(0xf5c98a);
  } else {
    skyColor = new THREE.Color(level.bridge ? 0xaee6f8 : 0x9fd8ff);
  }
  scene.background = skyColor;
  scene.fog = level.roof ? new THREE.Fog(skyColor, 50, 170) : new THREE.Fog(skyColor, level.night ? 40 : 60, level.night ? 120 : 160);
  return skyColor;
}

function addLights(root, level) {
  const hemi = new THREE.HemisphereLight(
    level.roof || level.ice ? 0xd8f0ff : level.night ? 0x2a3560 : level.desert ? 0xffe9c4 : 0xbfe3ff,
    level.night ? 0x101820 : level.ice ? 0xcfe8f5 : level.desert ? 0xd9b072 : 0x7a9b5e,
    level.night ? 0.35 : 0.7
  );
  root.add(hemi);

  const sun = new THREE.DirectionalLight(level.night ? 0x8899cc : 0xfff2cc, level.night ? 0.4 : 1.4);
  sun.position.set(30, 50, -20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -60;
  sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60;
  sun.shadow.camera.bottom = -120;
  sun.shadow.camera.far = 250;
  root.add(sun);
  root.add(sun.target);
  return { hemi, sun };
}

export function roadColorFor(level) {
  if (level.ice) return 0xaee3f5;
  if (level.highway) return 0x46464e;
  if (level.roof) return 0x5a5f6d;
  if (level.desert) return 0xd98f2b;
  return level.night ? 0x3a3a45 : 0x555560;
}

function makeRoad(root, worldBodies, collidables, world, groundMat, level, length, zCenter) {
  const rng = createRng(`${level.clouds ? 'clouds' : 'plain'}-${zCenter}`);
  const roadWidth = level.roadWidth;
  const roadY = level.bridge ? 0.01 : 0;
  const isWet = level.rain || false;
  const asphaltMat = createAsphaltMaterial(roadColorFor(level), isWet);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth, length),
    asphaltMat
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, roadY, zCenter);
  road.receiveShadow = true;
  root.add(road);

  if (level.highway && !level.bridge) {
    const lineMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f5 });
    for (const x of [-4, 0, 4]) {
      for (let z = -2; z > zCenter - length / 2 + 3; z -= 8) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 3), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, roadY + 0.01, z);
        root.add(dash);
      }
    }
  } else {
    const dashGeo = new THREE.PlaneGeometry(0.4, 3);
    const dashMat = new THREE.MeshLambertMaterial({ color: level.night ? 0xbfa75a : 0xffe082 });
    for (let z = -2; z > zCenter - length / 2 + 3; z -= 8) {
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, roadY + 0.01, z);
      root.add(dash);
    }
  }

  if (level.bridge) {
    const bridgeBody = new CANNON.Body({ mass: 0, material: groundMat });
    bridgeBody.addShape(new CANNON.Box(new CANNON.Vec3(roadWidth / 2 + 1.5, 0.4, length / 2)));
    bridgeBody.position.set(0, -0.4, zCenter);
    world.addBody(bridgeBody);
    collidables.push(bridgeBody);
    worldBodies.push(bridgeBody);

    const railMat = new THREE.MeshLambertMaterial({ color: 0xffb703 });
    for (const side of [-1, 1]) {
      const railMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, length), railMat);
      railMesh.position.set(side * (roadWidth / 2 + 1.4), 0.25, zCenter);
      root.add(railMesh);

      const railBody = new CANNON.Body({ mass: 0 });
      railBody.addShape(new CANNON.Box(new CANNON.Vec3(0.1, 0.25, length / 2)));
      railBody.position.set(side * (roadWidth / 2 + 1.4), 0.25, zCenter);
      world.addBody(railBody);
      worldBodies.push(railBody);
    }
  } else if (!level.roof) {
    const groundBody = new CANNON.Body({ mass: 0, material: groundMat });
    groundBody.addShape(new CANNON.Plane());
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(groundBody);
    worldBodies.push(groundBody);

    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshLambertMaterial({ color: level.ice ? 0xe8f4fb : level.night ? 0x2e4a28 : level.desert ? 0xe8c979 : 0x8bc34a })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.02;
    grass.receiveShadow = true;
    root.add(grass);

    if (level.desert) {
      const fenceMat = new THREE.MeshLambertMaterial({ color: 0x8d5a2b });
      const railMat = new THREE.MeshLambertMaterial({ color: 0xa9743c });
      for (const side of [-1, 1]) {
        const x = side * (roadWidth / 2 + 4.5);
        for (let z = 6; z > zCenter - length / 2 + 4; z -= 3) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.4, 0.25), fenceMat);
          post.position.set(x, 0.7, z);
          post.castShadow = true;
          root.add(post);

          const body = new CANNON.Body({ mass: 0 });
          body.addShape(new CANNON.Box(new CANNON.Vec3(0.15, 0.7, 0.15)));
          body.position.set(x, 0.7, z);
          world.addBody(body);
          worldBodies.push(body);
        }
        for (const railY of [0.6, 1.1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, length), railMat);
          rail.position.set(x + side * 0.1, railY, zCenter);
          root.add(rail);
        }
      }

      const cactusMat = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
      for (let i = 0; i < 6; i++) {
        const side = rng() < 0.5 ? -1 : 1;
        const cx = side * (roadWidth / 2 + 8 + rng() * 30);
        const cz = zCenter + (rng() - 0.5) * length;
        const height = 2.4 + rng() * 2;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, height, 8), cactusMat);
        trunk.position.set(cx, height / 2, cz);
        trunk.castShadow = true;
        root.add(trunk);

        const body = new CANNON.Body({ mass: 0 });
        body.addShape(new CANNON.Cylinder(0.4, 0.45, height, 8));
        body.position.set(cx, height / 2, cz);
        world.addBody(body);
        worldBodies.push(body);

        if (rng() < 0.7) {
          const armSide = rng() < 0.5 ? -1 : 1;
          const armY = height * (0.45 + rng() * 0.25);
          const armLen = 1 + rng() * 0.6;
          const horiz = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, armLen, 8), cactusMat);
          horiz.rotation.z = Math.PI / 2;
          horiz.position.set(cx + armSide * (0.4 + armLen / 2 - 0.15), armY, cz);
          root.add(horiz);

          const up = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 8), cactusMat);
          up.position.set(cx + armSide * (0.4 + armLen - 0.35), armY + 0.6, cz);
          root.add(up);
        }
      }
    } else {
      const sidewalkMat = new THREE.MeshLambertMaterial({ color: level.night ? 0x6b6b63 : 0xbdbdb3 });
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(4, 0.25, length), sidewalkMat);
      sw.position.set(side * (roadWidth / 2 + 2), 0.125, zCenter);
      sw.receiveShadow = true;
      root.add(sw);

      const swBody = new CANNON.Body({ mass: 0, material: groundMat });
      swBody.addShape(new CANNON.Box(new CANNON.Vec3(2, 0.125, length / 2)));
      swBody.position.set(side * (roadWidth / 2 + 2), 0.125, zCenter);
      world.addBody(swBody);
      collidables.push(swBody);
      worldBodies.push(swBody);
    }

    const fenceMat = new THREE.MeshLambertMaterial({ color: level.night ? 0xaaaaaa : 0xffffff });
    for (const side of [-1, 1]) {
      const x = side * (roadWidth / 2 + 4.5);
      for (let z = 6; z > zCenter - length / 2 + 4; z -= 3) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 0.18), fenceMat);
        post.position.set(x, 0.6, z);
        post.castShadow = true;
        root.add(post);

        const body = new CANNON.Body({ mass: 0 });
        body.addShape(new CANNON.Box(new CANNON.Vec3(0.12, 0.6, 0.12)));
        body.position.set(x, 0.6, z);
        world.addBody(body);
        worldBodies.push(body);
      }
    }
    }
  } else {
    const roofBody = new CANNON.Body({ mass: 0, material: groundMat });
    roofBody.addShape(new CANNON.Box(new CANNON.Vec3(roadWidth / 2 + 1.5, 0.4, length / 2)));
    roofBody.position.set(0, -0.4, zCenter);
    world.addBody(roofBody);
    collidables.push(roofBody);
    worldBodies.push(roofBody);

    const guardMat = new THREE.MeshLambertMaterial({ color: 0xcfd8dc });
    for (const side of [-1, 1]) {
      const x = side * (roadWidth / 2 + 0.3);
      const railMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.9, length), guardMat);
      railMesh.position.set(x, 0.45, zCenter);
      root.add(railMesh);

      const railBody = new CANNON.Body({ mass: 0 });
      railBody.addShape(new CANNON.Box(new CANNON.Vec3(0.12, 0.45, length / 2)));
      railBody.position.set(x, 0.45, zCenter);
      world.addBody(railBody);
      worldBodies.push(railBody);

      for (let z = -1; z > zCenter - length / 2 + 3; z -= 6) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.1, 0.15), guardMat);
        post.position.set(x, 0.55, z);
        root.add(post);
      }
    }

    if (level.clouds) {
      const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      for (let i = 0; i < 14; i++) {
        const cloud = new THREE.Group();
        const cx = (rng() - 0.5) * 120;
        const cy = -6 - rng() * 14;
        const cz = zCenter + (rng() - 0.5) * length;
        for (let j = 0; j < 3; j++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(3 + rng() * 4, 8, 6), cloudMat);
          puff.position.set(j * 4 - 4, rng() * 1.5, rng() * 2);
          cloud.add(puff);
        }
        cloud.position.set(cx, cy, cz);
        root.add(cloud);
      }
    }
  }

  return road;
}

export function buildLevel(scene, world, groundMat, level) {
  const collidables = [];
  const root = new THREE.Group();
  scene.add(root);
  const roadWidth = level.roadWidth;

  skyFor(scene, level);
  const { sun } = addLights(root, level);

  const worldBodies = [];
  makeRoad(root, worldBodies, collidables, world, groundMat, level, ROAD_LENGTH + 40, -ROAD_LENGTH / 2);

  if (level.ice) {
    const iceMat = new CANNON.ContactMaterial(groundMat, world.defaultMaterial || groundMat, { friction: 0.05 });
    try { world.addContactMaterial(iceMat); } catch (e) { /* ignore */ }
  }

  if (!level.bridge && !level.roof) {
    const water = level.ice ? null : new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshLambertMaterial({ color: level.night ? 0x14283c : 0x4f9bd8 })
    );
    if (water) {
      water.rotation.x = -Math.PI / 2;
      water.position.y = -8;
      root.add(water);
    }
  }

  const archZ = -ROAD_LENGTH;
  const pillarMat = new THREE.MeshLambertMaterial({ color: level.night ? 0xb71c1c : 0xe53935 });
  const pillarGeo = new THREE.CylinderGeometry(0.4, 0.5, 7, 12);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(side * Math.min(6, roadWidth / 2 - 0.8), 3.5, archZ);
    pillar.castShadow = true;
    root.add(pillar);
  }

  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 512;
  bannerCanvas.height = 96;
  const bctx = bannerCanvas.getContext('2d');
  bctx.fillStyle = '#ffb703';
  bctx.fillRect(0, 0, 512, 96);
  bctx.fillStyle = '#333';
  bctx.font = 'bold 52px sans-serif';
  bctx.textAlign = 'center';
  bctx.fillText('🍕 ФИНИШ 🍕', 256, 66);
  const bannerTex = new THREE.CanvasTexture(bannerCanvas);

  const bannerFaceMat = new THREE.MeshLambertMaterial({ map: bannerTex });
  const bannerSideMat = new THREE.MeshLambertMaterial({ color: 0xffb703 });
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(13, roadWidth + 2), 2.4, 0.3),
    [bannerSideMat, bannerSideMat, bannerSideMat, bannerSideMat, bannerFaceMat, bannerFaceMat]
  );
  banner.position.set(0, level.bridge ? 5 : 6.8, archZ);
  banner.castShadow = true;
  root.add(banner);

  const finishLine = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth, 1.2),
    new THREE.MeshLambertMaterial({ color: 0xffffff })
  );
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.position.set(0, roadYFor(level) + 0.02, archZ);
  root.add(finishLine);

  return {
    collidables,
    sun,
    dispose() {
      scene.remove(root);
      for (const body of worldBodies) world.removeBody(body);
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m.map && m.map !== bannerTex) continue;
            m.dispose();
          }
        }
      });
      pillarGeo.dispose();
      bannerTex.dispose();
    },
  };
}

function roadYFor(level) { return level.bridge ? 0.01 : 0; }

export class ConfettiBurst {
  constructor(scene, origin, count = 65) {
    this.scene = scene;
    this.pieces = [];
    const colors = [0xff5252, 0xffb703, 0x4caf50, 0x2196f3, 0xe040fb, 0xff8a65, 0xfff176];
    for (let i = 0; i < count; i++) {
      const size = 0.08 + Math.random() * 0.1;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({
          color: colors[i % colors.length],
          side: THREE.DoubleSide,
          transparent: true,
        })
      );
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 6,
        origin.y + Math.random() * 2,
        origin.z + (Math.random() - 0.5) * 1.5
      );
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 4;
      this.pieces.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * speed, 3 + Math.random() * 5, Math.sin(a) * speed),
        spinX: (Math.random() - 0.5) * 12,
        spinY: (Math.random() - 0.5) * 12,
        life: 4 + Math.random() * 2,
      });
    }
  }

  update(dt) {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      p.life -= dt;
      if (p.life <= 0 || p.mesh.position.y < -2) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.pieces.splice(i, 1);
        continue;
      }
      p.vel.y -= 6 * dt;
      p.vel.multiplyScalar(1 - Math.min(1, 1.5 * dt));
      if (p.vel.y < -2) p.vel.y = -2;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spinX * dt;
      p.mesh.rotation.y += p.spinY * dt;
      p.mesh.material.opacity = Math.min(1, p.life);
    }
  }

  dispose() {
    for (const p of this.pieces) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    this.pieces.length = 0;
  }
}

export class EndlessRoad {
  constructor(scene, world, groundMat, seed = 'endless') {
    this.scene = scene;
    this.world = world;
    this.groundMat = groundMat;
    this.rng = createRng(seed);
    this.segments = [];
    this.root = new THREE.Group();
    scene.add(this.root);

    const skyColor = new THREE.Color(0x9fd8ff);
    scene.background = skyColor;
    scene.fog = new THREE.Fog(skyColor, 60, 170);
    addLights(this.root, { night: false });

    this.ensureAhead(30);
  }

  difficultyFor(index) {
    return Math.min(5, Math.floor(index / ENDLESS_THEMES.length));
  }

  themeFor(index) {
    return LEVELS[ENDLESS_THEMES[index % ENDLESS_THEMES.length]];
  }

  ensureAhead(playerZ) {
    let guard = 0;
    while (guard++ < 64 && (!this.segments.length || this.segments[this.segments.length - 1].endZ > playerZ - 90)) {
      this.buildSegment(this.segments.length);
    }
    this.pruneBehind(playerZ + 30);
  }

  buildSegment(index) {
    const theme = { ...this.themeFor(index) };
    const difficulty = this.difficultyFor(index);
    theme.barrelSpeed = (theme.barrelSpeed || 1) * (1 + difficulty * 0.25);
    theme.pigeonSpeed = (theme.pigeonSpeed || 1) * (1 + difficulty * 0.15);
    if (index > 0 && index % 2 === 0) theme.clouds = !!theme.roof;

    const segRoot = new THREE.Group();
    this.root.add(segRoot);
    const collidables = [];
    const worldBodies = [];
    const zNear = -index * SEGMENT_LENGTH;
    const zCenter = zNear - SEGMENT_LENGTH / 2;

    makeRoad(
      segRoot, worldBodies, collidables, this.world, this.groundMat, theme,
      SEGMENT_LENGTH + (theme.roof || theme.bridge ? 0 : 1), zCenter
    );

    const segment = {
      index,
      theme,
      difficulty,
      startZ: zNear,
      endZ: zNear - SEGMENT_LENGTH,
      centerZ: zCenter,
      collidables,
      worldBodies,
      root: segRoot,
    };
    this.segments.push(segment);
    return segment;
  }

  pruneBehind(playerZ) {
    while (this.segments.length > 2 && this.segments[0].endZ > playerZ + SEGMENT_LENGTH * 1.5) {
      const old = this.segments.shift();
      for (const body of old.worldBodies) this.world.removeBody(body);
      old.root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
      this.root.remove(old.root);
    }
  }

  dispose() {
    this.scene.remove(this.root);
    for (const seg of this.segments) {
      for (const body of seg.worldBodies) this.world.removeBody(body);
      seg.root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
    }
    this.segments.length = 0;
  }
}