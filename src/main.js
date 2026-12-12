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
import { applySkinToModel, markLevelCleared, loadSelectedSkinId, saveProgressToDesktop, getLevelsCleared, getSkinById } from './skins.js';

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
let trampolineCooldown = 0;
let manholeCooldown = 0;
let dogCooldown = 0;
let wasAirborne = false;
let stepPhase = 0;
let finishedFlag = false;
let finishTimeSec = 0;
let endlessMode = false;
let endlessRoad = null;
let slowMoTime = 0;
let pendingLose = false;
let confetti = null;
const ENDLESS_BEST_KEY = 'drunkdelivery-endless-best';
const SHOVE_COOLDOWN = 1.5;
let shoveCooldown = 0;
let dashLeanTime = 0;
let endlessBest = loadBest();

function loadBest() {
  const v = parseFloat(localStorage.getItem(ENDLESS_BEST_KEY));
  return Number.isFinite(v) ? v : 0;
}

function saveBest(meters) {
  const floored = Math.floor(meters);
  if (floored > loadBest()) {
    localStorage.setItem(ENDLESS_BEST_KEY, String(floored));
    endlessBest = Math.max(endlessBest, floored);
    saveProgressToDesktop({ endlessBest: floored });
  }
}

function commitBestIfAhead(meters) {
  const floored = Math.floor(meters);
  if (floored <= endlessBest) return;
  endlessBest = floored;
  localStorage.setItem(ENDLESS_BEST_KEY, String(floored));
  saveProgressToDesktop({ endlessBest: floored });
}

async function loadProgressFromDesktop() {
  try {
    const data = await window.pywebview?.api?.load_settings?.();
    if (!data || typeof data !== 'object') return;

    let all;
    try { all = JSON.parse(localStorage.getItem('drunkdelivery-settings')) || {}; } catch (e) { all = {}; }
    Object.assign(all, data);

    const best = parseFloat(data.endlessBest);
    if (Number.isFinite(best) && best > 0) {
      endlessBest = Math.max(endlessBest, Math.floor(best));
      localStorage.setItem(ENDLESS_BEST_KEY, String(endlessBest));
      all.endlessBest = endlessBest;
      ui.setDistance(0, endlessBest);
    }

    const maxLevel = parseInt(data.maxLevel, 10);
    if (Number.isFinite(maxLevel) && maxLevel > 0) {
      localStorage.setItem('drunkdelivery-levels-cleared', String(Math.max(getLevelsCleared(), maxLevel)));
      all.maxLevel = maxLevel;
    }

    const skinId = data.selectedSkin;
    if (skinId && getSkinById(skinId)) {
      localStorage.setItem('drunkdelivery-skin', skinId);
      all.selectedSkin = skinId;
      if (courier) applySkinToModel(courier, skinId);
    }

    if (typeof data.nickname === 'string' && data.nickname.trim()) {
      ui.setNickname(data.nickname);
      localStorage.setItem('drunkdelivery-nickname', ui.getNickname());
      multiplayer.setNickname(ui.getNickname());
    }

    localStorage.setItem('drunkdelivery-settings', JSON.stringify(all));
  } catch (e) {}
}

if (window.pywebview?.api) {
  loadProgressFromDesktop();
} else {
  window.addEventListener('pywebviewready', () => loadProgressFromDesktop());
}

const ui = new UI({
  onRestart: () => startLevel(currentLevelIndex),
  onNextLevel: () => startLevel((currentLevelIndex + 1) % LEVELS.length),
  onEndless: () => startEndless(),
  onSkinSelect: (skinId) => {
    if (courier) applySkinToModel(courier, skinId);
  },
  onNicknameChange: (nick) => {
    multiplayer.setNickname(nick);
  },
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

multiplayer.setNickname(ui.getNickname());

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
  applySkinToModel(courier, loadSelectedSkinId());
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
  const specials = endless || currentLevelIndex >= 1;
  obstacles = new Obstacles(scene, world, undefined, { ...level, endless, specials }, worldSeed + `-obs`);
  decor = new CityDecor(scene, { ...level, roadLength: ROAD_LENGTH, fenceX: level.roadWidth / 2 + 4.5 });
  energy = new EnergyPickups(scene, ROAD_LENGTH, level.barrelSpeed, worldSeed + `-energy`);
  pigeons = new Pigeons(scene, ROAD_LENGTH, level);

  gameOver = false;
  audio.setGameOverScreen(false);
  startTime = performance.now();
  bananaCooldown = 0;
  trampolineCooldown = 0;
  manholeCooldown = 0;
  dogCooldown = 0;
  wasAirborne = false;
  finishedFlag = false;
  finishTimeSec = 0;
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
  audio.setGameOverScreen(true);
  const winTime = (performance.now() - startTime) / 1000;
  if (endlessMode && !won) {
    const meters = Math.max(0, -courier.position.z);
    saveBest(meters);
    audio.loseSound();
    ui.showLose(meters);
    return;
  }
  if (won) {
    markLevelCleared(currentLevelIndex);
    audio.winMelody();
    let peer = null;
    if (multiplayer.connected) peer = multiplayer.getPeerSummary();
    ui.showWin(winTime, pizzaStack.remaining, peer);
  } else {
    audio.loseSound();
    ui.showLose();
  }
  finishedFlag = won;
  finishTimeSec = won ? winTime : 0;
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

    trampolineCooldown -= dt;
    if (trampolineCooldown <= 0 && obstacles.checkTrampoline(courier.position)) {
      courier.physicsBody.velocity.y = 14;
      courier.setGrounded(false);
      wasAirborne = true;
      trampolineCooldown = 1.2;
      audio.tone(320, 0.35, { type: 'sine', slideTo: 900, volume: 0.25 });
      audio.tone(640, 0.25, { type: 'triangle', slideTo: 1400, volume: 0.15 });
      ui.flashBuff('🤸 ПРЫЖОК!');
    }

    manholeCooldown -= dt;
    if (manholeCooldown <= 0 && courier.grounded && obstacles.checkManhole(courier.position)) {
      manholeCooldown = 2;
      courier.physicsBody.velocity.y = -6;
      courier.applyKnockback(0, 0, 0, 0.5);
      cam.shake(1.0, 0.6);
      audio.noise(0.3, { filterType: 'lowpass', freq: 400, slideTo: 90, volume: 0.3 });
      for (let i = pizzaStack.boxes.length - 1; i >= 0; i--) {
        const box = pizzaStack.boxes[i];
        if (!box.alive) continue;
        pizzaStack.dropBox(box);
        break;
      }
      ui.flashBuff('🕳️ Люк! Коробка потеряна');
    }

    dogCooldown -= dt;
    const hitDog = obstacles.checkDogHit(courier.position);
    if (hitDog && courier.grounded) {
      const side = courier.physicsBody.position.x >= hitDog.x ? 1 : -1;
      if (dogCooldown <= 0) {
        dogCooldown = 1.2;
        courier.applyKnockback(side * 9, 4, 3, 0.5);
        cam.shake(0.8, 0.5);
        audio.noise(0.15, { filterType: 'highpass', freq: 900, slideTo: 300, volume: 0.2 });
        audio.tone(500, 0.14, { type: 'square', slideTo: 750, volume: 0.12 });
      } else if (obstacles.barkDog(hitDog)) {
        audio.noise(0.12, { filterType: 'highpass', freq: 800, slideTo: 350, volume: 0.16 });
        audio.tone(440, 0.12, { type: 'square', slideTo: 660, volume: 0.1 });
      }
    }

    if (wasAirborne && courier.grounded) {
      wasAirborne = false;
      cam.shake(0.25, 0.2);
      audio.pizzaThud();
      for (const box of pizzaStack.boxes) {
        if (!box.alive || !box.body.mass) continue;
        box.body.applyImpulse(new CANNON.Vec3(0, box.body.mass * 1.6, 0), box.body.position);
      }
    }

    if (energy.check(courier.physicsBody.position)) {
      courier.activateEnergy(5);
      audio.energyPickup();
      audio.boostMusic(6);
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
    obstacles.setPlayerPos(courier.physicsBody.position);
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
      commitBestIfAhead(meters);
      ui.setDistance(meters, endlessBest);
    } else if (!level.bridge && courier.position.y < -6) {
      endGame(false);
    } else if (courier.position.z < -ROAD_LENGTH) {
      confetti = new ConfettiBurst(scene, new THREE.Vector3(courier.position.x, 2.5, -ROAD_LENGTH), 50 + Math.floor(Math.random() * 31));
      endGame(true);
    } else if (!level.bridge && -courier.position.z > ROAD_LENGTH - 60) {
      audio.boostMusic(0.5);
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
    finishTime: finishTimeSec,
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