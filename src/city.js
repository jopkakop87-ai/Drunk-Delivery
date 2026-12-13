import * as THREE from 'three';

const HOUSE_COLORS = [0xef9a9a, 0x90caf9, 0xa5d6a7, 0xfff59d, 0xce93d8, 0xffcc80, 0x80cbc4];
const ROOF_COLORS = [0xc62828, 0x5d4037, 0x37474f, 0x6a1b9a, 0x00695c];

export class CityDecor {
  constructor(scene, config) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.spectators = [];
    this.lampsOn = !!config.night;
    this.neon = !!config.neonNight;
    this.snowy = !!config.snow;

    const roadLen = config.roadLength;
    const fenceX = config.fenceX;
    if (config.bridge) return;

    if (config.construction) {
      this.buildConstructionZone(roadLen, fenceX);
      for (let z = 4; z > -roadLen - 10; z -= 20) {
        this.buildLamp(-(config.roadWidth / 2 + 3), z);
      }
      return;
    }

    if (this.neon) {
      let signZ = 0;
      const neonColors = [0xff4081, 0x00e5ff, 0x76ff03, 0xffea00];
      while (signZ > -roadLen - 12) {
        for (const side of [-1, 1]) {
          if (Math.random() < 0.8) {
            this.buildNeonSign(side * (fenceX + 4), signZ, neonColors);
          }
        }
        signZ -= 10 + Math.random() * 6;
      }
    }

    let houseZ = 2;
    while (houseZ > -roadLen - 15) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.75) this.buildHouse(side * (fenceX + 6 + Math.random() * 4), houseZ + Math.random() * 3);
      }
      houseZ -= 12 + Math.random() * 6;
    }

    let treeZ = -2;
    while (treeZ > -roadLen - 15) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.8) this.buildTree(side * (fenceX + 2.5 + Math.random() * 3), treeZ);
      }
      treeZ -= 7 + Math.random() * 5;
    }

    for (let z = 4; z > -roadLen - 10; z -= 16) {
      this.buildLamp(-(config.roadWidth / 2 + 3), z);
      this.buildLamp(config.roadWidth / 2 + 3, z - 8);
    }

    for (const side of [-1, 1]) {
      const swX = side * (config.roadWidth / 2 + 2);
      for (let z = -6; z > -roadLen; z -= 9) {
        if (Math.random() < 0.7) this.buildSpectator(swX + (Math.random() - 0.5), z + Math.random() * 3);
      }
    }
  }

  buildConstructionZone(roadLen, fenceX) {
    const dirtMat = new THREE.MeshLambertMaterial({ color: 0xa0824f });
    const craneMat = new THREE.MeshLambertMaterial({ color: 0xfdd835 });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0x212121 });

    let z = -4;
    while (z > -roadLen - 12) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.65) {
          const px = side * (fenceX + 3 + Math.random() * 4);
          const pile = new THREE.Mesh(
            new THREE.ConeGeometry(1.6 + Math.random(), 1.2 + Math.random() * 0.8, 9),
            dirtMat
          );
          pile.position.set(px, 0.7, z);
          pile.castShadow = true;
          this.group.add(pile);

          if (Math.random() < 0.35) {
            const craneGroup = new THREE.Group();
            const mast = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 0.6), craneMat);
            mast.position.y = 4.5;
            mast.castShadow = true;
            craneGroup.add(mast);
            const jib = new THREE.Mesh(new THREE.BoxGeometry(7, 0.45, 0.45), craneMat);
            jib.position.set(-2.6, 8.9, 0);
            jib.castShadow = true;
            craneGroup.add(jib);
            const counterJib = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 0.4), stripeMat);
            counterJib.position.set(1.3, 8.9, 0);
            craneGroup.add(counterJib);
            const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3, 5), stripeMat);
            cable.position.set(-5.4, 7.4, 0);
            craneGroup.add(cable);
            craneGroup.position.set(px + side * 2, 0, z - 3);
            this.group.add(craneGroup);
          }
        }

        if (Math.random() < 0.8) {
          const fx = side * (fenceX + 1.2);
          for (let fz = 0; fz < 4; fz++) {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 2), dirtMat.clone());
            panel.material.color.setHex(fz % 2 ? 0xff8f00 : 0xffffff);
            panel.position.set(fx, 0.55, z - fz * 2);
            this.group.add(panel);
          }
        }
      }
      z -= 14 + Math.random() * 6;
    }

    for (let i = 0; i < 8; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const bx = side * (fenceX + 2 + Math.random() * 6);
      const bz = -Math.random() * roadLen;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.5, 0.5),
        new THREE.MeshLambertMaterial({ color: 0x9e9e9e })
      );
      block.position.set(bx, 0.25, bz);
      block.rotation.y = Math.random() * Math.PI;
      block.castShadow = true;
      this.group.add(block);
    }
  }

  buildNeonSign(x, z, colors) {
    const color = colors[(Math.random() * colors.length) | 0];
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x263238 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.4, 6), poleMat);
    pole.position.set(x, 2.7, z);
    this.group.add(pole);

    const signMat = new THREE.MeshBasicMaterial({ color });
    const w = 1.8 + Math.random() * 1.4;
    const h = 0.9 + Math.random() * 0.6;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.15, h, w), signMat);
    sign.position.set(x, 4.8, z);
    this.group.add(sign);

    const light = new THREE.PointLight(color, 5, 12, 1.8);
    light.position.set(x - Math.sign(x) * 0.8, 4.6, z);
    this.group.add(light);
  }

  buildHouse(x, z) {
    const w = 3.5 + Math.random() * 2.5;
    const d = 3.5 + Math.random() * 2.5;
    const h = 2.8 + Math.random() * 2.4;

    const house = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: HOUSE_COLORS[(Math.random() * HOUSE_COLORS.length) | 0] })
    );
    house.position.set(x, h / 2, z);
    house.castShadow = true;
    this.group.add(house);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.75, 1.6 + Math.random(), 4),
      new THREE.MeshLambertMaterial({ color: ROOF_COLORS[(Math.random() * ROOF_COLORS.length) | 0] })
    );
    roof.position.set(x, h + 0.9, z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    this.group.add(roof);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.4, 0.06),
      new THREE.MeshLambertMaterial({ color: 0x5d4037 })
    );
    door.position.set(x, 0.7, z + d / 2 + 0.03);
    this.group.add(door);

    const winMat = new THREE.MeshLambertMaterial({
      color: this.lampsOn ? 0xffe082 : 0x81d4fa,
      emissive: this.lampsOn ? (this.neon ? 0x7c4dff : 0x8a6d1a) : 0x000000,
    });
    for (const s of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.06), winMat);
      win.position.set(x + s * w * 0.28, h * 0.62, z + d / 2 + 0.03);
      this.group.add(win);
    }
  }

  buildTree(x, z) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.25, 1.4, 6),
      new THREE.MeshLambertMaterial({ color: this.snowy ? 0x5d4037 : 0x795548 })
    );
    trunk.position.set(x, 0.7, z);
    trunk.castShadow = true;
    this.group.add(trunk);

    if (this.snowy) {
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(1.2 - i * 0.3, 1.3, 7),
          new THREE.MeshLambertMaterial({ color: i % 2 ? 0xe8f4fb : 0xd6ebf5 })
        );
        cone.position.set(x, 1.5 + i * 0.85, z);
        cone.castShadow = true;
        this.group.add(cone);
      }
      return;
    }

    if (Math.random() < 0.5) {
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(1 + Math.random() * 0.6, 8, 6),
        new THREE.MeshLambertMaterial({ color: [0x43a047, 0x2e7d32, 0x66bb6a][(Math.random() * 3) | 0] })
      );
      crown.position.set(x, 1.9 + Math.random() * 0.5, z);
      crown.castShadow = true;
      this.group.add(crown);
    } else {
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(1.2 - i * 0.3, 1.2, 7),
          new THREE.MeshLambertMaterial({ color: [0x2e7d32, 0x388e3c, 0x43a047][i] })
        );
        cone.position.set(x, 1.5 + i * 0.8, z);
        cone.castShadow = true;
        this.group.add(cone);
      }
    }
  }

  buildLamp(x, z) {
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x37474f });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.6, 6), poleMat);
    pole.position.set(x, 2.3, z);
    this.group.add(pole);

    const armDir = x > 0 ? -1 : 1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.1), poleMat);
    arm.position.set(x + armDir * 0.55, 4.55, z);
    this.group.add(arm);

    const bulbMat = new THREE.MeshLambertMaterial({
      color: this.lampsOn ? 0xfff3c4 : 0xb0bec5,
      emissive: this.lampsOn ? 0xffd54f : 0x000000,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), bulbMat);
    bulb.position.set(x + armDir * 1.1, 4.45, z);
    this.group.add(bulb);

    if (this.lampsOn) {
      const light = new THREE.PointLight(0xffc97a, 8, 16, 1.6);
      light.position.set(x + armDir * 1.1, 4.2, z);
      this.group.add(light);
    }
  }

  buildSpectator(x, z) {
    const g = new THREE.Group();
    const colors = [0xff7043, 0x29b6f6, 0xab47bc, 0x9ccc65, 0xffca28, 0xec407a];
    const shirtMat = new THREE.MeshLambertMaterial({ color: colors[(Math.random() * colors.length) | 0] });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.5, 4, 8), shirtMat);
    body.position.y = 0.75;
    g.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0xffcc99 })
    );
    head.position.y = 1.35;
    g.add(head);

    const arms = [];
    for (const s of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(s * 0.32, 1.05, 0);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.4, 3, 6), shirtMat);
      arm.position.y = -0.22;
      armPivot.add(arm);
      g.add(armPivot);
      arms.push(armPivot);
    }

    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.09, 0.35, 3, 6),
        new THREE.MeshLambertMaterial({ color: 0x455a64 })
      );
      leg.position.set(s * 0.12, 0.28, 0);
      g.add(leg);
    }

    g.position.set(x, 0.25, z);
    g.rotation.y = Math.random() < 0.5 ? -Math.PI / 2 : Math.PI / 2;
    this.group.add(g);

    this.spectators.push({ group: g, arms, jumpT: -1, phase: Math.random() * Math.PI * 2 });
  }

  update(dt, playerPos) {
    for (const s of this.spectators) {
      const dx = playerPos.x - s.group.position.x;
      const dz = playerPos.z - s.group.position.z;
      const distSq = dx * dx + dz * dz;

      if (s.jumpT < 0 && distSq < 25) {
        s.jumpT = 0;
      }

      if (s.jumpT >= 0) {
        s.jumpT += dt;
        const hopDur = 0.6;
        if (s.jumpT > hopDur * 3 && distSq > 49) {
          s.jumpT = -1;
          s.group.position.y = 0.25;
          for (const a of s.arms) a.rotation.z = 0;
        } else {
          const t = (s.jumpT % hopDur) / hopDur;
          const hop = Math.abs(Math.sin(t * Math.PI)) * 0.45;
          s.group.position.y = 0.25 + hop;
          s.arms[0].rotation.z = -2.4 - Math.sin(s.jumpT * 10) * 0.3;
          s.arms[1].rotation.z = 2.4 + Math.cos(s.jumpT * 10) * 0.3;
        }
      } else {
        s.group.position.y = 0.25 + Math.sin(performance.now() * 0.001 + s.phase) * 0.02;
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
  }
}