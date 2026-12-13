import { addCoins } from './coins.js';
import { saveProgressToDesktop } from './skins.js';
import { i18n } from './i18n.js';

const ACHIEVEMENTS_KEY = 'drunkdelivery-achievements';

export const ACHIEVEMENTS = [
  { id: 'first_win', title: 'Первая доставка', desc: 'Заверши первый уровень с доставкой.', reward: 20 },
  { id: 'manhole_fail', title: 'Классика жанра: в люк!', desc: 'Провалийся в канализацию во время доставки.', reward: 15 },
  { id: 'three_stars', title: 'Ювелирная работа: 3 звезды', desc: 'Заверши уровень без потери ни одной коробки.', reward: 50 },
  { id: 'beat_cyber_boss', title: 'Победитель Кибер-босса', desc: 'Обгони Кибер-босса на его же уровне.', reward: 75 },
  { id: 'first_hat', title: 'Модный курьер: первая шапка', desc: 'Купи свою первую шапку в магазине.', reward: 30 },
  { id: 'endless_500', title: 'Марафонец: 500м в Endless', desc: 'Пробеги 500 метров в бесконечном режиме.', reward: 60 },
  { id: 'coop_rope', title: 'Связанные верёвкой', desc: 'Включи кооперативную верёвку с другом.', reward: 40 },
];

function loadUnlocked() {
  try {
    const raw = JSON.parse(localStorage.getItem(ACHIEVEMENTS_KEY));
    return Array.isArray(raw) ? new Set(raw.filter((x) => typeof x === 'string')) : new Set();
  } catch (e) {
    return new Set();
  }
}

function saveUnlocked(set) {
  localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify([...set]));
}

export function loadAchievementsFromDesktop(ids) {
  if (!Array.isArray(ids)) return;
  const set = loadUnlocked();
  for (const id of ids) {
    if (typeof id === 'string' && ACHIEVEMENTS.some((a) => a.id === id)) set.add(id);
  }
  saveUnlocked(set);
}

export function isAchievementUnlocked(id) {
  return loadUnlocked().has(id);
}

function showUnlockNotification(achievement) {
  const el = document.createElement('div');
  Object.assign(el.style, {
    position: 'fixed',
    top: '24px',
    left: '50%',
    transform: 'translateX(-50%) translateY(-16px)',
    zIndex: '1300',
    background: 'linear-gradient(135deg, #ffb703, #ff8800)',
    color: '#111827',
    borderRadius: '14px',
    padding: '16px 28px',
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.35)',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    opacity: '0',
    transition: 'opacity 0.3s ease, transform 0.3s ease',
    pointerEvents: 'none',
    maxWidth: '90vw',
  });
  el.innerHTML = `
    <div style="font-size:34px;">🏆</div>
    <div>
      <div style="font-weight:800;font-size:16px;">${i18n.translate('Достижение получено!')}</div>
      <div style="font-size:14px;opacity:0.9;">${i18n.translate(achievement.title)} · +${achievement.reward} 🪙</div>
    </div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => {
    el.style.opacity = '1';
    el.style.transform = 'translateX(-50%) translateY(0)';
  });
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(-50%) translateY(-16px)';
    setTimeout(() => el.remove(), 350);
  }, 3500);
}

export function unlockAchievement(id) {
  const achievement = ACHIEVEMENTS.find((a) => a.id === id);
  if (!achievement) return false;
  const set = loadUnlocked();
  if (set.has(id)) return false;
  set.add(id);
  saveUnlocked(set);
  addCoins(achievement.reward);
  saveProgressToDesktop({ achievements: [...set] });
  showUnlockNotification(achievement);
  return true;
}

export function openAchievementsModal({ onBack } = {}) {
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '1250',
    background: 'rgba(0, 0, 0, 0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  });

  const card = document.createElement('div');
  Object.assign(card.style, {
    background: '#ffffff',
    color: '#111827',
    borderRadius: '16px',
    padding: '24px 28px',
    width: 'min(560px, 92vw)',
    maxHeight: '80vh',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.45)',
  });

  const title = document.createElement('h2');
  title.textContent = i18n.translate('Достижения');
  Object.assign(title.style, { margin: '0', textAlign: 'center', fontSize: '26px' });
  card.appendChild(title);

  const unlocked = loadUnlocked();
  const list = document.createElement('div');
  Object.assign(list.style, {
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    paddingRight: '4px',
  });

  for (const a of ACHIEVEMENTS) {
    const done = unlocked.has(a.id);
    const row = document.createElement('div');
    Object.assign(row.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
      background: done ? '#ecfdf5' : '#f3f4f6',
      border: done ? '1px solid #10b981' : '1px solid #e5e7eb',
      borderRadius: '12px',
      padding: '12px 16px',
    });
    row.innerHTML = `
      <div>
        <div style="font-weight:700;font-size:15px;">${i18n.translate(a.title)}</div>
        <div style="font-size:13px;color:#4b5563;">${i18n.translate(a.desc)} · ${i18n.translate(`награда +${a.reward} 🪙`)}</div>
      </div>
      <div style="white-space:nowrap;font-weight:700;font-size:14px;color:${done ? '#059669' : '#9ca3af'};">${i18n.translate(done ? 'Выполнено ✅' : 'Не открыто')}</div>`;
    list.appendChild(row);
  }
  card.appendChild(list);

  const backBtn = document.createElement('button');
  backBtn.textContent = i18n.translate('Назад');
  Object.assign(backBtn.style, {
    alignSelf: 'center',
    padding: '10px 32px',
    border: 'none',
    borderRadius: '10px',
    background: '#ffb703',
    color: '#111827',
    fontSize: '15px',
    fontWeight: '700',
    cursor: 'pointer',
  });
  backBtn.addEventListener('click', () => {
    overlay.remove();
    if (onBack) onBack();
  });
  card.appendChild(backBtn);

  overlay.appendChild(card);
  document.body.appendChild(overlay);
}