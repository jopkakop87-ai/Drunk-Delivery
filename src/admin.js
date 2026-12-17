import { addCoins, getCoins } from './coins.js';
import { SKINS, OUTFITS, TRAILS, saveProgressToDesktop } from './skins.js';

const ADMIN_VERSION = 'v3.0.0';
const SESSION_KEY = 'drunkdelivery-admin-session';
const LEADERBOARD_URL = 'https://drunk-delivery-default-rtdb.firebaseio.com/leaderboard.json';
const FIREBASE_CONSOLE_URL = 'https://console.firebase.google.com/project/drunk-delivery/database/drunk-delivery-default-rtdb/data';

let authorized = false;
let overlayEl = null;
let teleportHandler = null;

function isSessionAuthorized() {
  try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; }
}

function markSessionAuthorized() {
  authorized = true;
  try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {}
}

function injectStyles() {
  if (document.getElementById('dds-admin-styles')) return;
  const style = document.createElement('style');
  style.id = 'dds-admin-styles';
  style.textContent = `
    .dds-admin-overlay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(5,6,12,.82);backdrop-filter:blur(6px);font-family:'Segoe UI',system-ui,sans-serif}
    .dds-admin-modal{width:min(560px,92vw);max-height:88vh;overflow-y:auto;background:linear-gradient(160deg,#14171f 0%,#0d0f16 100%);border:1px solid #2a3040;border-radius:16px;box-shadow:0 24px 80px rgba(0,0,0,.7),0 0 0 1px rgba(124,77,255,.15);color:#e8eaf2;padding:28px}
    .dds-admin-title{font-size:20px;font-weight:700;margin:0 0 6px;color:#fff;display:flex;align-items:center;gap:10px}
    .dds-admin-badge{font-size:11px;font-weight:600;background:rgba(124,77,255,.18);color:#b39dff;border:1px solid rgba(124,77,255,.4);border-radius:999px;padding:2px 10px}
    .dds-admin-sub{font-size:13px;color:#8a91a6;margin:0 0 18px}
    .dds-admin-input{width:100%;box-sizing:border-box;background:#0a0c12;border:1px solid #333a4d;border-radius:10px;color:#fff;font-size:15px;padding:12px 14px;outline:none;margin-bottom:14px}
    .dds-admin-input:focus{border-color:#7c4dff}
    .dds-admin-btn{display:block;width:100%;text-align:left;background:#1a1f2b;border:1px solid #303852;border-radius:12px;color:#eef0f8;font-size:14px;font-weight:600;padding:13px 16px;margin-bottom:10px;cursor:pointer;transition:background .15s,border-color .15s}
    .dds-admin-btn:hover{background:#232a3b;border-color:#7c4dff}
    .dds-admin-btn-primary{background:linear-gradient(90deg,#6a3df5,#8e5bff);border:none;text-align:center;color:#fff}
    .dds-admin-btn-primary:hover{filter:brightness(1.1)}
    .dds-admin-btn-danger{color:#ff8a8a;border-color:#5a2733}
    .dds-admin-error{color:#ff6b6b;font-size:13px;margin:-8px 0 12px;min-height:16px}
    .dds-admin-close{float:right;background:none;border:none;color:#697086;font-size:22px;cursor:pointer;line-height:1}
    .dds-admin-close:hover{color:#fff}
    .dds-admin-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
    .dds-admin-mini-btn{background:#1a1f2b;border:1px solid #303852;border-radius:8px;color:#cfd4e4;font-size:12px;padding:6px 10px;cursor:pointer}
    .dds-admin-mini-btn:hover{border-color:#7c4dff;color:#fff}
    .dds-admin-teleport-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:12px}
    .dds-admin-lb-item{background:#10131c;border:1px solid #262d3f;border-radius:10px;padding:10px 12px;margin-bottom:8px;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:8px}
    .dds-admin-lb-id{font-family:Consolas,monospace;color:#9aa3bd;word-break:break-all;font-size:11px}
    .dds-admin-status{font-size:12px;color:#7ee0a3;margin-top:6px;min-height:14px}
  `;
  document.head.appendChild(style);
}

function closeOverlay() {
  if (overlayEl) { overlayEl.remove(); overlayEl = null; }
}

function openOverlay(innerHtml, onMount) {
  injectStyles();
  closeOverlay();
  const el = document.createElement('div');
  el.className = 'dds-admin-overlay';
  el.innerHTML = `<div class="dds-admin-modal">${innerHtml}</div>`;
  el.addEventListener('click', (ev) => { if (ev.target === el) closeOverlay(); });
  document.body.appendChild(el);
  overlayEl = el;
  const modal = el.querySelector('.dds-admin-modal');
  const closeBtn = modal.querySelector('.dds-admin-close');
  if (closeBtn) closeBtn.addEventListener('click', closeOverlay);
  if (onMount) onMount(modal);
}

function openLoginModal() {
  openOverlay(`
    <div class="dds-admin-title">🔐 Dev Login <span class="dds-admin-badge">${ADMIN_VERSION}</span></div>
    <p class="dds-admin-sub">Введите мастер-пароль разработчика, чтобы открыть админ-панель.</p>
    <input type="password" class="dds-admin-input" id="dds-admin-pwd" placeholder="Master password..." autocomplete="off">
    <div class="dds-admin-error" id="dds-admin-err"></div>
    <button class="dds-admin-btn dds-admin-btn-primary" id="dds-admin-login">Войти</button>
  `, (modal) => {
    const input = modal.querySelector('#dds-admin-pwd');
    const err = modal.querySelector('#dds-admin-err');
    const submit = () => {
      const pwd = input.value;
      if (!pwd) { err.textContent = 'Пароль не введён'; return; }
      err.textContent = 'Проверка...';
      const api = window.pywebview?.api;
      Promise.resolve(api?.verify_admin ? api.verify_admin(pwd) : false)
        .then((ok) => {
          if (ok === true) { markSessionAuthorized(); openAdminPanel(); }
          else err.textContent = 'Неверный мастер-пароль';
        })
        .catch(() => { err.textContent = 'API недоступен (запустите через desktop.py)'; });
    };
    modal.querySelector('#dds-admin-login').addEventListener('click', submit);
    input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') submit(); });
    setTimeout(() => input.focus(), 50);
  });
}

function unlockAllContent() {
  localStorage.setItem('drunkdelivery-levels-cleared', '20');
  const stars = {};
  for (let i = 0; i < 20; i++) stars[i] = 3;
  localStorage.setItem('drunkdelivery-stars', JSON.stringify(stars));
  try {
    const rawOutfits = JSON.parse(localStorage.getItem('drunkdelivery-outfit')) || {};
    const mergedOutfits = { ...rawOutfits, owned: OUTFITS.map((o) => o.id) };
    localStorage.setItem('drunkdelivery-outfit', JSON.stringify(mergedOutfits));
  } catch (e) {}
  try {
    const rawShop = JSON.parse(localStorage.getItem('drunkdelivery-shop')) || {};
    const hats = ['none', 'chef', 'cowboy', 'propeller', 'crown'];
    localStorage.setItem('drunkdelivery-shop', JSON.stringify({ ...rawShop, ownedHats: hats }));
  } catch (e) {}
  saveProgressToDesktop({
    maxLevel: 20,
    outfits: { owned: OUTFITS.map((o) => o.id), equipped: loadCurrentOutfitId() },
    hats: ['none', 'chef', 'cowboy', 'propeller', 'crown'],
  });
}

function loadCurrentOutfitId() {
  try {
    const raw = JSON.parse(localStorage.getItem('drunkdelivery-outfit')) || {};
    return typeof raw.equipped === 'string' ? raw.equipped : 'standard';
  } catch (e) {
    return 'standard';
  }
}

function resetDailyQuest() {
  localStorage.removeItem('drunkdelivery-daily-quest');
  document.dispatchEvent(new CustomEvent('dailyquest-refresh'));
}

async function loadLeaderboard(container) {
  container.innerHTML = '<div class="dds-admin-status">Загрузка...</div>';
  try {
    const res = await fetch(LEADERBOARD_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const entries = [];
    if (data && typeof data === 'object') {
      for (const [key, val] of Object.entries(data)) {
        entries.push({ key, val: val && typeof val === 'object' ? val : {} });
      }
    }
    entries.sort((a, b) => (Number(b.val.score || b.val.endlessBest) || 0) - (Number(a.val.score || a.val.endlessBest) || 0));
    if (!entries.length) { container.innerHTML = '<div class="dds-admin-status">Топ пуст</div>'; return; }
    let html = '';
    for (const e of entries.slice(0, 50)) {
      const name = e.val.nickname || e.val.name || '???';
      const score = e.val.score ?? e.val.endlessBest ?? '-';
      html += `
        <div class="dds-admin-lb-item">
          <div><strong>${String(name).replace(/</g, '&lt;')}</strong> · 🏅 ${score}
            <div class="dds-admin-lb-id">${e.key}</div></div>
          <div style="display:flex;gap:6px;flex-direction:column">
            <button class="dds-admin-mini-btn" data-copy="${e.key}">📋 ID</button>
            <a class="dds-admin-mini-btn" href="${FIREBASE_CONSOLE_URL}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">☁️ Console</a>
          </div>
        </div>`;
    }
    container.innerHTML = `<div class="dds-admin-status">${entries.length} игроков</div>${html}`;
    container.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigator.clipboard?.writeText(btn.dataset.copy).then(() => {
          btn.textContent = '✅';
          setTimeout(() => { btn.textContent = '📋 ID'; }, 900);
        });
      });
    });
  } catch (err) {
    container.innerHTML = `<div class="dds-admin-status" style="color:#ff6b6b">Ошибка: ${String(err.message || err)}</div>
      <a class="dds-admin-mini-btn" href="${FIREBASE_CONSOLE_URL}" target="_blank" rel="noopener" style="text-decoration:none;display:inline-block;margin-top:8px">☁️ Открыть Firebase Console</a>`;
  }
}

function openAdminPanel() {
  openOverlay(`
    <button class="dds-admin-close">×</button>
    <div class="dds-admin-title">🛠️ Админ-панель разработчика <span class="dds-admin-badge">${ADMIN_VERSION}</span></div>
    <p class="dds-admin-sub">Секретное меню. Монет сейчас: 🪙 ${getCoins()}</p>
    <button class="dds-admin-btn" id="dds-adm-coins">💰 +500 монет</button>
    <button class="dds-admin-btn" id="dds-adm-unlock">🔓 Открыть все 20 уровней и все костюмы/шапки</button>
    <button class="dds-admin-btn" id="dds-adm-quest">🔄 Сбросить «Задание дня»</button>
    <button class="dds-admin-btn" id="dds-adm-top">🏆 Управление Глобальным топом</button>
    <button class="dds-admin-btn" id="dds-adm-friend-sim">👤 Симулировать входящую заявку в друзья</button>
    <div class="dds-admin-sub" style="margin:14px 0 8px">⚡ Телепорт на уровень (1–20)</div>
    <div class="dds-admin-teleport-grid" id="dds-adm-tp"></div>
    <div id="dds-adm-lb"></div>
    <div class="dds-admin-status" id="dds-adm-status"></div>
  `, (modal) => {
    const status = modal.querySelector('#dds-adm-status');
    const setStatus = (msg, ok = true) => {
      status.textContent = msg;
      status.style.color = ok ? '#7ee0a3' : '#ff6b6b';
      setTimeout(() => { if (status.textContent === msg) status.textContent = ''; }, 2500);
    };
    modal.querySelector('#dds-adm-coins').addEventListener('click', () => {
      const sum = addCoins(500);
      setStatus(`+500 монет! Всего: 🪙 ${sum}`);
      const sub = modal.querySelector('.dds-admin-sub');
      if (sub) sub.textContent = `Секретное меню. Монет сейчас: 🪙 ${sum}`;
    });
    modal.querySelector('#dds-adm-unlock').addEventListener('click', () => { unlockAllContent(); setStatus('Все 20 уровней, костюмы и шапки открыты!'); });
    modal.querySelector('#dds-adm-quest').addEventListener('click', () => { resetDailyQuest(); setStatus('Задание дня сброшено — будет сгенерировано заново'); });
    modal.querySelector('#dds-adm-top').addEventListener('click', () => { loadLeaderboard(modal.querySelector('#dds-adm-lb')); });
    modal.querySelector('#dds-adm-friend-sim').addEventListener('click', async () => {
      const api = window.pywebview?.api;
      if (!api || !api.simulate_incoming_request) { setStatus('API недоступен (запустите через desktop.py)', false); return; }
      setStatus('Симуляция...', true);
      try {
        const result = await api.simulate_incoming_request();
        if (result && result.success === true) {
          setStatus('✅ Заявка и друг добавлены — открой «👥 Друзья»');
          document.dispatchEvent(new CustomEvent('friends-refresh'));
        } else {
          setStatus(result?.error || 'Ошибка симуляции', false);
        }
      } catch (e) {
        setStatus('Ошибка симуляции', false);
      }
    });
    const tpGrid = modal.querySelector('#dds-adm-tp');
    for (let i = 1; i <= 20; i++) {
      const btn = document.createElement('button');
      btn.className = 'dds-admin-mini-btn';
      btn.textContent = `LVL ${i}`;
      btn.addEventListener('click', () => {
        closeOverlay();
        if (typeof teleportHandler === 'function') teleportHandler(i - 1);
        else setStatus('Телепорт недоступен в этом режиме', false);
      });
      tpGrid.appendChild(btn);
    }
  });
}

export function initAdminPanel({ onTeleport } = {}) {
  if (typeof onTeleport === 'function') teleportHandler = onTeleport;
  authorized = isSessionAuthorized();
  injectStyles();
  document.addEventListener('keydown', async (ev) => {
    if (ev.ctrlKey && ev.shiftKey && (ev.key === 'F12' || ev.code === 'F12')) {
      ev.preventDefault();
      ev.stopPropagation();
      if (overlayEl) { closeOverlay(); return; }
      if (!authorized) authorized = isSessionAuthorized();
      if (authorized) { openAdminPanel(); return; }
      try {
        const api = window.pywebview?.api;
        const unlocked = api?.is_admin_unlocked ? await api.is_admin_unlocked() : false;
        if (unlocked === true) { markSessionAuthorized(); openAdminPanel(); return; }
      } catch (e) {}
      openLoginModal();
    }
  }, true);
}