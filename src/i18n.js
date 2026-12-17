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
  'Уклонение от дрона! +15 💰': 'Dodged the drone! +15 💰',
  '🚁 Дрон-перехватчик прицеливается!': '🚁 Interceptor Drone is locking on!',
  '💥 Импульс дрона! Коробка потеряна': '💥 Drone pulse! Box lost',
  'Транспорт': 'Vehicles',
  'Скорость': 'Speed',
  'Прыжок': 'Jump',
  'Раскачка пицц': 'Pizza Wobble',
  'Пешком / On Foot': 'On Foot',
  'Электросамокат / E-Scooter': 'E-Scooter',
  'BMX Курьера / Delivery BMX': 'Delivery BMX',
  'Ховерборд / Cyber Hoverboard': 'Cyber Hoverboard',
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

  '🏆 Топ игроков': '🏆 Leaderboard',
  'Пока нет игроков в рейтинге': 'No players in the ranking yet',
  'Загрузка рейтинга...': 'Loading ranking...',
  'Курьер': 'Courier',
  'Ты пока не в топе-20': "You're not in the top-20 yet",
  'Endless Mode (м)': 'Endless Mode (m)',
  'Звёзды ⭐': 'Stars ⭐',

  'Введи свой ник курьера': 'Enter your courier nickname',
  'Твой ник': 'Your nick',
  'Сохранить': 'Save',
  'Сменить ник': 'Change nick',
  'Профиль': 'Profile',

  '👥 Друзья': '👥 Friends',
  'Твой код друга:': 'Your friend code:',
  '📋 Скопировать': '📋 Copy',
  'Введи код друга (DDS-XXXX) или никнейм': 'Enter a friend code (DDS-XXXX) or nickname',
  '+ Добавить': '+ Add',
  'Входящие заявки': 'Incoming Requests',
  'Друзья': 'Friends',
  'Закрыть': 'Close',
  'Принять': 'Accept',
  'Отклонить': 'Decline',
  '🗑️ Удалить': '🗑️ Remove',
  'Пока нет друзей': 'No friends yet',
  'Без имени': 'Unnamed',
  'Рекорд: ${d}m': 'Record: ${d}m',
  '🟢 В сети': '🟢 Online',
  '⚪ Не в сети': '⚪ Offline',

  '✅ Скопировано': '✅ Copied',
  'API недоступен (требуется desktop-версия игры)': 'API unavailable (desktop version required)',
  '✅ Заявка отправлена!': '✅ Request sent!',
  'Ошибка при отправке заявки': 'Error sending request',
  '👥 Заявка в друзья от ${nickname}!': '👥 Friend request from ${nickname}!',
  '✅ Друг добавлен!': '✅ Friend added!',
  'Ошибка при добавлении друга': 'Error adding friend',
  'Заявка отклонена': 'Request declined',
  'Ошибка при отклонении заявки': 'Error declining request',
  'Удалить ${name} из друзей?': 'Remove ${name} from friends?',
  'друга': 'friend',
  'Ошибка загрузки данных друзей': 'Error loading friends data',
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
  [/^Courier_(\d+)$/u, (_, n) => `Курьер_${n}`],
  [/^Рекорд: (\d+)м$/u, (_, d) => `Record: ${d}m`],
  [/^(👥 Заявка в друзья от .+)$/gu, (m, p) => p.replace('Заявка в друзья от', 'Friend request from')],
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
    this.originals.set(node, text);
    const translated = this.translate(text);
    if (translated !== text) node.nodeValue = translated;
  }

  restoreNode(node) {
    const original = node._origEnText != null ? node._origEnText : this.originals.get(node);
    if (original != null && node.nodeValue !== original) node.nodeValue = original;
    delete node._origEnText;
    this.originals.delete(node);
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
              if (m.type === 'characterData') {
                const t = m.target;
                if (t.parentNode && /[A-Za-z]/.test(t.nodeValue || '')) this.translateNode(t);
              }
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
    if (this.lang === 'ru') translateAllVisibleText();
  }
}

export const i18n = new I18n();

// Friend disconnected message translations
if (typeof window !== 'undefined') {
  if (!window.i18nTranslations) window.i18nTranslations = {};
  window.i18nTranslations.friendDisconnectedRu = 'Друг отключился. Код: ${code} — ждём...';
  window.i18nTranslations.friendDisconnectedEn = 'Friend disconnected. Code: ${code} — waiting...';
}

// ===================== Auto translator (ru) =====================
const AUTO_CACHE_KEY = 'drunkdelivery-auto-i18n-ru-v2';
const AUTO_STOP_LIST = new Set([
  'DRUNK DELIVERY',
  'Drunk Delivery Simulator',
  'ZeroHub',
  'My Girlfriend',
]);

function isStopListed(text) {
  const t = String(text).trim();
  if (!t) return false;
  for (const s of AUTO_STOP_LIST) if (t === s || t.includes(s)) return true;
  return false;
}
const AUTO_MINI_DICT = {
  'Use': 'Использовать',
  'Audio': 'Звук',
  'Jump': 'Прыжок',
  'Discord': 'Discord',
  'My Girlfriend': 'My Girlfriend',
  'DRUNK DELIVERY': 'DRUNK DELIVERY',
  'Controls': 'Управление',
  'Main Menu': 'Главное меню',
  'Leaderboard': 'Таблица лидеров',
  'Endless Mode (m)': 'Бесконечный режим (м)',
  'Stars': 'Звёзды',
  'Close': 'Закрыть',
  'Save': 'Сохранить',
  'Equip': 'Надеть',
  'Equipped': 'Надето',
  'Buy': 'Купить',
  'Outfits': 'Костюмы',
  'Hats': 'Шапки',
  'Upgrades': 'Улучшения',
  'Firefighter': 'Пожарный',
  'Astronaut': 'Космонавт',
  'Cyber Neon': 'Кибер-неон',
  'Standard Outfit': 'Обычный костюм',
  'You': 'Ты',
  'Your rank': 'Твоё место',
};

const AUTO_SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA']);
const AUTO_TARGET_TAGS = new Set(['BUTTON', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SPAN', 'DIV', 'P']);

function loadAutoCache() {
  try { return JSON.parse(localStorage.getItem(AUTO_CACHE_KEY)) || {}; } catch (e) { return {}; }
}

function saveAutoCache(cache) {
  try { localStorage.setItem(AUTO_CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
}

const EN_AUTO_CACHE_KEY = 'drunkdelivery-auto-i18n-en';
const AUTO_MINI_DICT_EN = {
  'Колесо удачи': 'Lucky Wheel',
  'Топ игроков': 'Leaderboard',
};

function loadEnAutoCache() {
  try { return JSON.parse(localStorage.getItem(EN_AUTO_CACHE_KEY)) || {}; } catch (e) { return {}; }
}

function saveEnAutoCache(cache) {
  try { localStorage.setItem(EN_AUTO_CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
}

const autoCache = Object.assign({}, AUTO_MINI_DICT, loadAutoCache());
saveAutoCache(autoCache);

const autoPendingFetches = new Set();
const ownWrittenNodes = new WeakSet();

function isTranslatableText(text) {
  const t = text.trim();
  if (!t || t.length > 80) return false;
  if (isStopListed(t)) return false;
  if (/^[\d\s\d.,%:+\-*/#!?()\[\]{}<>|~`@^&$\\_=…·•→←↑↓]+$/.test(t)) return false;
  return true;
}

function setAutoText(node, ruText) {
  const el = node.parentElement;
  if (!el || AUTO_SKIP_TAGS.has(el.tagName)) return;
  if (el.closest('[data-no-translate]') || el.closest('[data-i18n-skip]')) return;
  const text = String(node.nodeValue).trim();
  if (!isTranslatableText(text)) return;
  if (node.parentNode && node.parentNode.dataset && node.parentNode.dataset.i18nSkip != null) return;

  if (el.dataset.origEnText == null) el.dataset.origEnText = node.nodeValue;
  if (node._origEnText == null) node._origEnText = node.nodeValue;

  const ru = autoCache[text];
  if (ru != null) {
    if (String(node.nodeValue).trim() !== ru) {
      ownWrittenNodes.add(node);
      node.nodeValue = ' ' + ru + ' ';
    }
    return;
  }
  fetchAutoTranslation(text, node);
}

const TRANSLATE_PROMPT = (cleanText) =>
  `Translate this 3D video game UI label into natural Russian gaming terminology. Do NOT translate game titles, brand names, or music track names (like DRUNK DELIVERY, Discord, My Girlfriend, ZeroHub) — return them unchanged. Return ONLY the translated text without quotes or explanations: "${cleanText}"`;

async function fetchAutoTranslation(text, node) {
  if (autoPendingFetches.has(text)) return;
  autoPendingFetches.add(text);
  try {
    const ru = await pollinationsTranslate(text);
    if (typeof ru === 'string' && ru.trim() && i18n.lang === 'ru') {
      autoCache[text] = ru.trim();
      saveAutoCache(autoCache);
      if (String(node.nodeValue).trim() === text) {
        ownWrittenNodes.add(node);
        node.nodeValue = ' ' + ru.trim() + ' ';
      }
    }
  } catch (e) {} finally {
    autoPendingFetches.delete(text);
  }
}

async function pollinationsTranslate(cleanText) {
  const prompt = TRANSLATE_PROMPT(cleanText);
  try {
    const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}`);
    if (!res.ok) return null;
    const out = String(await res.text()).trim();
    return out || null;
  } catch (e) {}
  try {
    const res = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], private: true }),
    });
    if (!res.ok) return null;
    const out = String(await res.text()).trim();
    return out || null;
  } catch (e) {}
  return null;
}

function scanForAutoTranslation(root) {
  if (!root || root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) setAutoText(n);
}

function restoreEnglishFromAuto() {
  if (typeof document === 'undefined' || !document.body) return;
  const els = document.querySelectorAll('[data-orig-en-text]');
  for (const el of els) {
    const orig = el.dataset.origEnText;
    if (orig == null) continue;
    let textNode = null;
    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE && child._origEnText != null) { textNode = child; break; }
    }
    if (!textNode) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (n._origEnText == null) continue;
        textNode = n; break;
      }
    }
    if (textNode) {
      ownWrittenNodes.add(textNode);
      textNode.nodeValue = orig;
      delete textNode._origEnText;
    }
    delete el.dataset.origEnText;
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (n._origEnText != null) {
      ownWrittenNodes.add(n);
      n.nodeValue = n._origEnText;
      delete n._origEnText;
    }
  }
}

const EXACT_RU_BY_EN = (() => {
  const map = new Map();
  for (const [ru, en] of Object.entries(EXACT)) map.set(en.trim(), ru);
  return map;
})();

function stripEmojis(text) {
  return text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/gu, '').trim();
}

export function translateAllVisibleText() {
  if (typeof document === 'undefined' || !document.body) return;
  if (i18n.lang !== 'ru') return;
  const cache = Object.assign({}, AUTO_MINI_DICT, loadAutoCache());
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || AUTO_SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (parent.closest('[data-no-translate]') || parent.closest('[data-i18n-skip]')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n;
  const targets = [];
  while ((n = walker.nextNode())) {
    const raw = String(n.nodeValue);
    if (!raw.trim()) continue;
    if (!/[A-Za-z]/.test(raw)) continue;
    targets.push({ node: n, text: raw });
  }
  for (const { node, text } of targets) {
    const trimmed = text.trim();
    if (!isTranslatableText(trimmed)) continue;

    let ru = null;
    if (EXACT_RU_BY_EN.has(trimmed)) ru = EXACT_RU_BY_EN.get(trimmed);
    else if (cache[trimmed] != null) ru = cache[trimmed];
    else {
      const stripped = stripEmojis(trimmed);
      if (stripped && EXACT_RU_BY_EN.has(stripped)) ru = EXACT_RU_BY_EN.get(stripped);
      else if (stripped && cache[stripped] != null) ru = cache[stripped];
    }

    if (ru != null) {
      if (trimmed !== ru) {
        ownWrittenNodes.add(node);
        node._origEnText = text;
        node.nodeValue = text.replace(trimmed, ru);
      }
      continue;
    }

    const queryText = stripEmojis(trimmed) || trimmed;
    fetchTranslateAll(queryText).then((translated) => {
      if (!translated || i18n.lang !== 'ru') return;
      cache[trimmed] = translated;
      saveAutoCache(cache);
      try {
        const current = String(node.nodeValue);
        const curTrimmed = current.trim();
        if (curTrimmed === trimmed) {
          ownWrittenNodes.add(node);
          node._origEnText = text;
          node.nodeValue = current.replace(trimmed, translated);
        }
      } catch (e) {}
    });
  }
}

const translateAllPending = new Set();

async function fetchTranslateAll(text) {
  if (translateAllPending.has(text)) return null;
  translateAllPending.add(text);
  try {
    const ru = await pollinationsTranslate(text);
    if (typeof ru === 'string' && ru.trim() && !/^[A-Za-z\s\d.,!?%:;()+\-*/#]+$/.test(ru.trim())) {
      return ru.trim();
    }
  } catch (e) {} finally {
    translateAllPending.delete(text);
  }
  return null;
}

// ===================== Auto translator (ru -> en) =====================
const translateAllEnPending = new Set();

function hasCyrillic(text) {
  return /[А-Яа-яЁё]/.test(String(text));
}

const TRANSLATE_EN_PROMPT = (cleanText) =>
  `Translate this 3D video game UI label from Russian into natural English gaming terminology. Do NOT translate game titles, brand names, or music track names (like DRUNK DELIVERY, Discord, My Girlfriend, ZeroHub) — return them unchanged. Return ONLY the translated text without quotes or explanations: "${cleanText}"`;

async function fetchTranslateAllEn(text) {
  if (translateAllEnPending.has(text)) return null;
  translateAllEnPending.add(text);
  try {
    const prompt = TRANSLATE_EN_PROMPT(text);
    let res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}`);
    let out = res.ok ? String(await res.text()).trim() : '';
    if (!out) {
      res = await fetch('https://text.pollinations.ai/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], private: true }),
      });
      out = res.ok ? String(await res.text()).trim() : '';
    }
    if (out && !/[А-Яа-яЁё]/.test(out)) return out;
  } catch (e) {} finally {
    translateAllEnPending.delete(text);
  }
  return null;
}

function getInstantEn(trimmed, cache) {
  const candidates = [trimmed];
  const stripped = stripEmojis(trimmed);
  if (stripped && stripped !== trimmed) candidates.push(stripped);
  for (const c of candidates) {
    if (EXACT[c] != null) return EXACT[c];
    if (cache[c] != null) return cache[c];
  }
  return null;
}

export function translateAllVisibleTextEn() {
  if (typeof document === 'undefined' || !document.body) return;
  if (i18n.lang !== 'en') return;
  const cache = Object.assign({}, AUTO_MINI_DICT_EN, loadEnAutoCache());
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || AUTO_SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (parent.closest('[data-no-translate]') || parent.closest('[data-i18n-skip]')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n;
  const targets = [];
  while ((n = walker.nextNode())) {
    const raw = String(n.nodeValue);
    if (!raw.trim()) continue;
    if (!hasCyrillic(raw)) continue;
    targets.push({ node: n, text: raw });
  }
  for (const { node, text } of targets) {
    const trimmed = text.trim();
    if (!isTranslatableText(trimmed)) continue;

    const en = getInstantEn(trimmed, cache);
    if (en != null) {
      if (trimmed !== en && node._origText == null) {
        ownWrittenNodes.add(node);
        node._origText = text;
        node.nodeValue = text.replace(trimmed, en);
      }
      continue;
    }

    const queryText = stripEmojis(trimmed) || trimmed;
    fetchTranslateAllEn(queryText).then((translated) => {
      if (!translated || i18n.lang !== 'en') return;
      cache[trimmed] = translated;
      saveEnAutoCache(cache);
      try {
        const current = String(node.nodeValue);
        const curTrimmed = current.trim();
        if (curTrimmed === trimmed) {
          ownWrittenNodes.add(node);
          if (node._origText == null) node._origText = text;
          node.nodeValue = current.replace(trimmed, translated);
        }
      } catch (e) {}
    });
  }
}

function restoreOriginalRussianFromAuto() {
  if (typeof document === 'undefined' || !document.body) return;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (n._origText != null) {
      ownWrittenNodes.add(n);
      n.nodeValue = n._origText;
      delete n._origText;
    }
  }
}

let autoObserver = null;
let visibilityDebounceTimer = null;

function runAutoTranslateNow() {
  if (i18n.lang === 'en') translateAllVisibleTextEn();
  else translateAllVisibleText();
}

function scheduleTranslateAllVisibleText() {
  if (visibilityDebounceTimer) clearTimeout(visibilityDebounceTimer);
  visibilityDebounceTimer = setTimeout(() => {
    visibilityDebounceTimer = null;
    runAutoTranslateNow();
  }, 50);
}

export function initAutoTranslator() {
  if (typeof document === 'undefined') return;
  if (!document.body) return;

  restoreOriginalRussianFromAuto();
  if (i18n.lang === 'en') restoreEnglishFromAuto();

  scanForAutoTranslation(document.body);
  runAutoTranslateNow();

  if (!autoObserver) {
    autoObserver = new MutationObserver((mutations) => {
      let needsScan = false;
      for (const m of mutations) {
        if (m.type === 'attributes') {
          const el = m.target;
          if (!AUTO_SKIP_TAGS.has(el.tagName)) needsScan = true;
          continue;
        }
        if (m.type === 'characterData') {
          const node = m.target;
          if (ownWrittenNodes.has(node)) { ownWrittenNodes.delete(node); continue; }
          const value = String(node.nodeValue || '');
          if (i18n.lang === 'ru' && /[A-Za-z]/.test(value)) setAutoText(node);
          else if (i18n.lang === 'en' && hasCyrillic(value)) {
            const trimmed = value.trim();
            if (isTranslatableText(trimmed) && getInstantEn(trimmed, Object.assign({}, AUTO_MINI_DICT_EN, loadEnAutoCache())) == null) {
              fetchTranslateAllEn(stripEmojis(trimmed) || trimmed).then((translated) => {
                if (!translated || i18n.lang !== 'en') return;
                const cache = loadEnAutoCache();
                cache[trimmed] = translated;
                saveEnAutoCache(cache);
                try {
                  const current = String(node.nodeValue);
                  if (current.trim() === trimmed) {
                    ownWrittenNodes.add(node);
                    if (node._origText == null) node._origText = value;
                    node.nodeValue = current.replace(trimmed, translated);
                  }
                } catch (e) {}
              });
            }
          }
          needsScan = true;
          continue;
        }
        for (const node of m.addedNodes) {
          if (node.nodeType === Node.TEXT_NODE) setAutoText(node);
          else if (node.nodeType === Node.ELEMENT_NODE && !AUTO_SKIP_TAGS.has(node.tagName)) {
            scanForAutoTranslation(node);
          }
        }
      }
      if (needsScan) scheduleTranslateAllVisibleText();
    });
  }
  autoObserver.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true, attributeFilter: ['style', 'class', 'hidden'] });

  for (const el of document.querySelectorAll('button, h1, h2, h3, h4, h5, h6, span, div, p')) {
    if (!AUTO_TARGET_TAGS.has(el.tagName)) continue;
    let textNode = null;
    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE && child.nodeValue.trim()) { textNode = child; break; }
    }
    if (textNode) setAutoText(textNode);
  }
}

if (typeof window !== 'undefined') {
  document.addEventListener('click', () => {
    setTimeout(runAutoTranslateNow, 10);
    setTimeout(runAutoTranslateNow, 120);
  }, true);

  const runInit = () => {
    initAutoTranslator();
    setTimeout(runAutoTranslateNow, 250);
    setTimeout(runAutoTranslateNow, 800);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runInit);
  else runInit();
  window.addEventListener('i18n:change', (e) => {
    if (e?.detail?.lang === 'ru' || e?.detail?.lang === 'en') initAutoTranslator();
  });
}