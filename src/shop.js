import { saveProgressToDesktop, OUTFITS, loadOwnedOutfitIds, loadSelectedOutfitId, buyOutfit, selectOutfit } from './skins.js';
import { getCoins, spendCoins } from './coins.js';
import { i18n } from './i18n.js';
import { VEHICLES, getVehicleById } from './vehicles.js';

const SHOP_KEY = 'drunkdelivery-shop';
const STARS_KEY = 'drunkdelivery-stars';

export const PERKS = [
  { id: 'coinMagnet', name: 'Магнит для монет', emoji: '🧲', cost: 300, desc: 'Притягивает монеты в радиусе 4.5' },
  { id: 'pizzaGlue', name: 'Суперклей для коробок', emoji: '🍕', cost: 450, desc: '-35% раскачка и смещение стопки пицц' },
  { id: 'rescueDrone', name: 'Спасательный дрон', emoji: '🚁', cost: 700, desc: 'Спасает 1 раз за заезд при падении' },
];

export function loadUnlockedPerks() {
  try {
    const settings = JSON.parse(localStorage.getItem('drunkdelivery-settings')) || {};
    if (Array.isArray(settings.unlockedPerks)) return settings.unlockedPerks;
  } catch (e) {}
  const shop = loadShopData();
  return Array.isArray(shop.unlockedPerks) ? shop.unlockedPerks : [];
}

export function hasPerk(id) {
  return loadUnlockedPerks().includes(id);
}

function persistUnlockedPerks(ids) {
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem('drunkdelivery-settings')) || {}; } catch (e) {}
  settings.unlockedPerks = ids;
  localStorage.setItem('drunkdelivery-settings', JSON.stringify(settings));
  const shop = loadShopData();
  shop.unlockedPerks = ids;
  saveShopData(shop);
}

export function buyPerk(id) {
  const perk = PERKS.find((p) => p.id === id);
  if (!perk) return false;
  const unlocked = loadUnlockedPerks();
  if (unlocked.includes(id)) return false;
  if (!spendCoins(perk.cost)) return false;
  persistUnlockedPerks([...unlocked, id]);
  return true;
}

export function loadShopData() {
  try {
    const raw = JSON.parse(localStorage.getItem(SHOP_KEY)) || {};
    return {
      upgrades: { tray: false, boots: false, thermos: false, ...(raw.upgrades || {}) },
      ownedHats: Array.isArray(raw.ownedHats) && raw.ownedHats.length ? raw.ownedHats : ['none'],
      equippedHat: raw.equippedHat || 'none',
      unlockedVehicles: Array.isArray(raw.unlockedVehicles) && raw.unlockedVehicles.length ? raw.unlockedVehicles : ['none'],
      equippedVehicle: raw.equippedVehicle || 'none',
    };
  } catch (e) {
    return { upgrades: {}, ownedHats: [], equippedHat: '', unlockedVehicles: ['none'], equippedVehicle: 'none' };
  }
}

export function loadUnlockedVehicles() {
  return loadShopData().unlockedVehicles;
}

export function loadEquippedVehicleId() {
  const d = loadShopData();
  if (d.equippedVehicle !== 'none' && !d.unlockedVehicles.includes(d.equippedVehicle)) return 'none';
  return d.equippedVehicle || 'none';
}

export function saveShopData(data) {
  const clean = { ...data, coins: getCoins(), stars: loadStars() };
  localStorage.setItem(SHOP_KEY, JSON.stringify(clean));
  saveProgressToDesktop({ shopData: data, coins: getCoins(), stars: loadStars() });
}

export function syncShopFromDesktop(desktopData) {
  if (desktopData?.shopData && typeof desktopData.shopData === 'object') {
    localStorage.setItem(SHOP_KEY, JSON.stringify(desktopData.shopData));
  }
  if (typeof desktopData?.coins === 'number' && Number.isFinite(desktopData.coins)) {
    localStorage.setItem('drunkdelivery-coins', String(Math.max(0, Math.floor(desktopData.coins))));
  }
  if (desktopData?.stars && typeof desktopData.stars === 'object') {
    localStorage.setItem(STARS_KEY, JSON.stringify(desktopData.stars));
  }
}

export function getShopBonuses() {
  const data = loadShopData();
  return {
    stabilityBonus: data.upgrades.tray ? 1.2 : 1,
    jumpBonus: data.upgrades.boots ? 1.15 : 1,
    buffDurationBonus: data.upgrades.thermos ? 1.3 : 1,
    equippedHat: data.equippedHat || 'none',
  };
}

export function getStarsTotal() {
  return Object.values(loadStars()).reduce((a, b) => a + (Number(b) || 0), 0);
}

function loadStars() {
  try {
    return JSON.parse(localStorage.getItem(STARS_KEY)) || {};
  } catch (e) {
    return {};
  }
}

export function openShopModal({ onUpdate, onBack }) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0, 0, 0, 0.7); display: flex; align-items: center; justify-content: center; z-index: 1250;';

  const card = document.createElement('div');
  Object.assign(card.style, {
    background: '#fff',
    borderRadius: '20px',
    padding: '32px',
    minWidth: '480px',
    maxWidth: '600px',
    maxHeight: '85vh',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    boxShadow: '0 12px 48px rgba(0,0,0,0.6)',
  });

  const balanceRow = document.createElement('div');
  Object.assign(balanceRow.style, { display: 'flex', justifyContent: 'center', gap: '24px', fontSize: '18px', fontWeight: 'bold' });
  balanceRow.innerHTML = `<span>🪙 ${getCoins()}</span><span>⭐ ${getStarsTotal()}</span>`;

  const tabsRow = document.createElement('div');
  Object.assign(tabsRow.style, { display: 'flex', gap: '8px' });
  let activeTab = 'upgrades';
  const tabBtns = [];
  for (const [id, label] of [['upgrades', 'Улучшения'], ['perks', 'Перки'], ['hats', 'Шапки'], ['outfits', 'Костюмы'], ['vehicles', 'Транспорт']]) {
    const btn = document.createElement('button');
    btn.textContent = i18n.translate(label);
    Object.assign(btn.style, { flex: '1', padding: '10px 20px', border: 'none', borderRadius: '8px', background: id === activeTab ? '#ffb703' : '#e0e0e0', fontWeight: 'bold', cursor: 'pointer' });
    btn.addEventListener('click', () => {
      activeTab = id;
      tabBtns.forEach((b) => b.style.background = '#e0e0e0');
      btn.style.background = '#ffb703';
      render();
    });
    tabsRow.appendChild(btn);
    tabBtns.push(btn);
  }

  const content = document.createElement('div');
  Object.assign(content.style, { flex: '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' });

  function refreshBalance() {
    balanceRow.innerHTML = `<span>🪙 ${getCoins()}</span><span>⭐ ${getStarsTotal()}</span>`;
  }

  function render() {
    content.innerHTML = '';
    if (activeTab === 'upgrades') {
      const upgrades = [
        { id: 'tray', name: 'Короб-термос', emoji: '📦', cost: 50, desc: '+20% стабильность' },
        { id: 'boots', name: 'Ботинки', emoji: '👟', cost: 35, desc: '+15% прыжок' },
        { id: 'thermos', name: 'Термос', emoji: '☕', cost: 45, desc: '+30% длительность бонусов' },
      ];
      for (const u of upgrades) {
        const card = document.createElement('div');
        Object.assign(card.style, { background: '#f9fafb', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' });
        const info = document.createElement('div');
        Object.assign(info.style, { flex: '1' });
        info.innerHTML = `<div style="font-size: 20px; font-weight: bold;">${u.emoji} ${i18n.translate(u.name)}</div><div style="font-size: 13px; color: #6b7280;">${i18n.translate(u.desc)}</div>`;
        const btn = document.createElement('button');
        if (loadShopData().upgrades[u.id]) {
          btn.textContent = i18n.translate('Куплено');
          Object.assign(btn.style, { background: '#10b981', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
        } else {
          btn.textContent = i18n.translate(`Купить (${u.cost})`);
          Object.assign(btn.style, { background: '#ffb703', color: '#1f2937', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
          btn.addEventListener('click', () => {
            if (spendCoins(u.cost)) {
              const d = loadShopData();
              d.upgrades[u.id] = true;
              saveShopData(d);
              render();
              onUpdate?.();
            } else {
              alert(i18n.translate('Недостаточно монет'));
            }
          });
        }
        card.appendChild(info);
        card.appendChild(btn);
        content.appendChild(card);
      }
    } else if (activeTab === 'perks') {
      const unlocked = loadUnlockedPerks();
      for (const p of PERKS) {
        const card = document.createElement('div');
        Object.assign(card.style, { background: '#f9fafb', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' });
        const info = document.createElement('div');
        Object.assign(info.style, { flex: '1' });
        info.innerHTML = `<div style="font-size: 20px; font-weight: bold;">${p.emoji} ${i18n.translate(p.name)}</div><div style="font-size: 13px; color: #6b7280;">${i18n.translate(p.desc)}</div>`;
        const btn = document.createElement('button');
        if (unlocked.includes(p.id)) {
          btn.textContent = i18n.translate('Куплено');
          Object.assign(btn.style, { background: '#10b981', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
        } else {
          btn.textContent = i18n.translate(`Купить (${p.cost})`);
          Object.assign(btn.style, { background: '#ffb703', color: '#1f2937', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
          btn.addEventListener('click', () => {
            if (buyPerk(p.id)) {
              refreshBalance();
              render();
              onUpdate?.();
            } else {
              alert(i18n.translate('Недостаточно монет'));
            }
          });
        }
        card.appendChild(info);
        card.appendChild(btn);
        content.appendChild(card);
      }
    } else if (activeTab === 'hats') {
      const hats = [
        { id: 'none', name: 'Без шапки', emoji: '🚫' },
        { id: 'chef', name: 'Повар', emoji: '👨‍🍳', cost: 40 },
        { id: 'cowboy', name: 'Ковбой', emoji: '🤠', cost: 60 },
        { id: 'propeller', name: 'Пропеллер', emoji: '🚁', cost: 80 },
        { id: 'crown', name: 'Корона', emoji: '👑', cost: 120 },
      ];
      for (const h of hats) {
        const card = document.createElement('div');
        Object.assign(card.style, { background: '#f9fafb', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' });
        const info = document.createElement('div');
        Object.assign(info.style, { flex: '1' });
        info.innerHTML = `<div style="font-size: 20px; font-weight: bold;">${h.emoji} ${i18n.translate(h.name)}</div>`;
        const btn = document.createElement('button');
        const d = loadShopData();
        const owned = d.ownedHats.includes(h.id);
        if (d.equippedHat === h.id) {
          btn.textContent = i18n.translate('Надето');
          Object.assign(btn.style, { background: '#10b981', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
        } else if (owned) {
          btn.textContent = i18n.translate('Надеть');
          Object.assign(btn.style, { background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
          btn.addEventListener('click', () => {
            d.equippedHat = h.id;
            saveShopData(d);
            saveProgressToDesktop({ equippedHat: h.id, hats: d.ownedHats });
            render();
            onUpdate?.();
          });
        } else if (h.cost) {
          btn.textContent = i18n.translate(`Купить (${h.cost})`);
          Object.assign(btn.style, { background: '#ffb703', color: '#1f2937', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
          btn.addEventListener('click', () => {
            if (spendCoins(h.cost)) {
              d.ownedHats.push(h.id);
              d.equippedHat = h.id;
              saveShopData(d);
              saveProgressToDesktop({ equippedHat: h.id, hats: d.ownedHats });
              render();
              onUpdate?.();
            } else {
              alert(i18n.translate('Недостаточно монет'));
            }
          });
        }
        card.appendChild(info);
        if (btn.textContent) card.appendChild(btn);
        content.appendChild(card);
      }
    } else if (activeTab === 'vehicles') {
      const d = loadShopData();
      for (const v of VEHICLES) {
        const card = document.createElement('div');
        Object.assign(card.style, { background: '#f9fafb', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' });
        const info = document.createElement('div');
        Object.assign(info.style, { flex: '1' });
        const stats = [];
        if (v.speedMult !== 1) stats.push(`${i18n.translate('Скорость')}: ×${v.speedMult}`);
        if (v.jumpMult !== 1) stats.push(`${i18n.translate('Прыжок')}: ×${v.jumpMult}`);
        if (v.wobbleMult > 1) stats.push(`${i18n.translate('Раскачка пицц')}: +${Math.round((v.wobbleMult - 1) * 100)}%`);
        info.innerHTML = `<div style="font-size: 20px; font-weight: bold;">${v.emoji} ${i18n.translate(v.name)}</div>` +
          (stats.length ? `<div style="font-size: 13px; color: #6b7280;">${stats.join(' · ')}</div>` : '');
        const btn = document.createElement('button');
        if (d.equippedVehicle === v.id) {
          btn.textContent = i18n.translate('Надето');
          Object.assign(btn.style, { background: '#10b981', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
        } else if (d.unlockedVehicles.includes(v.id)) {
          btn.textContent = i18n.translate('Надеть');
          Object.assign(btn.style, { background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
          btn.addEventListener('click', () => {
            d.equippedVehicle = v.id;
            saveShopData(d);
            saveProgressToDesktop({ equippedVehicle: v.id, unlockedVehicles: d.unlockedVehicles });
            render();
            onUpdate?.();
          });
        } else if (v.cost > 0) {
          btn.textContent = i18n.translate(`Купить (${v.cost})`);
          Object.assign(btn.style, { background: '#ffb703', color: '#1f2937', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
          btn.addEventListener('click', () => {
            if (spendCoins(v.cost)) {
              d.unlockedVehicles.push(v.id);
              d.equippedVehicle = v.id;
              saveShopData(d);
              saveProgressToDesktop({ equippedVehicle: v.id, unlockedVehicles: d.unlockedVehicles });
              refreshBalance();
              render();
              onUpdate?.();
            } else {
              alert(i18n.translate('Недостаточно монет'));
            }
          });
        }
        card.appendChild(info);
        if (btn.textContent) card.appendChild(btn);
        content.appendChild(card);
      }
    } else {
      const SHOP_OUTFIT_REPLACEMENTS = [
        { match: /ninja/i, id: 'firefighter', name: 'Пожарный', emoji: '🚒', cost: 250, jacket: 0xd62828, pants: 0xffb703 },
        { match: /vip|golden/i, id: 'astronaut', name: 'Космонавт', emoji: '🧑‍🚀', cost: 500, jacket: 0xffffff, pants: 0x1fb8c4 },
      ];
      const outfits = OUTFITS.map((o) => {
        const key = `${o.id} ${o.name}`;
        const rep = SHOP_OUTFIT_REPLACEMENTS.find((r) => r.match.test(key));
        return rep ? { ...o, name: rep.name, emoji: rep.emoji, jacket: rep.jacket, pants: rep.pants } : o;
      });
      const owned = loadOwnedOutfitIds();
      const selected = loadSelectedOutfitId();
      for (const o of outfits) {
        const card = document.createElement('div');
        Object.assign(card.style, { background: '#f9fafb', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' });
        const swatch = document.createElement('div');
        Object.assign(swatch.style, { width: '36px', height: '36px', borderRadius: '8px', flexShrink: '0', background: `linear-gradient(135deg, #${o.jacket.toString(16).padStart(6, '0')} 50%, #${o.pants.toString(16).padStart(6, '0')} 50%)` });
        const info = document.createElement('div');
        Object.assign(info.style, { flex: '1' });
        info.innerHTML = `<div style="font-size: 20px; font-weight: bold;">${o.emoji} ${i18n.translate(o.name)}</div>`;
        const btn = document.createElement('button');
        if (selected === o.id) {
          btn.textContent = i18n.translate('Надето');
          Object.assign(btn.style, { background: '#10b981', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
        } else if (owned.includes(o.id)) {
          btn.textContent = i18n.translate('Надеть');
          Object.assign(btn.style, { background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
          btn.addEventListener('click', () => {
            selectOutfit(o.id);
            saveProgressToDesktop({ equippedOutfit: o.id, outfits: { owned: loadOwnedOutfitIds(), equipped: o.id } });
            render();
            onUpdate?.();
          });
        } else if (o.cost) {
          btn.textContent = i18n.translate(`Купить (${o.cost})`);
          Object.assign(btn.style, { background: '#ffb703', color: '#1f2937', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 'bold' });
          btn.addEventListener('click', () => {
            if (spendCoins(o.cost)) {
              buyOutfit(o.id);
              selectOutfit(o.id);
              saveShopData(loadShopData());
              saveProgressToDesktop({ equippedOutfit: o.id, outfits: { owned: loadOwnedOutfitIds(), equipped: o.id } });
              refreshBalance();
              render();
              onUpdate?.();
            } else {
              alert(i18n.translate('Недостаточно монет'));
            }
          });
        }
        card.appendChild(swatch);
        card.appendChild(info);
        if (btn.textContent) card.appendChild(btn);
        content.appendChild(card);
      }
    }
  }

  render();

  const backBtn = document.createElement('button');
  backBtn.textContent = i18n.translate('Назад');
  Object.assign(backBtn.style, { padding: '12px 32px', background: '#e0e0e0', border: 'none', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' });
  backBtn.addEventListener('click', () => { overlay.remove(); onBack?.(); });

  card.appendChild(balanceRow);
  card.appendChild(tabsRow);
  card.appendChild(content);
  card.appendChild(backBtn);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
}