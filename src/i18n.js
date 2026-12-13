const LANG_KEY = 'drunkdelivery-lang';
export const SETTINGS_KEY = 'drunkdelivery-settings';

function readAllSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
}

export function saveSettings(patch) {
  const all = Object.assign(readAllSettings(), patch);
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(all));
  if (all.lang) localStorage.setItem(LANG_KEY, all.lang);
  try { window.pywebview?.api?.save_settings?.(all); } catch (e) {}
}

export function loadAllSettings() {
  const local = readAllSettings();
  if (!local.lang && localStorage.getItem(LANG_KEY)) local.lang = localStorage.getItem(LANG_KEY);
  return local;
}

export async function loadSettingsFromDesktop() {
  try {
    const data = await window.pywebview?.api?.load_settings?.();
    if (data && typeof data === 'object') {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(data));
      if (data.lang) localStorage.setItem(LANG_KEY, data.lang);
      return data;
    }
  } catch (e) {}
  return null;
}

const EXACT = {
  'Уровень 1: Дневная улица': 'Level 1: Sunny Street',
  'Дневная улица': 'Sunny Street',
  'Узкий мост': 'Narrow Bridge',
  'Ночной город': 'Night City',
  'Ледяной каток': 'Ice Rink',
  'Оживлённое шоссе': 'Busy Highway',
  'Крыша небоскрёба': 'Skyscraper Roof',
  'Финальный спринт на крыше': 'Final Rooftop Sprint',
  'Уровень 7: Дикий Запад': 'Level 7: Wild West',
  'Дикий Запад': 'Wild West',
  'Кибер-город': 'Cyber City',

  'Стройплощадка': 'Construction Site',
  'Ночной неон': 'Neon Night',
  'Зимний гололёд': 'Winter Black Ice',
  'Кибер-магистраль': 'Cyber Highway',

  '🕳️ Яма! Коробка потеряна': '🕳️ Pit! Box lost',
  '⚡ БУСТ!': '⚡ BOOST!',
  'Мешки цемента': 'Cement Bags',
  'Неоновая газировка': 'Neon Soda',
  'Босс-курьер обогнал тебя!': 'The Cyber Boss beat you to the finish!',
  'Бесконечный режим': 'Endless Mode',

  '∞ Бесконечный': '∞ Endless',
  'Бесконечный режим: трасса генерируется без конца': 'Endless mode: the road is generated forever',
  '🌐 Создать комнату': '🌐 Create Room',
  'Создать комнату для друга': 'Create a room for a friend',
  'Войти': 'Join',
  'КОД': 'CODE',
  'Ваш ник': 'Your nick',
  'Никнейм': 'Nickname',
  'IP сервера': 'Server IP',

  'Лобби мультиплеера': 'Multiplayer Lobby',
  'Создать комнату': 'Create Room',
  'Обновить': 'Refresh',
  'Назад': 'Back',
  'Комната': 'Room',
  'Хост': 'Host',
  'Нет открытых комнат. Создайте свою!': 'No open rooms. Create your own!',
  'Загрузка комнат...': 'Loading rooms...',

  'Друг подключён!': 'Friend connected!',
  'Ожидание друга...': 'Waiting for friend...',
  'Сервер недоступен': 'Server unavailable',
  'Комната не найдена': 'Room not found',
  'Подключение к серверу...': 'Connecting to server...',

  '💣 Горячая картошка': '💣 Hot Potato',
  'Победил в раунде!': 'Round Winner!',
  'Взрыв! Ты проиграл 💥': 'Explosion! You lost 💥',

  'ДОСТАВКА СОСТОЯЛАСЬ! 🎉': 'DELIVERY COMPLETE! 🎉',
  'Пицца уничтожена... 😭': 'Pizza destroyed... 😭',
  'Все коробки разлетелись. Клиент голоден!': 'All the boxes are gone. The client is hungry!',
  'Итоги гонки': 'Race Results',
  'Ты': 'You',
  'Не финишировал': 'Did not finish',
  'Следующий уровень →': 'Next level →',
  'Заново (R)': 'Restart (R)',

  'WASD — идти, ПРОБЕЛ — прыжок, мышь — камера. Довези пиццу до арки!':
    'WASD — move, SPACE — jump, mouse — camera. Deliver the pizza to the arch!',

  '⚡ ЭНЕРГЕТИКА! x2 шатание, 5 секунд': '⚡ ENERGY! x2 wobble, 5 seconds',

  'Скейтборд': 'Skateboard',
  'Магнит баланса': 'Balance Magnet',
  '🛹 СКЕЙТБОРД! x1.5 скорость, 6 секунд': '🛹 SKATEBOARD! x1.5 speed, 6 seconds',
  '🧲 МАГНИТ БАЛАНСА! Груз стабилен, 8 секунд': '🧲 BALANCE MAGNET! Cargo stable, 8 seconds',
  '🛹 Перепрыгнул банан!': '🛹 Jumped over the banana!',
  '🛹 Перепрыгнул люк!': '🛹 Jumped over the manhole!',

  'Арбузы': 'Watermelons',
  'арбузов': 'watermelons',

  'Настройки': 'Settings',
  'Язык': 'Language',
  'Громкость звука': 'Sound volume',
  'Чувствительность мыши': 'Mouse sensitivity',
  'Закрыть': 'Close',

  'Выбор уровня': 'Select Level',
  'Пицца': 'Pizza',

  'Звук': 'Audio',
  'Графика и камера': 'Graphics & Camera',
  'Управление и язык': 'Controls & Language',
  'Громкость звуковых эффектов': 'Sound effects volume',
  'Громкость музыки': 'Music volume',
  'Вкл.': 'On',
  'Выкл.': 'Off',
  'Качество теней': 'Shadow quality',
  'Высокое': 'High',
  'Низкое': 'Low',
  'Дальность камеры (FOV)': 'Camera distance (FOV)',
  'Управление': 'Controls',
  'Движение': 'Move',
  'Прыжок': 'Jump',
  'Взаимодействие': 'Interact',
  'Рестарт': 'Restart',

  'Одиночная игра': 'Singleplayer',
  'Бесконечный режим': 'Endless Mode',
  'Мультиплеер': 'Multiplayer',
  'В главное меню': 'Main Menu',

  'Скины курьера': 'Courier Skins',
  'Стандарт': 'Standard',
  'Ниндзя': 'Ninja',
  'Золотой VIP': 'Golden VIP',
  'Киборг': 'Cyborg',
  'Выбрать': 'Select',
  'Рекорд 100 м в бесконечном режиме': 'Reach a record of 100 m in endless mode',
  'Рекорд 250 м в бесконечном режиме': 'Reach a record of 250 m in endless mode',
  'Пройди 3-й уровень или пробеги 400 м': 'Clear level 3 or run 400 m',

  'Следы при беге': 'Running Trails',
  'Без следа': 'No Trail',
  'Облачка пыли': 'Dust Clouds',
  'Огненный след': 'Fire Trail',
  'Радуга': 'Rainbow',
  'Рекорд 50 м в бесконечном режиме': 'Reach a record of 50 m in endless mode',
  'Рекорд 200 м в бесконечном режиме': 'Reach a record of 200 m in endless mode',
  'Рекорд 350 м в бесконечном режиме': 'Reach a record of 350 m in endless mode',

  'Магазин': 'Shop',
  'Улучшения': 'Upgrades',
  'Шапки': 'Hats',
  'Костюмы': 'Outfits',
  'Стандартный': 'Standard Outfit',
  'Кибер-неон': 'Cyber Neon',
  'Пожарный': 'Firefighter',
  'Космонавт': 'Astronaut',
  'Купить': 'Buy',
  'Куплено': 'Owned',
  'Надеть': 'Equip',
  'Надето': 'Equipped',
  'Недостаточно монет': 'Not enough coins',

  'Без шапки': 'No Hat',
  'Повар': 'Chef',
  'Поварской колпак': 'Chef Hat',
  'Ковбой': 'Cowboy',
  'Ковбойская шляпа': 'Cowboy Hat',
  'Пропеллер': 'Propeller',
  'Кепка с пропеллером': 'Propeller Cap',
  'Корона': 'Crown',
  'Золотая корона': 'Golden Crown',

  'Магнитный поднос': 'Magnetic Tray',
  'Пружинные кроссовки': 'Spring Sneakers',
  'Усиленный термос': 'Reinforced Thermos',
  '+20% стабильность': '+20% stability',
  '+15% прыжок': '+15% jump',
  '+30% длительность бонусов': '+30% bonus duration',

  'Достижения': 'Achievements',
  'Выполнено ✅': 'Unlocked ✅',
  'Не открыто': 'Locked',
  'Достижение получено!': 'Achievement unlocked!',

  'Первая доставка': 'First Delivery',
  'Заверши первый уровень с доставкой.': 'Complete the first level with a delivery.',
  'Классика жанра: в люк!': "Classic Move: Into the Manhole!",
  'Провалийся в канализацию во время доставки.': 'Fall into the sewer during a delivery.',
  'Ювелирная работа: 3 звезды': 'Precision Work: 3 Stars',
  'Заверши уровень без потери ни одной коробки.': 'Finish a level without losing a single box.',
  'Победитель Кибер-босса': 'Cyber Boss Slayer',
  'Обгони Кибер-босса на его же уровне.': 'Beat the Cyber Boss on his own level.',
  'Модный курьер: первая шапка': 'Fashion Courier: First Hat',
  'Купи свою первую шапку в магазине.': 'Buy your first hat in the shop.',
  'Марафонец: 500м в Endless': 'Marathoner: 500 m in Endless',
  'Пробеги 500 метров в бесконечном режиме.': 'Run 500 meters in endless mode.',
  'Связанные верёвкой': 'Tied Up by the Rope',
  'Включи кооперативную верёвку с другом.': 'Turn on the co-op rope with a friend.',

  'Верёвка': 'Rope',
  'Помоги! 🆘': 'Help! 🆘',
  'Гонка! 🏁': 'Race! 🏁',
  'Осторожно! ⚠️': 'Watch out! ⚠️',
  'Ха-ха! 😂': 'Haha! 😂',

  'Аквариум с рыбкой': 'Goldfish Aquarium',
  'Фейерверки': 'Firework Boxes',

  'Трамплин-парк': 'Ramp Park',
  'Нужно 10 звёзд, чтобы открыть Трамплин-парк!': 'Earn 10 stars to unlock Ramp Park!',
  'Очки трюков': 'Stunt Score',

  'Колесо удачи': 'Lucky Wheel',
  'Крутить бесплатно! 🎁': 'Spin Free! 🎁',
  'Крутить за 40 🪙': 'Spin for 40 🪙',
  'Недостаточно монет!': 'Not enough coins!',
  '🎉 Поздравляем!': '🎉 Congratulations!',

  'Секретная золотая посылка найдена! +50 🪙': 'Secret Golden Parcel found! +50 🪙',
};

const PATTERNS = [
  [/^Уровень (\d+): (.+)$/u, (_, n, name) => `Level ${n}: ${EXACT[name] || name}`],
  [/^Время: ([\d.]+) с — уцелело пицц: (.+)\/4$/u, (_, t, p) => `Time: ${t} s — pizzas left: ${p}/4`],
  [/^Время: ([\d.]+) с$/u, (_, t) => `Time: ${t} s`],
  [/^🏆 Победитель: (.+)$/u, (_, n) => `🏆 Winner: ${n}`],
  [/^Пройдено дистанция: (\d+) м$/u, (_, d) => `Distance covered: ${d} m`],
  [/^(?:(\d+) м · )?Рекорд(?:: ?(\d+) м)?$/u, (m, cur, best) => {
    if (cur != null && best != null) return `${cur} m · Record: ${best} m`;
    if (cur != null) return `${cur} m`;
    return 'Record';
  }],
  [/^(\d+) м$/u, (_, d) => `${d} m`],
  [/^Рекорд: (\d+) м$/u, (_, b) => `Record: ${b} m`],
  [/^Код скопирован!$/u, () => 'Code copied!'],
  [/^(📦|🥷|👑|🤖) (Стандарт|Ниндзя|Золотой VIP|Киборг)( ✓)?$/u, (m, em, name, check) => `${em} ${EXACT[name]}${check || ''}`],
  [/(Друг подключён!)/gu, (m, p) => EXACT[p]],
  [/^(Ожидание друга\.\.\.)/gu, (m, p) => EXACT[p]],
  [/^Купить \((\d+)\)$/u, (_, c) => `Buy (${c})`],
  [/(Достижение получено!)/gu, (m, p) => EXACT[p]],
  [/(награда \+)(\d+)/gu, (m, pre, n) => `${pre}${n}`.replace('награда', 'reward')],
];

class I18n {
  constructor() {
    this.lang = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ru';
    this.originals = new WeakMap();
    this.observer = null;
  }

  translate(text) {
    if (this.lang !== 'en') return text;
    const t = String(text);
    if (!t.trim()) return t;
    if (EXACT[t]) return EXACT[t];
    for (const [re, fn] of PATTERNS) {
      if (!re.test(t)) continue;
      re.lastIndex = 0;
      const out = t.replace(re, fn);
      if (out !== t) return out;
    }
    return t;
  }

  translateNode(node) {
    if (node.parentNode && node.parentNode.dataset && node.parentNode.dataset.i18nSkip != null) return;
    const text = node.nodeValue;
    if (!text || !text.trim()) return;
    const translated = this.translate(text);
    if (translated === text) {
      if (this.lang === 'en' && !this.originals.has(node)) this.originals.set(node, text);
      return;
    }
    if (!this.originals.has(node)) this.originals.set(node, text);
    node.nodeValue = translated;
  }

  restoreNode(node) {
    const original = this.originals.get(node);
    if (original != null && node.nodeValue !== original) {
      this.originals.delete(node);
      node.nodeValue = original;
    }
  }

  applyAll(root) {
    const walker = document.createTreeWalker(
      root || document.body,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
    );
    let n = walker.currentNode;
    do {
      if (n.nodeType === Node.TEXT_NODE) this.translateNode(n);
      else if (n.tagName === 'INPUT' && n.placeholder) {
        const translated = this.translate(n.placeholder);
        if (!this.originals.has(n)) this.originals.set(n, n.placeholder);
        n.placeholder = translated;
      }
    } while ((n = walker.nextNode()));
  }

  setLang(lang) {
    const next = lang === 'en' ? 'en' : 'ru';
    if (next === this.lang) return;
    this.lang = next;
    localStorage.setItem(LANG_KEY, this.lang);
    saveSettings({ lang: this.lang });
    document.documentElement.lang = this.lang;

    if (this.lang === 'en') {
      this.applyAll(document.body);
      if (!this.observer) {
        this.observer = new MutationObserver((mutations) => {
          for (const m of mutations) {
            if (m.type === 'attributes') {
              const el = m.target;
              if (el.tagName === 'INPUT' && el.placeholder != null) {
                const translated = this.translate(el.placeholder);
                if (!this.originals.has(el)) this.originals.set(el, el.placeholder);
                else if (translated !== this.originals.get(el) && !el.__i18nJustSet) {
                  this.originals.set(el, el.placeholder);
                }
                if (el.placeholder !== translated && !el.__i18nJustSet) el.placeholder = translated;
              }
            } else {
              for (const node of m.addedNodes) {
                if (node.nodeType === Node.TEXT_NODE) this.translateNode(node);
                else if (node.nodeType === Node.ELEMENT_NODE) this.applyAll(node);
              }
              if (m.type === 'characterData' && m.target.parentNode) this.translateNode(m.target);
            }
          }
        });
      }
      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['placeholder'],
      });
    } else if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
      );
      let n = walker.currentNode;
      do {
        if (n.nodeType === Node.TEXT_NODE) {
          if (!(n.parentNode && n.parentNode.dataset && n.parentNode.dataset.i18nSkip != null)) this.restoreNode(n);
        } else if (n.tagName === 'INPUT' && this.originals.has(n)) {
          n.placeholder = this.originals.get(n);
          this.originals.delete(n);
        }
      } while ((n = walker.nextNode()));
    }

    window.dispatchEvent(new CustomEvent('i18n:change', { detail: { lang: this.lang } }));
  }
}

export const i18n = new I18n();

// Friend disconnected message translations
if (typeof window !== 'undefined') {
  if (!window.i18nTranslations) window.i18nTranslations = {};
  window.i18nTranslations.friendDisconnectedRu = 'Друг отключился. Код: ${code} — ждём...';
  window.i18nTranslations.friendDisconnectedEn = 'Friend disconnected. Code: ${code} — waiting...';
}