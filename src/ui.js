import { i18n, saveSettings, loadAllSettings, loadSettingsFromDesktop } from './i18n.js';
import { SKINS, TRAILS, loadSelectedSkinId, saveSelectedSkinId, loadSelectedTrailId, saveSelectedTrailId } from './skins.js';
import { SettingsUI } from './settings_ui.js';
import { getProfile, setPlayerNickname } from './profile.js';

const SKINS_CSS = `
.skins-card { max-height: 85vh; overflow-y: auto; min-width: 420px; }
.skins-list { display: flex; flex-direction: column; gap: 10px; }
.trails-section { margin-top: 20px; padding-top: 16px; border-top: 2px solid #e0e0e0; }
.trails-title { font-size: 18px; font-weight: bold; color: #333; margin-bottom: 12px; }
.trail-row { display: flex; align-items: center; gap: 14px; background: #f5f5f5; border-radius: 12px; padding: 10px 14px; }
.trail-row.skin-selected { outline: 3px solid #ffb703; background: #fff8e6; }
.trail-row.skin-locked { opacity: 0.75; }
.trail-swatch { width: 44px; height: 44px; border-radius: 10px; flex-shrink: 0; box-shadow: inset 0 0 4px rgba(0,0,0,.25); display: flex; align-items: center; justify-content: center; font-size: 28px; }
.trail-info { flex: 1; min-width: 0; }
.skin-row { display: flex; align-items: center; gap: 14px; background: #f5f5f5; border-radius: 12px; padding: 10px 14px; }
.skin-row.skin-selected { outline: 3px solid #ffb703; background: #fff8e6; }
.skin-row.skin-locked { opacity: 0.75; }
.skin-swatch { width: 44px; height: 44px; border-radius: 10px; flex-shrink: 0; box-shadow: inset 0 0 4px rgba(0,0,0,.25); }
.skin-info { flex: 1; min-width: 0; }
.skin-name { font-size: 17px; font-weight: bold; color: #333; }
.skin-condition { font-size: 13px; color: #777; margin-top: 2px; }
.skin-select-btn { border: none; border-radius: 8px; padding: 8px 16px; font-size: 15px; cursor: pointer; background: #ffb703; color: #333; font-weight: bold; }
.skin-select-btn:hover { background: #ffc93c; }
.skin-lock { font-size: 22px; flex-shrink: 0; }`;

const MP_CSS = `
.mp-results-title { margin-bottom: 6px; font-weight: bold; }
.mp-results { margin: 0 auto; border-collapse: collapse; font-size: 15px; }
.mp-results td { padding: 4px 12px; text-align: left; white-space: nowrap; }
.mp-row-winner td { background: rgba(255, 183, 3, 0.35); font-weight: bold; border-radius: 6px; }
.mp-results-banner { margin-top: 8px; font-size: 17px; font-weight: bold; color: #b45f06; }

#mp-lobby-modal { display: flex; align-items: center; justify-content: center; position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.7); z-index: 2500; }
.mp-lobby-card { background: #fff; border-radius: 16px; padding: 32px; min-width: 480px; max-width: 600px; max-height: 80vh; display: flex; flex-direction: column; gap: 20px; box-shadow: 0 8px 32px rgba(0,0,0,0.5); }
.mp-lobby-title { font-size: 28px; font-weight: bold; color: #333; text-align: center; margin: 0; }
.mp-nick-row { display: flex; align-items: center; gap: 12px; }
.mp-nick-label { font-size: 16px; font-weight: bold; color: #555; white-space: nowrap; }
#mp-lobby-nickname { flex: 1; padding: 10px 14px; border-radius: 10px; border: 2px solid #ffb703; font-size: 16px; background: #fff; color: #333; }
#mp-lobby-nickname:focus { outline: none; border-color: #fb8500; }
.mp-server-row { display: flex; align-items: center; gap: 12px; margin-top: -12px; }
.mp-server-label { font-size: 16px; font-weight: bold; color: #555; white-space: nowrap; }
#mp-lobby-server-ip { flex: 0 0 180px; padding: 10px 14px; border-radius: 10px; border: 2px solid #ffb703; font-size: 16px; background: #fff; color: #333; }
#mp-lobby-server-ip:focus { outline: none; border-color: #fb8500; }
.mp-room-card-hint { font-size: 12px; color: #999; margin-top: 4px; }
.mp-rooms-section { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; min-height: 200px; max-height: 400px; }
.mp-room-card { background: #f5f5f5; border-radius: 12px; padding: 16px; display: flex; align-items: center; gap: 14px; }
.mp-room-info { flex: 1; min-width: 0; }
.mp-room-code { font-size: 18px; font-weight: bold; color: #333; }
.mp-room-host { font-size: 14px; color: #777; margin-top: 2px; }
.mp-room-players { font-size: 16px; font-weight: bold; color: #555; white-space: nowrap; }
.mp-join-btn { border: none; border-radius: 8px; padding: 10px 20px; font-size: 15px; cursor: pointer; background: #ffb703; color: #333; font-weight: bold; white-space: nowrap; }
.mp-join-btn:hover { background: #ffc93c; }
.mp-empty-msg { text-align: center; color: #999; font-size: 15px; padding: 40px 20px; }
.mp-lobby-buttons { display: flex; gap: 12px; justify-content: center; }
.mp-lobby-btn { border: none; border-radius: 10px; padding: 12px 24px; font-size: 16px; cursor: pointer; background: #ffb703; color: #333; font-weight: bold; min-width: 140px; }
.mp-lobby-btn:hover { background: #ffc93c; }
.mp-lobby-btn.secondary { background: #e0e0e0; }
.mp-lobby-btn.secondary:hover { background: #d0d0d0; }`;

export class UI {
  constructor({ onRestart, onNextLevel, onEndless, onSkinSelect, onNicknameChange, audio, cam, onHotPotatoStart, onMainMenu, multiplayer, onRopeToggle }) {
    this._onSkinSelect = onSkinSelect;
    this._onNicknameChange = onNicknameChange;
    this._onMainMenu = onMainMenu;
    this.multiplayer = multiplayer || null;
    this.pizzaEl = document.getElementById('pizza-counter');
    this.timerEl = document.getElementById('timer');
    this.levelEl = document.getElementById('level-indicator');
    this.buffEl = document.getElementById('buff-indicator');

    const hud0 = document.getElementById('hud');
    this.coinsEl = document.createElement('div');
    this.coinsEl.id = 'coins-counter';
    if (hud0) {
      this.pizzaEl.after(this.coinsEl);
    } else {
      this.timerEl.before(this.coinsEl);
    }

    this.winOverlay = document.getElementById('overlay-win');
    this.loseOverlay = document.getElementById('overlay-lose');
    this.winStats = document.getElementById('win-stats');
    this.nextLevelBtn = document.getElementById('btn-next-level');

    this.distanceEl = document.createElement('div');
    this.distanceEl.id = 'endless-distance';
    this.distanceEl.className = 'hidden';
    this.timerEl.after(this.distanceEl);

    this.powerUpEl = document.createElement('div');
    this.powerUpEl.id = 'powerup-indicator';
    this.powerUpEl.className = 'hidden';
    this.distanceEl.after(this.powerUpEl);

    const roadPowerupStyle = document.createElement('style');
    roadPowerupStyle.textContent = `
      #road-powerup-indicator { position: fixed; top: 130px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; z-index: 10; pointer-events: none; }
      #road-powerup-indicator.hidden { display: none !important; }
      .road-powerup-chip { background: rgba(30,41,59,0.8); color: #fff; border-radius: 10px; padding: 4px 12px; font-size: 16px; font-weight: bold; box-shadow: 0 2px 6px rgba(0,0,0,0.3); }`;
    document.head.appendChild(roadPowerupStyle);

    this.roadPowerupEl = document.createElement('div');
    this.roadPowerupEl.id = 'road-powerup-indicator';
    this.roadPowerupEl.className = 'hidden';
    document.body.appendChild(this.roadPowerupEl);

    this.endlessBtn = document.createElement('button');
    this.endlessBtn.id = 'btn-endless';
    this.endlessBtn.textContent = '∞ Бесконечный';
    this.endlessBtn.title = i18n.translate('Бесконечный режим: трасса генерируется без конца');
    const hud = document.getElementById('hud');
    if (hud) hud.appendChild(this.endlessBtn);

    this.settingsBtn = document.createElement('button');
    this.settingsBtn.id = 'btn-settings';
    this.settingsBtn.textContent = '⚙️';
    this.settingsBtn.title = i18n.translate('Настройки');
    if (hud) hud.appendChild(this.settingsBtn);

    this.skinsBtn = document.createElement('button');
    this.skinsBtn.id = 'btn-skins';
    this.skinsBtn.textContent = '👕';
    this.skinsBtn.title = i18n.translate('Скины курьера');
    if (hud) hud.appendChild(this.skinsBtn);

    this.hotPotatoBtn = document.createElement('button');
    this.hotPotatoBtn.id = 'btn-hot-potato';
    this.hotPotatoBtn.textContent = '💣 Горячая картошка';
    this.hotPotatoBtn.className = 'hidden';
    if (hud) hud.appendChild(this.hotPotatoBtn);

    const hotPotatoStyle = document.createElement('style');
    hotPotatoStyle.id = 'hot-potato-btn-style';
    hotPotatoStyle.textContent = `
      #btn-hot-potato { pointer-events: auto; z-index: 1000; cursor: pointer; }`;
    document.head.appendChild(hotPotatoStyle);

    const hotPotatoTimerEl = document.createElement('div');
    hotPotatoTimerEl.id = 'hot-potato-timer';
    hotPotatoTimerEl.className = 'hidden';
    this.timerEl.after(hotPotatoTimerEl);
    this.hotPotatoTimerEl = hotPotatoTimerEl;

    if (!document.getElementById('mp-css')) {
      const style = document.createElement('style');
      style.id = 'mp-css';
      style.textContent = MP_CSS;
      document.head.appendChild(style);
    }

    this._lobbyNicknameInput = null;

    this.loseStats = document.createElement('p');
    this.loseStats.id = 'endless-lose-stats';
    this.loseStats.className = 'hidden';
    const loseP = this.loseOverlay.querySelector('p:not(#endless-lose-stats)');
    if (loseP) loseP.after(this.loseStats);

    document.getElementById('btn-restart-win').addEventListener('click', onRestart);
    document.getElementById('btn-restart-lose').addEventListener('click', onRestart);
    this.nextLevelBtn.addEventListener('click', onNextLevel);
    this.endlessBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this._endlessOn && onEndless) onEndless();
      else if (onRestart) onRestart();
    });

    this.settingsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openSettings(audio, this._cam);
    });

    this.skinsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (document.exitPointerLock) document.exitPointerLock();
      this.openSkins(onSkinSelect);
    });

    this.hotPotatoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onHotPotatoStart) onHotPotatoStart();
    });

    this.ropeBtn = document.createElement('button');
    this.ropeBtn.id = 'btn-rope';
    this.ropeBtn.textContent = '🪢 Rope';
    this.ropeBtn.className = 'hidden';
    this.ropeBtn.title = i18n.translate('Верёвка: подтягивает друга, если он отстаёт');
    if (hud) hud.appendChild(this.ropeBtn);

    const ropeStyle = document.createElement('style');
    ropeStyle.id = 'rope-btn-style';
    ropeStyle.textContent = `
      #btn-rope { pointer-events: auto; z-index: 1000; cursor: pointer; }
      #btn-rope.active { background: #4caf50; color: white; font-weight: bold; }`;
    document.head.appendChild(ropeStyle);

    const raceBarEl = document.createElement('div');
    raceBarEl.id = 'race-progress-bar';
    raceBarEl.innerHTML = '<div id="race-progress-dot-boss"></div><div id="race-progress-dot-player"></div>';
    const raceBarStyle = document.createElement('style');
    raceBarStyle.id = 'race-progress-bar-style';
    raceBarStyle.textContent = `
      #race-progress-bar { position: fixed; top: 84px; left: 50%; transform: translateX(-50%); width: 320px; height: 14px; background: rgba(15,23,42,0.85); border-radius: 999px; border: 2px solid #fff; z-index: 400; pointer-events: none; }
      #race-progress-dot-player { position: absolute; top: 50%; transform: translate(-50%, -50%); left: 0%; width: 12px; height: 12px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 6px #4ade80; }
      #race-progress-dot-boss { position: absolute; top: 50%; transform: translate(-50%, -50%); left: 0%; width: 12px; height: 12px; border-radius: 50%; background: #38bdf8; box-shadow: 0 0 6px #38bdf8; }
      #race-progress-bar.hidden { display: none !important; }`;
    document.head.appendChild(raceBarStyle);
    document.body.appendChild(raceBarEl);
    this.raceProgressEl = raceBarEl.querySelector('#race-progress-dot-player');
    this.raceBossDotEl = raceBarEl.querySelector('#race-progress-dot-boss');

    this.ropeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onRopeToggle) onRopeToggle();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { this.closeSettings(); this.closeSkins(); this.closeMultiplayerLobby(); return; }
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyR' && !this._lobbyEl) onRestart();
    });

    window.addEventListener('i18n:change', () => {
      this.endlessBtn.title = i18n.translate(this.endlessBtn.textContent.replace(/^∞ /, ''));
      this.settingsBtn.title = i18n.translate('Настройки');
      if (this._settingsEl) this.updateSettingsTexts();
    });

    this._buffTimeout = null;

    this.applyDesktopSettings(audio);
    if (window.pywebview?.api) {
      this.applyDesktopSettings(audio);
    } else {
      window.addEventListener('pywebviewready', () => this.applyDesktopSettings(audio));
    }
  }

  openSettings(audio, cam) {
    const oldModal = document.getElementById('settings-modal');
    if (oldModal) oldModal.style.display = 'none';

    if (!this._settingsUI) {
      this._settingsUI = new SettingsUI({ ui: this, audio, cam });
    }
    
    this._audioForMusic = audio;
    if (audio && typeof audio.pauseMusic === 'function') audio.pauseMusic();

    this._settingsUI.open();
  }

  closeSettings() {
    const oldModal = document.getElementById('settings-modal');
    if (oldModal) oldModal.style.display = 'none';

    if (this._settingsUI) {
      this._settingsUI.close();
    }

    const audio = this._audioForMusic;
    if (audio && typeof audio.resumeMusic === 'function') audio.resumeMusic();
  }

  updateSettingsTexts() {
    if (!this._settingsUI || !document.getElementById('settings-modal')) return;
    this._settingsUI.refreshTexts();
  }

  getNickname() {
    const savedNick = localStorage.getItem('drunkdelivery-nickname');
    if (savedNick) return String(savedNick).slice(0, 14);
    if (this._lobbyNicknameInput && this._lobbyNicknameInput.value.trim()) {
      return this._lobbyNicknameInput.value.trim().slice(0, 14);
    }
    return `Курьер_${Math.floor(Math.random() * 90) + 10}`;
  }

  setNickname(value) {
    if (typeof value !== 'string') return;
    const trimmed = value.trim().slice(0, 14);
    if (!trimmed) return;
    localStorage.setItem('drunkdelivery-nickname', trimmed);
    saveSettings({ nickname: trimmed });
    if (this._lobbyNicknameInput && this._lobbyNicknameInput.value !== trimmed) {
      this._lobbyNicknameInput.value = trimmed;
    }
  }

  async applyDesktopSettings(audio) {
    const data = await loadSettingsFromDesktop();
    const s = Object.assign(loadAllSettings(), data || {});
    localStorage.setItem('drunkdelivery-settings', JSON.stringify(s));
    if (audio && typeof s.volume === 'number') audio.setVolume(Math.min(1, Math.max(0, s.volume)));
    if (audio && typeof s.backgroundMusic === 'boolean' && typeof audio.setMusicEnabled === 'function') {
      audio.setMusicEnabled(s.backgroundMusic);
    }
    if (this._cam && typeof s.sensitivity === 'number') this._cam.setSensitivity(Number(s.sensitivity));
    if (s.lang && s.lang !== i18n.lang) {
      saveSettings({ lang: s.lang });
      i18n.setLang(s.lang);
    }
    const best = parseFloat(s.endlessBest);
    if (Number.isFinite(best) && best > 0) {
      const prev = parseFloat(localStorage.getItem('drunkdelivery-endless-best')) || 0;
      const merged = Math.max(prev, Math.floor(best));
      localStorage.setItem('drunkdelivery-endless-best', String(merged));
      this.setDistance(0, merged);
    }
    if (s.selectedSkin) {
      localStorage.setItem('drunkdelivery-skin', s.selectedSkin);
      if (this._onSkinSelect) this._onSkinSelect(s.selectedSkin);
    }
    if (typeof s.nickname === 'string' && s.nickname.trim()) {
      this.setNickname(s.nickname);
      localStorage.setItem('drunkdelivery-nickname', this.getNickname());
      if (this._onNicknameChange) this._onNicknameChange(this.getNickname());
    }
  }

  openSettings(audio, cam) {
    const oldModal = document.getElementById('settings-modal');
    if (oldModal) oldModal.style.display = 'none';

    if (!this._settingsUI) {
      this._settingsUI = new SettingsUI({ ui: this, audio, cam });
    }
    
    this._audioForMusic = audio;
    if (audio && typeof audio.pauseMusic === 'function') audio.pauseMusic();

    this._settingsUI.open();
  }

  closeSettings() {
    const oldModal = document.getElementById('settings-modal');
    if (oldModal) oldModal.style.display = 'none';

    if (this._settingsUI) {
      this._settingsUI.close();
    }

    const audio = this._audioForMusic;
    if (audio && typeof audio.resumeMusic === 'function') audio.resumeMusic();
  }

  updateSettingsTexts() {
    if (!this._settingsUI || !document.getElementById('settings-modal')) return;
    this._settingsUI.refreshTexts();
  }

  setPizzas(n) { this.pizzaEl.textContent = `🍕 x ${n}`; }

  setCoins(amount) { this.coinsEl.textContent = `🪙 ${amount}`; }

  openSkins(onSkinSelect) {
    if (this._skinsEl) { this.closeSkins(); return; }
    if (!document.getElementById('skins-css')) {
      const style = document.createElement('style');
      style.id = 'skins-css';
      style.textContent = SKINS_CSS;
      document.head.appendChild(style);
    }
    const selectedId = loadSelectedSkinId();
    const el = document.createElement('div');
    el.id = 'skins-modal';
    el.className = 'overlay';
    el.style.zIndex = '2000';
    if (document.exitPointerLock) document.exitPointerLock();

    const card = document.createElement('div');
    card.className = 'settings-card skins-card';
    const h2 = document.createElement('h2');
    h2.textContent = 'Скины курьера';
    card.appendChild(h2);

    const list = document.createElement('div');
    list.className = 'skins-list';

    for (const skin of SKINS) {
      const unlocked = skin.isUnlocked();
      const isSelected = skin.id === selectedId;

      const row = document.createElement('div');
      row.className = 'skin-row' + (isSelected ? ' skin-selected' : '') + (!unlocked ? ' skin-locked' : '');

      const swatch = document.createElement('div');
      swatch.className = 'skin-swatch';
      swatch.style.background = `linear-gradient(135deg, #${skin.shirt.toString(16).padStart(6, '0')} 50%, #${skin.pants.toString(16).padStart(6, '0')} 50%)`;

      const info = document.createElement('div');
      info.className = 'skin-info';
      const nameEl = document.createElement('div');
      nameEl.className = 'skin-name';
      nameEl.textContent = `${skin.emoji} ${skin.name}${isSelected ? ' ✓' : ''}`;
      info.appendChild(nameEl);
      if (!unlocked && skin.conditionText) {
        const condEl = document.createElement('div');
        condEl.className = 'skin-condition';
        condEl.textContent = `🔒 ${skin.conditionText}`;
        info.appendChild(condEl);
      }

      row.appendChild(swatch);
      row.appendChild(info);

      if (unlocked && !isSelected) {
        const btn = document.createElement('button');
        btn.className = 'skin-select-btn';
        btn.textContent = 'Выбрать';
        btn.addEventListener('click', () => {
          saveSelectedSkinId(skin.id);
          if (onSkinSelect) onSkinSelect(skin.id);
          this.closeSkins();
        });
        row.appendChild(btn);
      } else if (!unlocked) {
        const lock = document.createElement('div');
        lock.className = 'skin-lock';
        lock.textContent = '🔒';
        row.appendChild(lock);
      }

      list.appendChild(row);
    }

    card.appendChild(list);

    const trailsSection = document.createElement('div');
    trailsSection.className = 'trails-section';
    
    const trailsTitle = document.createElement('div');
    trailsTitle.className = 'trails-title';
    trailsTitle.textContent = i18n.translate('Следы при беге');
    trailsSection.appendChild(trailsTitle);

    const selectedTrailId = loadSelectedTrailId();
    const trailList = document.createElement('div');
    trailList.className = 'skins-list';

    for (const trail of TRAILS) {
      const unlocked = trail.isUnlocked();
      const isSelected = trail.id === selectedTrailId;

      const row = document.createElement('div');
      row.className = 'trail-row' + (isSelected ? ' skin-selected' : '') + (!unlocked ? ' skin-locked' : '');

      const swatch = document.createElement('div');
      swatch.className = 'trail-swatch';
      swatch.textContent = trail.emoji;

      const info = document.createElement('div');
      info.className = 'skin-info';
      const nameEl = document.createElement('div');
      nameEl.className = 'skin-name';
      nameEl.textContent = `${trail.name}${isSelected ? ' ✓' : ''}`;
      info.appendChild(nameEl);
      
      if (!unlocked && trail.conditionText) {
        const condEl = document.createElement('div');
        condEl.className = 'skin-condition';
        condEl.textContent = `🔒 ${i18n.translate(trail.conditionText)}`;
        info.appendChild(condEl);
      }

      row.appendChild(swatch);
      row.appendChild(info);

      if (unlocked && !isSelected) {
        const btn = document.createElement('button');
        btn.className = 'skin-select-btn';
        btn.textContent = i18n.translate('Выбрать');
        btn.addEventListener('click', () => {
          saveSelectedTrailId(trail.id);
          this.closeSkins();
          this.openSkins(onSkinSelect);
        });
        row.appendChild(btn);
      } else if (!unlocked) {
        const lock = document.createElement('div');
        lock.className = 'skin-lock';
        lock.textContent = '🔒';
        row.appendChild(lock);
      }

      trailList.appendChild(row);
    }

    trailsSection.appendChild(trailList);
    card.appendChild(trailsSection);

    const closeBtn = document.createElement('button');
    closeBtn.id = 'btn-skins-close';
    closeBtn.className = 'skin-select-btn';
    closeBtn.textContent = 'Закрыть';
    closeBtn.style.alignSelf = 'center';
    closeBtn.addEventListener('click', () => this.closeSkins());
    card.appendChild(closeBtn);

    el.appendChild(card);
    document.body.appendChild(el);
    this._skinsEl = el;
    el.addEventListener('click', (e) => { if (e.target === el) this.closeSkins(); });
  }

  closeSkins() {
    if (!this._skinsEl) return;
    this._skinsEl.remove();
    this._skinsEl = null;
  }

  openMultiplayerLobby({ multiplayer, onCreateRoom, onJoinRoom, onBack }) {
    if (this._lobbyEl) { this.closeMultiplayerLobby(); return; }
    const el = document.createElement('div');
    el.id = 'mp-lobby-modal';
    el.className = 'overlay';

    const card = document.createElement('div');
    card.className = 'mp-lobby-card settings-card';
    card.innerHTML = `
      <h2 class="mp-lobby-title" data-i18n="Multiplayer Lobby">Multiplayer Lobby</h2>
      <div class="mp-nick-row">
        <span class="mp-nick-label" data-i18n="Nickname">Nickname</span>
      </div>`;

    const nickInput = document.createElement('input');
    nickInput.id = 'mp-lobby-nickname';
    nickInput.type = 'text';
    nickInput.maxLength = 14;
    nickInput.placeholder = i18n.translate('Nickname');
    const savedNick = getProfile().nickname || localStorage.getItem('drunkdelivery-nickname');
    if (savedNick) {
      nickInput.value = String(savedNick).slice(0, 14);
    } else {
      nickInput.value = `Курьер_${Math.floor(Math.random() * 90) + 10}`;
    }
    card.querySelector('.mp-nick-row').appendChild(nickInput);
    this._lobbyNicknameInput = nickInput;

    const serverRow = document.createElement('div');
    serverRow.className = 'mp-server-row';
    const serverLabel = document.createElement('span');
    serverLabel.className = 'mp-server-label';
    serverLabel.setAttribute('data-i18n', 'Server IP');
    serverLabel.textContent = i18n.translate('Server IP');
    serverRow.appendChild(serverLabel);

    const serverInput = document.createElement('input');
    serverInput.id = 'mp-lobby-server-ip';
    serverInput.type = 'text';
    serverInput.placeholder = '127.0.0.1';
    serverInput.value = localStorage.getItem('drunkdelivery-server-ip') || '127.0.0.1';
    serverRow.appendChild(serverInput);
    this._lobbyServerInput = serverInput;

    const onNickChange = () => {
      const value = nickInput.value.trim().slice(0, 14);
      setPlayerNickname(value);
      localStorage.setItem('drunkdelivery-nickname', value);
      saveSettings({ nickname: value });
      if (this._onNicknameChange) this._onNicknameChange(value);
    };
    nickInput.addEventListener('keydown', (e) => e.stopPropagation());
    nickInput.addEventListener('input', onNickChange);

    const syncServerIp = () => {
      const ip = serverInput.value.trim();
      if (!ip) return;
      localStorage.setItem('drunkdelivery-server-ip', ip);
      saveSettings({ serverIp: ip });
      multiplayer.setServerUrl(`ws://${ip}:8080`);
    };
    serverInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') syncServerIp(); });
    serverInput.addEventListener('change', syncServerIp);

    card.querySelector('.mp-nick-row').after(serverRow);

    const roomsSection = document.createElement('div');
    roomsSection.className = 'mp-rooms-section';
    card.appendChild(roomsSection);

    const buttonsRow = document.createElement('div');
    buttonsRow.className = 'mp-lobby-buttons';
    const createBtn = document.createElement('button');
    createBtn.className = 'mp-lobby-btn';
    createBtn.textContent = i18n.translate('Create Room');
    const refreshBtn = document.createElement('button');
    refreshBtn.className = 'mp-lobby-btn secondary';
    refreshBtn.textContent = i18n.translate('Refresh');
    const backBtn = document.createElement('button');
    backBtn.className = 'mp-lobby-btn secondary';
    backBtn.textContent = i18n.translate('Back');
    buttonsRow.appendChild(createBtn);
    buttonsRow.appendChild(refreshBtn);
    buttonsRow.appendChild(backBtn);
    card.appendChild(buttonsRow);

    el.appendChild(card);
    document.body.appendChild(el);
    this._lobbyEl = el;
    if (document.exitPointerLock) document.exitPointerLock();

    const renderRooms = (rooms) => {
      roomsSection.innerHTML = '';
      if (!Array.isArray(rooms) || !rooms.length) {
        const empty = document.createElement('div');
        empty.className = 'mp-empty-msg';
        empty.textContent = i18n.translate('No open rooms. Create one!');
        roomsSection.appendChild(empty);
        return;
      }
      for (const room of rooms) {
        if (!room || typeof room !== 'object') continue;
        const players = Number(room.players) || 0;
        const maxPlayers = Number(room.maxPlayers) || 2;
        const hasSpace = players < maxPlayers;

        const cardEl = document.createElement('div');
        cardEl.className = 'mp-room-card';

        const info = document.createElement('div');
        info.className = 'mp-room-info';
        const codeEl = document.createElement('div');
        codeEl.className = 'mp-room-code';
        codeEl.textContent = i18n.translate('Комната') + ` ${String(room.id || room.code || '').toUpperCase()}`;
        const hostEl = document.createElement('div');
        hostEl.className = 'mp-room-host';
        hostEl.textContent = `${i18n.translate('Хост')}: ${room.hostName || room.hostNickname || '???'}`;
        info.appendChild(codeEl);
        info.appendChild(hostEl);

        const playersEl = document.createElement('div');
        playersEl.className = 'mp-room-players';
        playersEl.textContent = `${players}/${maxPlayers}`;

        cardEl.appendChild(info);
        cardEl.appendChild(playersEl);

        if (hasSpace) {
          const joinBtn = document.createElement('button');
          joinBtn.className = 'mp-join-btn';
          joinBtn.textContent = i18n.translate('Join');
          joinBtn.addEventListener('click', () => {
            onNickChange();
            syncServerIp();
            this.closeMultiplayerLobby();
            if (onJoinRoom) onJoinRoom(String(room.id || room.code || ''));
          });
          cardEl.appendChild(joinBtn);
        }

        roomsSection.appendChild(cardEl);
      }
    };

    const refreshRooms = () => {
      let loadingShown = false;
      
      const renderLoadingState = (text) => {
        roomsSection.innerHTML = '';
        const empty = document.createElement('div');
        empty.className = 'mp-empty-msg';
        empty.textContent = text;
        roomsSection.appendChild(empty);
        loadingShown = true;
      };

      const handleRoomsResponse = (rooms) => {
        clearTimeout(timeoutId);
        
        if (!Array.isArray(rooms)) return;
        
        renderRooms(rooms);
      };

      renderLoadingState(i18n.translate('Loading rooms...'));

      let timeoutId = setTimeout(() => {
        const emptyEl = roomsSection.querySelector('.mp-empty-msg');
        if (emptyEl && loadingShown) {
          emptyEl.textContent = i18n.translate('No rooms yet');
        }
      }, 2000);

      if (multiplayer && typeof multiplayer.listRooms === 'function') {
        multiplayer.listRooms(handleRoomsResponse);
      } else {
        clearTimeout(timeoutId);
        renderRooms([]);
      }
    };

    createBtn.addEventListener('click', () => {
      onNickChange();
      syncServerIp();
      this.closeMultiplayerLobby();
      if (onCreateRoom) onCreateRoom();
    });

    refreshBtn.addEventListener('click', () => { syncServerIp(); refreshRooms(); });

    backBtn.addEventListener('click', () => {
      this.closeMultiplayerLobby();
      if (onBack) onBack();
    });

    el.addEventListener('click', (e) => { if (e.target === el) this.closeMultiplayerLobby(); });

    refreshRooms();
  }

  closeMultiplayerLobby() {
    if (!this._lobbyEl) return;
    this._lobbyEl.remove();
    this._lobbyEl = null;
    this._lobbyNicknameInput = null;
    this._lobbyServerInput = null;
  }

  setTimer(t) { this.timerEl.textContent = `${t.toFixed(1)} c`; }

  setEndlessMode(on) {
    this._endlessOn = !!on;
    this.timerEl.classList.toggle('hidden', on);
    this.distanceEl.classList.toggle('hidden', !on);
    if (!on) this.loseStats.classList.add('hidden');
    this.endlessBtn.textContent = '∞ Бесконечный';
    this.endlessBtn.classList.toggle('active', !!on);
  }

  setDistance(meters, best) {
    this.distanceEl.textContent = `${Math.floor(meters)} м · Рекорд: ${Math.floor(best)} м`;
  }

  updatePowerUps(skateTime, magnetTime) {
    const parts = [];
    if (skateTime > 0) parts.push(`🛹 ${skateTime.toFixed(1)} s`);
    if (magnetTime > 0) parts.push(`🧲 ${magnetTime.toFixed(1)} s`);
    if (!parts.length) {
      this.powerUpEl.classList.add('hidden');
      return;
    }
    this.powerUpEl.textContent = parts.join(' · ');
    this.powerUpEl.classList.remove('hidden');
  }

  updateRoadPowerups(activeEffects) {
    const meta = {
      magnet: { emoji: '🧲', label: 'Магнит' },
      shield: { emoji: '🛡️', label: 'Щит' },
      jetpack: { emoji: '🚀', label: 'Ускорение' },
    };
    const parts = [];
    for (const key of Object.keys(meta)) {
      const t = activeEffects?.[key];
      if (t > 0) parts.push(`${meta[key].emoji} ${meta[key].label}: ${t.toFixed(1)}с`);
    }
    if (!parts.length) {
      this.roadPowerupEl.classList.add('hidden');
      return;
    }
    this.roadPowerupEl.textContent = parts.join('  ·  ');
    this.roadPowerupEl.classList.remove('hidden');
  }

  setLevel(num, name) { this.levelEl.textContent = `Уровень ${num}: ${name}`; }

  updateRaceProgress(playerRatio, bossRatio) {
    if (!this.raceProgressEl) return;
    const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));
    this.raceProgressEl.style.left = `${clamp01(playerRatio) * 100}%`;
    if (this.raceBossDotEl) {
      this.raceBossDotEl.style.left = `${clamp01(bossRatio ?? playerRatio) * 100}%`;
    }
  }

  showRaceProgressBar(show) {
    const el = document.getElementById('race-progress-bar');
    if (el) el.classList.toggle('hidden', !show);
  }

  showHotPotatoButton(show) { this.hotPotatoBtn.classList.toggle('hidden', !show); }

  showRopeButton(show, active) { 
    if (!this.ropeBtn) return;
    this.ropeBtn.classList.toggle('hidden', !show);
    this.ropeBtn.classList.toggle('active', !!active);
  }

  updateHotPotatoTimer(remaining) {
    if (remaining <= 0 || remaining == null) {
      this.hotPotatoTimerEl.classList.add('hidden');
      return;
    }
    this.hotPotatoTimerEl.textContent = `💣 ${remaining.toFixed(1)} с`;
    this.hotPotatoTimerEl.classList.remove('hidden');
  }

  setHotPotatoWinner(won) {
    // Placeholder for winner notification if needed later.
  }

  showNextLevelButton(show) { this.nextLevelBtn.classList.toggle('hidden', !show); }

  flashBuff(text) {
    if (this._buffTimeout) clearTimeout(this._buffTimeout);
    this.buffEl.textContent = text;
    this.buffEl.classList.remove('hidden');
    this._buffTimeout = setTimeout(() => {
      this.buffEl.classList.add('hidden');
    }, 2500);
  }

  hideOverlays() {
    this.winOverlay.classList.add('hidden');
    this.loseOverlay.classList.add('hidden');
  }

  showWin(time, pizzas, peer) {
    this.winStats.textContent = '';

    if (!peer || typeof peer !== 'object') {
      this.winStats.textContent = `Время: ${time.toFixed(1)} с — уцелело пицц: ${pizzas}/4`;
      this.winOverlay.classList.remove('hidden');
      return;
    }

    const peerFinishSec = (peer.finished && Number.isFinite(peer.finishTime) && peer.finishTime > 0)
      ? Number(peer.finishTime)
      : null;

    const rows = [
      { name: i18n.translate('Ты'), timeText: `Время: ${time.toFixed(1)} с`, pizzas: Math.max(0, pizzas) },
      {
        name: peer.nickname || '???',
        timeText: peerFinishSec != null ? `Время: ${peerFinishSec.toFixed(1)} с` : i18n.translate('Не финишировал'),
        pizzas: Math.max(0, Number(peer.pizzas) || 0),
      },
    ];

    let winnerIdx = 0;
    if (peerFinishSec != null) {
      winnerIdx = time <= peerFinishSec ? 0 : 1;
    }

    const titleEl = document.createElement('div');
    titleEl.className = 'mp-results-title';
    titleEl.textContent = i18n.translate('Итоги гонки');
    this.winStats.appendChild(titleEl);

    const table = document.createElement('table');
    table.className = 'mp-results';
    rows.forEach((row, idx) => {
      const tr = document.createElement('tr');
      if (idx === winnerIdx) tr.classList.add('mp-row-winner');
      const nameTd = document.createElement('td');
      nameTd.textContent = row.name;
      const timeTd = document.createElement('td');
      timeTd.textContent = row.timeText;
      const pizzaTd = document.createElement('td');
      pizzaTd.textContent = `🍕 ${row.pizzas}/4`;
      tr.appendChild(nameTd);
      tr.appendChild(timeTd);
      tr.appendChild(pizzaTd);
      table.appendChild(tr);
    });
    this.winStats.appendChild(table);

    const banner = document.createElement('div');
    banner.className = 'mp-results-banner';
    banner.textContent = i18n.translate(`🏆 Победитель: ${rows[winnerIdx].name}`);
    this.winStats.appendChild(banner);

    this.winOverlay.classList.remove('hidden');
  }

  showLose(distMeters) {
    if (typeof distMeters === 'number') {
      this.loseStats.textContent = `Пройдено дистанция: ${Math.floor(distMeters)} м`;
      this.loseStats.classList.remove('hidden');
    }
    this.loseOverlay.classList.remove('hidden');
  }
}