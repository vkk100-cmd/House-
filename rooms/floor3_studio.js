import {
  THREE, state, addCollider, registerInteractable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe
} from './base.js';
import { getSyAudio, playSimpleTone } from './basement_games.js';

// ==========================================
// 1. סאונד פסנתר חשמלי (Web Audio) + 2 מנגינות אווירה לקומה 3
// ==========================================

function createPianoAudio() {
  let master = null;
  let timer = null;
  let step = 0;
  let songIdx = -1; // -1 = כבוי, 0 = ליל כוכבים, 1 = שקיעה

  const ensureMaster = () => {
    const ctx = getSyAudio();
    if (!ctx) return null;
    if (!master) {
      master = ctx.createGain();
      master.gain.value = 0.28;
      master.connect(ctx.destination);
    }
    return ctx;
  };

  const playKey = (freq, dur = 0.9, vol = 0.24, direct = false) => {
    const ctx = ensureMaster();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const out = direct ? ctx.destination : master;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);

      const g2 = ctx.createGain();
      g2.gain.value = 0.22;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

      osc1.connect(g);
      osc2.connect(g2);
      g2.connect(g);
      g.connect(out);

      osc1.start(now); osc2.start(now);
      osc1.stop(now + dur + 0.04); osc2.stop(now + dur + 0.04);
    } catch (_) {}
  };

  const SONGS = [
    {
      name: 'ליל כוכבים',
      ms: 480,
      notes: [
        [261.63, 392.00], [329.63], [493.88], [392.00],
        [220.00, 329.63], [261.63], [440.00], [329.63],
        [174.61, 261.63], [220.00], [392.00], [329.63],
        [196.00, 293.66], [246.94], [392.00], [329.63]
      ]
    },
    {
      name: 'שקיעה על המפרץ',
      ms: 420,
      notes: [
        [293.66, 440.00], [349.23], [523.25], [440.00],
        [261.63, 392.00], [329.63], [493.88], [392.00],
        [220.00, 329.63], [261.63], [392.00], [329.63],
        [196.00, 293.66], [246.94], [349.23], [293.66]
      ]
    }
  ];

  const tick = () => {
    if (songIdx < 0) return;
    const s = SONGS[songIdx];
    const chord = s.notes[step % s.notes.length];
    chord.forEach((f, i) => playKey(f, 1.35, i === 0 ? 0.22 : 0.16, false));
    step++;
  };

  return {
    SONGS,
    playKey: (f) => playKey(f, 0.95, 0.16, true),
    playSong: (idx) => {
      if (timer) clearInterval(timer);
      songIdx = idx;
      step = 0;
      ensureMaster();
      tick();
      timer = setInterval(tick, SONGS[idx].ms);
    },
    stopSong: () => {
      songIdx = -1;
      if (timer) { clearInterval(timer); timer = null; }
    },
    getSongIdx: () => songIdx,
    updateVolume: () => {
      const ctx = getSyAudio();
      if (!master || !ctx) return;
      const p = state.player.pos;
      const onFloor3 = p.y > 5.8 && p.y < 10.2;
      const target = (songIdx >= 0 && state.powerOn && onFloor3) ? 0.34 : 0;
      master.gain.setTargetAtTime(target, ctx.currentTime, 0.15);
    }
  };
}

function createSheetMusicTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fdf8ef'; ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(128, 6); ctx.lineTo(128, 154); ctx.stroke();

  ctx.strokeStyle = '#475569'; ctx.lineWidth = 1;
  [26, 74, 120].forEach(sy => {
    for (let l = 0; l < 5; l++) {
      ctx.beginPath(); ctx.moveTo(14, sy + l * 6); ctx.lineTo(118, sy + l * 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(138, sy + l * 6); ctx.lineTo(242, sy + l * 6); ctx.stroke();
    }
  });
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 18; i++) {
    const nx = (i < 9 ? 22 + i * 11 : 146 + (i - 9) * 11);
    const ny = [38, 86, 132][i % 3] + ((i * 7) % 14) - 7;
    ctx.beginPath(); ctx.ellipse(nx, ny, 3.2, 2.3, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(nx + 2.5, ny - 12, 1.2, 12);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==========================================
// 2. סטודיו הציור האינטראקטיבי (כן ציור + ממשק ציור חי + שולחן אמנות)
// ==========================================

function buildPaintingStudio(Y, oak, darkWood, matteBlack) {
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, side: THREE.DoubleSide });
  const studioRug = makeBox(2.5, 0.015, 2.2, new THREE.MeshStandardMaterial({ color: 0xd6cfc4, roughness: 0.96 }), -5.2, Y + 0.008, 4.35, false, true);
  studioRug.castShadow = false;

  // --- כן ציור תלת-ממדי מעץ אלון ---
  const ex = -4.85, ez = 4.25;
  const easelGrp = new THREE.Group();
  easelGrp.position.set(ex, Y, ez);
  easelGrp.rotation.y = Math.PI * 0.78;
  state.scene.add(easelGrp);

  const addWood = (w, h, d, px, py, pz, rx = 0, rz = 0, mat = oak) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(px, py, pz); m.rotation.set(rx, 0, rz);
    m.castShadow = true; m.receiveShadow = true; easelGrp.add(m);
    return m;
  };
  // 2 רגליים קדמיות + רגל אחורית תומכת + מדף צבעים
  addWood(0.045, 1.82, 0.045, -0.30, 0.90, 0.02, -0.10, -0.10);
  addWood(0.045, 1.82, 0.045,  0.30, 0.90, 0.02, -0.10,  0.10);
  addWood(0.045, 1.78, 0.045,  0.00, 0.86, -0.38, 0.36,  0.00, darkWood);
  addWood(0.68, 0.045, 0.04, 0, 0.56, 0.05, -0.10, 0);
  addWood(0.92, 0.04, 0.12, 0, 0.94, 0.07, -0.10, 0, darkWood); // מדף לתחתית הקנבס
  addWood(0.24, 0.05, 0.06, 0, 1.69, -0.05, -0.10, 0, darkWood); // תפסן עליון

  // הקנבס החי על הכן (512x384)
  const artCv = document.createElement('canvas');
  artCv.width = 512; artCv.height = 384;
  const artCtx = artCv.getContext('2d');

  const drawBlankCanvas = () => {
    artCtx.fillStyle = '#faf5eb';
    artCtx.fillRect(0, 0, 512, 384);
    artCtx.strokeStyle = 'rgba(180,165,140,0.22)';
    artCtx.lineWidth = 1;
    for (let i = 0; i < 512; i += 8) {
      artCtx.beginPath(); artCtx.moveTo(i, 0); artCtx.lineTo(i, 384); artCtx.stroke();
    }
    artCtx.fillStyle = 'rgba(120,113,108,0.45)';
    artCtx.font = 'bold 20px sans-serif';
    artCtx.direction = 'rtl'; artCtx.textAlign = 'center';
    artCtx.fillText('לחץ כאן כדי לצייר על הקנבס 🎨', 256, 196);
  };

  const artTex = new THREE.CanvasTexture(artCv);
  artTex.colorSpace = THREE.SRGBColorSpace;

  // טעינת ציור שמור אם קיים
  const savedArt = localStorage.getItem('hs_floor3_art');
  if (savedArt) {
    const img = new Image();
    img.onload = () => {
      artCtx.drawImage(img, 0, 0, 512, 384);
      artTex.needsUpdate = true;
    };
    img.onerror = () => { drawBlankCanvas(); artTex.needsUpdate = true; };
    img.src = savedArt;
  } else {
    drawBlankCanvas();
    artTex.needsUpdate = true;
  }

  const canvasBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.90, 0.68, 0.032),
    [
      new THREE.MeshStandardMaterial({ color: 0xf1e9dc, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xf1e9dc, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xf1e9dc, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xf1e9dc, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.95 })
    ]
  );
  canvasBoard.position.set(0, 1.31, 0.03);
  canvasBoard.rotation.x = -0.10;
  canvasBoard.castShadow = true;
  easelGrp.add(canvasBoard);

  addCollider(ex, Y + 0.85, ez, 0.92, 1.7, 0.92);

  // --- שולחן ציוד אמנות ליד הכן ---
  const ax = -6.22, az = 4.55;
  makeRoundedBox(0.56, 0.045, 0.98, 0.02, oak, ax, Y + 0.72, az, { col: true });
  makeBox(0.48, 0.03, 0.88, darkWood, ax, Y + 0.24, az);
  for (const [lx, lz] of [[-0.22, -0.42], [0.22, -0.42], [-0.22, 0.42], [0.22, 0.42]]) {
    makeBox(0.035, 0.72, 0.035, matteBlack, ax + lx, Y + 0.36, az + lz);
  }
  // צנצנת מכחולים
  makeLathe([[0, 0], [0.048, 0], [0.052, 0.13], [0.046, 0.13], [0.044, 0.01], [0, 0.01]], ceramic, ax - 0.06, Y + 0.74, az - 0.26, { segments: 12 });
  [[0xef4444, 0.12], [0x2563eb, -0.14], [0xfacc15, 0.04], [0x22c55e, -0.06]].forEach(([col, tilt], i) => {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.24, 6), new THREE.MeshStandardMaterial({ color: col }));
    stick.position.set(ax - 0.06 + (i - 1.5) * 0.014, Y + 0.88, az - 0.26 + (i % 2 ? 0.012 : -0.012));
    stick.rotation.z = tilt; stick.rotation.x = tilt * 0.7;
    state.scene.add(stick);
  });
  // פלטת צבעים מעץ + כתמי צבע
  const pal = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.012, 18), oak);
  pal.scale.set(1.15, 1, 0.85);
  pal.position.set(ax + 0.04, Y + 0.75, az + 0.16);
  state.scene.add(pal);
  [0xef4444, 0xfacc15, 0x2563eb, 0x22c55e, 0xf8fafc, 0x9333ea].forEach((c, i) => {
    const a = (i * Math.PI * 2) / 6;
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));
    blob.scale.set(1, 0.4, 1);
    blob.position.set(ax + 0.04 + Math.cos(a) * 0.09, Y + 0.76, az + 0.16 + Math.sin(a) * 0.075);
    state.scene.add(blob);
  });

  // --- ממשק הציור האינטראקטיבי למגע ---
  const modal = document.createElement('div');
  modal.id = 'paint-modal';
  modal.className = 'hidden';
  modal.style.cssText = 'position:fixed;inset:0;z-index:68;background:rgba(10,14,24,0.84);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:12px;touch-action:none;';

  const card = document.createElement('div');
  card.style.cssText = 'width:min(540px,96vw);background:#1e293b;color:#f8fafc;border-radius:18px;border:1.5px solid rgba(255,255,255,0.2);padding:12px;display:flex;flex-direction:column;gap:10px;box-shadow:0 24px 60px rgba(0,0,0,0.65);';

  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
  head.innerHTML = '<div style="font-size:16px;font-weight:800">🎨 סטודיו ציור</div>';
  const btnDone = document.createElement('button');
  btnDone.textContent = '✔️ שמור וצא';
  btnDone.style.cssText = 'background:linear-gradient(135deg,#16a34a,#059669);color:#fff;border:none;border-radius:10px;padding:8px 14px;font-size:14px;font-weight:700;cursor:pointer;';
  head.appendChild(btnDone);

  const drawCv = document.createElement('canvas');
  drawCv.width = 512; drawCv.height = 384;
  drawCv.style.cssText = 'width:100%;aspect-ratio:4/3;background:#faf5eb;border-radius:10px;border:2px solid #94a3b8;touch-action:none;cursor:crosshair;';
  const dCtx = drawCv.getContext('2d');

  // סרגל צבעים
  const palRow = document.createElement('div');
  palRow.style.cssText = 'display:flex;justify-content:center;flex-wrap:wrap;gap:8px;';
  const COLORS = ['#111827', '#dc2626', '#f97316', '#facc15', '#16a34a', '#0284c7', '#7c3aed', '#9a4e32', '#faf5eb'];
  let curColor = COLORS[0], curSize = 8;
  const colorBtns = [];

  COLORS.forEach((col, i) => {
    const b = document.createElement('button');
    b.style.cssText = `width:32px;height:32px;border-radius:50%;background:${col};border:2.5px solid ${i === 0 ? '#38bdf8' : 'rgba(255,255,255,0.45)'};cursor:pointer;`;
    if (col === '#faf5eb') b.textContent = '🧽';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      curColor = col;
      colorBtns.forEach((cb, ci) => { cb.style.borderColor = ci === i ? '#38bdf8' : 'rgba(255,255,255,0.45)'; });
    });
    colorBtns.push(b);
    palRow.appendChild(b);
  });

  // סרגל כלים (עובי מברשת + ביטול + ניקוי)
  const toolRow = document.createElement('div');
  toolRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;';

  const sizesWrap = document.createElement('div');
  sizesWrap.style.cssText = 'display:flex;gap:6px;';
  const sizeBtns = [];
  [[4, 'דק'], [9, 'בינוני'], [18, 'עבה']].forEach(([sz, lbl], i) => {
    const b = document.createElement('button');
    b.textContent = lbl;
    b.style.cssText = `background:${i === 1 ? '#0284c7' : '#334155'};color:#fff;border:none;border-radius:8px;padding:7px 11px;font-size:13px;font-weight:700;cursor:pointer;`;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      curSize = sz;
      sizeBtns.forEach((sb, si) => { sb.style.background = si === i ? '#0284c7' : '#334155'; });
    });
    sizeBtns.push(b);
    sizesWrap.appendChild(b);
  });

  const actWrap = document.createElement('div');
  actWrap.style.cssText = 'display:flex;gap:6px;';
  const btnUndo = document.createElement('button');
  btnUndo.textContent = '↩️ ביטול';
  btnUndo.style.cssText = 'background:#475569;color:#fff;border:none;border-radius:8px;padding:7px 11px;font-size:13px;font-weight:700;cursor:pointer;';
  const btnClear = document.createElement('button');
  btnClear.textContent = '🗑️ נקה דף';
  btnClear.style.cssText = 'background:#b91c1c;color:#fff;border:none;border-radius:8px;padding:7px 11px;font-size:13px;font-weight:700;cursor:pointer;';
  actWrap.appendChild(btnUndo); actWrap.appendChild(btnClear);

  toolRow.appendChild(sizesWrap); toolRow.appendChild(actWrap);
  card.appendChild(head); card.appendChild(drawCv); card.appendChild(palRow); card.appendChild(toolRow);
  modal.appendChild(card); document.body.appendChild(modal);

  let drawing = false, lastX = 0, lastY = 0;
  let hasDrawnOnce = Boolean(savedArt);
  const undoStack = [];

  const pushUndo = () => {
    try {
      undoStack.push(dCtx.getImageData(0, 0, 512, 384));
      if (undoStack.length > 12) undoStack.shift();
    } catch (_) {}
  };

  const getPt = (e) => {
    const rect = drawCv.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) / rect.width) * 512,
      ((e.clientY - rect.top) / rect.height) * 384
    ];
  };

  drawCv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    pushUndo();
    drawing = true;
    [lastX, lastY] = getPt(e);
    dCtx.fillStyle = curColor;
    dCtx.beginPath(); dCtx.arc(lastX, lastY, curSize / 2, 0, Math.PI * 2); dCtx.fill();
  });
  drawCv.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    e.preventDefault(); e.stopPropagation();
    const [x, y] = getPt(e);
    dCtx.strokeStyle = curColor;
    dCtx.lineWidth = curSize;
    dCtx.lineCap = 'round'; dCtx.lineJoin = 'round';
    dCtx.beginPath(); dCtx.moveTo(lastX, lastY); dCtx.lineTo(x, y); dCtx.stroke();
    lastX = x; lastY = y;
  });
  const endDraw = () => { drawing = false; };
  drawCv.addEventListener('pointerup', endDraw);
  drawCv.addEventListener('pointercancel', endDraw);

  btnUndo.addEventListener('click', (e) => {
    e.stopPropagation();
    if (undoStack.length > 0) dCtx.putImageData(undoStack.pop(), 0, 0);
  });
  btnClear.addEventListener('click', (e) => {
    e.stopPropagation();
    pushUndo();
    dCtx.fillStyle = '#faf5eb'; dCtx.fillRect(0, 0, 512, 384);
  });

  const openPaint = () => {
    state.inComputer = true;
    undoStack.length = 0;
    if (!hasDrawnOnce) {
      dCtx.fillStyle = '#faf5eb'; dCtx.fillRect(0, 0, 512, 384);
      hasDrawnOnce = true;
    } else {
      dCtx.drawImage(artCv, 0, 0);
    }
    modal.classList.remove('hidden');
  };

  const saveAndClose = () => {
    artCtx.drawImage(drawCv, 0, 0);
    artTex.needsUpdate = true;
    try { localStorage.setItem('hs_floor3_art', artCv.toDataURL('image/png')); } catch (_) {}
    modal.classList.add('hidden');
    state.inComputer = false;
    playSimpleTone(660, 880, 0.12, 0.06);
    showToast('🎨 היצירה שלך תלויה עכשיו על כן הציור!');
  };

  btnDone.addEventListener('click', (e) => { e.stopPropagation(); saveAndClose(); });
  registerInteractable(canvasBoard, '🎨 צייר על הקנבס', openPaint, 4.5);
}

// ==========================================
// 3. פינת הפסנתר הפנורמית (פסנתר 3D + מקלדת מגע + 2 מנגינות אווירה)
// ==========================================

function buildPianoCorner(Y, oak, darkWood, matteBlack, brassMat) {
  const px = 0.45, pz = 4.78;
  const pGrp = new THREE.Group();
  pGrp.position.set(px, Y, pz);
  state.scene.add(pGrp);

  // גוף פסנתר חשמלי מודרני (אלון + שחור מט) פונה צפונה (-Z) כך שיושבים עם הפנים לנוף הדרומי!
  makeRoundedBox(1.38, 0.16, 0.42, 0.02, darkWood, 0, 0.74, 0, { parent: pGrp });
  makeBox(1.38, 0.06, 0.22, matteBlack, 0, 0.84, 0.10, false, false);
  // 2 רגליים צדדיות + קורת פדלים + 3 פדלי פליז
  for (const sx of [-0.62, 0.62]) {
    makeBox(0.05, 0.70, 0.36, darkWood, px + sx, Y + 0.35, pz);
  }
  makeBox(1.24, 0.06, 0.08, matteBlack, px, Y + 0.07, pz + 0.08);
  for (const fx of [-0.10, 0, 0.10]) {
    makeBox(0.025, 0.02, 0.08, brassMat, px + fx, Y + 0.07, pz + 0.02, false, false);
  }

  // קלידים לבנים ושחורים תלת-ממדיים
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const keyBed = new THREE.Group();
  keyBed.position.set(0, 0.815, -0.07);
  pGrp.add(keyBed);
  for (let i = 0; i < 21; i++) {
    const wk = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.022, 0.18), whiteMat);
    wk.position.set(-0.58 + i * 0.058, 0, 0);
    keyBed.add(wk);
    const mod = i % 7;
    if (mod !== 2 && mod !== 6 && i < 20) {
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.11), matteBlack);
      bk.position.set(-0.551 + i * 0.058, 0.014, 0.032);
      keyBed.add(bk);
    }
  }

  // מעמד תווים עם דף תווים פתוח
  const rest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.015), darkWood);
  rest.position.set(0, 0.98, 0.14); rest.rotation.x = 0.24; pGrp.add(rest);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), new THREE.MeshStandardMaterial({ map: createSheetMusicTex(), roughness: 0.8 }));
  sheet.position.set(0, 0.98, 0.13); sheet.rotation.y = Math.PI; sheet.rotation.x = -0.24; pGrp.add(sheet);

  // נורת חיווי קטנה
  const pLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pLed = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), pLedMat);
  pLed.position.set(0.58, 0.86, 0.0); pGrp.add(pLed);

  addCollider(px, Y + 0.46, pz, 1.44, 0.92, 0.48);

  // ספסל פסנתר מרופד מול הקלידים
  const benchSeat = makeRoundedBox(0.76, 0.08, 0.34, 0.03, matteBlack, px, Y + 0.48, pz - 0.62, { col: true });
  for (const [lx, lz] of [[-0.32, -0.12], [0.32, -0.12], [-0.32, 0.12], [0.32, 0.12]]) {
    makeBox(0.04, 0.45, 0.04, darkWood, px + lx, Y + 0.225, pz - 0.62 + lz);
  }
  registerInteractable(benchSeat, '🎹 שב ליד הפסנתר', () => {
    sitPlayer({ seatPos: new THREE.Vector3(px, Y + 1.18, pz - 0.62), yaw: Math.PI, pitch: 0.04, toast: '🎹 מבט ישר אל המפרץ והאופק' });
  }, 4.2);

  // --- ממשק מקלדת המגע + 2 מנגינות אווירה ---
  const pianoAudio = createPianoAudio();

  const modal = document.createElement('div');
  modal.id = 'piano-modal';
  modal.className = 'hidden';
  modal.style.cssText = 'position:fixed;inset:0;z-index:68;background:rgba(10,14,24,0.72);backdrop-filter:blur(4px);display:flex;align-items:flex-end;justify-content:center;padding:14px 10px max(18px,env(safe-area-inset-bottom)) 10px;touch-action:none;';

  const box = document.createElement('div');
  box.style.cssText = 'width:min(540px,98vw);background:#0f172a;border:1.5px solid rgba(125,211,252,0.4);border-radius:18px;padding:12px;color:#fff;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 50px rgba(0,0,0,0.7);';

  const topBar = document.createElement('div');
  topBar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;';
  topBar.innerHTML = '<div style="font-size:15px;font-weight:800">🎹 פסנתר קומה 3</div>';

  const songBtnsWrap = document.createElement('div');
  songBtnsWrap.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
  const makeSongBtn = (txt, bg) => {
    const b = document.createElement('button');
    b.textContent = txt;
    b.style.cssText = `background:${bg};color:#fff;border:none;border-radius:9px;padding:7px 10px;font-size:12.5px;font-weight:700;cursor:pointer;`;
    return b;
  };
  const bSong1 = makeSongBtn('🌙 ליל כוכבים', '#1e3a8a');
  const bSong2 = makeSongBtn('🌅 שקיעה', '#9a3412');
  const bStop = makeSongBtn('⏹️ עצור', '#475569');
  const bClose = makeSongBtn('✖', '#dc2626');
  songBtnsWrap.appendChild(bSong1); songBtnsWrap.appendChild(bSong2); songBtnsWrap.appendChild(bStop); songBtnsWrap.appendChild(bClose);
  topBar.appendChild(songBtnsWrap);

  // מקלדת: 8 קלידים לבנים (C4..C5) + 5 שחורים
  const keysWrap = document.createElement('div');
  keysWrap.style.cssText = 'position:relative;width:100%;height:152px;display:flex;gap:3px;direction:ltr;user-select:none;touch-action:none;';

  const WHITE_KEYS = [
    { name: 'C', f: 261.63 }, { name: 'D', f: 293.66 }, { name: 'E', f: 329.63 }, { name: 'F', f: 349.23 },
    { name: 'G', f: 392.00 }, { name: 'A', f: 440.00 }, { name: 'B', f: 493.88 }, { name: 'C5', f: 523.25 }
  ];
  WHITE_KEYS.forEach((k) => {
    const btn = document.createElement('button');
    btn.textContent = k.name;
    btn.style.cssText = 'flex:1;height:100%;background:linear-gradient(180deg,#ffffff,#e2e8f0);color:#334155;border:1px solid #94a3b8;border-radius:0 0 10px 10px;font-size:12px;font-weight:800;display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;touch-action:none;';
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      pianoAudio.playKey(k.f);
      btn.style.background = '#bae6fd';
    });
    const rel = () => { btn.style.background = 'linear-gradient(180deg,#ffffff,#e2e8f0)'; };
    btn.addEventListener('pointerup', rel); btn.addEventListener('pointerleave', rel); btn.addEventListener('pointercancel', rel);
    keysWrap.appendChild(btn);
  });

  const BLACK_KEYS = [
    { leftPct: 9.2, f: 277.18 }, { leftPct: 21.8, f: 311.13 },
    { leftPct: 46.8, f: 369.99 }, { leftPct: 59.4, f: 415.30 }, { leftPct: 71.9, f: 466.16 }
  ];
  BLACK_KEYS.forEach((k) => {
    const btn = document.createElement('button');
    btn.style.cssText = `position:absolute;top:0;left:${k.leftPct}%;width:7.2%;height:60%;background:linear-gradient(180deg,#1e293b,#020617);border:1px solid #475569;border-radius:0 0 8px 8px;z-index:2;touch-action:none;`;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      pianoAudio.playKey(k.f);
      btn.style.background = '#0284c7';
    });
    const rel = () => { btn.style.background = 'linear-gradient(180deg,#1e293b,#020617)'; };
    btn.addEventListener('pointerup', rel); btn.addEventListener('pointerleave', rel); btn.addEventListener('pointercancel', rel);
    keysWrap.appendChild(btn);
  });

  box.appendChild(topBar); box.appendChild(keysWrap);
  modal.appendChild(box); document.body.appendChild(modal);

  bSong1.addEventListener('click', (e) => { e.stopPropagation(); pianoAudio.playSong(0); showToast('🌙 מנגן: ליל כוכבים'); });
  bSong2.addEventListener('click', (e) => { e.stopPropagation(); pianoAudio.playSong(1); showToast('🌅 מנגן: שקיעה על המפרץ'); });
  bStop.addEventListener('click', (e) => { e.stopPropagation(); pianoAudio.stopSong(); showToast('🔇 מנגינת הרקע נעצרה'); });

  const closePiano = () => { modal.classList.add('hidden'); state.inComputer = false; };
  bClose.addEventListener('click', (e) => { e.stopPropagation(); closePiano(); });
  modal.addEventListener('click', (e) => { if (e.target === modal) closePiano(); });

  registerInteractable(pGrp, '🎹 נגן בפסנתר', () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל לפסנתר החשמלי'); return; }
    state.inComputer = true;
    modal.classList.remove('hidden');
  }, 4.5);

  addUpdater(() => {
    if (!state.powerOn && pianoAudio.getSongIdx() >= 0) pianoAudio.stopSong();
    pianoAudio.updateVolume();
    pLedMat.color.setHex(state.powerOn ? (pianoAudio.getSongIdx() >= 0 ? 0x4ade80 : 0x38bdf8) : 0x334155);
  });
}

export function buildFloor3Studio() {
  const { oak, darkWood, matteBlack } = getMats();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a84f, metalness: 0.82, roughness: 0.25 });
  const Y = 7.0;

  buildPaintingStudio(Y, oak, darkWood, matteBlack);
  buildPianoCorner(Y, oak, darkWood, matteBlack, brassMat);
}
