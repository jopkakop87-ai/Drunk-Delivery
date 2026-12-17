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
  { name: 'Стройплощадка', roadWidth: 15, bridge: false, night: false, construction: true, barrelSpeed: 1.7, pigeonSpeed: 1.4, cargoType: 'cement' },
  { name: 'Ночной неон', roadWidth: 16, bridge: false, night: true, neonNight: true, barrelSpeed: 1.5, pigeonSpeed: 2.0, cargoType: 'neon_soda' },
  { name: 'Зимний гололёд', roadWidth: 13, bridge: false, night: false, ice: true, snow: true, barrelSpeed: 1.6, pigeonSpeed: 1.5, cargoType: 'aquarium' },
  { name: 'Кибер-магистраль', roadWidth: 18, bridge: false, night: true, highway: true, cyber: true, boss2: true, barrelSpeed: 1.7, pigeonSpeed: 1.9, cargoType: 'firework' },
  { name: 'Ночной Кибер-Мегаполис I', roadWidth: 15, bridge: false, night: true, cyber: true, cyberMetropolis: true, laserGates: true, neonBoostPads: true, barrelSpeed: 1.6, pigeonSpeed: 2.0 },
  { name: 'Ночной Кибер-Мегаполис II', roadWidth: 13, bridge: false, night: true, cyber: true, cyberMetropolis: true, laserGates: true, neonBoostPads: true, barrelSpeed: 1.8, pigeonSpeed: 2.2 },
  { name: 'Ночной Кибер-Мегаполис III', roadWidth: 16, bridge: false, night: true, cyber: true, cyberMetropolis: true, laserGates: true, neonBoostPads: true, barrelSpeed: 2.0, pigeonSpeed: 2.4 },
  { name: 'Ночной Кибер-Мегаполис IV', roadWidth: 12, bridge: false, night: true, cyber: true, cyberMetropolis: true, laserGates: true, neonBoostPads: true, barrelSpeed: 2.2, pigeonSpeed: 2.6 },
  { name: 'Зимний Гололёд I', roadWidth: 14, bridge: false, night: false, ice: true, snow: true, winterIce: true, barrelSpeed: 1.5, pigeonSpeed: 1.3 },
  { name: 'Зимний Гололёд II', roadWidth: 12, bridge: false, night: false, ice: true, snow: true, winterIce: true, barrelSpeed: 1.8, pigeonSpeed: 1.5, cargoType: 'aquarium' },
  { name: 'Зимний Гололёд III', roadWidth: 10, bridge: true, night: false, ice: true, snow: true, winterIce: true, barrelSpeed: 2.0, pigeonSpeed: 1.8 },
  { name: 'Метель', roadWidth: 13, bridge: false, night: true, ice: true, snow: true, winterIce: true, wind: true, barrelSpeed: 2.4, pigeonSpeed: 2.2, cargoType: 'firework' },
];

export const ENDLESS_THEMES = [0, 3, 4, 5, 6, 1, 2];

const CARGO_ICONS = { watermelon: '🍉', aquarium: '🐠', firework: '🎆', cement: '🧱', neon_soda: '🥤' };

let currentLevelGroup = null;

function removePrevLevelGroup() {
  if (currentLevelGroup && currentLevelGroup.parent) {
    currentLevelGroup.parent.remove(currentLevelGroup);
  }
  currentLevelGroup = null;
}

function skyFor(scene, level) {
  let skyColor;
  if (level.roof) {
    skyColor = new THREE.Color(0xbfe8ff);
  } else if (level.cyberMetropolis) {
    skyColor = new THREE.Color(0x14062b);
  } else if (level.neonNight || (level.cyber && level.night)) {
    skyColor = new THREE.Color(0x060814);
  } else if (level.snow) {
    skyColor = new THREE.Color(0xdde9f2);
  } else if (level.night) {
    skyColor = new THREE.Color(0x0a1030);
  } else if (level.ice) {
    skyColor = new THREE.Color(0xcfeeff);
  } else if (level.construction) {
    skyColor = new THREE.Color(0xe8cfa0);
  } else if (level.desert) {
    skyColor = new THREE.Color(0xf5c98a);
  } else {
    skyColor = new THREE.Color(level.bridge ? 0xaee6f8 : 0x9fd8ff);
  }
  scene.background = skyColor;
  if (level.neonNight || level.cyberMetropolis || (level.cyber && level.night)) {
    scene.fog = new THREE.FogExp2(level.cyberMetropolis ? 0x14062b : 0x060814, 0.009);
  } else {
    scene.fog = level.roof ? new THREE.Fog(skyColor, 50, 170) : new THREE.Fog(skyColor, level.night ? 40 : 60, level.night ? 120 : 160);
  }
  return skyColor;
}

function addLights(root, level) {
    const hemi = new THREE.HemisphereLight(
      level.cyberMetropolis ? 0x4a2a7e : level.roof || level.ice ? 0xd8f0ff : level.snow ? 0xe6eef5 : level.night ? 0x2a3560 : level.desert ? 0xffe9c4 : 0xbfe3ff,
      level.cyberMetropolis ? 0x1a0b30 : level.night ? 0x101820 : level.ice || level.snow ? 0xdfeaf2 : level.construction ? 0xa08a5e : level.desert ? 0xd9b072 : 0x7a9b5e,
      level.cyberMetropolis ? 0.3 : level.night ? 0.35 : 0.7
    );
  root.add(hemi);

  const sun = new THREE.DirectionalLight(level.night ? 0x8899cc : 0xfff2cc, level.night ? 0.4 : 1.4);
  sun.position.set(30, 50, -20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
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
  if (level.snow) return 0xd8e6f0;
  if (level.ice) return 0xaee3f5;
  if (level.construction) return 0x7a6f5c;
  if (level.cyberMetropolis) return 0x241b3a;
  if (level.neonNight) return 0x232338;
  if (level.highway) return 0x46464e;
  if (level.roof) return 0x5a5f6d;
  if (level.desert) return 0xd98f2b;
  return level.night ? 0x3a3a45 : 0x555560;
}

export function cargoIconFor(level) {
  return CARGO_ICONS[level.cargoType] || '📦';
}

function makeRoad(root, worldBodies, collidables, world, groundMat, level, length, zCenter) {
  const rng = createRng(`${level.clouds ? 'clouds' : 'plain'}-${zCenter}`);
  const roadWidth = level.roadWidth;
  const roadY = level.bridge ? 0.01 : -0.02;
  const isWet = level.rain || false;
  const asphaltMat = createAsphaltMaterial(roadColorFor(level), isWet);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth, length),
    asphaltMat
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, roadY, zCenter);
  road.receiveShadow = false;
  root.add(road);

  if (level.highway && !level.bridge) {
    const lineMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    for (const x of [-4, 0, 4]) {
      for (let z = -2; z > zCenter - length / 2 + 3; z -= 8) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 3), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, roadY + 0.06, z);
        root.add(dash);
      }
    }
  } else {
    const dashGeo = new THREE.PlaneGeometry(0.4, 3);
    const dashMat = new THREE.MeshLambertMaterial({ color: level.night ? 0xbfa75a : 0xffe082, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    for (let z = -2; z > zCenter - length / 2 + 3; z -= 8) {
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, roadY + 0.06, z);
      root.add(dash);
    }
  }

  if ((level.cyber || level.neonNight) && !level.bridge) {
    const cyanMat = new THREE.MeshLambertMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.0 });
    const violetMat = new THREE.MeshLambertMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 2.0 });
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, length), side < 0 && !level.cyberMetropolis ? cyanMat : violetMat);
      strip.position.set(side * (roadWidth / 2 - 0.15), roadY + 0.06, zCenter);
      root.add(strip);
    }

    const poleGeo = new THREE.CylinderGeometry(0.12, 0.15, 4.2, 8);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x1f2937 });
    for (const side of [-1, 1]) {
      for (let z = -4; z > zCenter - length / 2 + 5; z -= 16) {
        const x = side * (roadWidth / 2 + 2);
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(x, 2.1, z);
        root.add(pole);

        const lampColor = level.cyberMetropolis ? 0xd946ef : level.neonNight ? 0xa855f7 : 0x22d3ee;
        const lamp = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 12, 10),
          new THREE.MeshLambertMaterial({ color: lampColor, emissive: lampColor, emissiveIntensity: 2.0 })
        );
        lamp.position.set(x, 4.3, z);
        root.add(lamp);

        const glow = new THREE.PointLight(lampColor, 1.2, 18, 2);
        glow.position.set(x, 4.2, z);
        root.add(glow);
      }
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
      new THREE.MeshLambertMaterial({ color: level.snow ? 0xf4f9fc : level.ice ? 0xe8f4fb : level.construction ? 0xb59a63 : level.night ? 0x2e4a28 : level.desert ? 0xe8c979 : 0x8bc34a })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.5;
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
  removePrevLevelGroup();
  const root = new THREE.Group();
  currentLevelGroup = root;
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
    new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  );
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.position.set(0, roadYFor(level) + 0.06, archZ);
  root.add(finishLine);

  return {
    collidables,
    sun,
    dispose() {
      scene.remove(root);
      if (currentLevelGroup === root) currentLevelGroup = null;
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

function roadYFor(level) { return level.bridge ? 0.01 : -0.02; }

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
    removePrevLevelGroup();
    this.root = new THREE.Group();
    currentLevelGroup = this.root;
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
    if (currentLevelGroup === this.root) currentLevelGroup = null;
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