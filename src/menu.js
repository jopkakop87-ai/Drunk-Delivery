import { i18n } from './i18n.js';
import { openLuckyWheelModal } from './wheel.js';
import { openLeaderboardModal } from './leaderboard.js';
import { FriendsModal } from './friends.js';
import { renderDailyQuestCard } from './dailyQuest.js';

export class MainMenu {
  constructor({ audio, onStartSingleplayer, onStartEndless, onRampPark, onMultiplayer, onShop, onSettings, onAchievements, multiplayer }) {
    this.audio = audio;
    this.onStartSingleplayer = onStartSingleplayer;
    this.onStartEndless = onStartEndless;
    this.onRampPark = onRampPark || null;
    this.onMultiplayer = onMultiplayer;
    this.onShop = onShop || null;
    this.onAchievements = onAchievements || null;
    this.onSettings = onSettings;
    this.multiplayer = multiplayer || null;
    this.isOpen = false;
    this._el = null;
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;

    let totalStars = 0;
    try {
      const raw = localStorage.getItem('drunkdelivery-stars');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) totalStars = parsed.length;
      else if (typeof parsed === 'number') totalStars = parsed;
      else if (parsed && typeof parsed === 'object') {
        for (const key of Object.keys(parsed)) {
          const v = parsed[key];
          if (Array.isArray(v)) totalStars += v.length;
          else if (typeof v === 'number') totalStars += v;
        }
      }
    } catch (e) {}

    const overlay = document.createElement('div');
    overlay.id = 'main-menu-overlay';
    overlay.className = 'overlay';
    overlay.style.zIndex = '900';

    const card = document.createElement('div');
    card.className = 'settings-card main-menu-card';
    card.innerHTML = `
      <h1 class="main-menu-title">DRUNK DELIVERY</h1>
      <div class="main-menu-buttons">
        <button id="btn-singleplayer">Singleplayer</button>
        <button id="btn-endless-mode">Endless Mode</button>
        <button id="btn-ramp-park">${i18n.translate('Трамплин-парк')}</button>
        <button id="btn-multiplayer">Multiplayer</button>
        <button id="btn-shop">Shop</button>
        <button id="btn-wheel">${i18n.translate('Колесо удачи')}</button>
        <button id="btn-achievements">Achievements</button>
        <button id="btn-leaderboard">${i18n.translate('🏆 Топ игроков')}</button>
        <button id="btn-friends">👥 Друзья<span class="friends-badge hidden"></span></button>
        <button id="btn-menu-settings">Settings</button>
      </div>`;

    const mpPanel = document.getElementById('mp-panel');
    if (mpPanel) mpPanel.style.setProperty('display', 'none', 'important');

    const hint = document.getElementById('hint');
    if (hint) hint.style.display = 'none';

    overlay.appendChild(card);

    const questContainer = document.createElement('div');
    questContainer.id = 'daily-quest-container';
    renderDailyQuestCard(questContainer);
    card.appendChild(questContainer);

    document.body.appendChild(overlay);
    this._el = overlay;

    const style = document.createElement('style');
    style.textContent = `
      .main-menu-title {
        font-size: 48px;
        text-align: center;
        color: #fff;
        text-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
        margin-bottom: 32px;
      }
      
      .main-menu-buttons {
        display: flex;
        flex-direction: column;
        gap: 16px;
        align-items: center;
      }
      
      .main-menu-buttons button {
        padding: 12px 24px;
        min-width: 240px;
        min-height: 44px;
        height: auto;
        line-height: 1.5;
        background: #ffb703;
        border: none;
        border-radius: 12px;
        color: #111827 !important;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background-color 0.2s;
      }
      
      .main-menu-buttons button:hover {
        background: #ffc93c;
      }
    `;
    
    document.head.appendChild(style);

    const btnStyle = document.createElement('style');
    btnStyle.id = 'friends-btn-style';
    btnStyle.textContent = `
      #btn-friends { position: relative; }
      .friends-badge { 
        position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; border-radius: 9px;
        background: #ef4444; color: #fff; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; padding: 0 5px;
      }
    `;
    document.head.appendChild(btnStyle);

    const hud = document.getElementById('hud');
    if (hud) hud.style.setProperty('display', 'none', 'important');

    const bottomPanel = document.querySelector('.bottom-panel, footer, .footer');
    if (bottomPanel) bottomPanel.style.display = 'none';

    card.querySelector('#btn-singleplayer').addEventListener('click', () => {
      this.close();
      if (this.multiplayer && typeof this.multiplayer.disconnect === 'function') {
        this.multiplayer.disconnect();
      }
      if (this.onStartSingleplayer) this.onStartSingleplayer();
    });

    card.querySelector('#btn-endless-mode').addEventListener('click', () => {
      this.close();
      if (this.multiplayer && typeof this.multiplayer.disconnect === 'function') {
        this.multiplayer.disconnect();
      }
      if (this.onStartEndless) this.onStartEndless();
    });

    const rampParkBtn = card.querySelector('#btn-ramp-park');
    if (rampParkBtn && this.onRampPark) {
      if (totalStars < 10) {
        rampParkBtn.textContent = '🔒 Ramp Park (10 ⭐)';
        rampParkBtn.style.opacity = '0.5';
        rampParkBtn.addEventListener('click', () => {
          const msg = document.createElement('div');
          msg.className = 'ramp-park-lock-toast';
          msg.textContent = i18n.translate('Нужно 10 звёзд, чтобы открыть Трамплин-парк!');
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
            zIndex: '1000',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
          });
          document.body.appendChild(msg);
          setTimeout(() => msg.remove(), 3000);
        });
      } else {
        rampParkBtn.addEventListener('click', () => {
          this.close();
          if (this.multiplayer && typeof this.multiplayer.disconnect === 'function') {
            this.multiplayer.disconnect();
          }
          this.onRampPark();
        });
      }
    } else if (rampParkBtn) {
      rampParkBtn.style.display = 'none';
    }

    card.querySelector('#btn-multiplayer').addEventListener('click', () => {
      this.close();
      if (this.onMultiplayer) this.onMultiplayer();
    });

    const shopBtn = card.querySelector('#btn-shop');
    if (shopBtn && this.onShop) {
      shopBtn.addEventListener('click', () => {
        this.close();
        this.onShop();
      });
    } else if (shopBtn) {
      shopBtn.style.display = 'none';
    }

    card.querySelector('#btn-wheel').addEventListener('click', () => {
      this.close();
      openLuckyWheelModal({ onBack: () => this.open() });
    });

    const achBtn = card.querySelector('#btn-achievements');
    if (achBtn && this.onAchievements) {
      achBtn.addEventListener('click', () => {
        this.close();
        this.onAchievements();
      });
    } else if (achBtn) {
      achBtn.style.display = 'none';
    }

    const leaderboardBtn = card.querySelector('#btn-leaderboard');
    if (leaderboardBtn) {
      leaderboardBtn.addEventListener('click', () => {
        openLeaderboardModal();
      });
    }

    const friendsBtn = card.querySelector('#btn-friends');
    if (friendsBtn) {
      this._updateFriendsBadge(friendsBtn);
      friendsBtn.addEventListener('click', async () => {
        const modal = new FriendsModal();
        await modal.open();
        this._updateFriendsBadge(friendsBtn);
      });
    }

    card.querySelector('#btn-menu-settings').addEventListener('click', () => {
      if (this.onSettings) this.onSettings();
    });

    const unlockAudio = () => {
      if (!this.audio.unlocked) this.audio.init();
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('mousedown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('mousedown', unlockAudio);
    window.addEventListener('touchstart', unlockAudio);

    if (this.audio.musicEnabled) {
      this.audio.setMenuMode(true);
      if (!this.audio.unlocked) {
        const tryPlay = () => {
          this.audio.init();
          if (this.audio.ready && !this.audio.bgmPlaying) this.audio.startMusic();
        };
        window.addEventListener('keydown', tryPlay, { once: true });
        window.addEventListener('mousedown', tryPlay, { once: true });
      } else {
        this.audio.startMusic();
      }
    }
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this._el) {
      this._el.remove();
      this._el = null;
    }

    const hud = document.getElementById('hud');
    if (hud) hud.style.removeProperty('display');

    const bottomPanel = document.querySelector('.bottom-panel, footer, .footer');
    if (bottomPanel) bottomPanel.style.display = '';

    const mpPanel = document.getElementById('mp-panel');
    if (mpPanel) mpPanel.style.setProperty('display', 'none', 'important');

    const hint = document.getElementById('hint');
    if (hint) hint.style.removeProperty('display');

    if (this.audio && typeof this.audio.setMenuMode === 'function') {
      this.audio.setMenuMode(false);
    }
  }

  async _updateFriendsBadge(btn) {
    try {
      const api = window.pywebview?.api;
      if (!api || !api.get_friends_data) return;
      
      const data = await api.get_friends_data();
      const badge = btn.querySelector('.friends-badge');
      
      if (badge) {
        const count = data.incoming_requests?.length || 0;
        if (count > 0) {
          badge.textContent = count;
          badge.classList.remove('hidden');
        } else {
          badge.classList.add('hidden');
        }
      }
    } catch (e) {}
  }
}