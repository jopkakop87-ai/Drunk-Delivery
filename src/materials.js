import * as THREE from 'three';

export function createAsphaltMaterial(colorHex, isWet = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#' + new THREE.Color(colorHex).getHexString();
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 0.3 + Math.random() * 1.8;
    const shade = isWet ? -40 : -25;
    ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.5)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 12; i++) {
    const x1 = Math.random() * 512;
    const y1 = Math.random() * 512;
    const x2 = x1 + (Math.random() - 0.5) * 80;
    const y2 = y1 + (Math.random() - 0.5) * 80;
    ctx.strokeStyle = isWet ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 0.5 + Math.random() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d');
  
  for (let x = 0; x < 512; x += 4) {
    for (let y = 0; y < 512; y += 4) {
      const noise = Math.random();
      const roughness = isWet ? noise * 60 + 30 : noise * 80 + 140;
      rctx.fillStyle = `rgb(${roughness},${roughness},${roughness})`;
      rctx.fillRect(x, y, 4, 4);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 24);
  roughnessMap.repeat.set(8, 24);

  const material = new THREE.MeshStandardMaterial({
    color: colorHex,
    map,
    roughnessMap,
    metalness: isWet ? 0.3 : 0.15,
    roughness: isWet ? 0.4 : 0.85,
  });

  return material;
}

export function createSurfaceMaterial(colorHex, roughness = 0.7, metalness = 0.1) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#' + new THREE.Color(colorHex).getHexString();
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.3 + Math.random() * 1.2;
    ctx.fillStyle = `rgba(0, 0, 0, 0.15)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);

  return new THREE.MeshStandardMaterial({
    color: colorHex,
    map,
    roughness,
    metalness,
  });
}