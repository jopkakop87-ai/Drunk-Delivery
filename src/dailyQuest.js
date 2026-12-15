import { i18n } from './i18n.js';
import { addCoins } from './coins.js';

const STORAGE_KEY = 'drunkdelivery-daily-quest';

const QUEST_TYPES = [
  { type: 'levels', targetMin: 2, targetMax: 4, rewardMin: 120, rewardMax: 180 },
  { type: 'coins', targetMin: 40, targetMax: 100, rewardMin: 100, rewardMax: 150 },
  { type: 'endless', targetMin: 60, targetMax: 150, rewardMin: 150, rewardMax: 220 },
  { type: 'clean_level', targetMin: 1, targetMax: 2, rewardMin: 150, rewardMax: 200 },
  { type: 'jumps', targetMin: 15, targetMax: 35, rewardMin: 90, rewardMax: 130 },
];

const TEMPLATES = {
  levels: {
    ru: (n) => `Доставь пиццу на ${n} адресов и не разбуди соседей!`,
    en: (n) => `Deliver pizza to ${n} addresses without waking the neighbors!`,
    ai: `пройти N уровней в Drunk Delivery Simulator, где N — целевое число`,
  },
  coins: {
    ru: (n) => `Собери ${n} монеток по дороге — карман звенит, курьер доволен!`,
    en: (n) => `Collect ${n} coins on the road — jingle pockets, happy courier!`,
    ai: `собрать N монет в Drunk Delivery Simulator, где N — целевое число`,
  },
  endless: {
    ru: (n) => `Улетели в бесконечность на ${n} метров? Even the pizza gets airtime!`,
    en: (n) => `Fly into infinity for ${n} meters in Endless Mode. Even the pizza gets airtime!`,
    ai: `пробежать N метров в Endless Mode Drunk Delivery Simulator, где N — целевое число`,
  },
  clean_level: {
    ru: (n) => `${n} идеальных доставок без единого падающего кусочка пиццы. Мама бы гордилась!`,
    en: (n) => `${n} flawless deliveries without dropping a single slice. Mama would be proud!`,
    ai: `пройти N уровней без падения пиццы в Drunk Delivery Simulator, где N — целевое число`,
  },
  jumps: {
    ru: (n) => `Прыгай ${n} раз за доставку — гравитация не твой босс!`,
    en: (n) => `Jump ${n} times during deliveries — gravity is not your boss!`,
    ai: `сделать N прыжков в Drunk Delivery Simulator, где N — целевое число`,
  },
};

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function todayStr() {
  const d = new Date();
  const p = (v) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function rollQuest(prevType) {
  let pool = QUEST_TYPES.filter((q) => q.type !== prevType);
  if (!pool.length) pool = QUEST_TYPES;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const tpl = TEMPLATES[pick.type];
  const target = randInt(pick.targetMin, pick.targetMax);
  return {
    date: todayStr(),
    type: pick.type,
    target,
    progress: 0,
    reward: randInt(pick.rewardMin, pick.rewardMax),
    titleRu: tpl.ru(target),
    titleEn: tpl.en(target),
    claimed: false,
  };
}

async function fetchAiTitle(quest) {
  const target = TEMPLATES[quest.type]?.ai || `выполнить задание на ${quest.target}`;
  const text = target.replace('N', String(quest.target));
  try {
    const prompt =
      `Придумай ОДНУ весёлую и короткую формулировку ежедневного задания для игры Drunk Delivery Simulator (пьяный курьер везёт пиццу). ` +
      `Задание: ${text}. Ответь СТРОГО JSON без пояснений вида {"ru":"...","en":"..."}. ` +
      `На русском до 90 символов, на английском до 110 символов. Добавь эмодзи, не более одного.`;
    const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('bad status');
    const raw = (await res.text()).trim().replace(/^```json\s*/i, '').replace(/```\s*$/, '');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.ru === 'string' && parsed.ru.trim()) quest.titleRu = parsed.ru.trim();
    if (parsed && typeof parsed.en === 'string' && parsed.en.trim()) quest.titleEn = parsed.en.trim();
  } catch (e) {
    // offline or bad response — keep built-in template text
  }
}

function loadQuest() {
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (e) {}
  const today = todayStr();
  if (!data || typeof data !== 'object' || data.date !== today) {
    const prevType = data && typeof data.type === 'string' ? data.type : null;
    data = rollQuest(prevType);
    saveQuest(data);
    fetchAiTitle(data).then(() => {
      saveQuest(data);
      document.dispatchEvent(new CustomEvent('dailyquest-refresh'));
    });
  }
  return data;
}

function saveQuest(quest) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(quest));
  } catch (e) {}
}

export function getDailyQuest() {
  const quest = loadQuest();
  if (quest.progress > quest.target) quest.progress = quest.target;
  return quest;
}

let saveCallback = null;

export function registerDailyQuestSaver(fn) {
  saveCallback = typeof fn === 'function' ? fn : null;
}

export function getDailyQuestState() {
  const quest = loadQuest();
  if (quest.progress > quest.target) quest.progress = quest.target;
  return JSON.parse(JSON.stringify(quest));
}

export function setDailyQuestState(state) {
  if (!state || typeof state !== 'object' || typeof state.date !== 'string') return null;
  const today = todayStr();
  let local = null;
  try { local = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) {}
  let quest;
  if (local && typeof local === 'object' && local.date === today) {
    const localProgress = Math.min(Number(local.progress) || 0, Number(local.target) || Infinity);
    const savedProgress = Math.min(Number(state.progress) || 0, Number(state.target) || Infinity);
    quest = savedProgress > localProgress ? Object.assign({}, state, { progress: savedProgress }) : Object.assign({}, local);
  } else if (state.date === today) {
    quest = Object.assign({}, state);
  } else {
    return null;
  }
  quest.target = Math.max(1, Math.floor(Number(quest.target)) || 1);
  quest.reward = Math.max(0, Math.floor(Number(quest.reward)) || 0);
  quest.progress = Math.max(0, Math.min(Math.floor(Number(quest.progress)) || 0, quest.target));
  quest.claimed = !!quest.claimed;
  if (typeof quest.titleRu !== 'string') delete quest.titleRu;
  if (typeof quest.titleEn !== 'string') delete quest.titleEn;
  saveQuest(quest);
  document.dispatchEvent(new CustomEvent('dailyquest-refresh'));
  return JSON.parse(JSON.stringify(quest));
}

function notifySave() {
  try {
    if (saveCallback) saveCallback();
  } catch (e) {}
}

export function updateQuestProgress(type, amount, isAbsolute = false) {
  const quest = loadQuest();
  if (quest.claimed || quest.type !== type) return quest;
  const value = Math.max(0, Math.floor(amount));
  if (!value && !isAbsolute) return quest;
  const next = isAbsolute ? Math.max(quest.progress, value) : quest.progress + value;
  const clamped = Math.min(next, quest.target);
  if (clamped === quest.progress && !isAbsolute) {
    // still save when nothing changed to avoid re-render loops? no-op
    return quest;
  }
  if (clamped === quest.progress) return quest;
  quest.progress = clamped;
  saveQuest(quest);
  document.dispatchEvent(new CustomEvent('dailyquest-refresh'));
  notifySave();
  return quest;
}

export function claimDailyQuest() {
  const quest = loadQuest();
  if (quest.claimed || quest.progress < quest.target) return false;
  quest.claimed = true;
  saveQuest(quest);
  addCoins(quest.reward);
  document.dispatchEvent(new CustomEvent('dailyquest-refresh'));
  notifySave();
  return true;
}

function findMainMenuContainer() {
  const anchor =
    document.querySelector('.main-menu-card') ||
    document.getElementById('btn-menu-settings')?.closest('.settings-card, .overlay > div, div') ||
    document.getElementById('btn-singleplayer')?.parentElement?.parentElement;
  if (!anchor) return null;
  const card = anchor.classList?.contains('main-menu-card') ? anchor : (anchor.closest?.('.main-menu-card, .settings-card') || anchor);
  const buttons = card.querySelector('.main-menu-buttons');
  const settingsBtn = document.getElementById('btn-menu-settings');
  if (buttons && settingsBtn) return { container: buttons, insertBefore: settingsBtn };
  return { container: card, insertBefore: null };
}

let activeQuestCleanup = null;

export function renderDailyQuestCard(containerOverride) {
  const target = containerOverride || findMainMenuContainer();
  if (!target) return;
  const container = target.container;
  if (activeQuestCleanup) activeQuestCleanup();

  let disposed = false;
  const draw = () => {
    if (disposed || !document.body.contains(container)) return;
    const quest = getDailyQuest();
    const en = i18n.lang === 'en';
    const title = en ? quest.titleEn : quest.titleRu;
    const done = quest.progress >= quest.target;
    const pct = Math.round((Math.min(quest.progress, quest.target) / quest.target) * 100);

    let card = document.getElementById('daily-quest-card');
    if (!card || !document.body.contains(card)) {
      container.querySelectorAll(':scope > .daily-quest-card').forEach((el) => el.remove());
      card = document.createElement('div');
      card.id = 'daily-quest-card';
      card.className = 'daily-quest-card';
      Object.assign(card.style, {
        margin: '8px auto 0',
        maxWidth: '340px',
        background: 'rgba(17, 24, 39, 0.92)',
        border: done ? '2px solid #22c55e' : '2px solid #ffb703',
        borderRadius: '14px',
        padding: '10px 16px',
        color: '#fff',
        textAlign: 'center',
        boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
      });
    } else {
      card.style.border = done ? '2px solid #22c55e' : '2px solid #ffb703';
    }

    card.textContent = '';

    const head = document.createElement('div');
    head.textContent = en ? '📅 Daily Quest' : '📅 Задание дня';
    Object.assign(head.style, { fontSize: '13px', fontWeight: '700', color: '#ffb703', letterSpacing: '1px', marginBottom: '6px' });

    const titleEl = document.createElement('div');
    titleEl.textContent = title;
    Object.assign(titleEl.style, { fontSize: '15px', lineHeight: '1.4', marginBottom: '10px' });

    const barWrap = document.createElement('div');
    Object.assign(barWrap.style, { height: '10px', background: '#374151', borderRadius: '6px', overflow: 'hidden' });
    const barFill = document.createElement('div');
    Object.assign(barFill.style, {
      width: `${pct}%`,
      height: '100%',
      background: done ? '#22c55e' : '#ffb703',
      borderRadius: '6px',
      transition: 'width 0.3s ease',
    });
    barWrap.appendChild(barFill);

    const progressText = document.createElement('div');
    progressText.textContent = `${Math.min(quest.progress, quest.target)} / ${quest.target}`;
    Object.assign(progressText.style, { fontSize: '12px', color: '#9ca3af', marginTop: '6px' });

    card.appendChild(head);
    card.appendChild(titleEl);
    card.appendChild(barWrap);
    card.appendChild(progressText);

    if (quest.claimed) {
      const claimed = document.createElement('div');
      claimed.textContent = en ? '✅ Claimed — come back tomorrow!' : '✅ Награда получена — возвращайся завтра!';
      Object.assign(claimed.style, { fontSize: '13px', fontWeight: '700', color: '#22c55e', marginTop: '8px' });
      card.appendChild(claimed);
    } else if (done) {
      const btn = document.createElement('button');
      btn.textContent = en ? `Claim +${quest.reward} 🪙` : `Забрать +${quest.reward} 🪙`;
      Object.assign(btn.style, {
        marginTop: '10px',
        padding: '8px 20px',
        background: '#22c55e',
        border: 'none',
        borderRadius: '10px',
        color: '#fff',
        fontSize: '14px',
        fontWeight: '700',
        cursor: 'pointer',
      });
      btn.addEventListener('click', () => {
        if (claimDailyQuest()) draw();
      });
      card.appendChild(btn);
    }

    container.appendChild(card);

    const styleId = 'daily-quest-menu-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent =
        '.main-menu-buttons button, .settings-card button { margin-top: 6px !important; }';
      document.head.appendChild(style);
    }
  };

  draw();
  const onRefresh = () => {
    if (!document.body.contains(container)) {
      disposed = true;
      activeQuestCleanup = null;
      document.removeEventListener('dailyquest-refresh', onRefresh);
      return;
    }
    draw();
  };
  document.addEventListener('dailyquest-refresh', onRefresh);

  activeQuestCleanup = () => {
    disposed = true;
    document.removeEventListener('dailyquest-refresh', onRefresh);
  };
}