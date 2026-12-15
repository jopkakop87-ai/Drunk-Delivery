import * as THREE from 'three';
import { i18n } from './i18n.js';

const SKIN_KEY = 'drunkdelivery-skin';
const OUTFIT_KEY = 'drunkdelivery-outfit';
const TRAIL_KEY = 'drunkdelivery-trail';
const ENDLESS_BEST_KEY = 'drunkdelivery-endless-best';
const LEVELS_CLEARED_KEY = 'drunkdelivery-levels-cleared';

export const SKINS = [
  {
    id: 'standard',
    get name() { return i18n.translate('Стандарт'); },
    emoji: '📦',
    shirt: 0x1e88e5,
    pants: 0x455a64,
    conditionText: null,
    isUnlocked: () => true,
  },
  {
    id: 'ninja',
    get name() { return i18n.translate('Ниндзя'); },
    emoji: '🥷',
    shirt: 0x1c1c22,
    pants: 0x141418,
    headband: 0xd32f2f,
    get conditionText() { return i18n.translate('Рекорд 100 м в бесконечном режиме'); },
    isUnlocked: () => getEndlessBest() >= 100,
  },
  {
    id: 'vip',
    get name() { return i18n.translate('Золотой VIP'); },
    emoji: '👑',
    shirt: 0xffd54f,
    pants: 0xc9a227,
    get conditionText() { return i18n.translate('Рекорд 250 м в бесконечном режиме'); },
    isUnlocked: () => getEndlessBest() >= 250,
  },
  {
    id: 'cyborg',
    get name() { return i18n.translate('Киборг'); },
    emoji: '🤖',
    shirt: 0xb0bec5,
    pants: 0x78909c,
    visor: 0x29b6f6,
    get conditionText() { return i18n.translate('Пройди 3-й уровень или пробеги 400 м'); },
    isUnlocked: () => getLevelsCleared() >= 3 || getEndlessBest() >= 400,
  },
];

export const OUTFITS = [
  {
    id: 'standard',
    get name() { return i18n.translate('Стандартный'); },
    emoji: '📦',
    cost: 0,
    jacket: 0x1e88e5,
    pants: 0x455a64,
  },
  {
    id: 'cyber-neon',
    get name() { return i18n.translate('Кибер-неон'); },
    emoji: '🌆',
    cost: 150,
    jacket: 0x7c4dff,
    pants: 0x00e5cc,
  },
  {
    id: 'ninja',
    get name() { return i18n.translate('Ниндзя'); },
    emoji: '🥷',
    cost: 250,
    jacket: 0x1c1c22,
    pants: 0xd32f2f,
  },
  {
    id: 'golden-vip',
    get name() { return i18n.translate('Золотой VIP'); },
    emoji: '👑',
    cost: 500,
    jacket: 0xffd700,
    pants: 0xc9a227,
  },
];

export function getOutfitById(id) {
  return OUTFITS.find((o) => o.id === id) || null;
}

function readLocalOutfits() {
  try { return JSON.parse(localStorage.getItem(OUTFIT_KEY)) || {}; } catch (e) { return {}; }
}

export function loadOwnedOutfitIds() {
  const raw = readLocalOutfits();
  const owned = Array.isArray(raw.owned) && raw.owned.length ? raw.owned : ['standard'];
  return owned.filter((id) => getOutfitById(id));
}

export function loadSelectedOutfitId() {
  const id = localStorage.getItem(OUTFIT_KEY + '-selected');
  return getOutfitById(id)?.id || 'standard';
}

export function buyOutfit(id) {
  const outfit = getOutfitById(id);
  if (!outfit) return false;
  const raw = readLocalOutfits();
  const owned = Array.isArray(raw.owned) && raw.owned.length ? raw.owned : ['standard'];
  if (owned.includes(id)) return true;
  owned.push(id);
  localStorage.setItem(OUTFIT_KEY, JSON.stringify({ ...raw, owned }));
  saveProgressToDesktop({ outfits: { ...readLocalSettings().outfits, owned } });
  return true;
}

export function selectOutfit(id) {
  if (!getOutfitById(id)) return;
  localStorage.setItem(OUTFIT_KEY + '-selected', id);
  const raw = readLocalOutfits();
  localStorage.setItem(OUTFIT_KEY, JSON.stringify({ ...raw, equipped: id }));
  saveProgressToDesktop({ outfits: { ...readLocalSettings().outfits, owned: loadOwnedOutfitIds(), equipped: id }, selectedOutfit: id, equippedOutfit: id });
}

export function applyOutfit(model, outfitId) {
  if (!model || !model.bodyMesh) return;
  const outfit = getOutfitById(outfitId) || OUTFITS[0];
  for (const part of model.shirtParts || []) {
    part.material.color.setHex(outfit.jacket);
  }
  for (const part of model.pantsParts || []) {
    part.material.color.setHex(outfit.pants);
  }
  if ((!model.shirtParts || !model.shirtParts.length) && model.shirtMat?.color) {
    model.shirtMat.color.setHex(outfit.jacket);
  }
  if ((!model.pantsParts || !model.pantsParts.length) && model.pantsMat?.color) {
    model.pantsMat.color.setHex(outfit.pants);
  }
  model.currentOutfitId = outfit.id;
}

export const TRAILS = [
  {
    id: 'none',
    get name() { return i18n.translate('Без следа'); },
    emoji: '🚫',
    conditionText: null,
    isUnlocked: () => true,
  },
  {
    id: 'dust',
    get name() { return i18n.translate('Облачка пыли'); },
    emoji: '💨',
    color: 0xffffff,
    get conditionText() { return i18n.translate('Рекорд 50 м в бесконечном режиме'); },
    isUnlocked: () => getEndlessBest() >= 50,
  },
  {
    id: 'fire',
    get name() { return i18n.translate('Огненный след'); },
    emoji: '🔥',
    colorStart: 0xff6b35,
    colorEnd: 0xd90429,
    get conditionText() { return i18n.translate('Рекорд 200 м в бесконечном режиме'); },
    isUnlocked: () => getEndlessBest() >= 200,
  },
  {
    id: 'rainbow',
    get name() { return i18n.translate('Радуга'); },
    emoji: '🌈',
    colors: [0xff0080, 0xff8c00, 0xffff00, 0x00ff00, 0x00ffff, 0x4b0082],
    get conditionText() { return i18n.translate('Рекорд 350 м в бесконечном режиме'); },
    isUnlocked: () => getEndlessBest() >= 350,
  },
];

export function getSkinById(id) {
  return SKINS.find((s) => s.id === id) || null;
}

export function getTrailById(id) {
  return TRAILS.find((t) => t.id === id) || null;
}

function readLocalSettings() {
  try { return JSON.parse(localStorage.getItem('drunkdelivery-settings')) || {}; } catch (e) { return {}; }
}

const COINS_KEY = 'drunkdelivery-coins';
const STARS_KEY = 'drunkdelivery-stars';
const SHOP_KEY = 'drunkdelivery-shop';
const UPGRADES_KEY = 'drunkdelivery-upgrades';
const ACHIEVEMENTS_KEY = 'drunkdelivery-achievements';
const SECRETS_KEY = 'drunkdelivery-secrets';
const WHEEL_STATE_KEY = 'drunkdelivery-wheel-state';

function readLocalJson(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
}

export function saveProgressToDesktop(patch) {
  try {
    const settings = readLocalSettings();
    const shop = readLocalJson(SHOP_KEY);
    let all = Object.assign(settings, patch || {});
    if (!(('coins' in all) && all.coins !== undefined)) {
      const coins = parseInt(localStorage.getItem(COINS_KEY), 10);
      if (Number.isFinite(coins)) all.coins = coins;
    }
    if (!all.stars || typeof all.stars !== 'object') {
      const stars = readLocalJson(STARS_KEY);
      if (stars && typeof stars === 'object') all.stars = stars;
    }
    if (!all.hats) {
      if (Array.isArray(shop?.ownedHats)) all.hats = shop.ownedHats;
      else if (Array.isArray(settings.hats)) all.hats = settings.hats;
    }
    if (!('equippedHat' in all) || all.equippedHat === undefined) {
      const eh = shop?.equippedHat ?? settings.equippedHat;
      if (eh !== undefined) all.equippedHat = eh;
    }
    if (!all.outfits || typeof all.outfits !== 'object') {
      const outfits = readLocalJson(OUTFIT_KEY);
      if (outfits && typeof outfits === 'object') {
        all.outfits = Object.assign({}, settings.outfits, outfits);
      } else if (settings.outfits) {
        all.outfits = settings.outfits;
      }
    }
    if (!all.equippedOutfit || all.equippedOutfit === undefined) {
      const eo = settings.equippedOutfit ?? readLocalJson(OUTFIT_KEY)?.equipped;
      if (eo !== undefined && typeof eo !== 'object') all.equippedOutfit = eo;
    }
    if (!all.upgrades) {
      const upgrades = readLocalJson(UPGRADES_KEY);
      if (upgrades && typeof upgrades === 'object') all.upgrades = upgrades;
    }
    if (!Array.isArray(all.achievements)) {
      const ach = readLocalJson(ACHIEVEMENTS_KEY);
      if (Array.isArray(ach)) all.achievements = ach;
    }
    if (!Array.isArray(all.secrets) || !all.secrets.length) {
      const sec = readLocalJson(SECRETS_KEY);
      if (Array.isArray(sec) && sec.length) all.secrets = sec;
    }
    if (!all.wheelState || typeof all.wheelState !== 'object') {
      const wheel = readLocalJson(WHEEL_STATE_KEY);
      if (wheel && typeof wheel === 'object') all.wheelState = wheel;
    }
    if (!('endlessBest' in all) || all.endlessBest === undefined) {
      const best = parseFloat(localStorage.getItem(ENDLESS_BEST_KEY));
      if (Number.isFinite(best)) all.endlessBest = best;
    }
    localStorage.setItem('drunkdelivery-settings', JSON.stringify(all));
    window.pywebview?.api?.save_settings?.(all);
  } catch (e) {}
}

export function loadSelectedSkinId() {
  const id = localStorage.getItem(SKIN_KEY);
  return getSkinById(id)?.id || 'standard';
}

export function saveSelectedSkinId(id) {
  if (!getSkinById(id)) return;
  localStorage.setItem(SKIN_KEY, id);
  saveProgressToDesktop({ selectedSkin: id });
}

export function loadSelectedTrailId() {
  const id = localStorage.getItem(TRAIL_KEY);
  return getTrailById(id)?.id || 'none';
}

export function saveSelectedTrailId(id) {
  if (!getTrailById(id)) return;
  localStorage.setItem(TRAIL_KEY, id);
  saveProgressToDesktop({ selectedTrail: id });
}

function getEndlessBest() {
  const v = parseFloat(localStorage.getItem(ENDLESS_BEST_KEY));
  return Number.isFinite(v) ? v : 0;
}

export function getLevelsCleared() {
  const v = parseInt(localStorage.getItem(LEVELS_CLEARED_KEY), 10);
  return Number.isFinite(v) ? v : 0;
}

export function markLevelCleared(index) {
  if (index + 1 > getLevelsCleared()) {
    localStorage.setItem(LEVELS_CLEARED_KEY, String(index + 1));
    saveProgressToDesktop({ maxLevel: index + 1 });
  }
}

function buildHeadband() {
  const mat = new THREE.MeshLambertMaterial({ color: 0xd32f2f });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.07, 8, 20), mat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 2.1;
  const tailGeo = new THREE.BoxGeometry(0.09, 0.42, 0.04);
  const t1 = new THREE.Mesh(tailGeo, mat);
  t1.position.set(0.12, 1.95, 0.36);
  t1.rotation.z = 0.25;
  const t2 = new THREE.Mesh(tailGeo, mat);
  t2.position.set(-0.08, 1.9, 0.37);
  t2.rotation.z = -0.3;
  const g = new THREE.Group();
  g.add(band, t1, t2);
  return { group: g, mat };
}

function buildVisor() {
  const mat = new THREE.MeshLambertMaterial({ color: 0x29b6f6, emissive: 0x29b6f6, emissiveIntensity: 1.4 });
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.9), mat);
  visor.position.y = 1.97;
  const g = new THREE.Group();
  g.add(visor);
  return { group: g, mat };
}

export function applySkinToModel(model, skinId) {
  if (!model || !model.bodyMesh) return;
  const skin = getSkinById(skinId) || SKINS[0];

  for (const part of model.shirtParts || []) {
    part.material.color.setHex(skin.shirt);
  }
  for (const part of model.pantsParts || []) {
    part.material.color.setHex(skin.pants);
  }
  if ((!model.shirtParts || !model.shirtParts.length) && model.shirtMat?.color) {
    model.shirtMat.color.setHex(skin.shirt);
  }
  if ((!model.pantsParts || !model.pantsParts.length) && model.pantsMat?.color) {
    model.pantsMat.color.setHex(skin.pants);
  }

  // Recolor cap visor (козырёк) to match shirt color variant
  if (model.visorMat?.color) {
    const base = new THREE.Color(skin.shirt);
    const darker = base.clone().multiplyScalar(0.75);
    model.visorMat.color.copy(darker);
  }

  // Recolor backpack to a complementary skin-derived color
  if (model.backpackMat?.color) {
    const bpColor = new THREE.Color(skin.shirt).offsetHSL(0, -0.1, -0.2);
    model.backpackMat.color.copy(bpColor);
  }

  if (!model.skinAccessories) {
    model.skinAccessories = {};
    const headband = buildHeadband();
    headband.group.visible = false;
    model.bodyMesh.add(headband.group);
    model.skinAccessories.headband = headband;

    const visor = buildVisor();
    visor.group.visible = false;
    model.bodyMesh.add(visor.group);
    model.skinAccessories.visor = visor;
  }

  model.skinAccessories.headband.group.visible = !!skin.headband;
  if (model.skinAccessories.headband && skin.headband) {
    model.skinAccessories.headband.mat.color.setHex(skin.headband);
  }
  model.skinAccessories.visor.group.visible = !!skin.visor;

  model.currentSkinId = skin.id;
}