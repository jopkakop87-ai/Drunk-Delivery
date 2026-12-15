import { i18n } from './i18n.js';
import { saveProgressToDesktop } from './skins.js';

const PROFILE_KEY = 'drunkdelivery-profile';

function readProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILE_KEY));
    if (raw && typeof raw === 'object') return raw;
  } catch (e) {}
  return null;
}

function writeProfile(profile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function getProfile() {
  let profile = readProfile();
  if (!profile || typeof profile.playerId !== 'string' || !profile.playerId) {
    const playerId = 'usr_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    profile = { playerId, nickname: (profile && typeof profile.nickname === 'string') ? profile.nickname : '' };
    writeProfile(profile);
  }
  return profile;
}

export function getPlayerId() {
  return getProfile().playerId;
}

export function getNickname() {
  const nick = getProfile().nickname;
  return typeof nick === 'string' ? nick : '';
}

export function setPlayerNickname(value) {
  const profile = getProfile();
  profile.nickname = sanitizeNick(value);
  writeProfile(profile);
  return profile.nickname;
}

function sanitizeNick(value) {
  let out = String(value || '').replace(/<[^>]*>/g, '');
  out = out.replace(/[<>]/g, '');
  if ([...out].length > 16) out = [...out].slice(0, 16).join('');
  return out.trim();
}

function injectProfileStyles() {
  if (document.getElementById('profile-styles')) return;
  const style = document.createElement('style');
  style.id = 'profile-styles';
  style.textContent = `
    .dd-profile-badge {
      position: fixed;
      top: 16px;
      right: 20px;
      z-index: 950;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      background: rgba(17, 24, 39, 0.85);
      border: 2px solid #ffb703;
      border-radius: 14px;
      color: #fff;
      font-weight: 700;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      backdrop-filter: blur(4px);
    }
    .dd-profile-badge .dd-profile-icon { font-size: 22px; line-height: 1; }
    .dd-profile-badge .dd-profile-nick { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .dd-profile-badge .dd-profile-edit {
      background: none;
      border: none;
      cursor: pointer;
      font-size: 16px;
      padding: 2px 4px;
      min-width: auto;
      width: auto;
      line-height: 1;
    }
    .dd-profile-modal-overlay {
      position: fixed;
      inset: 0;
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(0, 0, 0, 0.65);
    }
    .dd-profile-modal {
      background: linear-gradient(160deg, #1f2937, #111827);
      border: 2px solid #ffb703;
      border-radius: 18px;
      padding: 28px 32px;
      min-width: 320px;
      max-width: 90vw;
      text-align: center;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.6);
    }
    .dd-profile-modal h2 { color: #ffb703; margin: 0 0 18px; font-size: 24px; text-shadow: 0 2px 8px rgba(0,0,0,0.5); }
    .dd-profile-modal input {
      width: 100%;
      box-sizing: border-box;
      padding: 12px 16px;
      font-size: 18px;
      border-radius: 12px;
      border: 2px solid #4b5563;
      background: #0f172a;
      color: #fff;
      outline: none;
      margin-bottom: 18px;
    }
    .dd-profile-modal input:focus { border-color: #ffb703; }
    .dd-profile-modal button {
      padding: 12px 28px;
      background: #ffb703;
      border: none;
      border-radius: 12px;
      color: #111827 !important;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .dd-profile-modal button:hover { background: #ffc93c; }
  `;
  document.head.appendChild(style);
}

function openNicknameModal({ onSubmit }) {
  injectProfileStyles();
  const overlay = document.createElement('div');
  overlay.className = 'dd-profile-modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'dd-profile-modal';
  modal.innerHTML = `
    <h2>${i18n.translate('Введи свой ник курьера')}</h2>
    <input type="text" maxlength="32" placeholder="${i18n.translate('Твой ник')}">
    <button class="dd-profile-save">${i18n.translate('Сохранить')}</button>
  `;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const input = modal.querySelector('input');
  const button = modal.querySelector('button');
  input.focus();

  function submit() {
    let nick = sanitizeNick(input.value);
    if (!nick) nick = 'Courier_' + Math.floor(Math.random() * 900 + 100);
    const profile = getProfile();
    profile.nickname = nick;
    writeProfile(profile);
    overlay.remove();
    onSubmit(nick);
  }

  button.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });

  return overlay;
}

function afterNicknameSaved() {
  const profile = getProfile();
  try {
    saveProgressToDesktop({ playerId: profile.playerId, nickname: profile.nickname });
  } catch (e) {}
  renderProfileBadge();
}

export function ensurePlayerNickname(onComplete) {
  injectProfileStyles();
  if (!readProfile()) writeProfile(getProfile());
  const profile = getProfile();
  if (profile.nickname && String(profile.nickname).trim()) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  openNicknameModal({
    onSubmit: () => {
      afterNicknameSaved();
      if (typeof onComplete === 'function') onComplete();
    },
  });
}

export function openChangeNicknameModal() {
  injectProfileStyles();
  const profile = getProfile();
  openNicknameModal({
    onSubmit: () => {
      afterNicknameSaved();
    },
  });
}

let badgeEl = null;

export function renderProfileBadge() {
  if (badgeEl && !badgeEl.isConnected) badgeEl = null;
  const anchor = document.getElementById('main-menu-overlay') || document.body;
  injectProfileStyles();
  if (!document.getElementById('main-menu-overlay')) {
    if (badgeEl) { badgeEl.remove(); badgeEl = null; }
    return null;
  }
  const profile = getProfile();
  if (!badgeEl) {
    badgeEl = document.createElement('div');
    badgeEl.className = 'dd-profile-badge';
    badgeEl.innerHTML = `
      <span class="dd-profile-icon">🛵</span>
      <span class="dd-profile-nick"></span>
      <button class="dd-profile-edit" title="${i18n.translate('Сменить ник')}">✏️</button>
    `;
    badgeEl.querySelector('.dd-profile-edit').addEventListener('click', openChangeNicknameModal);
  }
  const nickSpan = badgeEl.querySelector('.dd-profile-nick');
  if (nickSpan.textContent !== profile.nickname) {
    nickSpan.textContent = i18n.translate(profile.nickname || 'Courier');
  }
  anchor.appendChild(badgeEl);
  return badgeEl;
}

export function removeProfileBadge() {
  if (badgeEl && badgeEl.isConnected) badgeEl.remove();
  badgeEl = null;
}