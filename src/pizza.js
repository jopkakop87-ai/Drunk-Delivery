import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const BOX_COLORS = [0xd84315, 0xffb703, 0x6d4c41, 0xc62828];

function makeLidTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f5deb3';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#c62828';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 64, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c62828';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PIZZA', 64, 75);
  return new THREE.CanvasTexture(canvas);
}

export class WatermelonStack {
  constructor(scene, world, courier, onBoxLost) {
    this.scene = scene;
    this.courier = courier;
    this.world = world;
    this.onBoxLost = onBoxLost;
    this.boxes = [];
    this.lostCount = 0;
    this._materials = [];

    const count = 3;
    const radii = [0.28, 0.26, 0.24];

    for (let i = 0; i < count; i++) {
      const radius = radii[i];
      
      const mat = new THREE.MeshLambertMaterial({ color: 0x1b5e20 });
      this._materials.push(mat);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 16, 16),
        mat
      );
      
      for (let s = -3; s <= 3; s++) {
        if (s === 0) continue;
        const stripeMat = new THREE.MeshLambertMaterial({ color: 0x4caf50 });
        this._materials.push(stripeMat);
        const stripeGeo = new THREE.TorusGeometry(radius * 1.02, radius * 0.08, 8, 32);
        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.position.y = s * (radius / 4);
        mesh.add(stripe);
      }
      
      mesh.castShadow = true;
      scene.add(mesh);

      const body = new CANNON.Body({
        mass: 1.0,
        shape: new CANNON.Sphere(radius),
        linearDamping: 0.15,
        angularDamping: 0.2,
      });
      
      const head = courier.headWorldPos();
      body.position.set(
        head.x + (Math.random() - 0.5) * 0.04,
        head.y + 0.35 + i * radius * 1.8,
        head.z + (Math.random() - 0.5) * 0.04
      );
      world.addBody(body);

      const anchor = new CANNON.Body({ mass: 0 });
      anchor.collisionFilterGroup = 0;
      anchor.collisionFilterMask = 0;
      anchor.position.set(head.x, head.y + i * radius * 1.8, head.z);
      world.addBody(anchor);

      const constraint = new CANNON.PointToPointConstraint(
        body, new CANNON.Vec3(0, -radius * 0.7, 0),
        anchor, new CANNON.Vec3(0, radius * 1.2 + i * radius * 0.5, 0)
      );
      world.addConstraint(constraint);

      this.boxes.push({ mesh, body, anchor, constraint, alive: true });
    }
  }

  get remaining() { return this.boxes.length - this.lostCount; }

  update() {
    const head = this.courier.headWorldPos();

    for (let i = 0; i < this.boxes.length; i++) {
      const box = this.boxes[i];
      if (!box.alive) continue;

      box.anchor.position.set(head.x, head.y + i * 0.52, head.z);
      box.mesh.position.copy(box.body.position);
      box.mesh.quaternion.copy(box.body.quaternion);

      const dx = box.body.position.x - head.x;
      const dz = box.body.position.z - head.z;
      if (box.body.position.y < 0.6 || dx * dx + dz * dz > 4) {
        this.dropBox(box);
      }
    }
  }

  dropBox(box) {
    box.alive = false;
    this.world.removeConstraint(box.constraint);
    const v = this.courier.physicsBody.velocity;
    box.body.applyImpulse(
      new CANNON.Vec3(v.x * 2 + (Math.random() - 0.5) * 4, 3, v.z * 2 + (Math.random() - 0.5) * 4),
      box.body.position
    );
    this.lostCount++;
    this.onBoxLost(this.remaining);
  }

  dispose() {
    for (const box of this.boxes) {
      if (!box.constraint) continue;
      this.world.removeConstraint(box.constraint);
      box.constraint = null;
      this.world.removeBody(box.body);
      this.world.removeBody(box.anchor);
      this.scene.remove(box.mesh);
      box.mesh.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    for (const mat of this._materials) mat.dispose();
    this.boxes.length = 0;
  }
}

export class PizzaStack {
  constructor(scene, world, courier, onBoxLost) {
    this.scene = scene;
    this.courier = courier;
    this.world = world;
    this.onBoxLost = onBoxLost;
    this.boxes = [];
    this.lostCount = 0;
    this._materials = [];

    const lidTex = makeLidTexture();
    this.lidTex = lidTex;
    const count = 4;

    for (let i = 0; i < count; i++) {
      const size = 1.1 - i * 0.08;
      const height = 0.22;

      const baseMat = new THREE.MeshLambertMaterial({ color: BOX_COLORS[i % BOX_COLORS.length] });
      const lidMat = new THREE.MeshLambertMaterial({ map: lidTex });
      this._materials.push(baseMat, lidMat);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(size, height, size),
        [baseMat, baseMat, lidMat, baseMat, baseMat, baseMat]
      );
      mesh.castShadow = true;
      scene.add(mesh);

      const body = new CANNON.Body({
        mass: 0.8,
        shape: new CANNON.Box(new CANNON.Vec3(size / 2, height / 2, size / 2)),
        linearDamping: 0.1,
        angularDamping: 0.15,
      });
      const head = courier.headWorldPos();
      body.position.set(
        head.x + (Math.random() - 0.5) * 0.06,
        head.y + 0.35 + i * height,
        head.z + (Math.random() - 0.5) * 0.06
      );
      world.addBody(body);

      const anchor = new CANNON.Body({ mass: 0 });
      anchor.collisionFilterGroup = 0;
      anchor.collisionFilterMask = 0;
      anchor.position.set(head.x, head.y + i * height, head.z);
      world.addBody(anchor);

      const constraint = new CANNON.PointToPointConstraint(
        body, new CANNON.Vec3(0, -height / 2, 0),
        anchor, new CANNON.Vec3(0, 0.15 + height / 2, 0)
      );
      world.addConstraint(constraint);

      this.boxes.push({ mesh, body, anchor, constraint, alive: true });
    }
  }

  get remaining() { return this.boxes.length - this.lostCount; }

  update() {
    const head = this.courier.headWorldPos();

    for (let i = 0; i < this.boxes.length; i++) {
      const box = this.boxes[i];
      if (!box.alive) continue;

      box.anchor.position.set(head.x, head.y + i * 0.24, head.z);
      box.mesh.position.copy(box.body.position);
      box.mesh.quaternion.copy(box.body.quaternion);

      const dx = box.body.position.x - head.x;
      const dz = box.body.position.z - head.z;
      if (box.body.position.y < 0.6 || dx * dx + dz * dz > 4) {
        this.dropBox(box);
      }
    }
  }

  dropBox(box) {
    box.alive = false;
    this.world.removeConstraint(box.constraint);
    const v = this.courier.physicsBody.velocity;
    box.body.applyImpulse(
      new CANNON.Vec3(v.x * 2 + (Math.random() - 0.5) * 4, 3, v.z * 2 + (Math.random() - 0.5) * 4),
      box.body.position
    );
    this.lostCount++;
    this.onBoxLost(this.remaining);
  }

  dispose() {
    for (const box of this.boxes) {
      if (!box.constraint) continue;
      this.world.removeConstraint(box.constraint);
      box.constraint = null;
      this.world.removeBody(box.body);
      this.world.removeBody(box.anchor);
      this.scene.remove(box.mesh);
      box.mesh.geometry.dispose();
    }
    for (const mat of this._materials) mat.dispose();
    if (this.lidTex) {
      this.lidTex.dispose();
      this.lidTex = null;
    }
    this.boxes.length = 0;
  }
}

export class AquariumStack {
  constructor(scene, world, courier, onBoxLost) {
    this.scene = scene;
    this.courier = courier;
    this.world = world;
    this.onBoxLost = onBoxLost;
    this.boxes = [];
    this.lostCount = 0;
    this._materials = [];
    this.fishTime = 0;

    const count = 3;

    for (let i = 0; i < count; i++) {
      const size = 0.9 - i * 0.1;
      const height = 0.5;

      const glassMat = new THREE.MeshLambertMaterial({ 
        color: 0x87ceeb, 
        transparent: true, 
        opacity: 0.4 
      });
      this._materials.push(glassMat);
      
      const mesh = new THREE.Group();
      
      const cubeGeo = new THREE.BoxGeometry(size, height, size);
      const cube = new THREE.Mesh(cubeGeo, glassMat);
      mesh.add(cube);

      const waterMat = new THREE.MeshLambertMaterial({ 
        color: 0x1e90ff, 
        transparent: true, 
        opacity: 0.6 
      });
      this._materials.push(waterMat);
      const waterGeo = new THREE.BoxGeometry(size * 0.92, height * 0.85, size * 0.92);
      const water = new THREE.Mesh(waterGeo, waterMat);
      water.position.y = -height * 0.05;
      mesh.add(water);

      const fishGroup = new THREE.Group();
      const bodyMat = new THREE.MeshLambertMaterial({ color: 0xff8c00 });
      this._materials.push(bodyMat);
      const fishBody = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.15, 8),
        bodyMat
      );
      fishBody.rotation.z = Math.PI / 2;
      fishGroup.add(fishBody);

      const tailMat = new THREE.MeshLambertMaterial({ color: 0xffa500 });
      this._materials.push(tailMat);
      const tailGeo = new THREE.ConeGeometry(0.04, 0.08, 3);
      const tail = new THREE.Mesh(tailGeo, tailMat);
      tail.rotation.z = -Math.PI / 2;
      tail.position.x = -0.1;
      fishGroup.add(tail);

      mesh.add(fishGroup);

      mesh.castShadow = true;
      scene.add(mesh);

      const body = new CANNON.Body({
        mass: 1.2,
        shape: new CANNON.Box(new CANNON.Vec3(size / 2, height / 2, size / 2)),
        linearDamping: 0.15,
        angularDamping: 0.2,
      });

      const head = courier.headWorldPos();
      body.position.set(
        head.x + (Math.random() - 0.5) * 0.06,
        head.y + 0.35 + i * height,
        head.z + (Math.random() - 0.5) * 0.06
      );
      world.addBody(body);

      const anchor = new CANNON.Body({ mass: 0 });
      anchor.collisionFilterGroup = 0;
      anchor.collisionFilterMask = 0;
      anchor.position.set(head.x, head.y + i * height, head.z);
      world.addBody(anchor);

      const constraint = new CANNON.PointToPointConstraint(
        body, new CANNON.Vec3(0, -height / 2, 0),
        anchor, new CANNON.Vec3(0, 0.15 + height / 2, 0)
      );
      world.addConstraint(constraint);

      this.boxes.push({ mesh, body, anchor, constraint, alive: true, fishGroup });
    }
  }

  get remaining() { return this.boxes.length - this.lostCount; }

  update(dt) {
    const head = this.courier.headWorldPos();
    this.fishTime += dt || 0;

    for (let i = 0; i < this.boxes.length; i++) {
      const box = this.boxes[i];
      if (!box.alive) continue;

      box.anchor.position.set(head.x, head.y + i * 0.52, head.z);
      box.mesh.position.copy(box.body.position);
      box.mesh.quaternion.copy(box.body.quaternion);

      if (box.fishGroup) {
        const radius = 0.2;
        const speed = 1.5;
        box.fishGroup.position.x = Math.cos(this.fishTime * speed + i) * radius;
        box.fishGroup.position.z = Math.sin(this.fishTime * speed + i) * radius;
        box.fishGroup.rotation.y = this.fishTime * speed + i + Math.PI / 2;
      }

      const dx = box.body.position.x - head.x;
      const dz = box.body.position.z - head.z;
      if (box.body.position.y < 0.6 || dx * dx + dz * dz > 4) {
        this.dropBox(box);
      }
    }
  }

  dropBox(box) {
    box.alive = false;
    this.world.removeConstraint(box.constraint);
    const v = this.courier.physicsBody.velocity;
    box.body.applyImpulse(
      new CANNON.Vec3(v.x * 2 + (Math.random() - 0.5) * 4, 3, v.z * 2 + (Math.random() - 0.5) * 4),
      box.body.position
    );
    this.lostCount++;
    this.onBoxLost(this.remaining);
  }

  dispose() {
    for (const box of this.boxes) {
      if (!box.constraint) continue;
      this.world.removeConstraint(box.constraint);
      box.constraint = null;
      this.world.removeBody(box.body);
      this.world.removeBody(box.anchor);
      this.scene.remove(box.mesh);
      box.mesh.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    for (const mat of this._materials) mat.dispose();
    this.boxes.length = 0;
  }
}

export class FireworkStack {
  constructor(scene, world, courier, onBoxLost) {
    this.scene = scene;
    this.courier = courier;
    this.world = world;
    this.onBoxLost = onBoxLost;
    this.boxes = [];
    this.lostCount = 0;
    this._materials = [];

    const count = 3;

    for (let i = 0; i < count; i++) {
      const size = 1.0 - i * 0.08;
      const height = 0.25;

      const boxMat = new THREE.MeshLambertMaterial({ color: 0xc62828 });
      this._materials.push(boxMat);
      
      const mesh = new THREE.Group();
      
      const boxGeo = new THREE.BoxGeometry(size, height, size);
      const boxMesh = new THREE.Mesh(boxGeo, boxMat);
      mesh.add(boxMesh);

      const rocketCount = 3 + Math.floor(Math.random() * 2);
      for (let r = 0; r < rocketCount; r++) {
        const angle = (r / rocketCount) * Math.PI * 2;
        const radius = size * 0.3;
        
        const stickMat = new THREE.MeshLambertMaterial({ color: 0x8b4513 });
        this._materials.push(stickMat);
        const stickGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6);
        const stick = new THREE.Mesh(stickGeo, stickMat);
        stick.position.set(
          Math.cos(angle) * radius,
          height / 2 + 0.3,
          Math.sin(angle) * radius
        );
        mesh.add(stick);

        const headMat = new THREE.MeshLambertMaterial({ 
          color: [0xff1744, 0x00e676, 0x2979ff][r % 3],
          emissive: [0xd50000, 0x00c853, 0x2962ff][r % 3]
        });
        this._materials.push(headMat);
        const headGeo = new THREE.ConeGeometry(0.04, 0.12, 6);
        const rocketHead = new THREE.Mesh(headGeo, headMat);
        rocketHead.position.set(
          Math.cos(angle) * radius,
          height / 2 + 0.65,
          Math.sin(angle) * radius
        );
        mesh.add(rocketHead);
      }

      mesh.castShadow = true;
      scene.add(mesh);

      const body = new CANNON.Body({
        mass: 1.0,
        shape: new CANNON.Box(new CANNON.Vec3(size / 2, height / 2, size / 2)),
        linearDamping: 0.12,
        angularDamping: 0.18,
      });

      const head = courier.headWorldPos();
      body.position.set(
        head.x + (Math.random() - 0.5) * 0.06,
        head.y + 0.35 + i * height,
        head.z + (Math.random() - 0.5) * 0.06
      );
      world.addBody(body);

      const anchor = new CANNON.Body({ mass: 0 });
      anchor.collisionFilterGroup = 0;
      anchor.collisionFilterMask = 0;
      anchor.position.set(head.x, head.y + i * height, head.z);
      world.addBody(anchor);

      const constraint = new CANNON.PointToPointConstraint(
        body, new CANNON.Vec3(0, -height / 2, 0),
        anchor, new CANNON.Vec3(0, 0.15 + height / 2, 0)
      );
      world.addConstraint(constraint);

      this.boxes.push({ mesh, body, anchor, constraint, alive: true });
    }
  }

  get remaining() { return this.boxes.length - this.lostCount; }

  update() {
    const head = this.courier.headWorldPos();

    for (let i = 0; i < this.boxes.length; i++) {
      const box = this.boxes[i];
      if (!box.alive) continue;

      box.anchor.position.set(head.x, head.y + i * 0.28, head.z);
      box.mesh.position.copy(box.body.position);
      box.mesh.quaternion.copy(box.body.quaternion);

      const dx = box.body.position.x - head.x;
      const dz = box.body.position.z - head.z;
      if (box.body.position.y < 0.6 || dx * dx + dz * dz > 4) {
        this.dropBox(box);
      }
    }
  }

  dropBox(box) {
    box.alive = false;
    this.world.removeConstraint(box.constraint);
    
    const pos = box.body.position;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const sparkGeo = new THREE.SphereGeometry(0.15, 8, 8);
      const sparkMat = new THREE.MeshBasicMaterial({ 
        color: [0xff1744, 0x00e676, 0x2979ff][i % 3],
        transparent: true,
        opacity: 1.0
      });
      
      const spark = new THREE.Mesh(sparkGeo, sparkMat);
      spark.position.set(
        pos.x + Math.cos(angle) * 0.5,
        pos.y + 2 + i * 0.3,
        pos.z + Math.sin(angle) * 0.5
      );
      this.scene.add(spark);
      
      const delay = i * 40;
      setTimeout(() => {
        sparkMat.opacity = 0;
        setTimeout(() => {
          this.scene.remove(spark);
          spark.geometry.dispose();
          sparkMat.dispose();
        }, 800 - delay > 100 ? 800 - delay : 100);
      }, delay);
    }

    const v = this.courier.physicsBody.velocity;
    box.body.applyImpulse(
      new CANNON.Vec3(v.x * 2 + (Math.random() - 0.5) * 4, 3, v.z * 2 + (Math.random() - 0.5) * 4),
      box.body.position
    );
    
    this.lostCount++;
    this.onBoxLost(this.remaining);
  }

  dispose() {
    for (const box of this.boxes) {
      if (!box.constraint) continue;
      this.world.removeConstraint(box.constraint);
      box.constraint = null;
      this.world.removeBody(box.body);
      this.world.removeBody(box.anchor);
      this.scene.remove(box.mesh);
      box.mesh.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    for (const mat of this._materials) mat.dispose();
    this.boxes.length = 0;
  }
}