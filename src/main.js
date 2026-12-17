import './style.css';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createWorld } from './physics.js';
import { buildLevel, EndlessRoad, LEVELS, ROAD_LENGTH, ConfettiBurst } from './level.js';
import { Courier } from './character.js';
import { PizzaStack, WatermelonStack, AquariumStack, FireworkStack } from './pizza.js';
import { Obstacles } from './obstacles.js';
import { CityDecor } from './city.js';
import { EnergyPickups } from './energy.js';
import { CoinPickups, getCoins, addCoins, syncCoinsFromStorage } from './coins.js';
import { PowerupManager } from './powerups.js';
import { Pigeons } from './pigeons.js';
import { WeatherSystem } from './weather.js';
import { Input } from './input.js';
import { FollowCamera } from './camera.js';
import { UI } from './ui.js';
import { GameAudio } from './audio.js';
import { Multiplayer } from './multiplayer.js';
import { HotPotatoMode } from './hotpotato.js';
import { CoopExtras } from './coop_extras.js';
import { i18n } from './i18n.js';
import { MainMenu } from './menu.js';
import { openLevelSelect, saveLevelStars } from './level_select.js';
import { applySkinToModel, markLevelCleared, loadSelectedSkinId, saveProgressToDesktop, getLevelsCleared, getSkinById, loadSelectedTrailId, getTrailById, loadSelectedOutfitId, loadOwnedOutfitIds } from './skins.js';
import { getShopBonuses, syncShopFromDesktop, openShopModal, loadEquippedVehicleId, hasPerk } from './shop.js';
import { getVehicleById } from './vehicles.js';
import { setVehicleOnModel, updateVehicleRig, applyVehiclePose } from './player.js';
import { unlockAchievement, loadAchievementsFromDesktop, openAchievementsModal } from './achievements.js';
import { CyberBoss } from './cyber_boss.js';
import { InterceptorDrone } from './interceptor_drone.js';
import { RampParkMode } from './ramp_park.js';
import { SecretManager } from './secrets.js';
import { getProfile, setPlayerNickname, ensurePlayerNickname, renderProfileBadge } from './profile.js';
import { submitPlayerScore } from './leaderboard.js';
import { updateQuestProgress, renderDailyQuestCard, getDailyQuestState, setDailyQuestState, registerDailyQuestSaver } from './dailyQuest.js';
import { initAdminPanel } from './admin.js';

function getTotalStarsCount() {
  try {
    const stars = JSON.parse(localStorage.getItem('drunkdelivery-stars')) || {};
    return Object.values(stars).reduce((sum, v) => sum + (parseInt(v, 10) || 0), 0);
  } catch (e) { return 0; }
}

registerDailyQuestSaver(() => {
  saveProgressToDesktop({ dailyQuest: getDailyQuestState() });
});

function saveProgressPatch(patch = {}) {
  const profile = getProfile();
  saveProgressToDesktop(Object.assign({}, patch, { playerId: profile.playerId, nickname: profile.nickname }));
}

if (i18n.lang === 'en') {
  document.documentElement.lang = 'en';
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.5, 600);
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
let shadowNeedsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.55);
scene.add(hemiLight);

function applyLevelAmbient(level) {
  const nightLevel = level && (level.night || level.cyber || level.neonNight);
  if (!endlessMode && nightLevel) {
    hemiLight.color.set(0x6366f1);
    hemiLight.groundColor.set(0x0a0e1a);
    hemiLight.intensity = 0.35;
  } else {
    hemiLight.color.set(0xdbeafe);
    hemiLight.groundColor.set(0x3f6212);
    hemiLight.intensity = 0.55;
  }
}

const trailParticles = [];
let lastTrailSpawn = 0;
const TRAIL_SPAWN_INTERVAL = 0.05;

const sharedSphereGeo = new THREE.SphereGeometry(0.18, 6, 6);

function spawnTrailParticle(trailId) {
  if (!courier || !courier.physicsBody) return;
  const p = courier.physicsBody.position;
  const v = courier.physicsBody.velocity;

  if (Math.hypot(v.x, v.z) < 1.0 || p.y >= 1.5) return;

  const trail = getTrailById(trailId);
  if (!trail || trail.id === 'none') return;

  let color = 0xffffff;
  let opacity = 0.6;

  if (trail.id === 'dust') {
    color = trail.color;
    opacity = 0.4;
  } else if (trail.id === 'fire') {
    color = Math.random() > 0.5 ? trail.colorStart : trail.colorEnd;
    opacity = 0.7;
  } else if (trail.id === 'rainbow') {
    const colorsArr = trail.colors || [0xffffff];
    color = colorsArr[Math.floor(Math.random() * colorsArr.length)];
    opacity = 0.8;
  }

  const material = new THREE.MeshBasicMaterial({ 
    color, 
    transparent: true, 
    opacity 
  });
  const mesh = new THREE.Mesh(sharedSphereGeo, material);
  
  const moveLen = Math.hypot(v.x, v.z) || 1;
  const behindX = -v.x / moveLen * 0.3;
  const behindZ = -v.z / moveLen * 0.3;
  mesh.position.set(
    p.x + behindX + (Math.random() - 0.5) * 0.2,
    p.y + 0.25,
    p.z + behindZ + (Math.random() - 0.5) * 0.2
  );

  scene.add(mesh);

  trailParticles.push({
    mesh,
    birthTime: performance.now(),
    lifetime: 500,
    velocityY: trail.id === 'fire' ? -0.5 : 0,
    fadeSpeed: opacity / 500,
  });
}

function updateTrailParticles() {
  const now = performance.now();
  
  for (let i = trailParticles.length - 1; i >= 0; i--) {
    const particle = trailParticles[i];
    const age = now - particle.birthTime;
    
    if (age > particle.lifetime) {
      scene.remove(particle.mesh);
      particle.mesh.material.dispose();
      trailParticles.splice(i, 1);
      continue;
    }

    const progress = age / particle.lifetime;
    particle.mesh.position.y += particle.velocityY * (1 / 60);
    
    if (particle.mesh.material.opacity > 0) {
      particle.mesh.material.opacity *= 0.95;
    }
  }
}

const { world, groundMat } = createWorld();
const input = new Input();
const audio = new GameAudio();
let courier, pizzaStack, obstacles, levelBuild, decor, energy, coinsPickups, pigeons, cam;
let powerups = null;
let secrets = null;
let cyberBoss = null;
let interceptorDrone = null;
let droneFireHandled = false;
let droneSpawnedInEndless = false;
const DRONE_LEVEL_NUMBERS = [15, 20];
const ENDLESS_DRONE_METERS = 150;
let weather = null;
let gameOver = false;
let startTime = performance.now();
let currentLevelIndex = 0;
let bananaCooldown = 0;
let trampolineCooldown = 0;
let manholeCooldown = 0;
let dogCooldown = 0;
let tumbleweedCooldown = 0;
let pitCooldown = 0;
let iceBarrierCooldown = 0;
let snowRampCooldown = 0;
let boostPadTime = 0;
let laserCooldown = 0;
let neonBoostTime = 0;
let skateTime = 0;
let magnetTime = 0;
let rescueDroneReady = false;
let perkCache = { coinMagnet: false, pizzaGlue: false, rescueDrone: false };

function refreshPerkCache() {
  perkCache.coinMagnet = hasPerk('coinMagnet');
  perkCache.pizzaGlue = hasPerk('pizzaGlue');
  perkCache.rescueDrone = hasPerk('rescueDrone');
}

function applyPizzaGlueDamping(dt) {
  if (!perkCache.pizzaGlue || !pizzaStack) return;
  const damp = Math.max(0, 1 - dt * (0.82 + (1 - 0.82) * 0.35));
  for (const box of pizzaStack.boxes) {
    if (!box.alive || !box.body || !box.body.mass) continue;
    box.body.velocity.x *= damp;
    box.body.velocity.z *= damp;
    box.body.angularVelocity.scale(damp, box.body.angularVelocity);
  }
}

function tryRescueDrone() {
  if (!perkCache.rescueDrone || !rescueDroneReady || gameOver) return false;
  rescueDroneReady = false;
  const body = courier.physicsBody;
  const progressZ = Math.max(-ROAD_LENGTH, Math.min(0, body.position.z));
  body.position.set(0, Math.max(body.position.y, 1.5), progressZ);
  body.velocity.set(0, 2, -2);
  slowMoTime = 0;
  pendingLose = false;
  cam.shake(0.4, 0.3);
  audio.tone(392, 0.3, { type: 'triangle', slideTo: 784, volume: 0.18 });
  ui.flashBuff(i18n.translate('🚁 Спасательный дрон спас доставку!'));
  return true;
}

function updateCoinMagnet(dt) {
  if (!perkCache.coinMagnet || !coinsPickups) return;
  const cp = courier.physicsBody.position;
  for (const item of coinsPickups.items) {
    if (item.taken) continue;
    const pos = item.mesh.position;
    const dx = cp.x - pos.x;
    const dz = cp.z - pos.z;
    const dy = Math.abs(cp.y + 0.6 - pos.y);
    const distSq = dx * dx + dz * dz;
    if (distSq > 4.5 * 4.5 || dy > 3) continue;
    const dist = Math.sqrt(distSq) || 0.001;
    const pullSpeed = Math.min(8, 2 + (4.5 - dist) * 2);
    pos.x += (dx / dist) * pullSpeed * dt;
    pos.z += (dz / dist) * pullSpeed * dt;
    pos.y += ((cp.y + 0.6) - pos.y) * Math.min(1, dt * 4);
    item.baseY = pos.y;
  }
}
let skateMesh = null;
let skateHidesVehicleRig = false;

function restoreHiddenVehicleRig() {
  if (skateHidesVehicleRig && courier?.vehicleRig) courier.vehicleRig.group.visible = true;
  skateHidesVehicleRig = false;
}

function activateSkateBoost() {
  const bonuses2 = getShopBonuses();
  skateTime = 6 * bonuses2.buffDurationBonus;
  audio.tone(440, 0.2, { type: 'square', slideTo: 880, volume: 0.18 });
  const equippedId = loadEquippedVehicleId();
  if (equippedId && equippedId !== 'none' && courier?.vehicleRig) {
    skateHidesVehicleRig = true;
    courier.vehicleRig.group.visible = false;
    addCoins(15);
    ui.flashBuff(i18n.translate('🛹 СКЕЙТ-ТУРБО! +15 монет, x1.5 скорость'));
  } else {
    skateHidesVehicleRig = false;
    ui.flashBuff('🛹 СКЕЙТБОРД! x1.5 скорость, 6 секунд');
  }
}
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

// Hot Potato state
let hotPotatoActive = false;
let hotPotatoBombHolder = null; // 'local' or 'remote'
let hotPotatoTimer = 15.0;
let bombMesh = null;
let hotPotato = null;

// Coop extras state
let coopExtras = null;

// Ramp Park mode state
let rampPark = null;
let stuntScore = 0;
let levelCoinsEarned = 0;
const EMOTES = ['Помоги! 🆘', 'Гонка! 🏁', 'Осторожно! ⚠️', 'Ха-ха! 😂'];

function toggleRope() {
  if (!coopExtras) return;
  coopExtras.tetherActive = !coopExtras.tetherActive;
  multiplayer.sendTether(coopExtras.tetherActive);
  if (coopExtras.tetherActive) unlockAchievement('coop_rope');
}

window.addEventListener('keydown', (e) => {
  if (!multiplayer.peerPresent || gameOver) return;
  
  const keyNum = parseInt(e.key, 10);
  if (keyNum >= 1 && keyNum <= 4) {
    e.preventDefault();
    const emoteText = EMOTES[keyNum - 1];
    if (!emoteText) return;
    
    audio.tone(660 + (keyNum * 50), 0.2, { type: 'sine', slideTo: 880, volume: 0.12 });
    
    if (coopExtras && courier) {
      coopExtras.showEmote(courier.bodyMesh, emoteText);
    }
    
    multiplayer.sendEmote(emoteText);
  }
});

function startHotPotato(holder) {
  if (!holder || !courier) return;
  
  if (!hotPotato) {
    hotPotato = new HotPotatoMode(scene, audio);
  }
  
  const playerMesh = courier.bodyMesh;
  hotPotato.attachTo(playerMesh);
  
  for (const box of pizzaStack.boxes) {
    if (box.alive && box.mesh) {
      box.mesh.visible = false;
    }
  }
  
  for (const remote of multiplayer.remotes.values()) {
    if (remote.group && remote.nameSprite) {
      remote.model.bodyMesh.add(remote.nameSprite);
    }
  }
  
  hotPotato.start(holder);
  ui.showHotPotatoButton(false);
}

function loadBest() {
  const v = parseFloat(localStorage.getItem(ENDLESS_BEST_KEY));
  return Number.isFinite(v) ? v : 0;
}

function saveBest(meters) {
  const floored = Math.floor(meters);
  if (floored > loadBest()) {
    localStorage.setItem(ENDLESS_BEST_KEY, String(floored));
    endlessBest = Math.max(endlessBest, floored);
    saveProgressPatch({ endlessBest: floored });
    submitPlayerScore({ endlessBest: floored, totalStars: getTotalStarsCount() });
  }
}

function commitBestIfAhead(meters) {
  const floored = Math.floor(meters);
  if (floored <= endlessBest) return;
  endlessBest = floored;
  localStorage.setItem(ENDLESS_BEST_KEY, String(floored));
  saveProgressPatch({ endlessBest: floored });
  submitPlayerScore({ endlessBest: floored, totalStars: getTotalStarsCount() });
}

async function loadProgressFromDesktop() {
  try {
    const data = await window.pywebview?.api?.load_settings?.();

    if (data && typeof data === 'object') {
      if (typeof data.playerId === 'string' && data.playerId) {
        try {
          const profile = getProfile();
          profile.playerId = data.playerId;
          localStorage.setItem('drunkdelivery-profile', JSON.stringify(profile));
        } catch (e) {}
      }
    }

    if (!data || typeof data !== 'object') return;

    let all;
    try { all = JSON.parse(localStorage.getItem('drunkdelivery-settings')) || {}; } catch (e) { all = {}; }
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) all[key] = value;
    }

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
      all.maxLevel = Math.max(all.maxLevel ?? 0, maxLevel);
    }

    const skinId = data.selectedSkin;
    if (skinId && getSkinById(skinId)) {
      localStorage.setItem('drunkdelivery-skin', skinId);
      all.selectedSkin = skinId;
      if (courier) applySkinToModel(courier, skinId);
    }

    if (typeof data.nickname === 'string' && data.nickname.trim()) {
      setPlayerNickname(data.nickname);
      ui.setNickname(data.nickname);
      localStorage.setItem('drunkdelivery-nickname', ui.getNickname());
      multiplayer.setNickname(ui.getNickname());
    }

    renderProfileBadge();
    if (!getProfile().nickname) ensurePlayerNickname();

    const coins = parseInt(data.coins, 10);
    if (Number.isFinite(coins) && coins >= 0) {
      const mergedCoins = Math.max(getCoins(), coins);
      localStorage.setItem('drunkdelivery-coins', String(mergedCoins));
      all.coins = mergedCoins;
      ui.setCoins(getCoins());
    }

    if (data.stars && typeof data.stars === 'object') {
      let localStars = {};
      try { localStars = JSON.parse(localStorage.getItem('drunkdelivery-stars')) || {}; } catch (e) {}
      for (const [lvl, val] of Object.entries(data.stars)) {
        const v = parseInt(val, 10);
        if (!Number.isFinite(v)) continue;
        localStars[lvl] = Math.max(parseInt(localStars[lvl], 10) || 0, v);
      }
      localStorage.setItem('drunkdelivery-stars', JSON.stringify(localStars));
      all.stars = localStars;
    }

    const totalStarsOnLoad = getTotalStarsCount();
    if (endlessBest > 0 || totalStarsOnLoad > 0) {
      submitPlayerScore({ endlessBest, totalStars: totalStarsOnLoad });
    }

    syncCoinsFromStorage();

    const wheelState = data.wheelState;
    if (wheelState && typeof wheelState === 'object') {
      const todayKey = new Date().toDateString();
      let count = parseInt(wheelState.count, 10);
      if (!Number.isFinite(count) || count < 0) count = 0;
      if (count > 3) count = 3;
      const restored = { date: typeof wheelState.date === 'string' ? wheelState.date : todayKey, count };
      let localWheel = null;
      try { localWheel = JSON.parse(localStorage.getItem('drunkdelivery-wheel-state')); } catch (e) {}
      if (localWheel && typeof localWheel === 'object') {
        const localCount = parseInt(localWheel.count, 10);
        const keepLocal = Number.isFinite(localCount) && localCount > count;
        if (keepLocal) restored.count = Math.min(3, localCount);
      }
      localStorage.setItem('drunkdelivery-wheel-state', JSON.stringify(restored));
      all.wheelState = restored;
    }

    if (Array.isArray(data.achievements)) {
      loadAchievementsFromDesktop(data.achievements);
    }

    if (data.dailyQuest && typeof data.dailyQuest === 'object') {
      setDailyQuestState(data.dailyQuest);
    }

    if (Array.isArray(data.secrets) && data.secrets.length > 0) {
      const valid = data.secrets.filter((i) => Number.isInteger(i) && i >= 0 && i <= 11);
      if (valid.length > 0) {
        let localSecrets = [];
        try { localSecrets = JSON.parse(localStorage.getItem('drunkdelivery-secrets')); } catch (e) {}
        if (!Array.isArray(localSecrets)) localSecrets = [];
        const merged = Array.from(new Set([...localSecrets, ...valid]));
        localStorage.setItem('drunkdelivery-secrets', JSON.stringify(merged));
      }
    }

    syncShopFromDesktop(data);

    if (data.outfits && typeof data.outfits === 'object') {
      const owned = Array.isArray(data.outfits.owned) ? data.outfits.owned : ['standard'];
      const equipped = data.equippedOutfit || data.selectedOutfit || data.outfits.equipped;
      localStorage.setItem('drunkdelivery-outfit', JSON.stringify({ owned, equipped }));
      if (equipped && equipped !== 'standard') {
        localStorage.setItem('drunkdelivery-outfit-selected', equipped);
      }
    }

    if (Array.isArray(data.hats)) {
      const shopRaw = JSON.parse(localStorage.getItem('drunkdelivery-shop') || '{}');
      shopRaw.ownedHats = data.hats;
      localStorage.setItem('drunkdelivery-shop', JSON.stringify(shopRaw));
    }
    if (typeof data.equippedHat === 'string') {
      const shopRaw = JSON.parse(localStorage.getItem('drunkdelivery-shop') || '{}');
      shopRaw.equippedHat = data.equippedHat;
      localStorage.setItem('drunkdelivery-shop', JSON.stringify(shopRaw));
    }

    if (courier) {
      courier.setHat(getShopBonuses().equippedHat);
      const outfitId = loadSelectedOutfitId();
      applySkinToModel(courier, loadSelectedSkinId());
      if (courier.applyOutfit) courier.applyOutfit(outfitId, getShopBonuses().equippedHat);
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
    if (courier) {
      courier.applyOutfit('standard');
      applySkinToModel(courier, skinId);
    }
  },
  onNicknameChange: (nick) => {
    multiplayer.setNickname(nick);
  },
  audio,
  cam: null,
  onHotPotatoStart: () => {
    const holder = multiplayer.sendHotPotatoStart();
    if (holder) startHotPotato(holder);
  },
  onMainMenu: () => openMainMenu(),
  onRopeToggle: toggleRope,
});

const multiplayer = new Multiplayer({
  onPeerConnected: () => {
    ui.showHotPotatoButton(true);
    if (!coopExtras) coopExtras = new CoopExtras(scene);
    ui.showRopeButton(true, coopExtras.tetherActive);
  },
  onStatus: (text) => {
    if (!text) return;
    ui.flashBuff(i18n.translate(text));
  },
  onPeerLeft: () => {
    ui.showHotPotatoButton(false);
    ui.showRopeButton(false, false);
    if (coopExtras) coopExtras.tetherActive = false;
  },
  onCreatedOrJoined: () => {
    showGameUi();
    startLevel(0);
  },
  onError: (msg) => {
    ui.flashBuff(i18n.translate(msg));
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
  onHotPotatoStart: (holder) => {
    if (holder) startHotPotato(holder);
    else if (hotPotato) hotPotato.stop?.();
  },
  onHotPotatoTransfer: (newHolder) => {
    if (hotPotato && hotPotato.active) {
      hotPotato.transfer(newHolder);
    }
  },
  onEmote: (text) => {
    audio.tone(880, 0.15, { type: 'sine', volume: 0.1 });
    ui.flashBuff(i18n.translate(text));
    
    let remoteMesh = null;
    for (const remote of multiplayer.remotes.values()) {
      if (remote.group && remote.model) {
        remoteMesh = remote.model.bodyMesh;
        break;
      }
    }
    if (coopExtras && remoteMesh) {
      coopExtras.showEmote(remoteMesh, text);
    }
  },
  onTether: (active) => {
    if (coopExtras) coopExtras.tetherActive = active;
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

const mainMenu = new MainMenu({
  audio,
  onStartSingleplayer: () => { openLevelSelect({ levels: LEVELS, onSelectLevel: (idx) => { showGameUi(); startLevel(idx); }, onBack: () => mainMenu.open() }); },
  onStartEndless: () => { multiplayer.disconnect?.(); showGameUi(); startEndless(); },
  onRampPark: () => startRampPark(),
  onMultiplayer: () => {
    ui.openMultiplayerLobby({
      multiplayer,
      onCreateRoom: () => {
        if (multiplayer.role !== 'host') {
          startMultiplayerGame('host');
        }
      },
      onJoinRoom: (code) => {
        if (multiplayer.joinRoom(code, scene)) {
          multiplayer.setNickname(ui.getNickname());
          showGameUi();
        }
      },
      onBack: () => openMainMenu(),
    });
  },
  onSettings: () => {
    ui.openSettings(audio, cam);
  },
  onShop: () => {
    let ownedBefore = null;
    try {
      const shopRaw = JSON.parse(localStorage.getItem('drunkdelivery-shop')) || {};
      ownedBefore = new Set(Array.isArray(shopRaw.ownedHats) ? shopRaw.ownedHats : []);
    } catch (e) {}
    openShopModal({
      onUpdate: () => {
        if (courier) {
          courier.setHat(getShopBonuses().equippedHat);
          const outfitId = loadSelectedOutfitId();
          applySkinToModel(courier, loadSelectedSkinId());
          if (courier.applyOutfit) courier.applyOutfit(outfitId);
          setVehicleOnModel(courier, loadEquippedVehicleId());
        }
        try {
          const shopRaw = JSON.parse(localStorage.getItem('drunkdelivery-shop')) || {};
          const ownedNow = Array.isArray(shopRaw.ownedHats) ? shopRaw.ownedHats : [];
          if (ownedBefore && ownedNow.some((id) => !ownedBefore.has(id))) {
            unlockAchievement('first_hat');
          }
        } catch (e) {}
      },
      onBack: () => mainMenu.open(),
    });
  },
  onAchievements: () => {
    openAchievementsModal({ onBack: () => mainMenu.open() });
  },
});

function showGameUi() {
  const hud = document.getElementById('hud');
  if (hud) hud.style.display = '';
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = '';
}

function startMultiplayerGame(role) {
  showGameUi();
  multiplayer.setNickname(ui.getNickname());
  if (role === 'host' && !multiplayer.roomCode) {
    multiplayer.createRoom(scene);
  }
}

function openMainMenu() {
  multiplayer.disconnect?.();
  clearLevel();
  courier = null;
  pizzaStack = null;
  gameOver = false;
  ui.showHotPotatoButton?.(false);
  mainMenu.open();
  renderProfileBadge();
  renderDailyQuestCard();
}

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
  if (level.night || level.cyber || level.neonNight) {
    hemiLight.color.set(0x6366f1);
    hemiLight.groundColor.set(0x0a0e1a);
    hemiLight.intensity = 0.35;
    if (levelBuild?.sun) {
      levelBuild.sun.color.set(0x6366f1);
      levelBuild.sun.intensity = 0.45;
    }
  } else {
    applyLevelAmbient(level);
  }
  finishStart(level, false);
  
  camera.position.set(0, 8, -5);
  camera.lookAt(0, 1, -ROAD_LENGTH);
  scene.updateMatrixWorld(true);
  renderer.compile(scene, camera);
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
  applyLevelAmbient(theme);
  finishStart(theme, true);
  
  camera.position.set(0, 8, -5);
  camera.lookAt(0, 1, -ROAD_LENGTH);
  scene.updateMatrixWorld(true);
  renderer.compile(scene, camera);
}

const CARGO_TYPES = ['pizza', 'watermelon', 'aquarium', 'firework'];

function startRampPark() {
  clearLevel();
  endlessMode = false;
  currentLevelIndex = 0;
  ui.setEndlessMode(false);
  ui.setLevel(1, i18n.translate('Трамплин-парк'));
  ui.showNextLevelButton(false);
  ui.hideOverlays();

  stuntScore = 0;
  levelCoinsEarned = 0;
  rampPark = new RampParkMode(scene, world);

  courier = new Courier(scene, world);
  applySkinToModel(courier, loadSelectedSkinId());
  if (courier.applyOutfit) courier.applyOutfit(loadSelectedOutfitId(), getShopBonuses().equippedHat);
  courier.setHat(getShopBonuses().equippedHat);
  setVehicleOnModel(courier, loadEquippedVehicleId());
  courier.physicsBody.position.x = -1.5;
  multiplayer.setLocalCourier(courier);

  pizzaStack = null;
  obstacles = null;
  decor = new CityDecor(scene, { ...LEVELS[0], roadLength: ROAD_LENGTH, fenceX: LEVELS[0].roadWidth / 2 + 4.5 });
  energy = null;
  coinsPickups = null;
  pigeons = null;

  if (!weather) weather = new WeatherSystem(scene, courier.group);
  else weather.reset();

  cyberBoss = null;
  ui.showRaceProgressBar(false);

  gameOver = false;
  audio.setGameOverScreen(false);
  startTime = performance.now();
  wasAirborne = false;
  finishedFlag = false;
  slowMoTime = 0;
  pendingLose = false;
  if (confetti) { confetti.dispose(); confetti = null; }
  ui.setPizzas(4);
  ui.setCoins(getCoins());
  
  camera.position.set(0, 8, -5);
  camera.lookAt(0, 1, -ROAD_LENGTH);
  scene.updateMatrixWorld(true);
  renderer.compile(scene, camera);
}

function pickCargoType(level, endless) {
  if (level.cargoType) return level.cargoType;
  if (!endless) return 'pizza';
  return CARGO_TYPES[Math.floor(Math.random() * CARGO_TYPES.length)];
}

function finishStart(level, endless) {
  courier = new Courier(scene, world);
  applySkinToModel(courier, loadSelectedSkinId());
  if (courier.applyOutfit) courier.applyOutfit(loadSelectedOutfitId(), getShopBonuses().equippedHat);
  courier.setHat(getShopBonuses().equippedHat);
  setVehicleOnModel(courier, loadEquippedVehicleId());
  const spawnX = multiplayer.role === 'guest' ? 1.5 : -1.5;
  courier.physicsBody.position.x = spawnX;
  multiplayer.setLocalCourier(courier);

  const cargoType = pickCargoType(level, endless);
  let CargoClass;
  switch (cargoType) {
    case 'watermelon':
      CargoClass = WatermelonStack;
      break;
    case 'aquarium':
      CargoClass = AquariumStack;
      break;
    case 'firework':
      CargoClass = FireworkStack;
      break;
    default:
      CargoClass = PizzaStack;
  }
  pizzaStack = new CargoClass(scene, world, courier, (remaining) => {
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
  coinsPickups = new CoinPickups(scene, ROAD_LENGTH, worldSeed + `-coins`);
  pigeons = new Pigeons(scene, ROAD_LENGTH, level);

  if (!powerups) powerups = new PowerupManager(scene);
  powerups.spawnForLevel(ROAD_LENGTH);

  if (endless || rampPark) {
    secrets?.clear();
    secrets = null;
  } else {
    if (!secrets) secrets = new SecretManager(scene);
    secrets.spawnForLevel(currentLevelIndex, ROAD_LENGTH);
  }

  if (!weather) {
    weather = new WeatherSystem(scene, courier.group);
  } else {
    weather.reset();
  }

  cyberBoss = null;
  if (level.cyber && !endless) {
    cyberBoss = new CyberBoss(scene, ROAD_LENGTH, level);
  }
  interceptorDrone = null;
  droneFireHandled = false;
  droneSpawnedInEndless = !!endless;
  if ((level.droneBoss || DRONE_LEVEL_NUMBERS.includes(currentLevelIndex + 1)) && !endless) {
    interceptorDrone = new InterceptorDrone(scene);
    ui.flashBuff(i18n.translate('🚁 Дрон-перехватчик на маршруте!'));
  }
  ui.showRaceProgressBar(!!cyberBoss);

  gameOver = false;
  refreshPerkCache();
  rescueDroneReady = perkCache.rescueDrone;
  audio.setGameOverScreen(false);
  startTime = performance.now();
  levelCoinsEarned = 0;
  bananaCooldown = 0;
  trampolineCooldown = 0;
  manholeCooldown = 0;
  dogCooldown = 0;
  tumbleweedCooldown = 0;
  pitCooldown = 0;
  iceBarrierCooldown = 0;
  snowRampCooldown = 0;
  courier.onIce = !!level.ice && level.winterIce && !(courier.vehicleId === 'hoverboard');
  boostPadTime = 0;
  laserCooldown = 0;
  neonBoostTime = 0;
  skateTime = 0;
  magnetTime = 0;
  removeSkateMesh();
  restoreHiddenVehicleRig();
  wasAirborne = false;
  finishedFlag = false;
  finishTimeSec = 0;
  slowMoTime = 0;
  pendingLose = false;
  if (confetti) { confetti.dispose(); confetti = null; }
  ui.setPizzas(pizzaStack.remaining);
  ui.setCoins(getCoins());
}

function removeSkateMesh() {
  if (!skateMesh) return;
  skateMesh.traverse((obj) => {
    obj.geometry?.dispose();
    if (obj.material) obj.material.dispose();
  });
  scene.remove(skateMesh);
  skateMesh = null;
}

function buildSkateMesh() {
  const group = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.07, 1.5),
    new THREE.MeshLambertMaterial({ color: 0xff7043 })
  );
  deck.castShadow = true;
  group.add(deck);
  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.02, 1.35),
    new THREE.MeshLambertMaterial({ color: 0x263238 })
  );
  grip.position.y = 0.045;
  group.add(grip);
  const wheelGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.08, 8);
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0xfdd835 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 0.22, -0.08, sz * 0.5);
      group.add(wheel);
    }
  }
  return group;
}

function clearLevel() {
  applyLevelAmbient(null);
  if (confetti) { confetti.dispose(); confetti = null; }
  slowMoTime = 0;
  pendingLose = false;
  if (rampPark) { rampPark.dispose(); rampPark = null; stuntScore = 0; }
  if (levelBuild) { levelBuild.dispose(); levelBuild = null; }
  if (endlessRoad) { endlessRoad.dispose(); endlessRoad = null; }
  if (!courier) return;
  if (pizzaStack) { pizzaStack.dispose(); pizzaStack = null; }
  if (obstacles) { obstacles.dispose(); obstacles = null; }
  if (decor) { decor.dispose(); decor = null; }
  if (energy) { energy.dispose(); energy = null; }
  if (coinsPickups) { coinsPickups.dispose(); coinsPickups = null; }
  if (pigeons) { pigeons.dispose(); pigeons = null; }
  if (cyberBoss) { cyberBoss.dispose(); cyberBoss = null; }
  if (interceptorDrone) { interceptorDrone.dispose(); interceptorDrone = null; }
  droneFireHandled = false;
  droneSpawnedInEndless = false;
  if (powerups) { powerups.clear(); ui.updateRoadPowerups({}); }
  secrets?.clear();
  removeSkateMesh();
  restoreHiddenVehicleRig();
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
    const remaining = pizzaStack ? pizzaStack.remaining : 0;
    const total = pizzaStack ? pizzaStack.total : 4;
    markLevelCleared(currentLevelIndex);
    updateQuestProgress('levels', 1);
    if (remaining === total) {
      updateQuestProgress('clean_level', 1);
      renderDailyQuestCard();
    }
    const unlockedLevel = Math.max(getLevelsCleared(), currentLevelIndex + 1);
    localStorage.setItem('drunkdelivery-levels-cleared', String(unlockedLevel));
    const stars = remaining === total ? 3 : (remaining >= Math.ceil(total / 2) ? 2 : 1); saveLevelStars(currentLevelIndex, stars);
    const deliveryBonus = 10 * remaining;
    const totalEarnedCoins = levelCoinsEarned + deliveryBonus;
    if (deliveryBonus > 0) {
      addCoins(deliveryBonus);
    } else if (levelCoinsEarned > getCoins()) {
      addCoins(levelCoinsEarned - getCoins());
    }
    ui.setCoins(getCoins());
    saveProgressPatch({ coins: getCoins() });
    submitPlayerScore({ endlessBest, totalStars: getTotalStarsCount() });
    unlockAchievement('first_win');
    if (stars === 3) unlockAchievement('three_stars');
    if (LEVELS[currentLevelIndex].cyber || currentLevelIndex === 7) unlockAchievement('beat_cyber_boss');
    audio.winMelody();
    let peer = null;
    if (multiplayer.connected) peer = multiplayer.getPeerSummary();
    ui.showWin(winTime, remaining, peer);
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

let menuSceneReady = false;

async function initMenuScene() {
  if (menuSceneReady) return;
  menuSceneReady = true;

  const theme = LEVELS[0];
  levelBuild = buildLevel(scene, world, groundMat, theme);
  decor = new CityDecor(scene, { ...theme, roadLength: ROAD_LENGTH, fenceX: theme.roadWidth / 2 + 4.5 });

  camera.position.set(0, 8, -15);
  camera.lookAt(0, 0, -ROAD_LENGTH);
  
  scene.updateMatrixWorld(true);
  renderer.compile(scene, camera);
}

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

  if (!courier) {
    multiplayer.update(dt, scene);
    renderer.render(scene, camera);
    return;
  }

  if (shadowNeedsUpdate) {
    renderer.shadowMap.needsUpdate = true;
    shadowNeedsUpdate = false;
  }

  const bonuses = getShopBonuses();

  const vehicleDef = getVehicleById(loadEquippedVehicleId());
  courier.vehicleWobbleMult = perkCache.pizzaGlue ? (vehicleDef.wobbleMult || 1) * 0.65 : vehicleDef.wobbleMult;

  if (!gameOver) {
    courier.setGrounded(checkGrounded());
    if (input.consumeJump()) {
      courier.jump();
      if (vehicleDef.jumpMult !== 1 && courier.physicsBody.velocity.y > 0) {
        courier.physicsBody.velocity.y *= vehicleDef.jumpMult;
      }
      updateQuestProgress('jumps', 1);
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
          
          if (hotPotato && hotPotato.active && hotPotato.bombHolder === 'local') {
            multiplayer.sendHotPotatoTransfer(true);
            hotPotato.transfer('remote');
            
            if (remote.model) {
              hotPotato.attachTo(null, remote.model.bodyMesh);
            }
          }
          
          break;
        }
      }
    }

    courier.update(dt, input, cam.yaw);

    const MAX_HORIZONTAL_SPEED = 22;
    if (vehicleDef.speedMult !== 1 && !gameOver) {
      const v = courier.physicsBody.velocity;
      const hv = Math.hypot(v.x, v.z);
      const targetSpeed = (courier.energyTime > 0 ? 9 : 5.5) * vehicleDef.speedMult;
      if (hv > 1 && hv < targetSpeed) {
        const k = Math.min(targetSpeed / hv, MAX_HORIZONTAL_SPEED / hv);
        v.x *= k;
        v.z *= k;
      }
    }

    if (skateTime > 0) {
      const baseSpeed = courier.energyTime > 0 ? 9 : 5.5;
      const moveSpeed = baseSpeed * 1.45 * powerups.getSpeedMultiplier();
      const v = courier.physicsBody.velocity;
      const hv = Math.hypot(v.x, v.z);
      if (hv > 0.001 && hv < moveSpeed) {
        const k = Math.min(moveSpeed / hv, MAX_HORIZONTAL_SPEED / hv);
        v.x *= k;
        v.z *= k;
      }
    }

    if (neonBoostTime > 0) {
      neonBoostTime -= dt;
      const boostSpeed = (courier.energyTime > 0 ? 9 : 5.5) * 2.4;
      const v = courier.physicsBody.velocity;
      const hv = Math.hypot(v.x, v.z);
      if (hv > 0.001 && hv < boostSpeed) {
        const k = Math.min(boostSpeed / hv, MAX_HORIZONTAL_SPEED / hv);
        v.x *= k;
        v.z *= k;
      }
    }

    world.step(1 / 60, dt, 3);

    if (courier.physicsBody.velocity.y > 14) courier.physicsBody.velocity.y = 14;

    {
      const v = courier.physicsBody.velocity;
      if (v.x > MAX_HORIZONTAL_SPEED) v.x = MAX_HORIZONTAL_SPEED;
      else if (v.x < -MAX_HORIZONTAL_SPEED) v.x = -MAX_HORIZONTAL_SPEED;
      if (v.z > MAX_HORIZONTAL_SPEED) v.z = MAX_HORIZONTAL_SPEED;
      else if (v.z < -MAX_HORIZONTAL_SPEED) v.z = -MAX_HORIZONTAL_SPEED;
    }

    bananaCooldown -= dt;
    if (skateTime <= 0 && bananaCooldown <= 0 && courier.grounded && obstacles?.checkBanana(courier.position)) {
      const a = Math.random() * Math.PI * 2;
      courier.kick(Math.cos(a), 1.4, Math.sin(a));
      bananaCooldown = 1;
      cam.shake(0.3, 0.25);
      audio.bananaSlide();
    }

    trampolineCooldown -= dt;
    if (trampolineCooldown <= 0 && obstacles?.checkTrampoline(courier.position)) {
      courier.physicsBody.velocity.y = 14;
      courier.setGrounded(false);
      wasAirborne = true;
      trampolineCooldown = 1.2;
      audio.tone(320, 0.35, { type: 'sine', slideTo: 900, volume: 0.25 });
      audio.tone(640, 0.25, { type: 'triangle', slideTo: 1400, volume: 0.15 });
      ui.flashBuff('🤸 ПРЫЖОК!');
    }

    manholeCooldown -= dt;
    if (skateTime <= 0 && manholeCooldown <= 0 && courier.grounded && obstacles?.checkManhole(courier.position)) {
      manholeCooldown = 2;
      courier.physicsBody.velocity.y = -6;
      courier.applyKnockback(0, 0, 0, 0.5);
      cam.shake(1.0, 0.6);
      audio.noise(0.3, { filterType: 'lowpass', freq: 400, slideTo: 90, volume: 0.3 });
      if (powerups?.hasShield()) {
        ui.flashBuff(i18n.translate('🛡️ Щит спас груз!'));
      } else {
        for (let i = pizzaStack.boxes.length - 1; i >= 0; i--) {
          const box = pizzaStack.boxes[i];
          if (!box.alive) continue;
          pizzaStack.dropBox(box);
          break;
        }
        ui.flashBuff('🕳️ Люк! Коробка потеряна');
      }
      unlockAchievement('manhole_fail');
    }

    dogCooldown -= dt;
    const hitDog = obstacles?.checkDogHit(courier.position);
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

    tumbleweedCooldown -= dt;
    const hitTw = obstacles?.checkTumbleweedHit(courier.position);
    if (hitTw && tumbleweedCooldown <= 0) {
      tumbleweedCooldown = 1.2;
      const side = courier.physicsBody.position.x >= hitTw.body.position.x ? 1 : -1;
      courier.applyKnockback(side * 6, 3, 4, 0.5);
      cam.shake(0.5, 0.35);
      audio.noise(0.2, { filterType: 'lowpass', freq: 500, slideTo: 150, volume: 0.22 });
    }

    pitCooldown -= dt;
    if (pitCooldown <= 0 && courier.grounded && obstacles?.checkPit(courier.position)) {
      pitCooldown = 2;
      courier.physicsBody.velocity.y = -4;
      courier.applyKnockback(0, 5.5, 3.5, 0.5);
      cam.shake(0.9, 0.5);
      audio.noise(0.3, { filterType: 'lowpass', freq: 350, slideTo: 80, volume: 0.28 });
      if (powerups?.hasShield()) {
        ui.flashBuff(i18n.translate('🛡️ Щит спас груз от ямы!'));
      } else {
        for (let i = pizzaStack.boxes.length - 1; i >= 0; i--) {
          const box = pizzaStack.boxes[i];
          if (!box.alive) continue;
          pizzaStack.dropBox(box);
          break;
        }
        ui.flashBuff(i18n.translate('🕳️ Яма! Коробка потеряна'));
      }
    }

    iceBarrierCooldown -= dt;
    const hitIce = obstacles?.checkIceBarrier(courier.position);
    if (hitIce && iceBarrierCooldown <= 0) {
      iceBarrierCooldown = 1.2;
      const side = courier.physicsBody.position.x >= hitIce.x ? 1 : -1;
      courier.applyKnockback(side * 7, 3, 4.5, 0.5);
      cam.shake(0.6, 0.4);
      audio.noise(0.25, { filterType: 'highpass', freq: 1800, slideTo: 500, volume: 0.22 });
      ui.flashBuff(i18n.translate('🧊 Ледяной барьер!'));
    }

    snowRampCooldown -= dt;
    if (snowRampCooldown <= 0 && courier.grounded && obstacles?.checkSnowRamp(courier.position)) {
      snowRampCooldown = 1.2;
      courier.physicsBody.velocity.y = 13;
      courier.setGrounded(false);
      wasAirborne = true;
      audio.tone(300, 0.35, { type: 'sine', slideTo: 850, volume: 0.25 });
      ui.flashBuff(i18n.translate('⛄ Снежный трамплин!'));
    }

    boostPadTime -= dt;
    if (obstacles?.checkBoostPad(courier.position)) {
      if (boostPadTime <= 0) {
        if (obstacles.config?.neonBoostPads) {
          neonBoostTime = 1.5;
          audio.tone(660, 0.35, { type: 'sawtooth', slideTo: 1800, volume: 0.22 });
          ui.flashBuff(i18n.translate('🟣 НЕОН-БУСТ! x2.4 скорость, 1.5 сек'));
        } else {
          const v = courier.physicsBody.velocity;
          const dirZ = -1;
          v.z += dirZ * 6;
          audio.tone(520, 0.3, { type: 'sawtooth', slideTo: 1400, volume: 0.2 });
          ui.flashBuff(i18n.translate('⚡ БУСТ!'));
        }
      }
      boostPadTime = obstacles.config?.neonBoostPads ? 1.6 : 0.8;
    }

    laserCooldown -= dt;
    if (laserCooldown <= 0 && obstacles?.checkLaserHit(courier.position)) {
      laserCooldown = 1.5;
      const side = courier.physicsBody.position.x >= 0 ? -1 : 1;
      courier.applyKnockback(side * 6, 3, 4, 0.5);
      cam.shake(0.7, 0.45);
      audio.tone(880, 0.2, { type: 'square', slideTo: 120, volume: 0.2 });
      if (powerups?.hasShield()) {
        ui.flashBuff(i18n.translate('🛡️ Щит спас груз от лазера!'));
      } else {
        for (let i = pizzaStack.boxes.length - 1; i >= 0; i--) {
          const box = pizzaStack.boxes[i];
          if (!box.alive) continue;
          pizzaStack.dropBox(box);
          break;
        }
        ui.flashBuff(i18n.translate('🔴 Лазер! Коробка потеряна'));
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

    const picked = energy ? energy.check(courier.physicsBody.position) : null;
    if (picked === 'skateboard') {
      activateSkateBoost();
    } else if (picked === 'magnet') {
      magnetTime = 8 * bonuses.buffDurationBonus;
      audio.tone(330, 0.25, { type: 'triangle', slideTo: 660, volume: 0.18 });
      ui.flashBuff('🧲 МАГНИТ БАЛАНСА! Груз стабилен, 8 секунд');
    } else if (picked === 'energy') {
      courier.activateEnergy(5);
      audio.energyPickup();
      audio.boostMusic(6);
      ui.flashBuff('⚡ ЭНЕРГЕТИКА! x2 шатание, 5 секунд');
    }

    const powerUpType = obstacles?.checkPickup(courier.physicsBody.position);
    if (powerUpType === 'skateboard') {
      activateSkateBoost();
    } else if (powerUpType === 'magnet') {
      magnetTime = 8 * bonuses.buffDurationBonus;
      audio.tone(330, 0.25, { type: 'triangle', slideTo: 660, volume: 0.18 });
      ui.flashBuff('🧲 МАГНИТ БАЛАНСА! Груз стабилен, 8 секунд');
    }

    if (skateTime > 0) {
      skateTime -= dt;
      if (!skateHidesVehicleRig && !skateMesh) { skateMesh = buildSkateMesh(); scene.add(skateMesh); }
      if (skateMesh) {
        const bp = courier.physicsBody.position;
        skateMesh.position.set(bp.x, Math.max(0.12, bp.y - 0.95), bp.z);
        skateMesh.rotation.y = courier.facingYaw ?? 0;
      }
      if (skateTime <= 0) {
        skateTime = 0;
        removeSkateMesh();
        restoreHiddenVehicleRig();
      }
    }

    if (magnetTime > 0) {
      magnetTime -= dt;
      const stab = bonuses.stabilityBonus || 1;
      const cp = courier.physicsBody.position;
      for (const box of pizzaStack.boxes) {
        if (!box.alive || !box.body || !box.body.mass) continue;
        box.body.velocity.x *= Math.max(0, 1 - (1 - 0.82) * stab);
        box.body.velocity.z *= Math.max(0, 1 - (1 - 0.82) * stab);
        box.body.angularVelocity.scale(0.8, box.body.angularVelocity);
        const dx = cp.x - box.body.position.x;
        const dz = cp.z - box.body.position.z;
        box.body.velocity.x += dx * 4 * dt;
        box.body.velocity.z += dz * 4 * dt;
      }
    }

    if (powerups) {
      const activeEffects = powerups.update(
        dt,
        courier.physicsBody.position,
        coinsPickups ? coinsPickups.items.filter((it) => !it.taken) : [],
        (type) => {
          if (type === 'magnet') audio.tone(392, 0.25, { type: 'triangle', slideTo: 784, volume: 0.18 });
          else if (type === 'shield') audio.tone(523, 0.3, { type: 'sine', slideTo: 1046, volume: 0.2 });
          else if (type === 'jetpack') audio.tone(220, 0.3, { type: 'sawtooth', slideTo: 880, volume: 0.18 });
          ui.flashBuff(i18n.translate({ magnet: '🧲 Магнит монет! 8 секунд', shield: '🛡️ Щит! Груз под защитой, 6 секунд', jetpack: '🚀 Супер-скорость! 3.5 секунд' }[type] || ''));
        }
      );

      const speedMult = powerups.getSpeedMultiplier();
      if (speedMult > 1) {
        const v = courier.physicsBody.velocity;
        const hv = Math.hypot(v.x, v.z);
        const targetSpeed = (courier.energyTime > 0 ? 9 : 5.5) * speedMult;
        if (hv > 0.3 && hv < targetSpeed) {
          const k = Math.min(targetSpeed / hv, MAX_HORIZONTAL_SPEED / hv);
          v.x *= k;
          v.z *= k;
        }
      }

      ui.updateRoadPowerups(activeEffects);
    }

    ui.updatePowerUps(skateTime, magnetTime);

    for (const box of (pigeons?.checkHits(pizzaStack?.boxes || []) || [])) {
      if (!box.alive) continue;
      pigeons.knockBox(box);
      if (!powerups?.hasShield()) pizzaStack.dropBox(box);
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

      const now = performance.now();
      if (now - lastTrailSpawn > TRAIL_SPAWN_INTERVAL * 1000) {
        spawnTrailParticle(loadSelectedTrailId());
        lastTrailSpawn = now;
      }
    }

    updateTrailParticles();

    pizzaStack?.update();
    applyPizzaGlueDamping(rawDt);
    obstacles?.setPlayerPos(courier.physicsBody.position);
    obstacles?.setSkateboard(skateTime > 0);
    obstacles?.update(dt);
    if (endlessMode) {
      endlessRoad.ensureAhead(courier.position.z);
      obstacles.ensureAhead(courier.position.z, endlessRoad);
      const meters = Math.max(0, -courier.position.z);
      weather.update(dt, meters, true);
    } else {
      weather.reset();
    }
    decor.update(dt, courier.physicsBody.position);

    if (cyberBoss) {
      cyberBoss.update(dt, courier.position.z);
      ui.showRaceProgressBar(true);
      const playerProgress = Math.max(0, Math.min(1, -courier.position.z / ROAD_LENGTH));
      const bossProgress = Math.max(0, Math.min(1, -cyberBoss.z / ROAD_LENGTH));
      ui.updateRaceProgress(playerProgress, bossProgress);
      if (cyberBoss.checkTrapCollision(courier.physicsBody.position)) {
        courier.applyKnockback(0, 6.5, 2, 0.4);
        audio.tone(880, 0.3, { type: 'sawtooth', slideTo: 1760, volume: 0.2 });
      }
      if (courier.grounded && cyberBoss.checkDiscCollision(courier.physicsBody.position)) {
        courier.applyKnockback(0, 5, 7, 0.4);
        cam.shake(0.6, 0.4);
        audio.tone(200, 0.35, { type: 'sawtooth', slideTo: 60, volume: 0.25 });
        if (powerups?.hasShield()) {
          ui.flashBuff(i18n.translate('🛡️ Щит отразил энерго-диск!'));
        } else {
          for (let i = pizzaStack.boxes.length - 1; i >= 0; i--) {
            const box = pizzaStack.boxes[i];
            if (!box.alive) continue;
            pizzaStack.dropBox(box);
            break;
          }
          ui.flashBuff('💿 Энерго-диск! Коробка потеряна');
        }
      }
      if (!gameOver && cyberBoss.finished) {
        ui.flashBuff(i18n.translate('Босс-курьер обогнал тебя!'));
        endGame(false);
      }
    }

    if (interceptorDrone) {
      const droneEvent = interceptorDrone.update(dt, courier.position, LEVELS[currentLevelIndex].roadWidth);
      if (droneEvent === 'lock') {
        audio.tone(1200, 0.5, { type: 'sine', slideTo: 300, volume: 0.16 });
        ui.flashBuff(i18n.translate('🚁 Дрон-перехватчик прицеливается!'));
      } else if (droneEvent === 'pulse' && !gameOver) {
        cam.shake(0.5, 0.3);
        audio.tone(160, 0.4, { type: 'sawtooth', slideTo: 50, volume: 0.28 });
        if (interceptorDrone.inZone(courier.position)) {
          courier.applyKnockback((Math.random() - 0.5) * 6, 7, 3, 0.4);
          cam.shake(0.8, 0.5);
          if (!tryRescueDrone()) {
            for (let i = pizzaStack.boxes.length - 1; i >= 0; i--) {
              const box = pizzaStack.boxes[i];
              if (!box.alive) continue;
              pizzaStack.dropBox(box);
              break;
            }
            ui.flashBuff(i18n.translate('💥 Импульс дрона! Коробка потеряна'));
          } else {
            updateQuestProgress('coins', 0);
          }
        } else {
          addCoins(15);
          levelCoinsEarned += 15;
          ui.setCoins(getCoins());
          saveProgressToDesktop();
          audio.coinSound();
          ui.flashBuff(i18n.translate('Уклонение от дрона! +15 💰'));
        }
      }
    }

    energy?.update(dt);
    coinsPickups?.update(dt);
    updateCoinMagnet(rawDt);
    if (coinsPickups?.checkPickup(courier.physicsBody.position)) {
      addCoins(1);
      levelCoinsEarned += 1;
      updateQuestProgress('coins', 1);
      ui.setCoins(getCoins());
      saveProgressToDesktop();
      audio.coinSound();
    }
    if (secrets) {
      secrets.update(dt, courier.physicsBody.position, () => {
        ui.setCoins(getCoins());
        saveProgressToDesktop();
        updateQuestProgress('coins', 50);
        audio.coinSound();
        ui.flashBuff(i18n.translate('Секретная золотая посылка найдена! +50 🪙'));
      });
    }
    pigeons?.update(dt, courier.physicsBody.position);

    if (rampPark) {
      rampPark.update(dt, courier.physicsBody, () => {
        stuntScore += 100;
        addCoins(2);
        ui.setCoins(getCoins());
        saveProgressToDesktop();
        audio.coinSound();
        ui.flashBuff(`${i18n.translate('Очки трюков')}: +100`);
      });
    }

    const level = LEVELS[currentLevelIndex];
    if (endlessMode) {
      const meters = Math.max(0, -courier.position.z);
      updateQuestProgress('endless', Math.floor(meters), true);
      commitBestIfAhead(meters);
      ui.setDistance(meters, endlessBest);
      if (!interceptorDrone && !droneSpawnedInEndless && meters >= ENDLESS_DRONE_METERS) {
        droneSpawnedInEndless = true;
        interceptorDrone = new InterceptorDrone(scene);
        ui.flashBuff(i18n.translate('🚁 Дрон-перехватчик выехал на трассу!'));
      }
      if (meters >= 500) unlockAchievement('endless_500');
    } else if (!level.bridge && courier.position.y < -6) {
      if (!tryRescueDrone()) endGame(false);
    } else if (courier.position.z < -ROAD_LENGTH) {
      if (rampPark) {
        confetti = new ConfettiBurst(scene, new THREE.Vector3(courier.position.x, Math.max(2.5, courier.position.y), courier.position.z), 50 + Math.floor(Math.random() * 31));
        endGame(true);
      } else if (pizzaStack.remaining > 0) {
        confetti = new ConfettiBurst(scene, new THREE.Vector3(courier.position.x, 2.5, -ROAD_LENGTH), 50 + Math.floor(Math.random() * 31));
        endGame(true);
      } else {
        endGame(false);
      }
    } else if (!level.bridge && -courier.position.z > ROAD_LENGTH - 60) {
      audio.boostMusic(0.5);
    }

    if (hotPotato && hotPotato.active) {
      const localPos = new THREE.Vector3(courier.physicsBody.position.x, courier.physicsBody.position.y, courier.physicsBody.position.z);
      let remotePos = null;
      for (const remote of multiplayer.remotes.values()) {
        if (remote.group && remote.group.visible) {
          remotePos = remote.group.position.clone();
          break;
        }
      }
      
      hotPotato.update(dt, localPos, remotePos);
      ui.updateHotPotatoTimer(hotPotato.getRemaining());

      const distToRemote = remotePos ? Math.hypot(
        courier.physicsBody.position.x - remotePos.x,
        courier.physicsBody.position.z - remotePos.z
      ) : Infinity;

      if (distToRemote < 2.0 && hotPotato.bombHolder === 'local') {
        multiplayer.sendHotPotatoTransfer(true);
        hotPotato.transfer('remote');
        
        const remoteForBomb = [...multiplayer.remotes.values()].find(r => r.group && r.group.visible);
        if (remoteForBomb && remoteForBomb.model) {
          hotPotato.attachTo(null, remoteForBomb.model.bodyMesh);
        }
      }

      if (hotPotato.hasWinner()) {
        const winner = hotPotato.getWinner();
        cam.shake(1.2, 0.8);
        
        if (winner === 'local') {
          ui.flashBuff(i18n.translate('Победил в раунде!'));
        } else {
          ui.flashBuff(i18n.translate('Взрыв! Ты проиграл 💥'));
        }
        
        setTimeout(() => {
          if (hotPotato) hotPotato.stop();
          
          for (const box of pizzaStack.boxes) {
            if (box.alive && box.mesh) {
              box.mesh.visible = true;
            }
          }
          
          ui.showHotPotatoButton(true);
          ui.updateHotPotatoTimer(0);
        }, 2000);
      }
    }

    if (coopExtras && multiplayer.peerPresent && !gameOver) {
      const localPos = new THREE.Vector3(courier.physicsBody.position.x, courier.physicsBody.position.y, courier.physicsBody.position.z);
      let remotePos = null;
      for (const remote of multiplayer.remotes.values()) {
        if (remote.group && remote.group.visible) {
          remotePos = remote.group.position.clone();
          break;
        }
      }
      
      coopExtras.update(dt, localPos, remotePos);
      
      if (coopExtras.tetherActive && remotePos) {
        const pullForce = coopExtras.getPullForce(localPos, remotePos);
        if (pullForce) {
          courier.physicsBody.velocity.x += pullForce.x * dt;
          courier.physicsBody.velocity.y += pullForce.y * dt;
          courier.physicsBody.velocity.z += pullForce.z * dt;
        }

        const toPeer = new THREE.Vector3().subVectors(remotePos, localPos);
        const dist = Math.hypot(toPeer.x, toPeer.z);
        if (dist > 5.0) {
          const pull = Math.min(18, (dist - 5.0) * 5.0);
          courier.physicsBody.velocity.x += (toPeer.x / dist) * pull;
          courier.physicsBody.velocity.z += (toPeer.z / dist) * pull;

          if (dist > 8.0) {
            const awayX = -toPeer.x / dist;
            const awayZ = -toPeer.z / dist;
            const v = courier.physicsBody.velocity;
            const outwardComponent = v.x * awayX + v.z * awayZ;
            if (outwardComponent > 0) {
              v.x -= awayX * outwardComponent;
              v.z -= awayZ * outwardComponent;
            }
          }
        }
      }
    }

    if (hotPotato && hotPotato.active && hotPotato.bombHolder === 'local' && !gameOver) {
      const v = courier.physicsBody.velocity;
      const hv = Math.hypot(v.x, v.z);
      if (hv > 0.5) {
        const baseSpeed = courier.energyTime > 0 ? 9 : 5.5;
        const targetSpeed = baseSpeed * 1.15;
        
        if (targetSpeed > hv && hv < MAX_HORIZONTAL_SPEED) {
          const factor = Math.min(targetSpeed / hv, MAX_HORIZONTAL_SPEED / hv);
          v.x *= factor;
          v.z *= factor;
        }
      }
    }
  }

  courier.syncMesh(time);
  applyVehiclePose(courier, skateTime > 0);
  if (courier.vehicleId && courier.vehicleId !== 'none' && !(skateTime > 0) && courier.limbs) {
    const leftLeg = courier.limbs.leftLeg;
    const rightLeg = courier.limbs.rightLeg;
    const leftArm = courier.limbs.leftArm;
    const rightArm = courier.limbs.rightArm;
    if (leftLeg) leftLeg.rotation.x = 0;
    if (rightLeg) rightLeg.rotation.x = 0;
    if (courier.vehicleId === 'scooter' || courier.vehicleId === 'bmx') {
      if (leftArm) { leftArm.rotation.x = 1.15; leftArm.position.z = -0.18; }
      if (rightArm) { rightArm.rotation.x = 1.15; rightArm.position.z = -0.18; }
    } else if (courier.vehicleId === 'hoverboard') {
      if (leftArm) { leftArm.rotation.z = 0.35; leftArm.rotation.x = 0; }
      if (rightArm) { rightArm.rotation.z = -0.35; rightArm.rotation.x = 0; }
    }
  }
  updateVehicleRig(courier, dt, Math.hypot(courier.physicsBody.velocity.x, courier.physicsBody.velocity.z));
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
  
  if (courier.physicsBody.velocity.length() > 2 || Math.abs(courier.physicsBody.position.y - courier.lastShadowY || 0) > 0.5) {
    shadowNeedsUpdate = true;
    courier.lastShadowY = courier.physicsBody.position.y;
  }
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

setup();

function ensureGameUiHidden() {
  const hud = document.getElementById('hud');
  if (hud) hud.style.setProperty('display', 'none', 'important');

  const mpPanelEl = document.getElementById('mp-panel');
  if (mpPanelEl) mpPanelEl.style.setProperty('display', 'none', 'important');

  const hint = document.getElementById('hint');
  if (hint) hint.style.setProperty('display', 'none', 'important');
}

function boot() {
  ensureGameUiHidden();
  mainMenu.open();
  renderDailyQuestCard();
  initAdminPanel({ onTeleport: (idx) => { multiplayer.disconnect?.(); showGameUi(); startLevel(idx); } });
  initMenuScene().then(() => {
    animate();
    if (i18n.lang === 'en') i18n.applyAll(document.body);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}