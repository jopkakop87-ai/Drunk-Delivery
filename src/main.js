import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createWorld } from './physics.js';
import { buildLevel, EndlessRoad, LEVELS, ROAD_LENGTH, ConfettiBurst } from './level.js';
import { Courier } from './character.js';
import { PizzaStack } from './pizza.js';
import { Obstacles } from './obstacles.js';
import { CityDecor } from './city.js';
import { EnergyPickups } from './energy.js';
import { Pigeons } from './pigeons.js';
import { Input } from './input.js';
import { FollowCamera } from './camera.js';
import { UI } from './ui.js';
import { GameAudio } from './audio.js';
import { Multiplayer } from './multiplayer.js';
import { i18n } from './i18n.js';

if (i18n.lang === 'en') {
  document.documentElement.lang = 'en';
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const { world, groundMat } = createWorld();
const input = new Input();
const audio = new GameAudio();
let courier, pizzaStack, obstacles, levelBuild, decor, energy, pigeons, cam;
let gameOver = false;
let startTime = performance.now();
let currentLevelIndex = 0;
let bananaCooldown = 0;
let stepPhase = 0;
let finishedFlag = false;
let endlessMode = false;
let endlessRoad = null;
let slowMoTime = 0;
let pendingLose = false;
let confetti = null;
const ENDLESS_BEST_KEY = 'drunkdelivery-endless-best';
const SHOVE_COOLDOWN = 1.5;
let shoveCooldown = 0;
let dashLeanTime = 0;

function loadBest() {
  const v = parseFloat(localStorage.getItem(ENDLESS_BEST_KEY));
  return Number.isFinite(v) ? v : 0;
}

function saveBest(meters) {
  if (meters > loadBest()) localStorage.setItem(ENDLESS_BEST_KEY, String(Math.floor(meters)));
}

const ui = new UI({
  onRestart: () => startLevel(currentLevelIndex),
  onNextLevel: () => startLevel((currentLevelIndex + 1) % LEVELS.length),
  onEndless: () => startEndless(),
  audio,
  cam: null,
});

const mpPanel = {
  createBtn: document.getElementById('btn-mp-create'),
  copyBtn: document.getElementById('btn-mp-copy'),
  joinRow: document.getElementById('mp-join-row'),
  codeRow: document.getElementById('mp-code-row'),
  codeInput: document.getElementById('mp-code-input'),
  joinBtn: document.getElementById('btn-mp-join'),
  status: document.getElementById('mp-status'),
};

function setMpStatus(text) {
  mpPanel.status.textContent = text;
  mpPanel.status.classList.toggle('hidden', !text);
}

const multiplayer = new Multiplayer({
  onPeerConnected: () => {
    mpPanel.createBtn.classList.add('hidden');
    mpPanel.joinRow.classList.add('hidden');
    mpPanel.codeRow.classList.add('hidden');
  },
  onStatus: (text) => {
    setMpStatus(text);
    if (multiplayer.connected) return;
    const inRoom = !!multiplayer.roomCode && multiplayer.role !== 'offline';
    mpPanel.createBtn.classList.toggle('hidden', inRoom);
    mpPanel.joinRow.classList.toggle('hidden', inRoom);
    mpPanel.codeRow.classList.toggle('hidden', !inRoom || !multiplayer.roomCode);
    if (mpPanel.copyBtn && multiplayer.roomCode) {
      mpPanel.copyBtn.textContent = `📋 ${multiplayer.roomCode}`;
    }
  },
  onError: (msg) => {
    setMpStatus(msg);
    setTimeout(() => {
      if (!multiplayer.connected && !multiplayer.roomCode) {
        setMpStatus('');
      }
    }, 3000);
  },
  onPeerLevelChange: (levelNumber) => {
    const idx = levelNumber - 1;
    if (idx >= 0 && idx < LEVELS.length && idx !== currentLevelIndex) {
      startLevel(idx);
    }
  },
  onShove: (dirX, dirZ) => {
    applyIncomingShove(dirX, dirZ);
  },
});

function audioShove() {
  audio.noise(0.18, { filterType: 'highpass', freq: 700, slideTo: 2400, volume: 0.18 });
  audio.tone(300, 0.25, { type: 'sine', slideTo: 90, volume: 0.2 });
}

function applyIncomingShove(dirX, dirZ) {
  if (!courier || gameOver) return;
  const len = Math.hypot(dirX, dirZ);
  if (len < 0.001) return;
  const nx = dirX / len;
  const nz = dirZ / len;

  courier.applyKnockback(nx * 8.0, 5.0, nz * 8.0);

  let droppedTopBox = false;
  for (let i = pizzaStack.boxes.length - 1; i >= 0; i--) {
    const box = pizzaStack.boxes[i];
    if (!box.alive) continue;
    pizzaStack.dropBox(box);
    droppedTopBox = true;
    break;
  }

  cam.shake(0.7, 0.4);
  audioShove();
}

mpPanel.createBtn.addEventListener('click', () => {
  const code = multiplayer.createRoom(scene);
  mpPanel.codeRow.classList.remove('hidden');
  mpPanel.copyBtn.textContent = `📋 ${code}`;
  mpPanel.joinRow.classList.add('hidden');
});

mpPanel.copyBtn.addEventListener('click', () => {
  const code = multiplayer.roomCode;
  if (!code) return;
  navigator.clipboard.writeText(code).then(
    () => { mpPanel.copyBtn.textContent = `✅ ${code}`; },
    () => {}
  );
});

mpPanel.joinBtn.addEventListener('click', () => {
  multiplayer.joinRoom(mpPanel.codeInput.value, scene);
});

mpPanel.codeInput.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') mpPanel.joinBtn.click();
});

function setup() {
  cam = new FollowCamera(camera, renderer.domElement);
  ui._cam = cam;
}

function startLevel(index) {
  clearLevel();
  endlessMode = false;
  ui.setEndlessMode(false);
  currentLevelIndex = index;
  const level = LEVELS[index];

  ui.setLevel(index + 1, level.name);
  ui.showNextLevelButton(index + 1 < LEVELS.length);
  ui.hideOverlays();

  levelBuild = buildLevel(scene, world, groundMat, level);
  finishStart(level, false);
}

function startEndless() {
  clearLevel();
  endlessMode = true;
  currentLevelIndex = 0;
  ui.setEndlessMode(true);
  ui.setLevel(1, 'Бесконечный режим');
  ui.showNextLevelButton(false);
  ui.hideOverlays();

  const theme = LEVELS[0];
  endlessRoad = new EndlessRoad(scene, world, groundMat, `endless-${Date.now()}`);
  finishStart(theme, true);
}

function finishStart(level, endless) {
  courier = new Courier(scene, world);
  const spawnX = multiplayer.role === 'guest' ? 1.5 : -1.5;
  courier.physicsBody.position.x = spawnX;
  multiplayer.setLocalCourier(courier);
  pizzaStack = new PizzaStack(scene, world, courier, (remaining) => {
    audio.pizzaThud();
    ui.setPizzas(remaining);
    if (remaining === 0 && !gameOver) {
      slowMoTime = 1.5;
      pendingLose = true;
    }
  });
  const worldSeed = multiplayer.roomCode || (endless ? 'endless' : `solo-${currentLevelIndex}`);
  obstacles = new Obstacles(scene, world, undefined, { ...level, endless }, worldSeed + `-obs`);
  decor = new CityDecor(scene, { ...level, roadLength: ROAD_LENGTH, fenceX: level.roadWidth / 2 + 4.5 });
  energy = new EnergyPickups(scene, ROAD_LENGTH, level.barrelSpeed, worldSeed + `-energy`);
  pigeons = new Pigeons(scene, ROAD_LENGTH, level);

  gameOver = false;
  startTime = performance.now();
  bananaCooldown = 0;
  finishedFlag = false;
  slowMoTime = 0;
  pendingLose = false;
  if (confetti) { confetti.dispose(); confetti = null; }
  ui.setPizzas(pizzaStack.remaining);
}

function clearLevel() {
  if (confetti) { confetti.dispose(); confetti = null; }
  slowMoTime = 0;
  pendingLose = false;
  if (!courier) return;
  pizzaStack.dispose();
  obstacles.dispose();
  decor.dispose();
  energy.dispose();
  pigeons.dispose();
  levelBuild.dispose();
  if (endlessRoad) { endlessRoad.dispose(); endlessRoad = null; }
  scene.remove(courier.group);
  world.removeBody(courier.physicsBody);
}

function endGame(won) {
  if (gameOver) return;
  gameOver = true;
  const winTime = (performance.now() - startTime) / 1000;
  if (endlessMode && !won) {
    const meters = Math.max(0, -courier.position.z);
    saveBest(meters);
    audio.loseSound();
    ui.showLose(meters);
    return;
  }
  if (won) {
    audio.winMelody();
    ui.showWin(winTime, pizzaStack.remaining);
  } else {
    audio.loseSound();
    ui.showLose();
  }
  finishedFlag = won;
}

function checkGrounded() {
  const p = courier.physicsBody.position;
  if (p.y <= 0.62) return true;
  const level = LEVELS[currentLevelIndex];
  if (!level.bridge && Math.abs(Math.abs(p.x) - (level.roadWidth / 2 + 2)) < 2) {
    return p.y <= 0.9;
  }
  return false;
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(clock.getDelta(), 1 / 30);

  if (slowMoTime > 0) {
    slowMoTime -= rawDt;
    if (slowMoTime <= 0 && pendingLose) {
      pendingLose = false;
      endGame(false);
    }
  }
  const dt = rawDt * (slowMoTime > 0 ? 0.3 : 1);
  const time = clock.elapsedTime;

  if (!gameOver) {
    courier.setGrounded(checkGrounded());
    if (input.consumeJump()) {
      courier.jump();
      audio.step();
    }

    shoveCooldown -= rawDt;
    if (dashLeanTime > 0) dashLeanTime = Math.max(0, dashLeanTime - dt);

    if (input.consumeShove() && !gameOver && shoveCooldown <= 0) {
      shoveCooldown = SHOVE_COOLDOWN;
      const yaw = cam.yaw;
      const dirX = -Math.sin(yaw);
      const dirZ = -Math.cos(yaw);

      courier.kick(dirX * 1.5, 0.3, dirZ * 1.5);
      dashLeanTime = 0.35;

      audio.noise(0.22, { filterType: 'highpass', freq: 600, slideTo: 2000, volume: 0.16 });
      audio.tone(420, 0.18, { type: 'sine', slideTo: 160, volume: 0.15 });

      console.log('SHOVE pressed', multiplayer.remotes);
      const p = courier.physicsBody.position;
      for (const remote of multiplayer.remotes.values()) {
        if (!remote.group || !remote.group.visible) continue;
        const rp = remote.group.position;
        console.log('SHOVE remote coords:', { group: rp, target: remote.targetPosition });
        const dx = rp.x - p.x;
        const dz = rp.z - p.z;
        const distSq = dx * dx + dz * dz;
        if (distSq <= 4.0 * 4.0) {
          console.log('[shove] отправлен:', dirX.toFixed(2), dirZ.toFixed(2), 'дистанция до друга:', Math.sqrt(distSq).toFixed(2));
          multiplayer.sendShove(dirX, dirZ);
          break;
        }
      }
    }

    courier.update(dt, input, cam.yaw);

    world.step(1 / 60, dt, 3);

    bananaCooldown -= dt;
    if (bananaCooldown <= 0 && courier.grounded && obstacles.checkBanana(courier.position)) {
      const a = Math.random() * Math.PI * 2;
      courier.kick(Math.cos(a), 1.4, Math.sin(a));
      bananaCooldown = 1;
      cam.shake(0.3, 0.25);
      audio.bananaSlide();
    }

    if (energy.check(courier.physicsBody.position)) {
      courier.activateEnergy(5);
      audio.energyPickup();
      ui.flashBuff('⚡ ЭНЕРГЕТИКА! x2 шатание, 5 секунд');
    }

    for (const box of pigeons.checkHits(pizzaStack.boxes)) {
      if (!box.alive) continue;
      pigeons.knockBox(box);
      pizzaStack.dropBox(box);
      cam.shake(0.3, 0.25);
      audio.pigeonFlap();
    }

    const speed = Math.hypot(courier.physicsBody.velocity.x, courier.physicsBody.velocity.z);
    if (courier.grounded && speed > 1) {
      stepPhase += dt * speed;
      if (stepPhase > 2.2) {
        stepPhase = 0;
        audio.step();
      }
    }

    pizzaStack.update();
    obstacles.update(dt);
    if (endlessMode) {
      endlessRoad.ensureAhead(courier.position.z);
      obstacles.ensureAhead(courier.position.z, endlessRoad);
    }
    decor.update(dt, courier.physicsBody.position);
    energy.update(dt);
    pigeons.update(dt, courier.physicsBody.position);

    const level = LEVELS[currentLevelIndex];
    if (endlessMode) {
      const meters = Math.max(0, -courier.position.z);
      ui.setDistance(meters, Math.max(loadBest(), 0));
    } else if (!level.bridge && courier.position.y < -6) {
      endGame(false);
    } else if (courier.position.z < -ROAD_LENGTH) {
      confetti = new ConfettiBurst(scene, new THREE.Vector3(courier.position.x, 2.5, -ROAD_LENGTH), 50 + Math.floor(Math.random() * 31));
      endGame(true);
    }
  }

  courier.syncMesh(time);
  if (dashLeanTime > 0) {
    const k = dashLeanTime / 0.35;
    courier.bodyMesh.rotation.x += (-0.28 * k - courier.bodyMesh.rotation.x) * Math.min(1, dt * 14);
  } else {
    courier.bodyMesh.rotation.x *= (1 - Math.min(1, dt * 6));
  }
  const p = courier.physicsBody.position;

  if (confetti) {
    confetti.update(dt);
    if (!confetti.pieces.length) { confetti.dispose(); confetti = null; }
  }

  multiplayer.setLocalState({
    x: p.x,
    y: p.y,
    z: p.z,
    rotY: courier.facingYaw || 0,
    pizzas: pizzaStack ? pizzaStack.remaining : 4,
    level: currentLevelIndex + 1,
    finished: gameOver && finishedFlag,
  });
  multiplayer.update(dt, scene);

  cam.update(new THREE.Vector3(p.x, p.y + (courier.energyTime > 0 ? Math.sin(time * 12) * 0.05 : 0), p.z), dt);

  if (!gameOver && !endlessMode) ui.setTimer((performance.now() - startTime) / 1000);

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

setup();
startLevel(0);
animate();

if (i18n.lang === 'en') {
  i18n.applyAll(document.body);
}