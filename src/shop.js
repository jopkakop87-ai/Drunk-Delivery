import { saveProgressToDesktop, OUTFITS, loadOwnedOutfitIds, loadSelectedOutfitId, buyOutfit, selectOutfit } from './skins.js';
import { getCoins, spendCoins } from './coins.js';
import { i18n } from './i18n.js';

const SHOP_KEY = 'drunkdelivery-shop';
const STARS_KEY = 'drunkdelivery-stars';

export function loadShopData() {
  try {
    const raw = JSON.parse(localStorage.getItem(SHOP_KEY)) || {};
    return {
      upgrades: { tray: false, boots: false, thermos: false, ...(raw.upgrades || {}) },
      ownedHats: Array.isArray(raw.ownedHats) && raw.ownedHats.length ? raw.ownedHats : ['none'],
      equippedHat: raw.equippedHat || 'none',
    };
  } catch (e) {
    return { upgrades: {}, ownedHats: [], equippedHat: '' };
  }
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
  for (const [id, label] of [['upgrades', 'Улучшения'], ['hats', 'Шапки'], ['outfits', 'Костюмы']]) {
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