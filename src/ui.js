import { i18n, saveSettings, loadAllSettings, loadSettingsFromDesktop } from './i18n.js';

export class UI {
  constructor({ onRestart, onNextLevel, onEndless, audio, cam }) {
    this.pizzaEl = document.getElementById('pizza-counter');
    this.timerEl = document.getElementById('timer');
    this.levelEl = document.getElementById('level-indicator');
    this.buffEl = document.getElementById('buff-indicator');
    this.winOverlay = document.getElementById('overlay-win');
    this.loseOverlay = document.getElementById('overlay-lose');
    this.winStats = document.getElementById('win-stats');
    this.nextLevelBtn = document.getElementById('btn-next-level');

    this.distanceEl = document.createElement('div');
    this.distanceEl.id = 'endless-distance';
    this.distanceEl.className = 'hidden';
    this.timerEl.after(this.distanceEl);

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

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { this.closeSettings(); return; }
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyR') onRestart();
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

  async applyDesktopSettings(audio) {
    const data = await loadSettingsFromDesktop();
    const s = Object.assign(loadAllSettings(), data || {});
    localStorage.setItem('drunkdelivery-settings', JSON.stringify(s));
    if (audio && typeof s.volume === 'number') audio.setVolume(Math.min(1, Math.max(0, s.volume)));
    if (this._cam && typeof s.sensitivity === 'number') this._cam.setSensitivity(Number(s.sensitivity));
    if (s.lang && s.lang !== i18n.lang) {
      saveSettings({ lang: s.lang });
      i18n.setLang(s.lang);
    }
  }

  openSettings(audio, cam) {
    if (this._settingsEl) { this.closeSettings(); return; }
    const el = document.createElement('div');
    el.id = 'settings-modal';
    el.className = 'overlay';
    el.innerHTML = `
      <div class="settings-card">
        <h2 data-i18n="Настройки"></h2>
        <div class="settings-row">
          <span data-i18n="Язык"></span>
          <div class="lang-buttons">
            <button id="btn-lang-ru" class="lang-btn">Русский</button>
            <button id="btn-lang-en" class="lang-btn">English</button>
          </div>
        </div>
        <div class="settings-row">
          <span data-i18n="Громкость звука"></span>
          <input type="range" id="slider-volume" min="0" max="100" step="1" />
          <span id="volume-value" data-i18n-skip></span>
        </div>
        <div class="settings-row">
          <span data-i18n="Чувствительность мыши"></span>
          <input type="range" id="slider-sens" min="0.2" max="2.0" step="0.05" />
          <span id="sens-value" data-i18n-skip></span>
        </div>
        <button id="btn-settings-close" data-i18n="Закрыть"></button>
      </div>`;
    document.body.appendChild(el);
    this._settingsEl = el;

    const volumeSlider = el.querySelector('#slider-volume');
    const sensSlider = el.querySelector('#slider-sens');
    const valueSpan = el.querySelector('#volume-value');
    const sensValueSpan = el.querySelector('#sens-value');
    volumeSlider.addEventListener('input', () => {
      valueSpan.textContent = `${Number(volumeSlider.value).toFixed(0)}%`;
      saveSettings({ volume: Number(volumeSlider.value) / 100 });
      if (audio) audio.setVolume(Number(volumeSlider.value) / 100);
    });
    sensSlider.addEventListener('input', () => {
      sensValueSpan.textContent = Number(sensSlider.value).toFixed(2);
      saveSettings({ sensitivity: Number(sensSlider.value) });
      if (cam) cam.setSensitivity(parseFloat(sensSlider.value));
    });
    const saved = loadAllSettings();
    if (audio) volumeSlider.value = String(Math.round((saved.volume ?? audio.volume ?? 0.5) * 100));
    else volumeSlider.value = '50';
    if (cam) sensSlider.value = String(saved.sensitivity ?? cam.sensitivity ?? 1);

    el.querySelector('#btn-lang-ru').addEventListener('click', () => i18n.setLang('ru'));
    el.querySelector('#btn-lang-en').addEventListener('click', () => i18n.setLang('en'));
    el.querySelector('#btn-settings-close').addEventListener('click', () => this.closeSettings());
    el.addEventListener('click', (e) => { if (e.target === el) this.closeSettings(); });

    this.updateSettingsTexts();
  }

  closeSettings() {
    if (!this._settingsEl) return;
    this._settingsEl.remove();
    this._settingsEl = null;
  }

  updateSettingsTexts() {
    const el = this._settingsEl;
    if (!el) return;
    for (const span of el.querySelectorAll('[data-i18n]')) {
      span.textContent = i18n.translate(span.getAttribute('data-i18n'));
    }
    const vol = document.getElementById('volume-value');
    const sens = document.getElementById('sens-value');
    if (vol) vol.textContent = `${Number(el.querySelector('#slider-volume').value).toFixed(0)}%`;
    if (sens) sens.textContent = Number(el.querySelector('#slider-sens').value).toFixed(2);
  }

  setPizzas(n) { this.pizzaEl.textContent = `🍕 x ${n}`; }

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

  setLevel(num, name) { this.levelEl.textContent = `Уровень ${num}: ${name}`; }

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

  showWin(time, pizzas) {
    this.winStats.textContent = `Время: ${time.toFixed(1)} с — уцелело пицц: ${pizzas}/4`;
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