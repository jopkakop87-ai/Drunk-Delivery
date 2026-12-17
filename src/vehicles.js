import * as THREE from 'three';

export const VEHICLES = [
  { id: 'none', name: 'Пешком / On Foot', emoji: '🚶', cost: 0, speedMult: 1.0, jumpMult: 1.0, wobbleMult: 1.0 },
  { id: 'scooter', name: 'Электросамокат / E-Scooter', emoji: '🛴', cost: 250, speedMult: 1.3, jumpMult: 1.05, wobbleMult: 1.2 },
  { id: 'bmx', name: 'BMX Курьера / Delivery BMX', emoji: '🚲', cost: 500, speedMult: 1.2, jumpMult: 1.35, wobbleMult: 1.15 },
  { id: 'hoverboard', name: 'Ховерборд / Cyber Hoverboard', emoji: '🛹', cost: 900, speedMult: 1.4, jumpMult: 1.15, wobbleMult: 1.0, hover: true },
];

export function getVehicleById(id) {
  return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
}

function makeWheel(radius, width, color = 0x212121) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), new THREE.MeshLambertMaterial({ color }));
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, width + 0.02, 12),
    new THREE.MeshLambertMaterial({ color: 0xbdbdbd })
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, radius * 1.7, radius * 0.16), new THREE.MeshLambertMaterial({ color: 0x9e9e9e }));
  wheel.add(spoke);
  return wheel;
}

export function createVehicleMesh(vehicleId) {
  if (vehicleId === 'scooter') {
    const group = new THREE.Group();
    const deckMat = new THREE.MeshLambertMaterial({ color: 0x37474f });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xffb703, emissiveIntensity: 0.5 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 1.2), deckMat);
    deck.position.set(0, 0.14, 0);
    deck.castShadow = true;
    group.add(deck);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 1.0), accentMat);
    stripe.position.set(0, 0.175, 0);
    group.add(stripe);

    const stem = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.05, 10), deckMat);
    pole.position.y = 0.52;
    pole.rotation.x = -0.18;
    pole.castShadow = true;
    stem.add(pole);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), accentMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.04, -0.09);
    stem.add(handlebar);
    stem.position.set(0, 0.14, -0.56);
    group.add(stem);

    const wheels = [];
    for (const z of [-0.62, 0.58]) {
      const wheel = makeWheel(0.13, 0.07);
      wheel.position.set(0, 0.13, z);
      group.add(wheel);
      wheels.push(wheel);
    }

    return { group, wheels };
  }

  if (vehicleId === 'bmx') {
    const group = new THREE.Group();
    const frameMat = new THREE.MeshLambertMaterial({ color: 0xd92626 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x263238 });

    const tube = (a, b, r = 0.035) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), frameMat);
      mesh.position.copy(a).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      mesh.castShadow = true;
      return mesh;
    };

    const rearAxle = new THREE.Vector3(0, 0.36, 0.55);
    const frontAxle = new THREE.Vector3(0, 0.36, -0.62);
    const crankPos = new THREE.Vector3(0, 0.42, 0.08);
    const seatTop = new THREE.Vector3(0, 1.0, 0.42);
    const headTube = new THREE.Vector3(0, 0.95, -0.5);

    group.add(tube(crankPos, rearAxle));
    group.add(tube(rearAxle, seatTop));
    group.add(tube(seatTop, crankPos));
    group.add(tube(seatTop, headTube));
    group.add(tube(headTube, frontAxle));

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.3), darkMat);
    saddle.position.copy(seatTop).add(new THREE.Vector3(0, 0.08, 0.05));
    group.add(saddle);

    const fork = tube(headTube, new THREE.Vector3(0, 1.06, -0.55), 0.028);
    group.add(fork);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.6, 8), darkMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.08, -0.55);
    group.add(handlebar);

    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), darkMat);
    crank.rotation.z = Math.PI / 2;
    crank.position.copy(crankPos);
    group.add(crank);

    const wheels = [];
    for (const axle of [rearAxle, frontAxle]) {
      const wheel = makeWheel(0.34, 0.08);
      wheel.position.copy(axle);
      group.add(wheel);
      wheels.push(wheel);
    }

    return { group, wheels };
  }

  if (vehicleId === 'hoverboard') {
    const group = new THREE.Group();
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x1a0b2e, emissive: 0x7c4dff, emissiveIntensity: 0.9 });
    const neonMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2.0 });

    const platform = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 1.35), boardMat);
    platform.position.y = 0.16;
    platform.castShadow = true;
    group.add(platform);

    const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 1.39), neonMat);
    edgeGlow.position.y = 0.12;
    group.add(edgeGlow);

    const underGlow = new THREE.PointLight(0x00e5ff, 2.2, 3.2);
    underGlow.position.set(0, -0.05, 0);
    group.add(underGlow);

    const turbines = [];
    for (const z of [-0.5, 0.5]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 12), new THREE.MeshLambertMaterial({ color: 0x37474f }));
      pod.position.set(0, 0.08, z);
      group.add(pod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 16), neonMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, -0.01, z);
      group.add(ring);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.015, 0.06), neonMat);
      blade.position.set(0, -0.01, z);
      group.add(blade);
      turbines.push(blade);
    }

    return { group, wheels: [], turbines };
  }

  return null;
}