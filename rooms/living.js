import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildDrawer, buildPottedPlant, toggleRoomLight, placeModel
} from './base.js';

// ==========================================
// טקסטורות פרוצדורליות לסלון, חפצים, תקליטים ותמונות
// ==========================================

function createRugTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ebe4d8';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(140, 125, 105, 0.08)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 1);

  ctx.strokeStyle = '#9e9181'; ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.strokeStyle = '#b4a796'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const cy = 44 + i * 56;
    ctx.beginPath(); ctx.moveTo(24, cy);
    for (let x = 24; x <= 232; x += 26) {
      ctx.lineTo(x + 13, cy - 14);
      ctx.lineTo(x + 26, cy);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = '#6b7b59'; ctx.lineWidth = 2.5;
  for (let row = 0; row < 3; row++) {
    const cy = 72 + row * 56;
    for (let col = 0; col < 3; col++) {
      const cx = 64 + col * 64;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 12); ctx.lineTo(cx + 16, cy);
      ctx.lineTo(cx, cy + 12); ctx.lineTo(cx - 16, cy);
      ctx.closePath(); ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWelcomeMatTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#b68c5a'; ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(90,55,20,0.14)' : 'rgba(255,235,200,0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 3, 2);
  }
  ctx.strokeStyle = '#3b2a1a'; ctx.lineWidth = 5; ctx.strokeRect(10, 10, 236, 108);
  ctx.fillStyle = '#2d1e12'; ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WELCOME', 128, 66);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScandiArtTex(variant) {
  const cv = document.createElement('canvas');
  cv.width = 160; cv.height = 224;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f5f0e6'; ctx.fillRect(0, 0, 160, 224);

  if (variant === 0) {
    ctx.fillStyle = '#c88a55';
    ctx.beginPath(); ctx.arc(80, 96, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d353c';
    ctx.beginPath(); ctx.arc(80, 152, 34, Math.PI, 0); ctx.fill();
  } else if (variant === 1) {
    ctx.fillStyle = '#6b7b59';
    ctx.beginPath(); ctx.ellipse(80, 118, 42, 68, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f5f0e6'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(80, 44); ctx.quadraticCurveTo(64, 118, 92, 190); ctx.stroke();
  } else {
    ctx.fillStyle = '#d4a03e';
    ctx.fillRect(34, 42, 92, 74);
    ctx.fillStyle = '#8b5e3c';
    ctx.beginPath(); ctx.arc(94, 152, 38, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e242b'; ctx.lineWidth = 3;
    ctx.strokeRect(24, 30, 112, 164);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

function createGlobeTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#1d6fa5'; ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
  for (let x = 0; x < 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke(); }
  for (let y = 16; y < 128; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }

  ctx.fillStyle = '#5c9452';
  const blobs = [
    [48, 38, 24, 16], [68, 78, 14, 24], [134, 34, 22, 14],
    [138, 68, 18, 24], [186, 42, 34, 20], [214, 92, 16, 12]
  ];
  blobs.forEach(([x, y, rx, ry]) => {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillRect(0, 120, 256, 8);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoffeeBookTex(bg, title, sub) {
  const cv = document.createElement('canvas');
  cv.width = 160; cv.height = 200;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 160, 200);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 140, 180);
  ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 20px serif'; ctx.textAlign = 'center';
  ctx.fillText(title, 80, 72);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '13px sans-serif';
  ctx.fillText(sub, 80, 102);
  ctx.fillStyle = '#d4a03e';
  ctx.beginPath(); ctx.arc(80, 146, 20, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFireGlowTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 68, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(255, 210, 110, 0.72)');
  g.addColorStop(0.45, 'rgba(249, 115, 22, 0.34)');
  g.addColorStop(1, 'rgba(249, 115, 22, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==========================================
// סאונד Web Audio: פטיפון, גיטרה, מפתחות, פופקורן, קליק שלט ודפדוף
// ==========================================

let sharedAudioCtx = null;
function getAudioCtx() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
  if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume();
  return sharedAudioCtx;
}

function playPageFlipSound() {
  try {
    const ctx = getAudioCtx();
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

function playCrunchSound() {
  try {
    const ctx = getAudioCtx();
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

function playClickSound(freq = 1200) {
  try {
    const ctx = getAudioCtx();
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

function playKeyJingleSound() {
  try {
    const ctx = getAudioCtx();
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
    const ctx = getAudioCtx();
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
    const ctx = getAudioCtx();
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
// מערכת קריאת ספרים (ממשק ספר פתוח עם דפדוף)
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

const VINYL_RECORDS = [
  { id: 'lofi', name: 'Lo-Fi שקיעה', short: 'LO-FI', labelColor: 0xd97706, bg: '#1e293b', accent: '#f59e0b', bpmMs: 420, url: './assets/audio/vinyl_1.mp3', toast: '🌅 מנגן: Lo-Fi שקיעה — אווירה של בית קפה חמים' },
  { id: 'synth', name: 'Synthwave 84', short: 'SYNTH 84', labelColor: 0xec4899, bg: '#1e1b4b', accent: '#ec4899', bpmMs: 220, url: './assets/audio/vinyl_2.mp3', toast: '🌆 מנגן: Synthwave 84 — אייטיז ניאון בסלון!' },
  { id: 'bossa', name: 'Bossa Café', short: 'BOSSA', labelColor: 0x10b981, bg: '#064e3b', accent: '#34d399', bpmMs: 310, url: './assets/audio/vinyl_3.mp3', toast: '🌴 מנגן: Bossa Café — קצב ברזילאי קליל' },
  { id: 'disco', name: 'Space Disco', short: 'DISCO', labelColor: 0x38bdf8, bg: '#0c4a6e', accent: '#38bdf8', bpmMs: 245, url: './assets/audio/vinyl_4.mp3', toast: '🪩 מנגן: Space Disco — הרגליים זזות לבד!' }
];

function createMultiVinylSynth() {
  let timer = null, step = 0, curTrack = VINYL_RECORDS[0];
  const tone = (ctx, freq, dur, vol, type = 'sine', delay = 0) => {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.03);
  };

  const tick = () => {
    const ctx = getAudioCtx();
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
  const synthFallback = createMultiVinylSynth();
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

  const getSpatialTarget = () => {
    const p = state.player.pos;
    const dist = Math.hypot(p.x - sourceX, p.z - sourceZ);
    const dy = Math.abs(p.y);
    const floorAtten = dy < 1.8 ? 1.0 : Math.max(0, 1 - (dy - 1.8) * 0.45);
    const distAtten = dist <= 3.5 ? 1.0 : Math.max(0, 1 - (dist - 3.5) / 10.5);
    return 0.55 * floorAtten * distAtten;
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
      curAudio.volume = Math.max(0, Math.min(1, curVol));
    }
  };
}

// ==========================================
// יצרני חפצים מפורטים לסלון (שלטים, נר, גלובוס, מפתחות, משקפיים)
// ==========================================

function makeTvRemoteMesh(matteBlack) {
  const g = new THREE.Group();
  makeRoundedBox(0.052, 0.018, 0.185, 0.01, matteBlack, 0, 0.01, 0, { parent: g });
  const pwr = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 10), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
  pwr.position.set(-0.014, 0.021, -0.072); g.add(pwr);
  const irMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });
  const irLed = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), irMat);
  irLed.position.set(0, 0.01, -0.094); g.add(irLed);
  const dpad = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 6, 14), new THREE.MeshStandardMaterial({ color: 0x475569 }));
  dpad.rotation.x = Math.PI / 2; dpad.position.set(0, 0.02, -0.032); g.add(dpad);
  [0xef4444, 0x22c55e, 0xeab308, 0x3b82f6].forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.005, 0.008), new THREE.MeshStandardMaterial({ color: c }));
    b.position.set(-0.015 + i * 0.01, 0.02, 0.005); g.add(b);
  });
  const btnMat = new THREE.MeshStandardMaterial({ color: 0x64748b });
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.008), btnMat);
      b.position.set(-0.013 + c * 0.013, 0.02, 0.028 + r * 0.017); g.add(b);
    }
  }
  return { mesh: g, irMat };
}

function makeGamepadMesh(matteBlack) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42 });
  makeRoundedBox(0.15, 0.034, 0.075, 0.022, bodyMat, 0, 0.02, 0, { parent: g });
  for (const sx of [-0.06, 0.06]) {
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.045, 6, 8), bodyMat);
    grip.rotation.x = Math.PI / 2; grip.rotation.z = sx < 0 ? 0.35 : -0.35;
    grip.position.set(sx, 0.018, 0.034); g.add(grip);
  }
  for (const sx of [-0.028, 0.028]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.007, 0.016, 10), matteBlack);
    stick.position.set(sx, 0.042, 0.012); g.add(stick);
  }
  const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.006, 0.008), matteBlack);
  d1.position.set(-0.048, 0.038, -0.01); g.add(d1);
  const d2 = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.024), matteBlack);
  d2.position.set(-0.048, 0.038, -0.01); g.add(d2);
  [[0.048, -0.02, 0xeab308], [0.058, -0.01, 0xef4444], [0.048, 0.0, 0x22c55e], [0.038, -0.01, 0x3b82f6]].forEach(([bx, bz, col]) => {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 8), new THREE.MeshStandardMaterial({ color: col }));
    btn.position.set(bx, 0.039, bz); g.add(btn);
  });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.006), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  bar.position.set(0, 0.028, -0.038); g.add(bar);
  return g;
}

function makeScentedCandleMesh(glassMat) {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.040, 0.095, 16), glassMat);
  jar.position.y = 0.048; g.add(jar);
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.036, 0.072, 16), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 }));
  wax.position.y = 0.04; g.add(wax);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.016, 6), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
  wick.position.y = 0.082; g.add(wick);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.028, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  flame.position.y = 0.102; flame.visible = false; g.add(flame);
  return { mesh: g, flame };
}

function makeMiniGlobeMesh(oakMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.016, 14), oakMat);
  base.position.y = 0.008; g.add(base);
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.01, 0.032, 8), brass);
  stem.position.y = 0.028; g.add(stem);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.0045, 6, 16, Math.PI), brass);
  arc.position.y = 0.108; arc.rotation.z = -Math.PI / 2 - 0.32; g.add(arc);
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 18, 14),
    new THREE.MeshStandardMaterial({ map: createGlobeTex(), roughness: 0.45 })
  );
  sphere.position.y = 0.108; sphere.rotation.z = 0.32; g.add(sphere);
  return { mesh: g, sphere };
}

function makeDetailedKeysMesh(chromeMat) {
  const grp = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0038, 8, 16), chromeMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.014; grp.add(ring);

  const fob = makeRoundedBox(0.026, 0.007, 0.052, 0.006, new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.75 }), 0, 0.014, -0.044, { parent: grp });
  fob.castShadow = false;

  [{ color: 0xd4af37, ang: -0.45, len: 0.068 }, { color: 0xdbe4ee, ang: 0.05, len: 0.075 }, { color: 0xb87333, ang: 0.52, len: 0.062 }].forEach(({ color, ang, len }) => {
    const kMat = new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.22 });
    const keyPivot = new THREE.Group();
    keyPivot.position.set(Math.sin(ang) * 0.02, 0.014, Math.cos(ang) * 0.02);
    keyPivot.rotation.y = ang; grp.add(keyPivot);

    const head = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0042, 6, 12), kMat);
    head.rotation.x = Math.PI / 2; head.position.z = 0.014; keyPivot.add(head);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, len), kMat);
    blade.position.z = 0.024 + len / 2; keyPivot.add(blade);
    for (let t = 0; t < 3; t++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.009 + (t % 2) * 0.004, 0.004, 0.008), kMat);
      tooth.position.set(0.006, 0, 0.024 + len - 0.012 - t * 0.013); keyPivot.add(tooth);
    }
  });
  return grp;
}

function makeDetailedSunglassesMesh(matteBlack) {
  const g = new THREE.Group();
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.65, roughness: 0.12 });
  for (const sx of [-0.036, 0.036]) {
    makeRoundedBox(0.056, 0.036, 0.008, 0.008, matteBlack, sx, 0.022, 0, { parent: g });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.028, 0.01), lensMat);
    lens.position.set(sx, 0.022, 0.001); g.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.007, 0.008), matteBlack);
  bridge.position.set(0, 0.028, 0); g.add(bridge);
  for (const sx of [-0.064, 0.064]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.115), matteBlack);
    arm.position.set(sx, 0.027, -0.056); g.add(arm);
  }
  return g;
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

function buildWallClock(x, y, z, rotY) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z); grp.rotation.y = rotY;
  state.scene.add(grp);

  const { matteBlack, oak } = getMats();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 24), oak);
  rim.rotation.x = Math.PI / 2; grp.add(rim);
  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.044, 24),
    new THREE.MeshStandardMaterial({ color: 0xfbf8f3, roughness: 0.7 })
  );
  face.rotation.x = Math.PI / 2; grp.add(face);

  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI * 2) / 12;
    const isMajor = i % 3 === 0;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(isMajor ? 0.014 : 0.008, isMajor ? 0.036 : 0.02, 0.008), matteBlack);
    tick.position.set(Math.sin(ang) * 0.175, Math.cos(ang) * 0.175, 0.024);
    tick.rotation.z = -ang; grp.add(tick);
  }

  const makeHand = (w, len, color, zOff) => {
    const pivot = new THREE.Group(); pivot.position.z = zOff;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.006), new THREE.MeshStandardMaterial({ color, roughness: 0.4 }));
    bar.position.y = len / 2 - 0.02; pivot.add(bar); grp.add(pivot);
    return pivot;
  };
  const hourHand = makeHand(0.014, 0.105, 0x1e242b, 0.028);
  const minHand = makeHand(0.01, 0.15, 0x1e242b, 0.033);
  const secHand = makeHand(0.005, 0.165, 0xc2410c, 0.038);

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10), matteBlack);
  pin.rotation.x = Math.PI / 2; pin.position.z = 0.038; grp.add(pin);

  addUpdater(() => {
    const now = new Date();
    const s = now.getSeconds();
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    hourHand.rotation.z = -(h / 12) * Math.PI * 2;
    minHand.rotation.z = -(m / 60) * Math.PI * 2;
    secHand.rotation.z = -(s / 60) * Math.PI * 2;
  });
}

// ==========================================
// בניית החצי המערבי: פינת כניסה, מוזיקה, ספרייה ופינת אוכל
// ==========================================

function buildWestZones(shared) {
  const {
    oak, darkWood, matteBlack, chrome,
    cushionFabric, oliveMat, mustardMat, ceramicMat
  } = shared;

  // --- 1. פינת כניסה ---
  const welcomeMat = makeBox(1.12, 0.014, 0.64, new THREE.MeshStandardMaterial({ map: createWelcomeMatTex(), roughness: 0.96 }), 2.0, 0.007, 5.25, false, true);
  welcomeMat.castShadow = false;

  const bench = new THREE.Group();
  bench.position.set(-0.3, 0, 5.56);
  state.scene.add(bench);

  makeRoundedBox(1.36, 0.05, 0.42, 0.018, oak, 0, 0.42, 0, { parent: bench });
  const benchCush = makeRoundedBox(1.26, 0.075, 0.36, 0.03, cushionFabric, 0, 0.48, 0, { parent: bench });
  const shoeShelf = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.025, 0.32), oak);
  shoeShelf.position.set(0, 0.14, 0); bench.add(shoeShelf);

  for (const [lx, lz] of [[-0.6, -0.15], [0.6, -0.15], [-0.6, 0.15], [0.6, 0.15]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.41, 8), oak);
    leg.position.set(lx, 0.205, lz); leg.castShadow = true; bench.add(leg);
  }
  const slipperMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
  for (const sx of [-0.26, -0.11]) {
    makeRoundedBox(0.095, 0.045, 0.23, 0.022, slipperMat, sx, 0.175, 0.02, { parent: bench });
  }

  addCollider(-0.3, 0.28, 5.56, 1.38, 0.56, 0.46);
  registerInteractable(benchCush, '🪑 שב בספסל הכניסה', () => {
    sitPlayer({ seatPos: new THREE.Vector3(-0.3, 1.15, 5.42), yaw: 0, pitch: 0, toast: '👟 מתארגנים ליציאה...' });
  }, 4.2);

buildPottedPlant(0.82, 0, 5.22, 0.84);
  
  const mirrorRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.028, 10, 28), oak);
  mirrorRim.position.set(-2.15, 1.72, 5.85); state.scene.add(mirrorRim);
  const mirrorGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.40, 28),
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.9, roughness: 0.08 })
  );
  mirrorGlass.position.set(-2.15, 1.72, 5.84); mirrorGlass.rotation.y = Math.PI;
  state.scene.add(mirrorGlass);

  makeRoundedBox(0.92, 0.04, 0.22, 0.015, oak, -2.15, 1.08, 5.75);
  makeLathe([[0, 0], [0.05, 0], [0.08, 0.025], [0.072, 0.028], [0.045, 0.008], [0, 0.008]], ceramicMat, -2.35, 1.10, 5.73, { segments: 14 });

  const keysGrp = makeDetailedKeysMesh(chrome);
  keysGrp.position.set(-2.35, 1.11, 5.73);
  state.scene.add(keysGrp);

  let jingleTimer = 0, keyMsgIdx = 0;
  const keyQuips = [
    '🔑 צלינג צלינג! מרגיש כמו אב בית מקצועי',
    '🔑 מפתח לכל דלת... חוץ מזו שמתחבאת במרתף',
    '🔑 צליל של מפתחות תמיד גורם לך להיראות עסוק',
    '🔑 אל תאבד אותם, אין לנו מנעולן בסימולציה'
  ];
  registerPickable(keysGrp, 'צרור מפתחות', {
    radius: 0.06,
    useLabel: '🔑 רשרש במפתחות',
    onUse: () => { jingleTimer = 0.85; playKeyJingleSound(); showToast(keyQuips[keyMsgIdx % keyQuips.length]); keyMsgIdx++; }
  });
  addUpdater((dt, t) => {
    if (jingleTimer > 0) {
      jingleTimer = Math.max(0, jingleTimer - dt);
      keysGrp.rotation.z = Math.sin(t * 48) * 0.52;
      keysGrp.rotation.x = Math.cos(t * 38) * 0.32;
      if (jingleTimer === 0) keysGrp.rotation.set(0, 0, 0);
    }
  });

  // משקפי שמש + כפתור הסרה
  const shadesHome = new THREE.Vector3(-1.92, 1.10, 5.73);
  const shadesGrp = makeDetailedSunglassesMesh(matteBlack);
  shadesGrp.position.copy(shadesHome);
  state.scene.add(shadesGrp);

  const shadesOverlay = document.createElement('div');
  shadesOverlay.style.cssText = 'position:fixed;inset:0;z-index:11;pointer-events:none;opacity:0;transition:opacity 0.25s;background:rgba(28,20,10,0.32);';
  document.body.appendChild(shadesOverlay);

  const btnRemoveShades = document.createElement('button');
  btnRemoveShades.id = 'btn-remove-shades';
  btnRemoveShades.className = 'act-btn hidden';
  btnRemoveShades.textContent = '🕶️ הורד משקפיים';
  btnRemoveShades.style.background = 'linear-gradient(135deg, #1e293b, #334155)';
  btnRemoveShades.style.borderColor = 'rgba(255,255,255,0.45)';
  btnRemoveShades.style.boxShadow = '0 6px 16px rgba(15, 23, 42, 0.55)';
  const rightControls = document.getElementById('right-controls');
  if (rightControls) rightControls.insertBefore(btnRemoveShades, rightControls.querySelector('.move-btns'));

  let wearingShades = false, shadeMsgIdx = 0;
  const shadeOnQuips = [
    '🕶️ רמת הסטייל עלתה ב-400%',
    '🕶️ העתיד כל כך בהיר שצריך משקפי שמש בתוך הבית',
    '🕶️ מוד סוכן חשאי הופעל'
  ];
  const shadesItem = registerPickable(shadesGrp, 'משקפי שמש', {
    radius: 0.07,
    useLabel: '🕶️ הרכב משקפי שמש',
    onUse: () => {
      wearingShades = true;
      shadesItem.held = false; shadesItem.dynamic = false;
      state.heldItem = null;
      document.getElementById('hold-bar').classList.add('hidden');
      shadesGrp.visible = false;
      shadesOverlay.style.opacity = '1';
      btnRemoveShades.classList.remove('hidden');
      showToast(shadeOnQuips[shadeMsgIdx % shadeOnQuips.length]);
      shadeMsgIdx++;
    }
  });
  btnRemoveShades.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!wearingShades) return;
    wearingShades = false;
    shadesOverlay.style.opacity = '0';
    btnRemoveShades.classList.add('hidden');
    shadesGrp.visible = true;
    if (!state.heldItem) {
      shadesItem.held = true; shadesItem.dynamic = false; state.heldItem = shadesItem;
      document.getElementById('hold-bar').classList.remove('hidden');
      showToast('👀 הורדת את משקפי השמש');
    } else {
      state.scene.add(shadesGrp); shadesItem.parentDrawer = null; shadesGrp.position.copy(shadesHome);
      showToast('👀 משקפי השמש הוחזרו למדף הכניסה');
    }
  });

  // מתלה מעילים + מעיל + צעיף + כובע + מטרייה
  makeBox(1.06, 0.09, 0.03, oak, -0.3, 1.72, 5.86, false, true);
  for (let i = 0; i < 4; i++) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.075, 8), matteBlack);
    peg.rotation.x = Math.PI / 2; peg.position.set(-0.70 + i * 0.27, 1.72, 5.81);
    state.scene.add(peg);
  }
  const coatGrp = new THREE.Group(); coatGrp.position.set(-0.70, 1.66, 5.77); state.scene.add(coatGrp);
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x3f5242, roughness: 0.9 });
  const coatLining = new THREE.MeshStandardMaterial({ color: 0x263228, roughness: 0.95 });
  const hanger = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.07, 3), oak);
  hanger.rotation.y = Math.PI / 2; hanger.scale.z = 0.25; hanger.position.y = 0.01; coatGrp.add(hanger);
  makeRoundedBox(0.36, 0.62, 0.08, 0.05, coatMat, 0, -0.32, 0, { parent: coatGrp });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.022, 8, 14), coatLining);
  collar.rotation.x = Math.PI / 2; collar.position.y = -0.01; coatGrp.add(collar);
  const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.56, 0.012), chrome);
  zipper.position.set(0, -0.33, -0.042); coatGrp.add(zipper);
  for (const sx of [-0.20, 0.20]) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.54, 10), coatMat);
    sleeve.position.set(sx, -0.30, -0.005); sleeve.rotation.z = sx < 0 ? -0.12 : 0.12; coatGrp.add(sleeve);
  }
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.95 });
  makeRoundedBox(0.10, 0.52, 0.045, 0.02, scarfMat, -0.45, 1.44, 5.77, { rotZ: 0.05 });
  makeRoundedBox(0.095, 0.44, 0.04, 0.02, scarfMat, -0.39, 1.48, 5.74, { rotZ: -0.07 });

  const capGrp = new THREE.Group(); capGrp.position.set(0.11, 1.72, 5.77); state.scene.add(capGrp);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  capDome.rotation.x = -Math.PI / 2 + 0.25; capGrp.add(capDome);
  const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.012, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9), capMat);
  capVisor.position.set(0, -0.07, -0.055); capVisor.rotation.x = 0.35; capGrp.add(capVisor);

  makeLathe([[0, 0], [0.10, 0], [0.11, 0.44], [0.10, 0.44], [0.09, 0.02], [0, 0.02]], ceramicMat, -1.24, 0, 5.56, { segments: 14 });
  const umbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.014, 0.66, 10), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 }));
  umbBody.position.set(-1.24, 0.36, 5.56); umbBody.rotation.z = 0.08; state.scene.add(umbBody);
  makeTube([[0, 0, 0], [0, 0.09, 0], [0.04, 0.13, 0], [0.08, 0.09, 0]], 0.009, oak, { x: -1.27, y: 0.68, z: 5.56, tubularSegments: 10, radialSegments: 6 });

  // --- 2. פינת מוזיקה וקריאה (פטיפון + 4 תקליטי MP3 + אוזניות + גיטרה + מנורת עמידה + כורסה) ---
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

  // --- 3. ספרייה עם 4 ספרים לקריאה + ברווזון גומי ---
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

  // --- 4. פינת אוכל ---
  const dtX = -1.4, dtZ = -4.4;
  makeRoundedBox(1.56, 0.055, 0.92, 0.08, oak, dtX, 0.76, dtZ, { col: true });
  for (const [lx, lz] of [[-0.64, -0.34], [0.64, -0.34], [-0.64, 0.34], [0.64, 0.34]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.74, 8), oak);
    leg.position.set(dtX + lx, 0.37, dtZ + lz); leg.castShadow = true; state.scene.add(leg);
  }
  makeBox(1.36, 0.006, 0.28, cushionFabric, dtX, 0.79, dtZ, false, false);
  makeLathe([[0, 0], [0.05, 0], [0.08, 0.07], [0.06, 0.17], [0.04, 0.22], [0.05, 0.25]], ceramicMat, dtX, 0.795, dtZ, { segments: 14 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.55;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22, 6), oliveMat);
    stem.position.set(dtX + Math.cos(a) * 0.03, 1.04, dtZ + Math.sin(a) * 0.03);
    stem.rotation.z = Math.cos(a) * 0.25; stem.rotation.x = Math.sin(a) * 0.25; state.scene.add(stem);
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), i % 2 ? mustardMat : ceramicMat);
    bud.position.set(dtX + Math.cos(a) * 0.06, 1.15, dtZ + Math.sin(a) * 0.06); state.scene.add(bud);
  }

  const buildDiningChair = (cx, cz, rotY, sitYaw) => {
    const ch = new THREE.Group(); ch.position.set(cx, 0, cz); ch.rotation.y = rotY; state.scene.add(ch);
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.011, 0.45, 8), oak);
      leg.position.set(lx, 0.225, lz); leg.castShadow = true; ch.add(leg);
    }
    const seat = makeRoundedBox(0.44, 0.05, 0.44, 0.035, cushionFabric, 0, 0.46, 0, { parent: ch });
    makeRoundedBox(0.42, 0.38, 0.05, 0.035, oak, 0, 0.68, -0.20, { parent: ch });
    addCollider(cx, 0.42, cz, 0.46, 0.85, 0.46);
    registerInteractable(seat, '🪑 שב בשולחן האוכל', () => {
      sitPlayer({ seatPos: new THREE.Vector3(cx, 1.16, cz), yaw: sitYaw, pitch: 0, toast: '🍽️ יושב בפינת האוכל' });
    }, 4.0);
  };
  buildDiningChair(dtX - 0.42, dtZ - 0.62, 0, Math.PI);
  buildDiningChair(dtX + 0.42, dtZ - 0.62, 0, Math.PI);
  buildDiningChair(dtX - 0.42, dtZ + 0.62, Math.PI, 0);
  buildDiningChair(dtX + 0.42, dtZ + 0.62, Math.PI, 0);

  const artLoader = new THREE.TextureLoader();
  for (let i = 0; i < 3; i++) {
    const px = dtX + (i - 1) * 0.74;
    makeBox(0.58, 0.82, 0.035, oak, px, 1.85, -5.85, false, true);
    const fallbackTex = createScandiArtTex(i);
    const artMat = new THREE.MeshStandardMaterial({ map: fallbackTex, roughness: 0.7 });
    artLoader.load(`./assets/art/scandi_${i + 1}.jpg`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      artMat.map = tex;
      artMat.needsUpdate = true;
      fallbackTex.dispose();
    });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.74), artMat);
    art.position.set(px, 1.85, -5.825); state.scene.add(art);
  }
}

export function buildLivingRoom() {
  const { oak, darkWood, matteBlack, chrome, glass, worldPlaster } = getMats();

  const sofaFabric = new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.92 });
  const cushionFabric = new THREE.MeshStandardMaterial({ color: 0xe3dbd0, roughness: 0.94 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd4a03e, roughness: 0.88 });
  const throwMat = new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.95 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.82 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf4efe8, roughness: 0.45, side: THREE.DoubleSide });

  buildWestZones({
    oak, darkWood, matteBlack, chrome,
    cushionFabric, oliveMat, mustardMat, ceramicMat
  });

  // ==========================================
  // 1. שטיח סקנדינבי גיאומטרי
  // ==========================================
  const rugMat = new THREE.MeshStandardMaterial({ map: createRugTex(), roughness: 0.96 });
  const rug = makeBox(3.2, 0.016, 3.6, rugMat, 4.75, 0.008, 2.95, false, true);
  rug.castShadow = false;

  // ==========================================
  // 2. קיר מדיה שטוח + מזנון עם חפצים משודרגים ואינטראקטיביים
  // ==========================================
  const tvZ = 3.1;

  makeBox(0.02, 2.25, 2.52, matteBlack, 6.86, 1.68, tvZ, false, false);
  for (let i = 0; i < 19; i++) {
    const sz = (tvZ - 1.2) + i * (2.4 / 18);
    makeBox(0.036, 2.25, 0.068, oak, 6.845, 1.68, sz, false, true);
  }

  const tvGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.26, 1.32),
    new THREE.MeshBasicMaterial({ color: 0xffe8c2, transparent: true, opacity: 0.24, depthWrite: false })
  );
  tvGlow.position.set(6.81, 1.62, tvZ);
  tvGlow.rotation.y = -Math.PI / 2;
  tvGlow.userData.ignoreRaycast = true;
  state.scene.add(tvGlow);

  makeBox(0.055, 1.18, 2.06, matteBlack, 6.77, 1.62, tvZ, false, true);
  const tvMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.08), tvMat);
  tvScreen.position.set(6.735, 1.62, tvZ);
  tvScreen.rotation.y = -Math.PI / 2;
  state.scene.add(tvScreen);
  state.refs.tvScreen = tvScreen;
  state.refs.tvMat = tvMat;

  makeRoundedBox(0.08, 0.075, 1.18, 0.025, matteBlack, 6.76, 0.86, tvZ);

  const tvStand = new THREE.Group();
  tvStand.position.set(6.58, 0, tvZ);
  tvStand.rotation.y = -Math.PI / 2;
  state.scene.add(tvStand);

  makeRoundedBox(2.44, 0.42, 0.5, 0.03, oak, 0, 0.37, 0, { parent: tvStand });
  for (const [lx, lz] of [[-1.08, -0.18], [1.08, -0.18], [-1.08, 0.18], [1.08, 0.18]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.18, 8), matteBlack);
    leg.position.set(lx, 0.09, lz); tvStand.add(leg);
  }
  addCollider(6.58, 0.29, tvZ, 0.54, 0.58, 2.48);

  const remoteObj = makeTvRemoteMesh(matteBlack);
  const candleObj = makeScentedCandleMesh(glass);
  const globeObj = makeMiniGlobeMesh(oak);

  let candleLit = false;
  let globeSpin = 0;
  let irFlash = 0;
  const destinations = [
    '🌍 טוקיו! זמן להזמין סושי',
    '🌍 איסלנד! תביא מעיל מהכניסה',
    '🌍 אנדורה! שמעתי שיש שם מגלשת הרים מטורפת',
    '🌍 רומא! פיצה אמיתית, לא קפואה מהמקפיא',
    '🌍 הוואי! אל תשכח את משקפי השמש'
  ];
  let destIdx = 0;

  const isNearTV = () => {
    const p = state.player.pos;
    return p.y > -1 && p.y < 2.5 && Math.hypot(p.x - 6.7, p.z - tvZ) < 6.5;
  };

  buildDrawer(tvStand, -0.58, 0.37, 0.04, 1.02, 0.3, 0.44, 'מגירת מזנון', [
    {
      name: 'שלט טלוויזיה',
      tag: 'tv_remote',
      make: () => remoteObj.mesh,
      useLabel: '📺 החלף ערוץ בשלט',
      onUse: () => {
        if (!isNearTV()) { showToast('📺 השלט לא קולט מכאן...'); return; }
        irFlash = 0.22;
        playClickSound(1350);
        state.refs.tvCtrl?.nextChannel();
      }
    },
    {
      name: 'שלט גיימינג',
      tag: 'gamepad',
      make: () => makeGamepadMesh(matteBlack),
      useLabel: '🎮 שחק בקונסולה',
      onUse: () => {
        if (!isNearTV()) { showToast('🎮 אין קליטה לקונסולה מהחדר הזה'); return; }
        playClickSound(880);
        state.refs.tvCtrl?.gameAction();
      }
    }
  ]);

  buildDrawer(tvStand, 0.58, 0.37, 0.04, 1.02, 0.3, 0.44, 'מגירת מזנון', [
    {
      name: 'נר ריחני',
      tag: 'candle',
      make: () => candleObj.mesh,
      useLabel: () => (candleLit ? '🕯️ כבה נר ריחני' : '🕯️ הדלק נר ריחני'),
      onUse: () => {
        candleLit = !candleLit;
        candleObj.flame.visible = candleLit;
        showToast(candleLit ? '🕯️ ניחוח וניל וארז מתפשט בסלון' : '💨 כיבית את הנר בנשיפה');
      }
    },
    {
      name: 'מיני גלובוס',
      tag: 'globe',
      make: () => globeObj.mesh,
      useLabel: '🌍 סובב את הגלובוס',
      onUse: () => {
        globeSpin = 2.6;
        showToast('🌍 ' + destinations[destIdx % destinations.length]);
        destIdx++;
      }
    }
  ]);

  addUpdater((dt, t) => {
    if (irFlash > 0) {
      irFlash = Math.max(0, irFlash - dt);
      remoteObj.irMat.color.setHex(irFlash > 0 ? 0xff2222 : 0x450a0a);
    }
    if (candleLit) {
      candleObj.flame.scale.set(1 + Math.sin(t * 18) * 0.12, 0.9 + Math.cos(t * 22) * 0.22, 1);
    }
    if (globeSpin > 0) {
      globeSpin = Math.max(0, globeSpin - dt);
      globeObj.sphere.rotation.y += dt * (4 + globeSpin * 5);
    }
  });

  makeLathe([[0, 0], [0.05, 0], [0.095, 0.03], [0.11, 0.08], [0.095, 0.085], [0.08, 0.035], [0, 0.02]], ceramicMat, 6.55, 0.58, tvZ - 0.92, { segments: 14 });
  buildPottedPlant(6.48, 0, 5.18, 1.12);

  // ==========================================
  // 3. קמין אדריכלי בנוי + הוספת עצי הסקה לליבוי האש
  // ==========================================
  const fpZ = 0.0;

  makeRoundedBox(0.76, 0.12, 2.08, 0.02, stoneDark, 6.5, 0.06, fpZ, { col: true });
  makeBox(0.56, 1.08, 0.18, worldPlaster, 6.6, 0.66, fpZ + 0.78, true);
  makeBox(0.56, 1.08, 0.14, worldPlaster, 6.6, 0.66, fpZ - 0.44, true);
  makeBox(0.56, 1.08, 0.14, worldPlaster, 6.6, 0.66, fpZ - 0.96, true);
  makeBox(0.56, 0.36, 1.9, worldPlaster, 6.6, 1.02, fpZ - 0.09, true);
  makeBox(0.46, 2.28, 1.56, worldPlaster, 6.65, 2.36, fpZ + 0.08, true);

  makeRoundedBox(0.64, 0.075, 2.0, 0.02, oak, 6.56, 1.24, fpZ - 0.08);
  makeLathe([[0.055, 0], [0.09, 0.07], [0.075, 0.19], [0.045, 0.27], [0.052, 0.31]], ceramicMat, 6.52, 1.28, fpZ + 0.62, { segments: 14 });
  makeBox(0.05, 0.14, 0.05, new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 }), 6.52, 1.35, fpZ + 0.44, false, false);
  makeBox(0.03, 0.34, 0.26, oak, 6.46, 1.45, fpZ - 0.68, false, true);
  makeBox(0.036, 0.28, 0.2, new THREE.MeshStandardMaterial({ color: 0xe6ddd0 }), 6.45, 1.45, fpZ - 0.68, false, false);

  buildWallClock(6.41, 2.32, fpZ + 0.08, -Math.PI / 2);

  makeBox(0.46, 0.72, 0.4, stoneDark, 6.64, 0.48, fpZ - 0.7, false, false);
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 });
  const splitWoodMat = new THREE.MeshStandardMaterial({ color: 0xd6b084, roughness: 0.85 });
  const logStackGrp = new THREE.Group();
  state.scene.add(logStackGrp);
  [
    [0.2, -0.8], [0.2, -0.68], [0.2, -0.57],
    [0.31, -0.75], [0.31, -0.63],
    [0.42, -0.7]
  ].forEach(([ly, lz], idx) => {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.38, 7), [barkMat, splitWoodMat, splitWoodMat]);
    log.rotation.z = Math.PI / 2; log.rotation.x = idx * 0.4;
    log.position.set(6.58, ly, fpZ + lz); logStackGrp.add(log);
  });

  const fireBrickMat = new THREE.MeshStandardMaterial({ color: 0x4a342a, roughness: 0.95 });
  makeBox(0.12, 0.72, 1.06, fireBrickMat, 6.82, 0.48, fpZ + 0.17, false, false);
  makeBox(0.42, 0.04, 1.04, stoneDark, 6.58, 0.14, fpZ + 0.17, false, false);

  for (let i = 0; i < 5; i++) makeBox(0.32, 0.022, 0.025, matteBlack, 6.58, 0.2, fpZ - 0.1 + i * 0.14, false, false);
  makeBox(0.025, 0.025, 0.68, matteBlack, 6.45, 0.19, fpZ + 0.18, false, false);

  for (const [lz, rot] of [[0.02, 0.15], [0.18, -0.08], [0.34, -0.18]]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.38, 8), barkMat);
    log.rotation.z = Math.PI / 2; log.rotation.y = rot; log.position.set(6.56, 0.26, fpZ + lz); state.scene.add(log);
  }
  const embers = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.64), new THREE.MeshBasicMaterial({ color: 0xea580c }));
  embers.position.set(6.57, 0.18, fpZ + 0.18); state.scene.add(embers);

  const screenGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.16, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false })
  );
  screenGlass.position.set(6.32, 0.31, fpZ + 0.17); screenGlass.rotation.y = -Math.PI / 2;
  screenGlass.userData.ignoreRaycast = true; state.scene.add(screenGlass);

  const fireGroup = new THREE.Group(); fireGroup.position.set(6.56, 0.3, fpZ + 0.18); state.scene.add(fireGroup);
  const flames = [];
  const outerFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72, depthWrite: false });
  const innerFlameMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const fz = (i - 2) * 0.125, fx = i % 2 ? 0.025 : -0.025;
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 7), outerFlameMat);
    outer.position.set(fx, 0.15, fz); outer.userData.ignoreRaycast = true; fireGroup.add(outer); flames.push(outer);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.22, 6), innerFlameMat);
    inner.position.set(fx - 0.01, 0.1, fz); inner.userData.ignoreRaycast = true; fireGroup.add(inner); flames.push(inner);
  }

  const fireGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.95),
    new THREE.MeshBasicMaterial({ map: createFireGlowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  fireGlow.position.set(-0.18, 0.18, 0); fireGlow.rotation.y = -Math.PI / 2;
  fireGlow.userData.ignoreRaycast = true; fireGroup.add(fireGlow);

  const sparks = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    sp.position.set(0, 0.18 + i * 0.07, (Math.random() - 0.5) * 0.42);
    sp.userData.ignoreRaycast = true; fireGroup.add(sp); sparks.push(sp);
  }

  let fireBoost = 0;
  state.refs.fireplace = { group: fireGroup, flames, on: true };
  addUpdater((dt, t) => {
    if (!state.refs.fireplace.on) return;
    if (fireBoost > 0) fireBoost = Math.max(0, fireBoost - dt);
    const boostMult = 1 + (fireBoost / 6) * 0.65;
    fireGroup.scale.set(1, boostMult, 1);
    fireGlow.material.opacity = Math.min(1, (0.78 + Math.sin(t * 9) * 0.14) * boostMult);
    sparks.forEach((sp, i) => {
      sp.position.y = 0.14 + ((t * (0.52 + fireBoost * 0.08) + i * 0.18) % 0.52);
      sp.position.z = Math.sin(t * 3.2 + i * 2) * 0.24;
    });
  });

  registerInteractable(logStackGrp, '🪵 הוסף בול עץ לקמין', () => {
    if (!state.refs.fireplace.on) { showToast('🪵 האש כבויה — הדלק קודם את הקמין'); return; }
    fireBoost = 6.0;
    playCrunchSound();
    showToast('🔥 פצצץ! האש מתלקחת וחם בסלון');
  }, 4.2);

  registerInteractable(
    makeBox(0.32, 0.85, 1.15, new THREE.MeshBasicMaterial({ visible: false }), 6.24, 0.5, fpZ + 0.17, false, false),
    () => (state.refs.fireplace.on ? '🔥 כבה קמין' : '🔥 הדלק קמין'),
    () => {
      state.refs.fireplace.on = !state.refs.fireplace.on;
      fireGroup.visible = state.refs.fireplace.on;
      embers.visible = state.refs.fireplace.on;
    }
  );

  // ==========================================
  // 4. ספה סקנדינבית מעוגלת (ישיבה נוחה מכל כרית מושב!)
  // ==========================================
  const sofa = new THREE.Group();
  sofa.position.set(3.38, 0, tvZ);
  sofa.rotation.y = Math.PI / 2;
  state.scene.add(sofa);

  for (const [lx, lz] of [[-1.12, -0.34], [1.12, -0.34], [-1.12, 0.34], [1.12, 0.34]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.016, 0.18, 8), oak);
    leg.position.set(lx, 0.09, lz); leg.castShadow = true; sofa.add(leg);
  }

  const sBase = makeRoundedBox(2.56, 0.22, 0.92, 0.06, sofaFabric, 0, 0.28, 0, { parent: sofa });
  makeRoundedBox(2.56, 0.58, 0.22, 0.08, sofaFabric, 0, 0.62, -0.35, { parent: sofa });
  for (const ax of [-1.19, 1.19]) {
    makeRoundedBox(0.18, 0.44, 0.9, 0.06, sofaFabric, ax, 0.49, 0, { parent: sofa });
  }

  let sofaMsgIdx = 0;
  const sofaQuips = [
    '🛋️ מושלם מול המסך. איפה השלט?',
    '🛋️ ישיבה של שבת אחר הצהריים',
    '🛋️ רק עוד פרק אחד ואז קמים...'
  ];

  const sitOnSofaAt = (worldZ) => {
    sitPlayer({
      seatPos: new THREE.Vector3(3.56, 1.24, worldZ),
      yaw: -Math.PI / 2,
      pitch: 0.08,
      toast: sofaQuips[sofaMsgIdx % sofaQuips.length]
    });
    sofaMsgIdx++;
  };

  for (const cx of [-0.74, 0, 0.74]) {
    const seatCush = makeRoundedBox(0.72, 0.15, 0.7, 0.055, cushionFabric, cx, 0.45, 0.06, { parent: sofa });
    makeRoundedBox(0.7, 0.38, 0.17, 0.065, cushionFabric, cx, 0.68, -0.18, { parent: sofa, rotX: -0.14 });
    registerInteractable(seatCush, '🛋️ שב על הספה', () => sitOnSofaAt(tvZ - cx * 0.85), 4.5);
  }
  registerInteractable(sBase, '🛋️ שב על הספה', () => sitOnSofaAt(tvZ), 4.5);

  makeRoundedBox(0.36, 0.34, 0.13, 0.06, oliveMat, -0.88, 0.68, -0.05, { parent: sofa, rotY: 0.35, rotZ: 0.12 });
  makeRoundedBox(0.34, 0.32, 0.12, 0.06, mustardMat, 0.88, 0.67, -0.05, { parent: sofa, rotY: -0.32, rotZ: -0.14 });
  makeRoundedBox(0.32, 0.28, 0.11, 0.05, oliveMat, 0.62, 0.64, -0.03, { parent: sofa, rotY: -0.18, rotZ: 0.08 });

  makeRoundedBox(0.24, 0.05, 0.56, 0.02, throwMat, -1.18, 0.72, 0.04, { parent: sofa });
  makeRoundedBox(0.045, 0.42, 0.52, 0.02, throwMat, -1.29, 0.52, 0.04, { parent: sofa });
  addCollider(3.38, 0.48, tvZ, 0.96, 0.96, 2.58);

  // ==========================================
  // 5. שולחן קפה אינטראקטיבי + כורסה מעוצבת מול הקמין
  // ==========================================
  const tableX = 4.92, tableZ = tvZ;
  makeRoundedBox(0.82, 0.045, 1.38, 0.14, oak, tableX, 0.42, tableZ, { col: true });
  for (const [lx, lz] of [[-0.28, -0.50], [0.28, -0.50], [-0.28, 0.50], [0.28, 0.50]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.4, 8), matteBlack);
    leg.position.set(tableX + lx, 0.2, tableZ + lz); leg.castShadow = true; state.scene.add(leg);
  }

  const popGrp = new THREE.Group();
  popGrp.position.set(tableX - 0.04, 0.445, tableZ + 0.30);
  state.scene.add(popGrp);
  const popBowlMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.38, side: THREE.DoubleSide });
  makeLathe([[0, 0], [0.065, 0], [0.115, 0.035], [0.125, 0.095], [0.118, 0.095], [0.105, 0.038], [0, 0.012]], popBowlMat, 0, 0, 0, { parent: popGrp, segments: 18 });

  const popcornCluster = new THREE.Group();
  popGrp.add(popcornCluster);
  const popWhite = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.85 });
  const popButter = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.8 });
  for (let i = 0; i < 24; i++) {
    const ang = i * 2.399;
    const rad = Math.sqrt(i / 24) * 0.09;
    const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.016 + (i % 3) * 0.004, 0), i % 3 === 0 ? popButter : popWhite);
    k.position.set(Math.cos(ang) * rad, 0.08 + (1 - rad / 0.11) * 0.035 + (i % 2) * 0.008, Math.sin(ang) * rad);
    k.rotation.set(i, i * 0.7, 0);
    popcornCluster.add(k);
  }

  let popBites = 0;
  const popQuips = [
    '🍿 קראנץ׳! פופקורן עם חמאה — חובה מול המסך',
    '🍿 עוד חופן קטן... אי אפשר להפסיק',
    '🍿 הטעם של בית קולנוע בלי לשלם 45 שקל',
    '🍿 קראנץ׳! (רק שלא ייפול על השטיח, הרומבה כבר עייף)'
  ];
  registerInteractable(popGrp, '🍿 אכול פופקורן', () => {
    playCrunchSound();
    popBites++;
    popcornCluster.scale.y = Math.max(0.55, 1 - (popBites % 5) * 0.09);
    if (popBites % 5 === 0) {
      popcornCluster.scale.y = 1;
      showToast('🍿 הקערה התמלאה בקסם מחדש! עוד סיבוב');
    } else {
      showToast(popQuips[(popBites - 1) % popQuips.length]);
    }
  }, 4.5);

  const hgGrp = new THREE.Group();
  hgGrp.position.set(tableX + 0.12, 0.445, tableZ - 0.06);
  state.scene.add(hgGrp);

  const hgBody = new THREE.Group();
  hgBody.position.y = 0.095;
  hgGrp.add(hgBody);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });
  for (const py of [-0.09, 0.09]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.01, 16), oak);
    cap.position.y = py; hgBody.add(cap);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.18, 6), brassMat);
    rod.position.set(Math.cos(a) * 0.036, 0, Math.sin(a) * 0.036); hgBody.add(rod);
  }
  const glassTop = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 14), glass);
  glassTop.rotation.x = Math.PI; glassTop.position.y = 0.042; hgBody.add(glassTop);
  const glassBot = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 14), glass);
  glassBot.position.y = -0.042; hgBody.add(glassBot);

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.9 });
  const sandTop = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 12), sandMat);
  sandTop.rotation.x = Math.PI; sandTop.position.y = 0.034; hgBody.add(sandTop);
  const sandBot = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.06, 12), sandMat);
  sandBot.position.y = -0.055; hgBody.add(sandBot);
  const sandStream = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.08, 6), sandMat);
  sandStream.position.y = -0.04; sandStream.visible = false; hgBody.add(sandStream);

  let hgProg = 1.0;
  let hgFlipTarget = 0;
  registerInteractable(hgGrp, '⏳ הפוך שעון חול', () => {
    hgProg = 0;
    hgFlipTarget += Math.PI;
    playClickSound(720);
    showToast('⏳ שעון החול התהפך — 12 שניות זוז!');
  }, 4.5);

  addUpdater((dt) => {
    hgBody.rotation.z += (hgFlipTarget - hgBody.rotation.z) * Math.min(1, dt * 8);
    if (hgProg < 1) {
      hgProg = Math.min(1, hgProg + dt / 12);
      const topScale = Math.max(0.01, 1 - hgProg);
      const botScale = Math.max(0.05, hgProg);
      sandTop.scale.set(topScale, topScale, topScale);
      sandBot.scale.set(botScale, botScale, botScale);
      sandStream.visible = hgProg < 0.98;
      if (hgProg === 1) showToast('⏳ הזמן נגמר! שעון החול התרוקן');
    } else {
      sandTop.scale.setScalar(0.01);
      sandBot.scale.setScalar(1);
      sandStream.visible = false;
    }
  });

  const b1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.032, 0.30),
    new THREE.MeshStandardMaterial({ map: createCoffeeBookTex('#2f4538', 'NORDIC', 'HOMES'), roughness: 0.65 })
  );
  b1.position.set(tableX - 0.12, 0.46, tableZ - 0.38); b1.rotation.y = 0.08; b1.castShadow = true; state.scene.add(b1);

  const b2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.20, 0.026, 0.25),
    new THREE.MeshStandardMaterial({ map: createCoffeeBookTex('#9a3412', 'DESIGN', '2026'), roughness: 0.65 })
  );
  b2.position.set(tableX - 0.10, 0.49, tableZ - 0.36); b2.rotation.y = -0.14; b2.castShadow = true; state.scene.add(b2);

  for (const [cx, cz] of [[0.18, 0.36], [0.22, 0.20]]) {
    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.008, 16), darkWood);
    coaster.position.set(tableX + cx, 0.448, tableZ + cz); state.scene.add(coaster);
  }

  // כורסה מול הקמין (מודל armchair.glb + גיבוי)
  const chair = new THREE.Group();
  chair.position.set(4.32, 0, 0.85);
  chair.rotation.y = Math.PI * 0.34;
  state.scene.add(chair);

  for (const [lx, lz] of [[-0.3, -0.28], [0.3, -0.28], [-0.3, 0.28], [0.3, 0.28]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.22, 8), oak);
    leg.position.set(lx, 0.11, lz); leg.castShadow = true; chair.add(leg);
  }
  makeRoundedBox(0.74, 0.18, 0.72, 0.06, cushionFabric, 0, 0.31, 0, { parent: chair });
  makeRoundedBox(0.72, 0.46, 0.18, 0.07, sofaFabric, 0, 0.6, -0.27, { parent: chair, rotX: -0.15 });
  for (const ax of [-0.34, 0.34]) makeRoundedBox(0.1, 0.28, 0.66, 0.04, oak, ax, 0.48, -0.02, { parent: chair });
  makeRoundedBox(0.28, 0.26, 0.1, 0.05, mustardMat, 0.06, 0.54, -0.12, { parent: chair, rotZ: -0.1 });
  addCollider(4.32, 0.45, 0.85, 0.84, 0.9, 0.84);

  placeModel('./assets/models/armchair.glb', 4.32, 0, 0.85, {
    height: 0.94,
    rotY: Math.PI * 0.34,
    fallback: chair
  });
  const chairHit = makeBox(0.86, 0.9, 0.86, new THREE.MeshBasicMaterial({ visible: false }), 4.32, 0.45, 0.85, false, false);
  registerInteractable(chairHit, '🪑 שב בכורסה מול הקמין', () => {
    sitPlayer({ seatPos: new THREE.Vector3(4.38, 1.15, 0.85), yaw: -Math.PI * 0.38, pitch: 0, toast: '🔥 חמים ונעים מול האש' });
  });

  // ==========================================
  // 6. וילונות בצידי חלון הסלון
  // ==========================================
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.86, 10), matteBlack);
  rod.rotation.z = Math.PI / 2; rod.position.set(4.8, 2.74, 5.76); state.scene.add(rod);

  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xf7f3eb, transparent: true, opacity: 0.72, roughness: 0.95, side: THREE.DoubleSide
  });
  for (const sideX of [3.52, 6.08]) {
    for (let f = -1; f <= 1; f++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.66, 8, 1, false), curtainMat);
      fold.position.set(sideX + f * 0.095, 1.4, 5.76 + (f === 0 ? -0.025 : 0.015));
      fold.scale.z = 0.65; state.scene.add(fold);
    }
  }

  // ==========================================
  // 7. מאוורר תקרה ומפסקים (תואם systems.js)
  // ==========================================
  const fanPivot = new THREE.Group();
  fanPivot.position.set(4.65, 3.26, 2.85);
  state.scene.add(fanPivot);
  fanPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 14), matteBlack));
  const fanLightCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.11, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: 0xfff8eb, emissive: 0xffe4b5, emissiveIntensity: 0.5 })
  );
  fanLightCap.position.y = -0.11; fanPivot.add(fanLightCap);

  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.02, 0.15), oak);
    blade.position.x = 0.52;
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 2;
    holder.add(blade); fanPivot.add(holder);
  }
  state.refs.fan = { pivot: fanPivot, on: true };

  const swPlate = makeBox(0.38, 0.24, 0.02, ceramicMat, 2.92, 1.25, 5.87, false, false);
  swPlate.castShadow = false;
  const swLight = makeBox(0.1, 0.15, 0.035, matteBlack, 2.82, 1.25, 5.85);
  registerInteractable(swLight, '💡 הדלק/כבה אור קומה 1', () => toggleRoomLight('floor1'));
  const swFan = makeBox(0.1, 0.15, 0.035, new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.5 }), 3.02, 1.25, 5.85);
  registerInteractable(swFan, '🌀 הפעל/כבה מאוורר', () => { state.refs.fan.on = !state.refs.fan.on; });
}
