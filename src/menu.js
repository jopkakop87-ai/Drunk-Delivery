export class MainMenu {
  constructor({ audio, onStartSingleplayer, onStartEndless, onMultiplayer, onShop, onSettings, multiplayer }) {
    this.audio = audio;
    this.onStartSingleplayer = onStartSingleplayer;
    this.onStartEndless = onStartEndless;
    this.onMultiplayer = onMultiplayer;
    this.onShop = onShop || null;
    this.onSettings = onSettings;
    this.multiplayer = multiplayer || null;
    this.isOpen = false;
    this._el = null;
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;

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
        <button id="btn-multiplayer">Multiplayer</button>
        <button id="btn-shop">Shop</button>
        <button id="btn-menu-settings">Settings</button>
      </div>`;

    const mpPanel = document.getElementById('mp-panel');
    if (mpPanel) mpPanel.style.setProperty('display', 'none', 'important');

    const hint = document.getElementById('hint');
    if (hint) hint.style.display = 'none';

    overlay.appendChild(card);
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
}