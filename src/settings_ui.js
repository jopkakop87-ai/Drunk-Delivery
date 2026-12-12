import { i18n, saveSettings } from './i18n.js';

const CSS = `
.settings-modal-card { background: #fff; border-radius: 20px; padding: 24px 26px 20px; min-width: 520px; max-width: 720px; width: 92%; box-shadow: 0 12px 40px rgba(0,0,0,.35); display: flex; flex-direction: column; gap: 16px; }
.settings-tabs { display: flex; gap: 8px; border-bottom: 2px solid #eee; padding-bottom: 12px; }
.settings-tab-btn { flex: 1; border: none; background: #f5f5f5; color: #333; font-size: 14px; font-weight: bold; padding: 9px 8px; border-radius: 10px; cursor: pointer; }
.settings-tab-btn:hover { background: #ffe9b3; }
.settings-tab-btn.active { background: #ffb703; color: #333; box-shadow: inset 0 -2px 0 rgba(0,0,0,.15); }
.settings-panel { display: flex; flex-direction: column; gap: 14px; min-height: 260px; }
.settings-card-row { background: #f7f7f7; border-radius: 12px; padding: 12px 16px; display: flex; align-items: center; gap: 14px; }
.settings-card-label { font-size: 15px; font-weight: bold; color: #333; min-width: 180px; }
.settings-card-row input[type="range"] { flex: 1; accent-color: #ffb703; cursor: pointer; }
.settings-value-chip { background: #fff; border-radius: 8px; padding: 4px 10px; font-size: 14px; color: #555; min-width: 56px; text-align: center; box-shadow: inset 0 0 3px rgba(0,0,0,.12); }
.settings-toggle-btn { border: none; border-radius: 10px; padding: 8px 18px; font-size: 14px; font-weight: bold; cursor: pointer; background: #ffb703; color: #333; min-width: 96px; }
.settings-toggle-btn:hover { background: #ffc93c; }
.settings-toggle-btn.off { background: #e0e0e0; color: #888; }
.settings-quality-group { display: flex; gap: 8px; }
.settings-quality-btn { border: none; border-radius: 10px; padding: 8px 20px; font-size: 14px; cursor: pointer; background: #e0e0e0; color: #555; font-weight: bold; }
.settings-quality-btn.active { background: #ffb703; color: #333; box-shadow: inset 0 -2px 0 rgba(0,0,0,.15); }
.settings-keys-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.settings-keys-table td { padding: 7px 12px; background: #f7f7f7; border-radius: 8px; color: #333; }
.settings-keys-table tr + tr td { margin-top: 6px; }
.settings-key-cap { display: inline-block; background: #fff; border-radius: 6px; padding: 2px 10px; font-weight: bold; box-shadow: inset 0 -2px 0 rgba(0,0,0,.18); min-width: 34px; text-align: center; }
.settings-lang-buttons { display: flex; gap: 8px; }
.settings-lang-btn { border: none; border-radius: 10px; padding: 8px 20px; font-size: 14px; cursor: pointer; background: #e0e0e0; color: #555; font-weight: bold; }
.settings-lang-btn.active { background: #ffb703; color: #333; box-shadow: inset 0 -2px 0 rgba(0,0,0,.15); }
.settings-modal-buttons { display: flex; gap: 10px; justify-content: center; padding-top: 4px; border-top: 2px solid #eee; }
.settings-modal-btn { border: none; border-radius: 10px; padding: 11px 26px; font-size: 15px; cursor: pointer; background: #ffb703; color: #333; font-weight: bold; }
.settings-modal-btn:hover { background: #ffc93c; }
.settings-modal-btn.secondary { background: #e0e0e0; color: #444; }
.settings-modal-btn.secondary:hover { background: #d0d0d0; }`;

export class SettingsUI {
  constructor({ ui, audio, cam, camera, renderer }) {
    this._ui = ui;
    this._audio = audio || null;
    this._cam = cam || null;
    this._camera = camera || null;
    this._renderer = renderer || null;
    this._el = null;
    this._activeTab = 'audio';
  }

  open() {
    if (this._el) { this.close(); return; }
    if (!document.getElementById('settings-ui-css')) {
      const style = document.createElement('style');
      style.id = 'settings-ui-css';
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    const el = document.createElement('div');
    el.id = 'settings-modal';
    el.className = 'overlay';
    el.style.zIndex = '1200';

    const card = document.createElement('div');
    card.className = 'settings-modal-card';

    const title = document.createElement('h2');
    title.setAttribute('data-i18n', 'Настройки');
    title.textContent = i18n.translate('Настройки');
    card.appendChild(title);

    const tabs = document.createElement('div');
    tabs.className = 'settings-tabs';
    this._tabs = {};
    for (const [id, label] of [['audio', 'Звук'], ['graphics', 'Графика и камера'], ['controls', 'Управление и язык']]) {
      const btn = document.createElement('button');
      btn.className = 'settings-tab-btn';
      btn.setAttribute('data-i18n', label);
      btn.textContent = i18n.translate(label);
      btn.addEventListener('click', () => this._showTab(id));
      tabs.appendChild(btn);
      this._tabs[id] = btn;
    }
    card.appendChild(tabs);

    const panel = document.createElement('div');
    panel.id = 'settings-panel';
    panel.className = 'settings-panel';
    card.appendChild(panel);
    this._panel = panel;

    const buttons = document.createElement('div');
    buttons.className = 'settings-modal-buttons';
    const mainMenuBtn = document.createElement('button');
    mainMenuBtn.id = 'btn-settings-main-menu';
    mainMenuBtn.setAttribute('data-i18n', 'В главное меню');
    mainMenuBtn.textContent = i18n.translate('В главное меню');
    mainMenuBtn.className = 'settings-modal-btn secondary';
    if (this._ui && this._ui._onMainMenu) {
      mainMenuBtn.addEventListener('click', () => {
        this.close();
        if (this._ui.multiplayer && typeof this._ui.multiplayer.disconnect === 'function') {
          this._ui.multiplayer.disconnect();
        }
        if (this._ui.hotPotatoBtn) this._ui.showHotPotatoButton(false);
        this._ui._onMainMenu();
      });
    } else {
      mainMenuBtn.style.display = 'none';
    }
    const closeBtn = document.createElement('button');
    closeBtn.id = 'btn-settings-close';
    closeBtn.setAttribute('data-i18n', 'Закрыть');
    closeBtn.textContent = i18n.translate('Закрыть');
    closeBtn.className = 'settings-modal-btn';
    closeBtn.addEventListener('click', () => this.close());
    buttons.appendChild(mainMenuBtn);
    buttons.appendChild(closeBtn);
    card.appendChild(buttons);

    el.appendChild(card);
    document.body.appendChild(el);
    el.addEventListener('click', (e) => { if (e.target === el) this.close(); });

    this._el = el;
    this._showTab(this._activeTab);
  }

  close() {
    if (!this._el) return;
    this._el.remove();
    this._el = null;
    const audio = this._audio;
    if (audio && typeof audio.resumeMusic === 'function') audio.resumeMusic();
  }

  _showTab(id) {
    this._activeTab = id;
    for (const [tabId, btn] of Object.entries(this._tabs)) {
      btn.classList.toggle('active', tabId === id);
    }
    if (id === 'audio') this._renderAudioTab();
    else if (id === 'graphics') this._renderGraphicsTab();
    else this._renderControlsTab();
  }

  _row(labelKey) {
    const row = document.createElement('div');
    row.className = 'settings-card-row';
    const label = document.createElement('span');
    label.className = 'settings-card-label';
    label.setAttribute('data-i18n', labelKey);
    label.textContent = i18n.translate(labelKey);
    row.appendChild(label);
    this._panel.appendChild(row);
    return row;
  }

  _renderAudioTab() {
    const panel = this._panel;
    panel.innerHTML = '';

    const sfxRow = this._row('Громкость звуковых эффектов');
    const sfxSlider = document.createElement('input');
    sfxSlider.type = 'range';
    sfxSlider.min = '0';
    sfxSlider.max = '100';
    sfxSlider.step = '1';
    const sfxValue = document.createElement('span');
    sfxValue.className = 'settings-value-chip';
    sfxValue.setAttribute('data-i18n-skip', '');
    sfxRow.appendChild(sfxSlider);
    sfxRow.appendChild(sfxValue);

    const musicRow = this._row('Громкость музыки');
    const musicSlider = document.createElement('input');
    musicSlider.type = 'range';
    musicSlider.min = '0';
    musicSlider.max = '100';
    musicSlider.step = '1';
    const musicValue = document.createElement('span');
    musicValue.className = 'settings-value-chip';
    musicValue.setAttribute('data-i18n-skip', '');
    musicRow.appendChild(musicSlider);
    musicRow.appendChild(musicValue);

    const soundToggleRow = this._row('Звук');
    const soundToggleBtn = document.createElement('button');
    soundToggleBtn.className = 'settings-toggle-btn';
    soundToggleRow.appendChild(soundToggleBtn);

    const saved = JSON.parse(localStorage.getItem('drunkdelivery-settings') || '{}');
    const vol = typeof saved.volume === 'number' ? Math.round(saved.volume * 100) : (this._audio ? Math.round((this._audio.volume ?? 0.5) * 100) : 50);
    sfxSlider.value = String(vol);
    musicSlider.value = String(vol);

    const applyVolume = () => {
      const v = Number(sfxSlider.value) / 100;
      sfxValue.textContent = `${sfxSlider.value}%`;
      musicValue.textContent = `${musicSlider.value}%`;
      saveSettings({ volume: v });
      if (this._audio) this._audio.setVolume(v);
    };
    const syncMusic = () => {
      const v = Number(musicSlider.value) / 100;
      sfxValue.textContent = `${sfxSlider.value}%`;
      musicValue.textContent = `${musicSlider.value}%`;
      saveSettings({ volume: v });
      if (this._audio) this._audio.setVolume(v);
    };
    sfxSlider.addEventListener('input', applyVolume);
    musicSlider.addEventListener('input', syncMusic);

    const updateSoundBtn = () => {
      const on = Number(sfxSlider.value) > 0 && this._audio?.musicEnabled !== false;
      soundToggleBtn.classList.toggle('off', !on);
      soundToggleBtn.textContent = i18n.translate(on ? 'Вкл.' : 'Выкл.');
    };
    soundToggleBtn.addEventListener('click', () => {
      const on = Number(sfxSlider.value) > 0;
      if (on) {
        this._prevVolume = sfxSlider.value;
        saveSettings({ volume: 0 });
        if (this._audio) this._audio.setVolume(0);
        sfxSlider.value = '0';
        musicSlider.value = '0';
      } else {
        const restore = this._prevVolume || '50';
        saveSettings({ volume: Number(restore) / 100 });
        if (this._audio) this._audio.setVolume(Number(restore) / 100);
        sfxSlider.value = restore;
        musicSlider.value = restore;
      }
      sfxValue.textContent = `${sfxSlider.value}%`;
      musicValue.textContent = `${musicSlider.value}%`;
      updateSoundBtn();
    });

    applyVolume();
    updateSoundBtn();
    this._updateTexts();
  }

  _renderGraphicsTab() {
    const panel = this._panel;
    panel.innerHTML = '';

    const shadowRow = this._row('Качество теней');
    const qualityGroup = document.createElement('div');
    qualityGroup.className = 'settings-quality-group';
    const highBtn = document.createElement('button');
    highBtn.className = 'settings-quality-btn';
    highBtn.setAttribute('data-i18n', 'Высокое');
    highBtn.textContent = i18n.translate('Высокое');
    const lowBtn = document.createElement('button');
    lowBtn.className = 'settings-quality-btn';
    lowBtn.setAttribute('data-i18n', 'Низкое');
    lowBtn.textContent = i18n.translate('Низкое');
    qualityGroup.appendChild(highBtn);
    qualityGroup.appendChild(lowBtn);
    shadowRow.appendChild(qualityGroup);

    const sensRow = this._row('Чувствительность мыши');
    const sensSlider = document.createElement('input');
    sensSlider.type = 'range';
    sensSlider.min = '0.2';
    sensSlider.max = '2.0';
    sensSlider.step = '0.05';
    const sensValue = document.createElement('span');
    sensValue.className = 'settings-value-chip';
    sensValue.setAttribute('data-i18n-skip', '');
    sensRow.appendChild(sensSlider);
    sensRow.appendChild(sensValue);

    const fovRow = this._row('Дальность камеры (FOV)');
    const fovSlider = document.createElement('input');
    fovSlider.type = 'range';
    fovSlider.min = '50';
    fovSlider.max = '90';
    fovSlider.step = '1';
    const fovValue = document.createElement('span');
    fovValue.className = 'settings-value-chip';
    fovValue.setAttribute('data-i18n-skip', '');
    fovRow.appendChild(fovSlider);
    fovRow.appendChild(fovValue);

    const saved = JSON.parse(localStorage.getItem('drunkdelivery-settings') || '{}');
    let shadowsHigh = saved.shadows !== false;
    sensSlider.value = String(saved.sensitivity ?? this._cam?.sensitivity ?? 1);
    fovSlider.value = String(saved.fov ?? (this._camera ? Math.round(this._camera.fov) : 60));

    const applyShadows = () => {
      highBtn.classList.toggle('active', shadowsHigh);
      lowBtn.classList.toggle('active', !shadowsHigh);
      if (this._renderer) this._renderer.shadowMap.enabled = shadowsHigh;
    };
    highBtn.addEventListener('click', () => {
      shadowsHigh = true;
      saveSettings({ shadows: true });
      applyShadows();
    });
    lowBtn.addEventListener('click', () => {
      shadowsHigh = false;
      saveSettings({ shadows: false });
      applyShadows();
    });

    sensSlider.addEventListener('input', () => {
      const v = Number(sensSlider.value);
      sensValue.textContent = v.toFixed(2);
      saveSettings({ sensitivity: v });
      if (this._cam) this._cam.setSensitivity(v);
    });

    fovSlider.addEventListener('input', () => {
      const v = Number(fovSlider.value);
      fovValue.textContent = `${v}°`;
      saveSettings({ fov: v });
      if (this._camera) {
        this._camera.fov = v;
        this._camera.updateProjectionMatrix();
      }
    });

    applyShadows();
    sensValue.textContent = Number(sensSlider.value).toFixed(2);
    fovValue.textContent = `${fovSlider.value}°`;
    this._updateTexts();
  }

  _renderControlsTab() {
    const panel = this._panel;
    panel.innerHTML = '';

    const title = document.createElement('div');
    title.className = 'settings-card-row';
    const titleLabel = document.createElement('span');
    titleLabel.className = 'settings-card-label';
    titleLabel.setAttribute('data-i18n', 'Управление');
    titleLabel.textContent = i18n.translate('Управление');
    title.appendChild(titleLabel);
    panel.appendChild(title);

    const table = document.createElement('table');
    table.className = 'settings-keys-table';
    const keys = [
      ['WASD', 'Движение'],
      ['ПРОБЕЛ', 'Прыжок'],
      ['E', 'Взаимодействие'],
      ['R', 'Рестарт'],
    ];
    for (const [cap, descKey] of keys) {
      const tr = document.createElement('tr');
      const tdCap = document.createElement('td');
      const capEl = document.createElement('span');
      capEl.className = 'settings-key-cap';
      capEl.textContent = cap;
      tdCap.appendChild(capEl);
      const tdDesc = document.createElement('td');
      const descEl = document.createElement('span');
      descEl.setAttribute('data-i18n', descKey);
      descEl.textContent = i18n.translate(descKey);
      tdDesc.appendChild(descEl);
      tr.appendChild(tdCap);
      tr.appendChild(tdDesc);
      table.appendChild(tr);
    }
    const tableRow = document.createElement('div');
    tableRow.className = 'settings-card-row';
    tableRow.style.alignItems = 'flex-start';
    tableRow.appendChild(table);
    panel.appendChild(tableRow);

    const langRow = this._row('Язык');
    const langGroup = document.createElement('div');
    langGroup.className = 'settings-lang-buttons';
    const ruBtn = document.createElement('button');
    ruBtn.className = 'settings-lang-btn' + (i18n.lang === 'ru' ? ' active' : '');
    ruBtn.textContent = 'Русский';
    const enBtn = document.createElement('button');
    enBtn.className = 'settings-lang-btn' + (i18n.lang === 'en' ? ' active' : '');
    enBtn.textContent = 'English';
    langGroup.appendChild(ruBtn);
    langGroup.appendChild(enBtn);
    langRow.appendChild(langGroup);

    ruBtn.addEventListener('click', () => i18n.setLang('ru'));
    enBtn.addEventListener('click', () => i18n.setLang('en'));

    this._updateTexts();
  }

  _updateTexts() {
    if (!this._el) return;
    for (const node of this._el.querySelectorAll('[data-i18n]')) {
      node.textContent = i18n.translate(node.getAttribute('data-i18n'));
    }
  }

  refreshTexts() {
    this._updateTexts();
    if (this._activeTab === 'audio') this._renderAudioTab();
    else if (this._activeTab === 'graphics') this._renderGraphicsTab();
    else this._renderControlsTab();
  }
}