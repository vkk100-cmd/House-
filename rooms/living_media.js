import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer, registerAudio
} from '../engine.js';
import {
  makeBox, makeRoundedBox, makeLathe, buildPottedPlant, placeModel
} from './base.js';
import { getSyAudio } from './basement_games.js';

// ==========================================
// סאונד Web Audio לסלון (משתמש ב-AudioContext המשותף)
// ==========================================

export function playPageFlipSound() {
  try {
    const ctx = getSyAudio();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.18;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.setValueAtTime(1600, ctx.currentTime); filter.Q.value = 1.2;
    src.connect(filter); filter.connect(ctx.destination); src.start();
  } catch (_) {}
}

export function playCrunchSound() {
  try {
    const ctx = getSyAudio();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const burst = (i % 650 < 220) ? 1 : 0.2;
      data[i] = (Math.random() * 2 - 1) * burst * (1 - i / len) * 0.25;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass'; filter.frequency.setValueAtTime(900, ctx.currentTime);
    src.connect(filter); filter.connect(ctx.destination); src.start();
  } catch (_) {}
}

export function playClickSound(freq = 1200) {
  try {
    const ctx = getSyAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.055);
  } catch (_) {}
}

export function playKeyJingleSound() {
  try {
    const ctx = getSyAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    [2850, 3420, 4150, 3100, 4680, 3750].forEach((f, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.05, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.16);
    });
  } catch (_) {}
}

function playDuckQuackSound() {
  try {
    const ctx = getSyAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.19);
    filter.type = 'bandpass'; filter.frequency.setValueAtTime(1100, now); filter.Q.value = 3.5;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.24);
  } catch (_) {}
}

const GUITAR_CHORDS = [
  [196.0, 246.94, 293.66, 392.0, 493.88],
  [220.0, 261.63, 329.63, 440.0, 523.25],
  [174.61, 220.0, 261.63, 349.23, 440.0],
  [164.81, 196.0, 246.94, 329.63, 392.0]
];
let guitarChordIdx = 0;

function playGuitarStrum() {
  try {
    const ctx = getSyAudio();
    if (!ctx) return;
    const notes = GUITAR_CHORDS[guitarChordIdx % GUITAR_CHORDS.length];
    guitarChordIdx++;
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const t = now + i * 0.032;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, t);
      filter.frequency.exponentialRampToValueAtTime(420, t + 1.1);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
      osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 1.3);
    });
  } catch (_) {}
}

// ==========================================
// 1. מערכת קריאת ספרים + ספרייה + ברווזון גומי
// ==========================================

const LIBRARY_BOOKS = [
  {
    title: 'מדריך הבריסטה העצבני',
    author: 'מאת א. אספרסו',
    color: 0x7c2d12,
    accent: '#9a3412',
    row: 2,
    slot: 4,
    pages: [
      'פרק א׳: החוק הראשון של האספרסו\n\nלעולם, אבל לעולם, אל תלחץ על כפתור המזיגה בלי לשים ספל מתחת. המכונה לא שואלת שאלות — היא פשוט מוזגת.\n\nאם בכל זאת קרתה תאונה, המטלית שליד הכיור כבר ראתה דברים גרועים יותר.',
      'פרק ב׳: כבוד לספל\n\nספל מלוכלך הוא עלבון אישי לכל פול קפה שנדד לכאן מקולומביה. שטיפה קצרה מתחת לברז מחזירה לו את הכבוד — וגם מאפשרת לך להכין עוד כוס בלי להסתכסך עם המכונה.',
      'פרק ג׳: תופעות לוואי\n\nאספרסו איכותי מעניק תחושת ריחוף ומהירות על-אנושית לכ-30 שניות. אזהרה: לא מומלץ לשלב את זה עם קפיצה פראית על טרמפולינה בחצר (או שבעצם כן).'
    ]
  },
  {
    title: 'קיצור תולדות החיים של רומבה',
    author: 'יומנו של שואב אבק (דור 4)',
    color: 0x1e3a5f,
    accent: '#1d4ed8',
    row: 2,
    slot: 1,
    pages: [
      'יום 1:\nהתעוררתי באמצע הסלון. המטרה שלי ברורה: לנסוע קדימה עד שאני פוגש משהו קשה, להסתובב בביטחון כאילו תכננתי את זה מראש, ולהמשיך.',
      'יום 14:\nשוב פגשתי את רגלי השולחן. אנחנו כבר מכרים ותיקים. לפעמים הדייר עוצר אותי באמצע המשמרת, ואני מנצל את הרגע למדיטציה שקטה על הפרקט.',
      'יום 42:\nהחלום הגדול שלי הוא לעלות פעם במעלית השקופה ולראות מה קורה בגג. בינתיים אני מסתפק בלסייר בקומה הראשונה כמו מלך בלי כתר.'
    ]
  },
  {
    title: 'תולדות העיצוב הסקנדינבי',
    author: 'מאת איקאה בן-אלון',
    color: 0x3b4d3b,
    accent: '#3f6212',
    row: 1,
    slot: 6,
    pages: [
      'עקרון האלון והשמנת:\nאם קיר נראה ריק מדי — תלה עליו שלוש תמונות עם עיגולים וקווים ואמור לאורחים שזה "מינימליזם אורגני". כולם יהנהנו בהערכה.',
      'חוק הברגים הנעלמים:\nבכל הרכבת רהיט סקנדינבי אמיתי יישארו בסוף שני ברגים מיותרים ומפתח אלן אחד. אל תשאל לאן הם שייכים. פשוט שמור אותם במגירה לנצח.',
      'אגרטל בכל פינה:\nאין דבר כזה יותר מדי אגרטלים קרמיים. אם מדף מרגיש בודד, הנח עליו כד בצבע חול — ותוך שנייה הבית נראה כמו מגזין אדריכלות.'
    ]
  },
  {
    title: 'הכוכב השביעי מאחורי שבתאי',
    author: 'מאת ד״ר אסטרו (מד״ב)',
    color: 0x4c1d95,
    accent: '#6d28d9',
    row: 3,
    slot: 6,
    pages: [
      'רשומות תצפית — קומה 3:\nבלילות בהירים, אם מביטים גבוה מעבר לקו הרקיע, הירח ושבתאי נראים קרובים כל כך שאפשר כמעט לגעת בטבעות.',
      'אבל לא בשבילם עליתי למעלה.\nמדי פעם, כשהשמיים שקטים, חוצה את האופק אור ירקרק שמרחף בזיגזג רגוע. האסטרונומים טוענים שזה "בלון מזג אוויר".',
      'אני לא קונה את זה.\nבלוני מזג אוויר לא מסתובבים סביב עצמם עם כיפה כחולה זוהרת. אם תרצה לבדוק בעצמך — הטלסקופ מחכה למעלה. רק אל תשכח לעשות זום.'
    ]
  }
];

let bookReaderApi = null;
function getBookReader() {
  if (bookReaderApi) return bookReaderApi;

  const modal = document.createElement('div');
  modal.id = 'book-modal';
  modal.className = 'hidden';
  modal.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:65',
    'background:rgba(10, 14, 24, 0.78)', 'backdrop-filter:blur(6px)',
    'display:flex', 'align-items:center', 'justify-content:center',
    'padding:16px', 'touch-action:auto'
  ].join(';');

  const card = document.createElement('div');
  card.style.cssText = [
    'width:min(440px, 94vw)', 'max-height:84dvh',
    'background:#fdf8ef', 'color:#292524', 'border-radius:16px', 'overflow:hidden',
    'box-shadow:0 24px 60px rgba(0,0,0,0.65), inset 8px 0 18px rgba(120,90,50,0.14)',
    'border:2px solid #d6c7b2', 'display:flex', 'flex-direction:column', 'touch-action:auto'
  ].join(';');

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:14px 16px;color:#fff;touch-action:auto;';
  const titleWrap = document.createElement('div');
  const titleEl = document.createElement('div');
  titleEl.style.cssText = 'font-size:17px;font-weight:800;line-height:1.25;';
  const authorEl = document.createElement('div');
  authorEl.style.cssText = 'font-size:12px;opacity:0.88;margin-top:2px;';
  titleWrap.appendChild(titleEl); titleWrap.appendChild(authorEl);

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✖';
  closeBtn.style.cssText = 'background:rgba(0,0,0,0.28);color:#fff;border:none;border-radius:10px;width:34px;height:34px;font-size:16px;font-weight:700;cursor:pointer;touch-action:auto;';
  header.appendChild(titleWrap); header.appendChild(closeBtn);

  const bodyEl = document.createElement('div');
  bodyEl.style.cssText = [
    'padding:20px 22px', 'flex:1', 'overflow-y:auto', 'font-size:15.5px', 'line-height:1.75',
    'white-space:pre-line', 'min-height:210px', 'font-family:Georgia, "Times New Roman", serif', 'touch-action:auto'
  ].join(';');

  const footer = document.createElement('div');
  footer.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:#f3eadb;border-top:1px solid #dfd3c0;touch-action:auto;';
  const prevBtn = document.createElement('button');
  prevBtn.textContent = '➡️ הקודם';
  prevBtn.style.cssText = 'background:#44403c;color:#fff;border:none;border-radius:10px;padding:9px 14px;font-size:14px;font-weight:700;cursor:pointer;touch-action:auto;';
  const pageNumEl = document.createElement('div');
  pageNumEl.style.cssText = 'font-size:13px;font-weight:700;color:#57534e;';
  const nextBtn = document.createElement('button');
  nextBtn.textContent = 'הבא ⬅️';
  nextBtn.style.cssText = 'background:#44403c;color:#fff;border:none;border-radius:10px;padding:9px 14px;font-size:14px;font-weight:700;cursor:pointer;touch-action:auto;';
  footer.appendChild(prevBtn); footer.appendChild(pageNumEl); footer.appendChild(nextBtn);

  card.appendChild(header); card.appendChild(bodyEl); card.appendChild(footer);
  modal.appendChild(card); document.body.appendChild(modal);

  let curBook = null, pageIdx = 0;
  const renderPage = () => {
    if (!curBook) return;
    header.style.background = curBook.accent;
    titleEl.textContent = '📖 ' + curBook.title;
    authorEl.textContent = curBook.author;
    bodyEl.textContent = curBook.pages[pageIdx];
    pageNumEl.textContent = `עמוד ${pageIdx + 1} מתוך ${curBook.pages.length}`;
    prevBtn.style.opacity = pageIdx === 0 ? '0.4' : '1';
    prevBtn.disabled = pageIdx === 0;
    nextBtn.textContent = pageIdx === curBook.pages.length - 1 ? 'סגור ספר ✓' : 'הבא ⬅️';
  };
  const close = () => { modal.classList.add('hidden'); state.inComputer = false; curBook = null; };
  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); close(); });
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  prevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (pageIdx > 0) { pageIdx--; playPageFlipSound(); renderPage(); }
  });
  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!curBook) return;
    if (pageIdx < curBook.pages.length - 1) { pageIdx++; playPageFlipSound(); renderPage(); }
    else close();
  });

  bookReaderApi = {
    open: (book) => {
      curBook = book; pageIdx = 0; state.inComputer = true;
      playPageFlipSound(); renderPage(); modal.classList.remove('hidden');
    }
  };
  return bookReaderApi;
}

function makeRubberDuckMesh() {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
  const black = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), yellow);
  body.scale.set(1.0, 0.78, 1.25); body.position.y = 0.036; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), yellow);
  head.position.set(0, 0.082, 0.032); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.024, 8), orange);
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.078, 0.068); g.add(beak);
  for (const ex of [-0.014, 0.014]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), black);
    eye.position.set(ex, 0.09, 0.056); g.add(eye);
  }
  return g;
}

export function buildLibrary(shared) {
  const { oak, matteBlack, ceramicMat } = shared;

  const bsX = -6.64, bsZ = 0.6, bsW = 2.08, bsH = 2.15, bsD = 0.36;
  addCollider(bsX, bsH / 2, bsZ, bsD, bsH, bsW);
  for (const sz of [-bsW / 2 + 0.04, 0, bsW / 2 - 0.04]) {
    makeBox(0.03, bsH, 0.03, matteBlack, bsX - bsD / 2 + 0.04, bsH / 2, bsZ + sz, false, true);
    makeBox(0.03, bsH, 0.03, matteBlack, bsX + bsD / 2 - 0.04, bsH / 2, bsZ + sz, false, true);
  }
  [0.22, 0.70, 1.18, 1.66, 2.12].forEach(sy => makeBox(bsD, 0.036, bsW, oak, bsX, sy, bsZ, false, true));

  const bookPalette = [0x3b4d3b, 0x9a3412, 0x1e3a5f, 0xd4a03e, 0x5c4033, 0x475569, 0x7c2d12];
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.3 });
  const reader = getBookReader();

  [0.24, 0.72, 1.20, 1.68].forEach((by, rowIdx) => {
    for (let i = 0; i < 9; i++) {
      if (rowIdx === 3 && i === 1) continue;
      const readable = LIBRARY_BOOKS.find(b => b.row === rowIdx && b.slot === i);
      const bz = bsZ - 0.86 + i * 0.21 + (rowIdx % 2) * 0.04;
      if (readable) {
        const bGrp = new THREE.Group(); bGrp.position.set(bsX + 0.06, by + 0.145, bz); state.scene.add(bGrp);
        const cover = makeRoundedBox(0.24, 0.28, 0.056, 0.008, new THREE.MeshStandardMaterial({ color: readable.color, roughness: 0.5 }), 0, 0, 0, { parent: bGrp });
        const pagesBlock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.042), new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.9 }));
        pagesBlock.position.x = -0.005; bGrp.add(pagesBlock);
        for (const gy of [-0.09, 0.09]) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.058), goldTrimMat);
          band.position.set(0.118, gy, 0); bGrp.add(band);
        }
        registerInteractable(cover, `📖 קרא: ${readable.title}`, () => reader.open(readable), 4.2);
      } else {
        const bh = 0.22 + ((i * 7 + rowIdx * 3) % 5) * 0.025;
        const bw = 0.038 + (i % 3) * 0.01;
        makeBox(0.22, bh, bw, new THREE.MeshStandardMaterial({ color: bookPalette[(i + rowIdx * 2) % bookPalette.length], roughness: 0.78 }), bsX + 0.02, by + bh / 2, bz, false, true);
      }
    }
  });
  makeLathe([[0, 0], [0.05, 0], [0.085, 0.08], [0.055, 0.22], [0.062, 0.25]], ceramicMat, bsX + 0.02, 1.68, bsZ + 0.84, { segments: 14 });

  const duck = makeRubberDuckMesh();
  duck.position.set(bsX + 0.04, 1.68, bsZ - 0.62); duck.rotation.y = Math.PI / 2; state.scene.add(duck);
  let duckIdx = 0;
  const duckQuips = ['🦆 קוועק! מצאת את ברווז הדיבאגינג הסודי', '🦆 קוועק! (הוא אומר שהקוד שלך נראה מעולה)', '🦆 קוועק! אולי תיקח אותי לשחות בג׳קוזי על הגג?'];
  registerPickable(duck, 'ברווזון גומי', {
    radius: 0.06, useLabel: '🦆 לחץ על הברווזון',
    onUse: () => { playDuckQuackSound(); showToast(duckQuips[duckIdx % duckQuips.length]); duckIdx++; }
  });
  buildPottedPlant(-6.45, 0, -1.15, 1.05);
}

// ==========================================
// 2. פינת מוזיקה וקריאה (פטיפון + 4 תקליטי MP3 + גיטרה + מנורת עמידה + כורסה)
// ==========================================

function createSleeveTex(bg, accent, title) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(64, 58, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(64, 58, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(title, 64, 112);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const VINYL_RECORDS = [
  { id: 'lofi', name: 'Lo-Fi שקיעה', short: 'LO-FI', labelColor: 0xd97706, bg: '#1e293b', accent: '#f59e0b', bpmMs: 420, url: './assets/audio/vinyl_1.mp3', toast: '🌅 מנגן: Lo-Fi שקיעה — אווירה של בית קפה חמים' },
  { id: 'synth', name: 'Synthwave 84', short: 'SYNTH 84', labelColor: 0xec4899, bg: '#1e1b4b', accent: '#ec4899', bpmMs: 220, url: './assets/audio/vinyl_2.mp3', toast: '🌆 מנגן: Synthwave 84 — אייטיז ניאון בסלון!' },
  { id: 'bossa', name: 'Bossa Café', short: 'BOSSA', labelColor: 0x10b981, bg: '#064e3b', accent: '#34d399', bpmMs: 310, url: './assets/audio/vinyl_3.mp3', toast: '🌴 מנגן: Bossa Café — קצב ברזילאי קליל' },
  { id: 'disco', name: 'Space Disco', short: 'DISCO', labelColor: 0x38bdf8, bg: '#0c4a6e', accent: '#38bdf8', bpmMs: 245, url: './assets/audio/vinyl_4.mp3', toast: '🪩 מנגן: Space Disco — הרגליים זזות לבד!' }
];

function createMultiVinylSynth(getScale) {
  let timer = null, step = 0, curTrack = VINYL_RECORDS[0];
  const tone = (ctx, freq, dur, vol, type = 'sine', delay = 0) => {
    const scale = getScale ? getScale() : 1;
    if (scale <= 0.01) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol * scale, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.03);
  };

  const tick = () => {
    if (document.hidden || state.pageHidden) return;
    const ctx = getSyAudio();
    if (!ctx) return;
    const s = step++;
    if (curTrack.id === 'lofi') {
      const chords = [[261.63, 329.63, 392, 493.88], [220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [196, 246.94, 293.66, 329.63]];
      if (s % 4 === 0) chords[Math.floor(s / 4) % chords.length].forEach((f, i) => tone(ctx, f, 1.5, i === 0 ? 0.045 : 0.025, i === 0 ? 'triangle' : 'sine', i * 0.04));
      const n = [523.25, 0, 659.25, 587.33, 493.88, 0, 440, 392][s % 8];
      if (n) tone(ctx, n, 0.35, 0.022, 'sine');
    } else if (curTrack.id === 'synth') {
      const bass = [110, 110, 110, 110, 87.31, 87.31, 98, 98];
      const arp = [220, 261.63, 329.63, 440, 329.63, 261.63, 349.23, 392];
      tone(ctx, bass[Math.floor(s / 2) % 8], 0.19, 0.055, 'sawtooth');
      tone(ctx, arp[s % 8], 0.18, 0.03, 'square');
      if (s % 4 === 0) tone(ctx, arp[(s + 2) % 8] * 2, 0.32, 0.018, 'triangle');
    } else if (curTrack.id === 'bossa') {
      const b = [130.81, 0, 196, 146.83, 0, 220, 174.61, 196][s % 8];
      if (b) tone(ctx, b, 0.28, 0.05, 'triangle');
      if ([1, 0, 1, 1, 0, 1, 0, 1][s % 8]) {
        ((Math.floor(s / 8) % 2 === 0) ? [261.63, 329.63, 392] : [293.66, 349.23, 440]).forEach(f => tone(ctx, f, 0.22, 0.024, 'sine'));
      }
    } else if (curTrack.id === 'disco') {
      const bass = [146.83, 293.66, 146.83, 293.66, 130.81, 261.63, 164.81, 329.63];
      const lead = [587.33, 0, 659.25, 587.33, 523.25, 587.33, 0, 440];
      tone(ctx, bass[s % 8], 0.18, 0.055, 'triangle');
      if (s % 2 === 1) tone(ctx, 880, 0.05, 0.014, 'square');
      if (lead[s % 8]) tone(ctx, lead[s % 8], 0.22, 0.028, 'sawtooth');
    }
  };

  return {
    start: (track) => { if (track) curTrack = track; if (timer) clearInterval(timer); step = 0; tick(); timer = setInterval(tick, curTrack.bpmMs); },
    stop: () => { if (timer) { clearInterval(timer); timer = null; } }
  };
}

function createVinylPlayer(sourceX, sourceZ) {
  const getSpatialFactor = () => {
    if (document.hidden || state.pageHidden) return 0;
    if (state.isOutside?.() || state.isBasement?.()) return 0;
    const p = state.player.pos;
    const dist = Math.hypot(p.x - sourceX, p.z - sourceZ);
    const dy = Math.abs(p.y);
    const floorAtten = dy < 1.8 ? 1.0 : Math.max(0, 1 - (dy - 1.8) * 0.55);
    const distAtten = dist <= 3.5 ? 1.0 : Math.max(0, 1 - (dist - 3.5) / 10.0);
    return floorAtten * distAtten;
  };

  const getSpatialTarget = () => 0.55 * getSpatialFactor();

  const synthFallback = createMultiVinylSynth(getSpatialFactor);
  const cache = new Map();
  let curAudio = null;
  let curVol = 0.45;
  let usingFallback = false;

  const stopAll = () => {
    synthFallback.stop();
    usingFallback = false;
    if (curAudio) {
      curAudio.pause();
      curAudio.currentTime = 0;
      curAudio = null;
    }
  };

  return {
    start: (track) => {
      stopAll();
      if (!track?.url) {
        usingFallback = true;
        synthFallback.start(track);
        return;
      }
      let audio = cache.get(track.url);
      if (!audio) {
        audio = new Audio(track.url);
        audio.loop = true;
        audio.preload = 'none';
        registerAudio(audio, 'music');
        cache.set(track.url, audio);
      }
      curAudio = audio;
      curVol = getSpatialTarget();
      audio.volume = Math.max(0, Math.min(1, curVol));
      audio.play().catch(() => {
        if (curAudio === audio) {
          curAudio = null;
          usingFallback = true;
          synthFallback.start(track);
        }
      });
    },
    stop: stopAll,
    updateVolume: (active, dt) => {
      if (!curAudio || usingFallback) return;
      const target = active ? getSpatialTarget() : 0;
      curVol += (target - curVol) * Math.min(1, dt * 6);
      curAudio.volume = curVol < 0.004 && target === 0 ? 0 : Math.max(0, Math.min(1, curVol));
    }
  };
}

export function buildMusicCorner(shared) {
  const { oak, darkWood, matteBlack, chrome, oliveMat, mustardMat, ceramicMat } = shared;

  const credX = -5.35, credZ = 5.56;
  makeRoundedBox(1.56, 0.56, 0.46, 0.025, darkWood, credX, 0.44, credZ, { col: true });
  for (const [lx, lz] of [[-0.66, -0.16], [0.66, -0.16], [-0.66, 0.16], [0.66, 0.16]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.18, 8), matteBlack);
    leg.position.set(credX + lx, 0.09, credZ + lz); state.scene.add(leg);
  }

  const ttGrp = new THREE.Group(); ttGrp.position.set(credX - 0.34, 0.72, credZ - 0.02); state.scene.add(ttGrp);
  makeRoundedBox(0.46, 0.065, 0.38, 0.015, oak, 0, 0.032, 0, { parent: ttGrp });
  const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.014, 24), matteBlack);
  platter.position.set(-0.04, 0.072, 0); ttGrp.add(platter);

  const vinylGrp = new THREE.Group(); vinylGrp.position.set(-0.04, 0.082, 0); ttGrp.add(vinylGrp);
  vinylGrp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.005, 24), new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.25, metalness: 0.35 })));
  const vinylLabelMat = new THREE.MeshStandardMaterial({ color: VINYL_RECORDS[0].labelColor, roughness: 0.5 });
  vinylGrp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.007, 16), vinylLabelMat));
  const labelDot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.008), ceramicMat);
  labelDot.position.x = 0.02; vinylGrp.add(labelDot);

  const armPivot = new THREE.Group(); armPivot.position.set(0.17, 0.09, 0.12); ttGrp.add(armPivot);
  const armBar = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 6), chrome);
  armBar.rotation.x = Math.PI / 2; armBar.position.set(0, 0, -0.11); armPivot.add(armBar);
  const armHead = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.032), matteBlack);
  armHead.position.set(0, -0.004, -0.23); armPivot.add(armHead);

  makeRoundedBox(0.20, 0.30, 0.20, 0.015, matteBlack, credX + 0.58, 0.87, credZ - 0.02);
  const spkCone = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.012, 16), new THREE.MeshStandardMaterial({ color: 0x334155 }));
  spkCone.rotation.x = Math.PI / 2; spkCone.position.set(credX + 0.58, 0.83, credZ - 0.122); state.scene.add(spkCone);
  const spkTweet = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12), mustardMat);
  spkTweet.rotation.x = Math.PI / 2; spkTweet.position.set(credX + 0.58, 0.94, credZ - 0.122); state.scene.add(spkTweet);

  // אוזניות על הרמקול בפינת המוזיקה
  placeModel('./assets/models/headphones.glb', credX + 0.58, 1.02, credZ - 0.02, {
    maxSize: 0.23,
    rotY: -0.45
  });

  // גיטרה שעונה בפינת המוזיקה עם פריטת אקורד
  placeModel('./assets/models/guitar.glb', -6.54, 0, 5.45, {
    height: 1.08,
    rotY: Math.PI * 0.72,
    rotX: -0.14,
    col: [0.4, 1.05, 0.35]
  });
  const guitarHit = makeBox(0.45, 1.08, 0.45, new THREE.MeshBasicMaterial({ visible: false }), -6.54, 0.54, 5.45, false, false);
  registerInteractable(guitarHit, '🎸 פרוט על הגיטרה', () => {
    playGuitarStrum();
    showToast('🎸 פריטה חמימה בסלון!');
  }, 4.5);

  const crateX = credX + 0.18, crateZ = credZ - 0.01;
  const crateGrp = new THREE.Group(); crateGrp.position.set(crateX, 0.72, crateZ); state.scene.add(crateGrp);
  const crateBase = makeRoundedBox(0.38, 0.18, 0.34, 0.01, oak, 0, 0.09, 0, { parent: crateGrp });

  const player = createVinylPlayer(credX, credZ);
  let curRecordIdx = 0, vinylPlaying = false, armAngle = 0;
  const sleeveSlots = [
    new THREE.Vector3(crateX - 0.10, 0.88, crateZ),
    new THREE.Vector3(crateX, 0.88, crateZ),
    new THREE.Vector3(crateX + 0.10, 0.88, crateZ)
  ];
  const recordItems = [];

  const selectRecord = (idx, autoPlay = true) => {
    curRecordIdx = idx;
    const rec = VINYL_RECORDS[idx];
    vinylLabelMat.color.setHex(rec.labelColor);
    let slot = 0;
    recordItems.forEach((ri) => {
      if (ri.recIdx === idx) {
        if (ri.item.held) { ri.item.held = false; state.heldItem = null; document.getElementById('hold-bar').classList.add('hidden'); }
        ri.item.dynamic = false; ri.mesh.visible = false;
      } else {
        if (!ri.item.held) {
          ri.mesh.visible = true; state.scene.add(ri.mesh);
          ri.item.parentDrawer = null; ri.item.dynamic = false;
          ri.mesh.position.copy(sleeveSlots[slot % sleeveSlots.length]); ri.mesh.rotation.set(0, 0, 0);
        }
        slot++;
      }
    });
    if (autoPlay && state.powerOn) { vinylPlaying = true; player.start(rec); showToast(rec.toast); }
    else if (!state.powerOn) showToast('💿 התקליט הונח, אבל אין חשמל לפטיפון');
  };

  VINYL_RECORDS.forEach((rec, idx) => {
    const sleeve = new THREE.Group();
    sleeve.add(new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.24, 0.24), new THREE.MeshStandardMaterial({ map: createSleeveTex(rec.bg, rec.accent, rec.short), roughness: 0.6 })));
    const peekDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.005, 18), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }));
    peekDisc.rotation.z = Math.PI / 2; peekDisc.position.set(0, 0.04, 0); sleeve.add(peekDisc);
    state.scene.add(sleeve);
    const item = registerPickable(sleeve, `תקליט ${rec.name}`, { radius: 0.1, tag: 'vinyl' });
    item.recIdx = idx; recordItems.push({ recIdx: idx, mesh: sleeve, item });
  });
  selectRecord(0, false);

  registerInteractable(
    ttGrp,
    () => {
      if (state.heldItem?.tag === 'vinyl') return `💿 שים תקליט: ${VINYL_RECORDS[state.heldItem.recIdx].name}`;
      const cur = VINYL_RECORDS[curRecordIdx];
      return vinylPlaying ? `⏸️ עצור (${cur.name})` : `🎵 נגן (${cur.name})`;
    },
    () => {
      if (state.heldItem?.tag === 'vinyl') { selectRecord(state.heldItem.recIdx, true); return; }
      if (!state.powerOn) { showToast('🔌 אין חשמל לפטיפון'); return; }
      vinylPlaying = !vinylPlaying;
      if (vinylPlaying) { player.start(VINYL_RECORDS[curRecordIdx]); showToast(VINYL_RECORDS[curRecordIdx].toast); }
      else { player.stop(); showToast('⏸️ הפטיפון נעצר'); }
    },
    4.5
  );
  registerInteractable(crateBase, '📀 החלף לתקליט הבא', () => selectRecord((curRecordIdx + 1) % VINYL_RECORDS.length, true), 4.5);

  addUpdater((dt) => {
    if (vinylPlaying && !state.powerOn) { vinylPlaying = false; player.stop(); }
    player.updateVolume(vinylPlaying && state.powerOn, dt);
    armAngle += ((vinylPlaying ? 0.44 : 0.0) - armAngle) * Math.min(1, dt * 5);
    armPivot.rotation.y = armAngle;
    if (vinylPlaying) vinylGrp.rotation.y -= dt * 3.4;
  });

  const roundRug = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.014, 28), new THREE.MeshStandardMaterial({ color: 0xe2d9cb, roughness: 0.96 }));
  roundRug.position.set(-5.45, 0.007, 3.85); roundRug.receiveShadow = true; state.scene.add(roundRug);

  // מנורת עמידה מעוצבת ליד פינת הקריאה
  placeModel('./assets/models/floor_lamp.glb', -6.48, 0, 3.72, {
    height: 1.72,
    col: [0.35, 1.72, 0.35]
  });
  const floorLampLight = new THREE.PointLight(0xffdfb0, 6.5, 7, 1.5);
  floorLampLight.position.set(-6.48, 1.56, 3.72);
  state.scene.add(floorLampLight);
  let floorLampOn = true;
  const lampHit = makeBox(0.42, 1.72, 0.42, new THREE.MeshBasicMaterial({ visible: false }), -6.48, 0.86, 3.72, false, false);
  registerInteractable(lampHit, () => (floorLampOn ? '🛋️ כבה מנורת קריאה' : '💡 הדלק מנורת קריאה'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למנורה'); return; }
    floorLampOn = !floorLampOn;
    playClickSound(1100);
    floorLampLight.intensity = floorLampOn ? 6.5 : 0;
  }, 4.5);
  addUpdater(() => {
    floorLampLight.intensity = (floorLampOn && state.powerOn) ? 6.5 : 0;
  });

  // כורסת פינת הקריאה (מודל armchair.glb + גיבוי)
  const readChair = new THREE.Group(); readChair.position.set(-5.45, 0, 3.85); readChair.rotation.y = Math.PI * 0.15; state.scene.add(readChair);
  for (const [lx, lz] of [[-0.28, -0.26], [0.28, -0.26], [-0.28, 0.26], [0.28, 0.26]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.22, 8), oak);
    leg.position.set(lx, 0.11, lz); leg.castShadow = true; readChair.add(leg);
  }
  makeRoundedBox(0.72, 0.18, 0.70, 0.06, oliveMat, 0, 0.31, 0, { parent: readChair });
  makeRoundedBox(0.70, 0.46, 0.18, 0.07, oliveMat, 0, 0.60, -0.26, { parent: readChair, rotX: -0.15 });
  for (const ax of [-0.33, 0.33]) makeRoundedBox(0.09, 0.26, 0.62, 0.035, oak, ax, 0.47, -0.02, { parent: readChair });
  addCollider(-5.45, 0.45, 3.85, 0.82, 0.9, 0.82);

  placeModel('./assets/models/armchair.glb', -5.45, 0, 3.85, {
    height: 0.92,
    rotY: Math.PI * 0.15,
    fallback: readChair
  });
  const readHit = makeBox(0.84, 0.88, 0.84, new THREE.MeshBasicMaterial({ visible: false }), -5.45, 0.44, 3.85, false, false);
  registerInteractable(readHit, '📖 שב בפינת הקריאה', () => {
    sitPlayer({ seatPos: new THREE.Vector3(-5.42, 1.15, 3.88), yaw: Math.PI, pitch: 0, toast: '📖 זמן למוזיקה טובה וספר' });
  }, 4.2);
}
