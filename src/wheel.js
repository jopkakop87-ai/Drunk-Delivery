import { i18n } from './i18n.js';
import { getCoins, spendCoins, addCoins } from './coins.js';
import { saveProgressToDesktop } from './skins.js';

const SPIN_COST = 100;
const MAX_SPINS_PER_DAY = 3;
const SECTORS = [10, 25, 50, 80, 150, 300];
const COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f78c6b'];

const SPINS_KEY = 'drunkdelivery-wheel-state';

let totalRotation = 0;

function getTodayKey() {
  return new Date().toDateString();
}

function persistWheelState(state) {
  try {
    localStorage.setItem(SPINS_KEY, JSON.stringify(state));
  } catch (e) {}
  saveProgressToDesktop({ wheelState: state });
}

function normalizeWheelState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const date = typeof raw.date === 'string' ? raw.date : '';
  let count = parseInt(raw.count, 10);
  if (!Number.isFinite(count) || count < 0) count = 0;
  if (count > MAX_SPINS_PER_DAY) count = MAX_SPINS_PER_DAY;
  return { date, count };
}

function getWheelState() {
  try {
    const raw = normalizeWheelState(JSON.parse(localStorage.getItem(SPINS_KEY)));
    if (raw && raw.date === getTodayKey()) {
      return { date: raw.date, count: raw.count };
    }
  } catch (e) {}

  try {
    const settings = JSON.parse(localStorage.getItem('drunkdelivery-settings')) || {};
    const fromDisk = normalizeWheelState(settings.wheelState);
    if (fromDisk && fromDisk.date === getTodayKey()) {
      persistWheelState(fromDisk);
      return fromDisk;
    }
  } catch (e) {}

  const fresh = { date: getTodayKey(), count: 0 };
  persistWheelState(fresh);
  return fresh;
}

function markSpinUsed() {
  const state = getWheelState();
  if (state.count >= MAX_SPINS_PER_DAY) return state;
  state.count += 1;
  persistWheelState(state);
  return state;
}

function isFreeSpinAvailable() {
  return getWheelState().count === 0;
}

function showToast(text) {
  const msg = document.createElement('div');
  msg.textContent = text;
  Object.assign(msg.style, {
    position: 'fixed',
    top: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: '#111827',
    color: '#fff',
    padding: '12px 24px',
    borderRadius: '12px',
    fontSize: '16px',
    fontWeight: '700',
    zIndex: '1300',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
  });
  document.body.appendChild(msg);
  setTimeout(() => msg.remove(), 3000);
}

function updateHudCoins() {
  window.dispatchEvent(new CustomEvent('coins-changed', { detail: getCoins() }));
}

export function openLuckyWheelModal({ onBack } = {}) {
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    background: 'rgba(0, 0, 0, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: '1250',
  });

  const card = document.createElement('div');
  Object.assign(card.style, {
    background: '#ffffff',
    color: '#111827',
    borderRadius: '24px',
    padding: '28px 36px',
    textAlign: 'center',
    boxShadow: '0 12px 40px rgba(0, 0, 0, 0.45)',
    position: 'relative',
    maxWidth: '90vw',
  });

  const title = document.createElement('h2');
  title.textContent = i18n.translate('Колесо удачи');
  Object.assign(title.style, { margin: '0 0 8px', fontSize: '28px' });

  const coinsDisplay = document.createElement('div');
  coinsDisplay.id = 'wheel-coins-display';
  Object.assign(coinsDisplay.style, {
    marginBottom: '16px',
    padding: '8px 18px',
    display: 'inline-block',
    background: '#fef3c7',
    borderRadius: '999px',
    fontSize: '18px',
    fontWeight: '700',
    color: '#92400e',
  });

  function refreshCoinsUI() {
    coinsDisplay.textContent = `🪙 ${getCoins()}`;
    updateHudCoins();
  }

  const wheelWrap = document.createElement('div');
  Object.assign(wheelWrap.style, {
    position: 'relative',
    width: '300px',
    height: '300px',
    margin: '0 auto 24px',
  });

  const arrow = document.createElement('div');
  arrow.textContent = '▼';
  Object.assign(arrow.style, {
    position: 'absolute',
    top: '-6px',
    left: '50%',
    transform: 'translateX(-50%)',
    fontSize: '34px',
    color: '#111827',
    zIndex: '2',
    textShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
    lineHeight: '1',
  });

  const wheel = document.createElement('div');
  Object.assign(wheel.style, {
    width: '300px',
    height: '300px',
    borderRadius: '50%',
    border: '8px solid #ffb703',
    boxShadow: 'inset 0 0 20px rgba(0, 0, 0, 0.2), 0 6px 18px rgba(0, 0, 0, 0.25)',
    position: 'relative',
    overflow: 'hidden',
    transform: 'rotate(0deg)',
  });

  const conicStops = [];
  for (let i = 0; i < SECTORS.length; i++) {
    conicStops.push(`${COLORS[i]} ${(i * 60)}deg ${((i + 1) * 60)}deg`);
  }
  wheel.style.background = `conic-gradient(${conicStops.join(', ')})`;

  SECTORS.forEach((value, i) => {
    const slot = document.createElement('div');
    Object.assign(slot.style, {
      position: 'absolute',
      inset: '0',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      paddingTop: '22px',
      transformOrigin: 'center center',
    });
    slot.style.transform = `rotate(${i * 60 + 30}deg)`;

    const label = document.createElement('div');
    label.textContent = `+${value} 🪙`;
    Object.assign(label.style, {
      fontSize: '18px',
      fontWeight: '700',
      color: '#fff',
      textShadow: '0 2px 4px rgba(0, 0, 0, 0.5)',
    });

    slot.appendChild(label);
    wheel.appendChild(slot);
  });

  const hub = document.createElement('div');
  Object.assign(hub.style, {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '48px',
    height: '48px',
    borderRadius: '50%',
    background: '#ffb703',
    border: '4px solid #fff',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
    zIndex: '1',
  });

  wheelWrap.appendChild(arrow);
  wheelWrap.appendChild(wheel);
  wheelWrap.appendChild(hub);

  const spinBtn = document.createElement('button');
  Object.assign(spinBtn.style, {
    padding: '14px 32px',
    background: '#ffb703',
    border: 'none',
    borderRadius: '12px',
    color: '#111827',
    fontSize: '18px',
    fontWeight: '700',
    cursor: 'pointer',
    marginBottom: '16px',
  });

  let spinning = false;

  getWheelState();

  function updateSpinLabel() {
    const used = getWheelState().count;
    if (used >= MAX_SPINS_PER_DAY) {
      spinBtn.disabled = true;
      Object.assign(spinBtn.style, { background: '#9ca3af', color: '#4b5563', cursor: 'not-allowed' });
      spinBtn.textContent = `Попытки на сегодня закончились! (${MAX_SPINS_PER_DAY}/${MAX_SPINS_PER_DAY})`;
      return;
    }
    spinBtn.disabled = spinning;
    Object.assign(spinBtn.style, { background: '#ffb703', color: '#111827', cursor: 'pointer' });
    const remaining = MAX_SPINS_PER_DAY - used;
    if (used === 0) {
      spinBtn.textContent = `${i18n.translate('Крутить бесплатно! 🎁')} (${remaining}/${MAX_SPINS_PER_DAY})`;
    } else {
      spinBtn.textContent = `${i18n.translate('Крутить за 100 🪙')} (${remaining}/${MAX_SPINS_PER_DAY})`;
    }
  }

  function finishSpin(finalAngle) {
    const currentAngle = finalAngle % 360;
    const pointerAngle = ((-currentAngle % 360) + 360) % 360;
    const index = Math.floor(pointerAngle / 60) % SECTORS.length;
    const prize = SECTORS[index];
    addCoins(prize);
    saveProgressToDesktop({ coins: getCoins(), wheelState: getWheelState() });
    refreshCoinsUI();
    showToast(`${i18n.translate('🎉 Поздравляем!')} +${prize} 🪙`);
    spinning = false;
    updateSpinLabel();
  }

  spinBtn.addEventListener('click', () => {
    if (spinning) return;

    const state = getWheelState();
    if (state.count >= MAX_SPINS_PER_DAY) {
      updateSpinLabel();
      return;
    }

    const free = isFreeSpinAvailable();
    if (!free && (getCoins() < SPIN_COST || !spendCoins(SPIN_COST))) {
      showToast(i18n.translate('Недостаточно монет!'));
      return;
    }

    markSpinUsed();

    spinning = true;
    spinBtn.disabled = true;
    totalRotation += 1440 + Math.floor(Math.random() * 360);
    wheel.style.transition = 'transform 3.5s cubic-bezier(0.15, 0.85, 0.25, 1)';
    wheel.style.transform = `rotate(${totalRotation}deg)`;
    setTimeout(() => finishSpin(totalRotation), 3600);

    if (!free) {
      saveProgressToDesktop({ coins: getCoins(), wheelState: getWheelState() });
    }
    refreshCoinsUI();
  });

  const backBtn = document.createElement('button');
  backBtn.textContent = i18n.translate('Назад');
  Object.assign(backBtn.style, {
    display: 'block',
    margin: '0 auto',
    padding: '10px 24px',
    background: '#e5e7eb',
    border: 'none',
    borderRadius: '12px',
    color: '#111827',
    fontSize: '15px',
    fontWeight: '700',
    cursor: 'pointer',
  });
  backBtn.addEventListener('click', () => {
    overlay.remove();
    if (onBack) onBack();
  });

  card.appendChild(title);
  card.appendChild(coinsDisplay);
  card.appendChild(wheelWrap);
  card.appendChild(spinBtn);
  card.appendChild(backBtn);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  updateSpinLabel();
  refreshCoinsUI();

  return { close: () => overlay.remove() };
}