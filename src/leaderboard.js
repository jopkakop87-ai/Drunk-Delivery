import { getProfile } from './profile.js';
import { i18n } from './i18n.js';

const DB_URL = 'https://drunk-delivery-default-rtdb.firebaseio.com/leaderboard';

function getPlayerProfile() {
  const profile = getProfile();
  return { playerId: profile.playerId, nickname: typeof profile.nickname === 'string' ? profile.nickname : '' };
}

export async function submitPlayerScore({ endlessBest, totalStars }) {
  try {
    const { playerId, nickname } = getPlayerProfile();
    if (!playerId) return;
    await fetch(`${DB_URL}/${encodeURIComponent(playerId)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname,
        endlessBest: Math.min(15000, Math.round(endlessBest || 0)),
        totalStars: Math.min(36, Math.round(totalStars || 0)),
        updatedAt: Date.now(),
      }),
    });
  } catch (e) {}
}

let stylesInjected = false;

function injectStyles() {
  if (stylesInjected) return;
  stylesInjected = true;
  const style = document.createElement('style');
  style.id = 'leaderboard-styles';
  style.textContent = `
    .dd-lb-overlay {
      position: fixed;
      inset: 0;
      z-index: 1250;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(0, 0, 0, 0.7);
    }
    .dd-lb-modal {
      background: linear-gradient(160deg, #1f2937, #111827);
      border: 2px solid #ffb703;
      border-radius: 18px;
      padding: 24px 28px;
      width: min(560px, 92vw);
      max-height: 85vh;
      display: flex;
      flex-direction: column;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.6);
      color: #fff;
    }
    .dd-lb-modal h2 { color: #ffb703; margin: 0 0 14px; font-size: 24px; text-align: center; text-shadow: 0 2px 8px rgba(0,0,0,0.5); }
    .dd-lb-tabs { display: flex; gap: 10px; justify-content: center; margin-bottom: 14px; }
    .dd-lb-tab {
      padding: 8px 18px;
      border: 2px solid #4b5563;
      border-radius: 10px;
      background: #0f172a;
      color: #fff;
      font-weight: 700;
      cursor: pointer;
    }
    .dd-lb-tab.active { border-color: #ffb703; background: #ffb703; color: #111827; }
    .dd-lb-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
    .dd-lb-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 14px;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.7);
      font-size: 16px;
    }
    .dd-lb-row .dd-lb-place { width: 42px; text-align: center; font-weight: 800; flex-shrink: 0; }
    .dd-lb-row .dd-lb-nick { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
    .dd-lb-row .dd-lb-score { font-weight: 700; color: #ffb703; flex-shrink: 0; }
    .dd-lb-row.place-1 { background: linear-gradient(90deg, rgba(255, 215, 0, 0.35), rgba(255, 215, 0, 0.1)); border: 1px solid #ffd700; }
    .dd-lb-row.place-2 { background: linear-gradient(90deg, rgba(192, 192, 192, 0.3), rgba(192, 192, 192, 0.08)); border: 1px solid #c0c0c0; }
    .dd-lb-row.place-3 { background: linear-gradient(90deg, rgba(205, 127, 50, 0.3), rgba(205, 127, 50, 0.08)); border: 1px solid #cd7f32; }
    .dd-lb-row.is-me { outline: 2px solid #4ade80; }
    .dd-lb-status { text-align: center; color: #9ca3af; padding: 30px 0; font-size: 16px; }
    .dd-lb-you-rank { text-align: center; margin-bottom: 12px; font-weight: 700; color: #4ade80; min-height: 20px; }
    .dd-lb-close {
      align-self: center;
      padding: 10px 32px;
      background: #ffb703;
      border: none;
      border-radius: 12px;
      color: #111827 !important;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .dd-lb-close:hover { background: #ffc93c; }`;
  document.head.appendChild(style);
}

const MEDALS = ['🥇', '🥈', '🥉'];

function renderList(container, entries, myPlayerId, mode) {
  container.textContent = '';
  if (!entries.length) {
    const empty = document.createElement('div');
    empty.className = 'dd-lb-status';
    empty.textContent = i18n.translate('Пока нет игроков в рейтинге');
    container.appendChild(empty);
    return;
  }
  entries.slice(0, 20).forEach((entry, idx) => {
    const row = document.createElement('div');
    row.className = 'dd-lb-row';
    if (idx < 3) row.classList.add(`place-${idx + 1}`);
    if (entry.id && entry.id === myPlayerId) row.classList.add('is-me');

    const place = document.createElement('span');
    place.className = 'dd-lb-place';
    place.textContent = idx < 3 ? MEDALS[idx] : `#${idx + 1}`;

    const nick = document.createElement('span');
    nick.className = 'dd-lb-nick';
    const baseNick = entry.nickname || i18n.translate('Курьер');
    nick.textContent = entry.id === myPlayerId ? `${i18n.translate('Ты')} (${baseNick})` : baseNick;

    const score = document.createElement('span');
    score.className = 'dd-lb-score';
    score.textContent = mode === 'endless'
      ? `${Math.round(entry.endlessBest || 0)} м`
      : `⭐ ${entry.totalStars || 0}`;

    row.appendChild(place);
    row.appendChild(nick);
    row.appendChild(score);
    container.appendChild(row);
  });
}

export function openLeaderboardModal() {
  injectStyles();
  const overlay = document.createElement('div');
  overlay.className = 'dd-lb-overlay';
  const modal = document.createElement('div');
  modal.className = 'dd-lb-modal';
  modal.innerHTML = `
    <h2>${i18n.translate('🏆 Топ игроков')}</h2>
    <div class="dd-lb-tabs">
      <button class="dd-lb-tab active" data-mode="endless">${i18n.translate('Endless Mode (м)')}</button>
      <button class="dd-lb-tab" data-mode="stars">${i18n.translate('Звёзды ⭐')}</button>
    </div>
    <div class="dd-lb-you-rank"></div>
    <div class="dd-lb-list"><div class="dd-lb-status">${i18n.translate('Загрузка рейтинга...')}</div></div>
    <button class="dd-lb-close">${i18n.translate('Закрыть')}</button>
  `;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const listEl = modal.querySelector('.dd-lb-list');
  const rankEl = modal.querySelector('.dd-lb-you-rank');
  let mode = 'endless';
  let entries = [];
  let closed = false;

  function close() {
    closed = true;
    overlay.remove();
  }

  modal.querySelector('.dd-lb-close').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  const escHandler = (e) => {
    if (e.key !== 'Escape') return;
    window.removeEventListener('keydown', escHandler);
    close();
  };
  window.addEventListener('keydown', escHandler);

  function updateYouRank() {
    rankEl.textContent = '';
    const myId = getPlayerProfile().playerId;
    if (!myId) return;
    const idx = entries.findIndex((e) => e.id === myId);
    if (idx < 0) {
      rankEl.textContent = i18n.translate('Ты пока не в топе-20');
      return;
    }
    rankEl.textContent = i18n.translate(`Твоё место: #${idx + 1}`);
  }

  function render() {
    const sorted = entries.slice().sort((a, b) => {
      if (mode === 'endless') return (b.endlessBest || 0) - (a.endlessBest || 0);
      return (b.totalStars || 0) - (a.totalStars || 0);
    });
    renderList(listEl, sorted, getPlayerProfile().playerId, mode);
    updateYouRank();
  }

  modal.querySelectorAll('.dd-lb-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      if (closed) return;
      mode = tab.dataset.mode === 'stars' ? 'stars' : 'endless';
      modal.querySelectorAll('.dd-lb-tab').forEach((t) => t.classList.toggle('active', t === tab));
      render();
    });
  });

  async function refreshFromServer() {
    const res = await fetch(`${DB_URL}.json`);
    const data = await res.json();
    if (closed) return;
    entries = [];
    if (data && typeof data === 'object') {
      for (const [id, val] of Object.entries(data)) {
        if (!val || typeof val !== 'object') continue;
        entries.push({
          id,
          nickname: typeof val.nickname === 'string' ? val.nickname : '',
          endlessBest: Number(val.endlessBest) || 0,
          totalStars: Number(val.totalStars) || 0,
        });
      }
    }
    render();
  }

  (async () => {
    try {
      let localEndless = parseInt(localStorage.getItem('drunkdelivery-endless-best'), 10);
      if (!Number.isFinite(localEndless) || localEndless < 0) localEndless = 0;
      let localStarsObj = {};
      try { localStarsObj = JSON.parse(localStorage.getItem('drunkdelivery-stars')) || {}; } catch (e) {}
      const localTotalStars = Object.values(localStarsObj).reduce((sum, v) => sum + (parseInt(v, 10) || 0), 0);
      if (localEndless > 0 || localTotalStars > 0) {
        await submitPlayerScore({ endlessBest: localEndless, totalStars: localTotalStars });
      }
    } catch (e) {}
    try {
      await refreshFromServer();
    } catch (e) {
      if (closed) return;
      listEl.textContent = '';
      const err = document.createElement('div');
      err.className = 'dd-lb-status';
      err.textContent = i18n.translate('Сервер недоступен');
      listEl.appendChild(err);
    }
  })();

  return overlay;
}