import { i18n } from './i18n.js';
import { getLevelsCleared } from './skins.js';
import { isSecretFound } from './secrets.js';

const STARS_KEY = 'drunkdelivery-stars';
const CLEARED_KEY = 'drunkdelivery-levels-cleared';

let levelsClearedUnlocked = false;
try {
  const rawCleared = Number(localStorage.getItem(CLEARED_KEY)) || 0;
  if (rawCleared >= 12) levelsClearedUnlocked = true;
} catch (e) {}

function loadStars() {
  try {
    const raw = localStorage.getItem(STARS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch (e) {
    return {};
  }
}

export function saveLevelStars(levelIndex, stars) {
  const map = loadStars();
  const prev = map[levelIndex] || 0;
  if (stars > prev) {
    map[levelIndex] = stars;
    localStorage.setItem(STARS_KEY, JSON.stringify(map));
  }
}

export function getLevelStars(levelIndex) {
  return loadStars()[levelIndex] || 0;
}

const CARGO_LABELS = {
  watermelon: 'Арбузы',
  aquarium: 'Аквариум с рыбкой',
  firework: 'Фейерверки',
  cement: 'Мешки цемента',
  neon_soda: 'Неоновая газировка',
};

function renderStars(count) {
  let out = '';
  for (let i = 0; i < 3; i++) {
    out += i < count ? '★' : '☆';
  }
  return out;
}

export function openLevelSelect({ levels, onSelectLevel, onBack }) {
  const overlay = document.createElement('div');
  overlay.id = 'level-select-overlay';
  overlay.style.cssText = 'position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(15, 23, 42, 0.72); display: flex; align-items: center; justify-content: center; z-index: 9999;';

  const card = document.createElement('div');
  Object.assign(card.style, {
    background: '#fff',
    borderRadius: '20px',
    padding: '36px',
    minWidth: '520px',
    maxWidth: '720px',
    maxHeight: '85vh',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
    boxShadow: '0 12px 48px rgba(0,0,0,0.6)',
  });

  const title = document.createElement('h2');
  title.textContent = i18n.translate('Выбор уровня');
  Object.assign(title.style, {
    margin: '0',
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
  });

  const grid = document.createElement('div');
  Object.assign(grid.style, {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
    gap: '16px',
    overflowY: 'auto',
    flex: '1',
  });

  function buildGrid() {
    grid.textContent = '';
    const stars = loadStars();
    const cleared = getLevelsCleared();
    if (cleared >= 12) levelsClearedUnlocked = true;

    levels.forEach((level, index) => {
      const prevStars = stars[index - 1] || 0;
      const metropolisGate = level.cyberMetropolis ? cleared >= 12 : false;
      const winterGate = level.winterIce ? cleared >= 16 : false;
      const droneGate = (index + 1 === 20) ? cleared >= 19 : false;
      const locked = metropolisGate
        ? !levelsClearedUnlocked && cleared < 12
        : winterGate
          ? !(prevStars > 0 || index <= cleared)
          : droneGate
            ? !(prevStars > 0 || index <= cleared)
            : !levelsClearedUnlocked && index > 0 && !(prevStars > 0 || index <= cleared);

      const cardEl = document.createElement('div');
      Object.assign(cardEl.style, {
        background: level.winterIce ? '#e8f4fc' : (locked ? '#e0e0e0' : '#f5f5f5'),
        borderRadius: '12px',
        padding: '16px',
        cursor: locked ? 'not-allowed' : 'pointer',
        opacity: locked ? '0.6' : '1',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        transition: 'transform 0.2s, box-shadow 0.2s',
      });

      const num = document.createElement('div');
      num.textContent = locked ? '🔒' : level.winterIce && index >= 16 ? `❄️ ${index + 1}` : (index + 1 === 20 ? `🚁 ${index + 1}` : `${index + 1}`);
      Object.assign(num.style, {
        fontSize: '24px',
        fontWeight: 'bold',
        color: '#333',
        textAlign: 'center',
      });

      const name = document.createElement('div');
      name.textContent = i18n.translate(level.name);
      Object.assign(name.style, {
        fontSize: '15px',
        fontWeight: 'bold',
        color: '#555',
        textAlign: 'center',
      });

      const cargoLabel = CARGO_LABELS[level.cargoType] || 'Пицца';
      const cargoEl = document.createElement('div');
      cargoEl.textContent = i18n.translate(cargoLabel);
      Object.assign(cargoEl.style, {
        fontSize: '13px',
        color: '#777',
        textAlign: 'center',
      });

      const starsEl = document.createElement('div');
      const earned = stars[index] || 0;
      starsEl.textContent = renderStars(earned);
      Object.assign(starsEl.style, {
        fontSize: '20px',
        color: earned > 0 ? '#ffb703' : '#ddd',
        textAlign: 'center',
        letterSpacing: '4px',
      });

      cardEl.appendChild(num);
      cardEl.appendChild(name);
      cardEl.appendChild(cargoEl);
      cardEl.appendChild(starsEl);

      if (isSecretFound(index)) {
        const medal = document.createElement('div');
        medal.textContent = '🏅';
        Object.assign(medal.style, {
          position: 'absolute',
          top: '6px',
          right: '8px',
          fontSize: '18px',
        });
        cardEl.style.position = 'relative';
        cardEl.appendChild(medal);
      }

      cardEl.addEventListener('mouseenter', () => {
        if (locked) return;
        cardEl.style.transform = 'translateY(-2px)';
        cardEl.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)';
      });
      cardEl.addEventListener('mouseleave', () => {
        cardEl.style.transform = '';
        cardEl.style.boxShadow = '';
      });

      cardEl.addEventListener('click', () => {
        if (locked) return;
        overlay.remove();
        if (onSelectLevel) onSelectLevel(index);
      });

      grid.appendChild(cardEl);
    });
  }

  buildGrid();

  const backBtn = document.createElement('button');
  backBtn.textContent = i18n.translate('Назад');
  Object.assign(backBtn.style, {
    padding: '12px 32px',
    background: '#e0e0e0',
    border: 'none',
    borderRadius: '10px',
    color: '#333',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    alignSelf: 'center',
  });

  backBtn.addEventListener('mouseenter', () => {
    backBtn.style.background = '#d0d0d0';
  });
  backBtn.addEventListener('mouseleave', () => {
    backBtn.style.background = '#e0e0e0';
  });

  backBtn.addEventListener('click', () => {
    overlay.remove();
    if (onBack) onBack();
  });

  card.appendChild(title);
  card.appendChild(grid);
  card.appendChild(backBtn);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
}