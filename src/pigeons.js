import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class Pigeons {
  constructor(scene, roadLength, config) {
    this.scene = scene;
    this.birds = [];
    this.speedMult = config.pigeonSpeed || 1;
    const count = config.bridge ? 6 : 4;

    for (let i = 0; i < count; i++) {
      const bird = this.buildBird();
      scene.add(bird.group);
      bird.z = -18 - (i * (roadLength - 30)) / count + Math.random() * 6;
      bird.dir = Math.random() < 0.5 ? 1 : -1;
      bird.x = -bird.dir * (14 + Math.random() * 6);
      bird.y = 1.3 + Math.random() * 1.2;
      this.birds.push(bird);
    }
  }

  buildBird() {
    const group = new THREE.Group();
    const grayMat = new THREE.MeshLambertMaterial({ color: 0x9e9e9e });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x616161 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), grayMat);
    body.scale.set(1, 0.9, 1.5);
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), darkMat);
    head.position.set(0, 0.22, -0.35);
    group.add(head);

    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.14, 6),
      new THREE.MeshLambertMaterial({ color: 0xff8f00 })
    );
    beak.position.set(0, 0.2, -0.5);
    beak.rotation.x = -Math.PI / 2;
    group.add(beak);

    const wings = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.18, 0.1, 0);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.3), grayMat);
      wing.position.x = s * 0.28;
      pivot.add(wing);
      group.add(pivot);
      wings.push({ pivot, dir: s });
    }

    return {
      group,
      wings,
      z: 0,
      x: 0,
      y: 1.6,
      dir: 1,
      speed: (4 + Math.random() * 2) * this.speedMult,
      flapPhase: Math.random() * Math.PI * 2,
    };
  }

  update(dt, playerPos) {
    const now = performance.now();
    for (const bird of this.birds) {
      bird.x += bird.dir * bird.speed * dt;
      if (Math.abs(bird.x) > 20) {
        bird.dir = Math.random() < 0.5 ? 1 : -1;
        bird.x = -bird.dir * (14 + Math.random() * 6);
        bird.z += (Math.random() - 0.5) * 8;
      }

      const flap = Math.sin(now * 0.02 * this.speedMult + bird.flapPhase);
      for (const w of bird.wings) {
        w.pivot.rotation.z = w.dir * flap * 0.9;
      }

      const dz = playerPos ? playerPos.z - bird.z : 100;
      const bobAmp = Math.abs(dz) < 25 ? 0.35 : 0.1;
      bird.group.position.set(bird.x, bird.y + Math.sin(now * 0.004 + bird.flapPhase) * bobAmp, bird.z);
      bird.group.rotation.y = bird.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
  }

  checkHits(pizzaBoxes) {
    const hits = [];
    for (const bird of this.birds) {
      const bp = bird.group.position;
      for (const box of pizzaBoxes) {
        if (!box.alive) continue;
        const dx = bp.x - box.body.position.x;
        const dy = bp.y - box.body.position.y;
        const dz = bp.z - box.body.position.z;
        if (dx * dx + dy * dy + dz * dz < 0.81) {
          hits.push(box);
        }
      }
    }
    return hits;
  }

  knockBox(box) {
    const body = box.body;
    body.applyImpulse(
      new CANNON.Vec3((Math.random() - 0.5) * 6, 4 + Math.random() * 2, (Math.random() - 0.5) * 6),
      body.position
    );
  }

  dispose() {
    for (const bird of this.birds) this.scene.remove(bird.group);
    this.birds.length = 0;
  }
}