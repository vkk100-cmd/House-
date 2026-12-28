import {
  THREE, state, createTex, addCollider, registerInteractable,
  registerPickable, addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildPottedPlant, toggleRoomLight
} from './base.js';

// ==========================================
// סאונד קל לאינטראקציות מרתף / גג / חצר
// ==========================================
let syAudioCtx = null;
function playSimpleTone(f1, f2, dur, vol = 0.08, type = 'triangle', delay = 0) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!syAudioCtx) syAudioCtx = new AC();
    if (syAudioCtx.state === 'suspended') syAudioCtx.resume();
    const now = syAudioCtx.currentTime + delay;
    const osc = syAudioCtx.createOscillator();
    const g = syAudioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(g); g.connect(syAudioCtx.destination);
    osc.start(now); osc.stop(now + dur + 0.03);
  } catch (_) {}
}

function createDartboardTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 256, 256);
  const cx = 128, cy = 128;
  for (let i = 0; i < 20; i++) {
    const a1 = (i * Math.PI * 2) / 20;
    const a2 = ((i + 1) * Math.PI * 2) / 20;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 114, a1, a2); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#111827' : '#f5f0e6'; ctx.fill();
    // טבעת דאבל חיצונית
    ctx.beginPath(); ctx.arc(cx, cy, 108, a1, a2); ctx.arc(cx, cy, 96, a2, a1, true); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#16a34a'; ctx.fill();
    // טבעת טריפל פנימית
    ctx.beginPath(); ctx.arc(cx, cy, 66, a1, a2); ctx.arc(cx, cy, 56, a2, a1, true); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#16a34a'; ctx.fill();
  }
  ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTree(x, z, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.scale.setScalar(scale);
  state.scene.add(grp);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.30, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 })
  );
  trunk.position.y = 1.2; trunk.castShadow = true; grp.add(trunk);

  const foliage1 = new THREE.MeshStandardMaterial({ color: 0x2d6a31, roughness: 0.9 });
  const foliage2 = new THREE.MeshStandardMaterial({ color: 0x3b8240, roughness: 0.88 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), foliage1);
  c1.position.set(0, 3.1, 0); c1.castShadow = true; grp.add(c1);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), foliage2);
  c2.position.set(0.65, 2.75, 0.45); grp.add(c2);
  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), foliage2);
  c3.position.set(-0.6, 2.65, -0.35); grp.add(c3);
  addCollider(x, 1.2, z, 0.6 * scale, 2.4 * scale, 0.6 * scale);
}

export function buildSpecialAndYard() {
  const { oak, darkWood, concrete, tile, metal, matteBlack, chrome, glass } = getMats();
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 });

  // ==========================================
  // 1. מרתף (B, y = -3.5): ארון חשמל, כביסה, סדנה + כספת למפתח הזהב + קליעה למטרה
  // ==========================================
  // ארון חשמל ראשי
  const breaker = makeRoundedBox(0.60, 0.82, 0.14, 0.015, metal, -1.8, -1.95, -5.85);
  const brLed = makeBox(0.12, 0.12, 0.04, new THREE.MeshBasicMaterial({ color: 0x22c55e }), -1.8, -1.72, -5.77);
  for (let i = 0; i < 4; i++) {
    makeBox(0.06, 0.09, 0.03, matteBlack, -1.98 + i * 0.12, -2.02, -5.77, false, false);
  }
  registerInteractable(breaker, () => (state.powerOn ? '⚡ הורד פקק חשמל ראשי' : '⚡ הרם פקק חשמל ראשי'), () => {
    state.powerOn = !state.powerOn;
    brLed.material.color.setHex(state.powerOn ? 0x22c55e : 0xef4444);
    Object.keys(state.lights.rooms).forEach(k => toggleRoomLight(k, state.lights.rooms[k].on));
    playSimpleTone(state.powerOn ? 320 : 180, state.powerOn ? 580 : 90, 0.18, 0.1, 'square');
    showToast(state.powerOn ? '⚡ החשמל חזר בכל הבית!' : '🔌 הפקק קפץ! הבית והמעלית כבו.');
  });

  // פינת כביסה (מכונת כביסה עם תוף מסתובב + מייבש + סל כביסה)
  const washGrp = new THREE.Group();
  washGrp.position.set(1.2, -3.5, -5.42);
  state.scene.add(washGrp);
  const wmBody = makeRoundedBox(0.68, 0.86, 0.64, 0.02, ceramic, 0, 0.43, 0, { parent: washGrp });
  addCollider(1.2, -3.07, -5.42, 0.68, 0.86, 0.64);
  const wmDoorRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 10, 20), chrome);
  wmDoorRing.position.set(0, 0.42, 0.325); washGrp.add(wmDoorRing);
  const wmDrum = new THREE.Group();
  wmDrum.position.set(0, 0.42, 0.305); washGrp.add(wmDrum);
  const wmBack = new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  wmDrum.add(wmBack);
  [0xef4444, 0x38bdf8, 0xfacc15, 0xf8fafc].forEach((col, i) => {
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }));
    const a = (i * Math.PI) / 2;
    cloth.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.01);
    wmDrum.add(cloth);
  });
  const wmGlass = new THREE.Mesh(new THREE.CircleGeometry(0.20, 18), glass);
  wmGlass.position.set(0, 0.42, 0.335); washGrp.add(wmGlass);
  const wmLed = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), new THREE.MeshBasicMaterial({ color: 0x475569 }));
  wmLed.position.set(0.24, 0.78, 0.325); washGrp.add(wmLed);

  let washOn = false;
  registerInteractable(wmBody, () => (washOn ? '🧺 עצור מכונת כביסה' : '🧺 הפעל כביסה'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למכונת הכביסה'); return; }
    washOn = !washOn;
    wmLed.material.color.setHex(washOn ? 0x22c55e : 0x475569);
    playSimpleTone(washOn ? 440 : 280, washOn ? 660 : 180, 0.15, 0.07);
    showToast(washOn ? '🧺 תוכנית סחיטה הופעלה! הבגדים מסתובבים' : '🧺 הכביסה נעצרה');
  }, 4.2);

  addUpdater((dt, t) => {
    if (washOn && state.powerOn) {
      wmDrum.rotation.z -= dt * 9.5;
      washGrp.position.x = 1.2 + Math.sin(t * 45) * 0.004;
    } else {
      washGrp.position.x = 1.2;
    }
  });

  // סל כביסה ליד המכונה
  makeLathe([[0, 0], [0.16, 0], [0.22, 0.44], [0.20, 0.44], [0.15, 0.02], [0, 0.02]], oak, 2.02, -3.5, -5.42, { segments: 14 });

  // שולחן עבודה + כספת עתיקה שנפתחת עם מפתח הזהב מהמשרד!
  makeRoundedBox(1.85, 0.06, 0.78, 0.015, darkWood, 4.35, -2.62, -5.45, { col: true });
  for (const [lx, lz] of [[-0.84, -0.32], [0.84, -0.32], [-0.84, 0.32], [0.84, 0.32]]) {
    makeBox(0.06, 0.86, 0.06, metal, 4.35 + lx, -3.07, -5.45 + lz);
  }
  // לוח כלים מאחורי השולחן
  makeBox(1.7, 0.72, 0.03, matteBlack, 4.35, -2.10, -5.85, false, false);
  // פטיש ומברג תלויים
  makeBox(0.03, 0.24, 0.03, oak, 3.85, -2.08, -5.81, false, false);
  makeBox(0.14, 0.045, 0.04, metal, 3.85, -1.96, -5.81, false, false);

  // הכספת הנעולה על שולחן העבודה!
  const safeGrp = new THREE.Group();
  safeGrp.position.set(4.55, -2.59, -5.42);
  state.scene.add(safeGrp);
  const safeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.32 });
  // קופסה חלולה כדי שיראו את האוצר בפנים כשהדלת נפתחת
  const sW = 0.56, sH = 0.44, sD = 0.46, st = 0.04;
  const addSafePart = (pw, ph, pd, px, py, pz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), safeMat);
    m.position.set(px, py, pz); m.castShadow = true; safeGrp.add(m);
  };
  addSafePart(sW, sH, st, 0, sH / 2, -sD / 2 + st / 2);
  addSafePart(sW, st, sD, 0, st / 2, 0);
  addSafePart(sW, st, sD, 0, sH - st / 2, 0);
  addSafePart(st, sH, sD, -sW / 2 + st / 2, sH / 2, 0);
  addSafePart(st, sH, sD, sW / 2 - st / 2, sH / 2, 0);

  const safeDoorPivot = new THREE.Group();
  safeDoorPivot.position.set(-sW / 2 + 0.02, sH / 2, sD / 2);
  safeGrp.add(safeDoorPivot);
  const safeDoor = makeRoundedBox(sW - 0.04, sH - 0.04, 0.04, 0.01, safeMat, (sW - 0.04) / 2, 0, 0, { parent: safeDoorPivot });
  const safeLock = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 14), goldMat);
  safeLock.rotation.x = Math.PI / 2; safeLock.position.set(sW * 0.65, 0, 0.028); safeDoorPivot.add(safeLock);
  const safeHandle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.01, 6, 14), chrome);
  safeHandle.position.set(sW * 0.35, 0, 0.032); safeDoorPivot.add(safeHandle);

  // האוצר שבתוך הכספת: כתר יהלומים מלכותי להרמה!
  const crownGrp = new THREE.Group();
  const cBand = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.06, 16, 1, true), goldMat);
  cBand.position.y = 0.03; crownGrp.add(cBand);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 5), goldMat);
    spike.position.set(Math.cos(a) * 0.088, 0.085, Math.sin(a) * 0.088); crownGrp.add(spike);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x38bdf8 : 0xf43f5e, emissive: i % 2 ? 0x0284c7 : 0xbe123c, emissiveIntensity: 0.6 }));
    gem.position.set(Math.cos(a) * 0.098, 0.035, Math.sin(a) * 0.098); crownGrp.add(gem);
  }
  crownGrp.position.set(4.55, -2.54, -5.42);
  state.scene.add(crownGrp);
  registerPickable(crownGrp, '👑 כתר המלך הסודי', {
    radius: 0.1,
    useLabel: '👑 הנף את הכתר',
    onUse: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playSimpleTone(f, f, 0.25, 0.08, 'triangle', i * 0.08));
      showToast('👑 כולם להשתחוות! מלך הבית נכנס לחדר!');
    }
  });

  let safeUnlocked = false, safeAng = 0;
  let safeQuipIdx = 0;
  const safeLockedQuips = [
    '🔒 הכספת נעולה הרמטית! יש כאן חור מנעול מוזהב...',
    '🔒 בלי המפתח הנכון היא לא תזוז מילימטר',
    '🔒 המנעול הזהוב נראה יוקרתי מדי למפתחות הרגילים'
  ];

  registerInteractable(
    safeDoor,
    () => {
      if (safeUnlocked) return '🔓 כספת פתוחה';
      const hasGoldKey = state.heldItem?.name === 'מפתח זהב' || state.heldItem?.tag === 'gold_key';
      return hasGoldKey ? '🔑 פתח כספת עם מפתח הזהב!' : '🔒 כספת נעולה';
    },
    () => {
      if (safeUnlocked) return;
      const hasGoldKey = state.heldItem?.name === 'מפתח זהב' || state.heldItem?.tag === 'gold_key';
      if (hasGoldKey) {
        safeUnlocked = true;
        [440, 554.37, 659.25, 880].forEach((f, i) => playSimpleTone(f, f, 0.22, 0.09, 'triangle', i * 0.08));
        showToast('🔓 קליק! מפתח הזהב פתח את הכספת — מצאת את כתר המלך! 👑');
      } else {
        playSimpleTone(160, 120, 0.12, 0.08, 'sawtooth');
        showToast(safeLockedQuips[safeQuipIdx % safeLockedQuips.length]);
        safeQuipIdx++;
      }
    },
    4.2
  );
  addUpdater((dt) => {
    safeAng += ((safeUnlocked ? -Math.PI * 0.62 : 0) - safeAng) * Math.min(1, dt * 6);
    safeDoorPivot.rotation.y = safeAng;
  });

  // לוח קליעה למטרה (Darts) אינטראקטיבי על הקיר הדרומי של המרתף
  const dartBoard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.04, 24),
    new THREE.MeshStandardMaterial({ map: createDartboardTex(), roughness: 0.7 })
  );
  dartBoard.rotation.x = Math.PI / 2;
  dartBoard.position.set(2.4, -1.78, 5.84);
  state.scene.add(dartBoard);

  const dartPin = new THREE.Group();
  const dShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 6), chrome);
  dShaft.rotation.x = Math.PI / 2; dartPin.add(dShaft);
  const dTail = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.04, 4), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
  dTail.rotation.x = Math.PI / 2; dTail.position.z = -0.05; dartPin.add(dTail);
  dartPin.visible = false;
  state.scene.add(dartPin);

  let dartBest = 0;
  registerInteractable(dartBoard, '🎯 זרוק חץ למטרה', () => {
    const r = Math.random() * 0.26;
    const ang = Math.random() * Math.PI * 2;
    dartPin.position.set(2.4 + Math.cos(ang) * r, -1.78 + Math.sin(ang) * r, 5.76);
    dartPin.visible = true;
    const pts = r < 0.04 ? 50 : (r < 0.12 ? 25 : Math.max(5, Math.round((1 - r / 0.28) * 20)));
    if (pts > dartBest) dartBest = pts;
    playSimpleTone(pts === 50 ? 880 : 320, pts === 50 ? 1100 : 180, 0.12, 0.09);
    showToast(pts === 50 ? `🎯 בול פגיעה!! 50 נקודות! (שיא: ${dartBest})` : `🎯 פגעת ב-${pts} נקודות! (שיא: ${dartBest})`);
  }, 5.5);

  // ===== חדר הדיסקו הסודי (מאחורי הספרייה במרתף) =====
  const neonWall = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.7 });
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -3.62, 0, true);
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -0.12, 0, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, -2.6, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, 2.6, true);
  makeBox(0.24, 3.5, 5.2, neonWall, 11.2, -1.75, 0, true);

  // רחבת ריקודים זוהרת מתחלפת צבעים (ללא PointLight!)
  const danceTiles = [];
  const neonColors = [0xec4899, 0x38bdf8, 0xa855f7, 0x22c55e, 0xfacc15];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const mat = new THREE.MeshBasicMaterial({ color: neonColors[(r + c) % neonColors.length] });
      const tileM = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.02, 0.66), mat);
      tileM.position.set(7.85 + c * 0.70, -3.49, -1.05 + r * 0.70);
      state.scene.add(tileM);
      danceTiles.push({ mat, idx: r * 4 + c });
    }
  }
  addUpdater((dt, t) => {
    if (!state.powerOn) return;
    const step = Math.floor(t * 2.4);
    danceTiles.forEach(dtl => {
      dtl.mat.color.setHex(neonColors[(dtl.idx + step) % neonColors.length]);
    });
  });

  // ספת VIP סגולה בחדר הסודי
  const vipMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.75 });
  const vipSeat = makeRoundedBox(1.85, 0.38, 0.76, 0.06, vipMat, 9.1, -3.31, -2.02, { col: true });
  makeRoundedBox(1.85, 0.48, 0.18, 0.06, vipMat, 9.1, -2.96, -2.32);
  registerInteractable(vipSeat, '🪩 שב בספת ה-VIP', () => {
    sitPlayer({ seatPos: new THREE.Vector3(9.1, -2.42, -1.92), yaw: Math.PI, pitch: 0.05, toast: '🪩 אזור ה-VIP הסודי של הבית!' });
  }, 4.2);

  // הספרייה הסודית עם הספר האדום (נשמרה מלא!)
  const bookPivot = new THREE.Group();
  bookPivot.position.set(6.85, -3.5, -1.0);
  state.scene.add(bookPivot);
  const bFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.45, 2.0), darkWood);
  bFrame.position.set(0, 1.225, 1.0); bookPivot.add(bFrame);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      if (row === 1 && i === 4) continue;
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.25, 0.14),
        new THREE.MeshStandardMaterial({ color: [0x1d4ed8, 0x047857, 0x7c3aed, 0xb45309, 0x334155][((i + row) % 5)] })
      );
      b.position.set(-0.08, 0.95 + row * 0.48, 0.32 + i * 0.26); bookPivot.add(b);
    }
  }
  const redBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.28, 0.15),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.7 })
  );
  redBook.position.set(-0.11, 1.43, 1.36);
  bookPivot.add(redBook);

  const secretCol = addCollider(6.85, -2.25, 0, 0.45, 2.5, 2.0);
  let secretOpen = false, secretAng = 0;
  registerInteractable(redBook, () => (secretOpen ? '📕 סגור ספרייה סודית' : '📕 משוך ספר אדום'), () => {
    secretOpen = !secretOpen;
    secretCol.active = !secretOpen;
    playSimpleTone(secretOpen ? 220 : 380, secretOpen ? 440 : 180, 0.35, 0.08, 'triangle');
    showToast(secretOpen ? '✨ חשפת את חדר הדיסקו הסודי!' : '📕 הספרייה נסגרה');
  });
  addUpdater((dt) => {
    secretAng += ((secretOpen ? -Math.PI * 0.48 : 0) - secretAng) * Math.min(1, dt * 5);
    bookPivot.rotation.y = secretAng;
  });

  const disco = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.38, 1),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, metalness: 0.9, roughness: 0.1, emissive: 0xec4899, emissiveIntensity: 0.75 })
  );
  disco.position.set(9.1, -0.75, 0);
  state.scene.add(disco);
  state.refs.disco = disco;

  const trophy = makeLathe([[0, 0], [0.09, 0], [0.05, 0.06], [0.04, 0.14], [0.14, 0.28], [0.15, 0.36], [0.13, 0.36], [0.08, 0.22], [0, 0.18]], goldMat, 10.35, -2.60, 0, { segments: 16 });
  makeRoundedBox(0.6, 0.9, 0.6, 0.02, darkWood, 10.35, -3.05, 0, { col: true });
  registerPickable(trophy, '🏆 גביע הזהב הסודי', { radius: 0.16 });

  // ==========================================
  // 2. קומה 3 (y = 7.0): מרפסת תצפית אסטרונומית + טלסקופ
  // ==========================================
  const scopeGrp = new THREE.Group();
  scopeGrp.position.set(4.5, 7.0, 3.8);
  state.scene.add(scopeGrp);
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 1.38, 8), matteBlack);
    leg.position.set(Math.cos(ang) * 0.25, 0.65, Math.sin(ang) * 0.25);
    leg.rotation.z = Math.cos(ang) * 0.34;
    leg.rotation.x = -Math.sin(ang) * 0.34;
    scopeGrp.add(leg);
  }
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.058, 1.15, 18),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.2 })
  );
  tube.position.set(0, 1.44, 0); tube.rotation.x = Math.PI / 2 - 0.28; scopeGrp.add(tube);
  const scopeRim = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.01, 8, 18), goldMat);
  scopeRim.position.set(0, 1.60, 0.54); scopeRim.rotation.x = -0.28; scopeGrp.add(scopeRim);
  state.refs.telescope = scopeGrp;

  // פינת ישיבה לתצפית כוכבים על המרפסת (צפון-מזרח)
  const obsSofa = makeRoundedBox(2.2, 0.34, 0.84, 0.06, linenMat, 3.8, 7.26, -4.65, { col: true });
  makeRoundedBox(2.2, 0.46, 0.18, 0.06, linenMat, 3.8, 7.58, -5.00);
  makeRoundedBox(1.1, 0.05, 0.62, 0.04, oak, 3.8, 7.42, -3.55, { col: true });
  for (const [lx, lz] of [[-0.45, -0.22], [0.45, -0.22], [-0.45, 0.22], [0.45, 0.22]]) {
    makeBox(0.035, 0.40, 0.035, matteBlack, 3.8 + lx, 7.20, -3.55 + lz);
  }
  // עששית זכוכית מוארת על השולחן
  const lantMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.85 });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12), lantMat);
  lantern.position.set(3.8, 7.53, -3.55); state.scene.add(lantern);

  registerInteractable(obsSofa, '🔭 שב במרפסת התצפית', () => {
    sitPlayer({ seatPos: new THREE.Vector3(3.8, 8.15, -4.55), yaw: Math.PI, pitch: 0.12, toast: '🌌 נוף פנורמי מדהים מקומה 3' });
  }, 4.5);

  // שרשרת נורות אווירה חמות על הקיר הצפוני של המרפסת (ללא PointLight)
  const bulbGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
  for (let i = 0; i < 9; i++) {
    const bx = 0.2 + i * 0.78;
    const by = 9.75 - Math.sin((i / 8) * Math.PI) * 0.28;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bulbGlowMat);
    b.position.set(bx, by, -5.82); state.scene.add(b);
  }

  buildPottedPlant(6.1, 7.0, -4.8, 1.15);
  buildPottedPlant(1.2, 7.0, -4.8, 1.05);

  // ==========================================
  // 3. גג (y = 10.5): ג׳קוזי ספא עם פרגולה + מיטות שיזוף ושייק טרופי
  // ==========================================
  makeRoundedBox(2.96, 0.88, 2.96, 0.04, darkWood, 3.6, 10.94, -1.8, { col: true });
  makeRoundedBox(1.24, 0.34, 0.50, 0.02, oak, 1.98, 10.67, -1.8, { col: true });
  // כריות ראש שחורות על שפת הג׳קוזי
  for (const [px, pz, rot] of [[3.6, -3.14, 0], [3.6, -0.46, 0], [4.94, -1.8, Math.PI / 2]]) {
    const headP = makeRoundedBox(0.46, 0.09, 0.16, 0.04, matteBlack, px, 11.41, pz);
    headP.rotation.y = rot;
  }
  // פרגולת עץ אלון מעל הג׳קוזי
  for (const [px, pz] of [[1.95, -3.45], [5.25, -3.45], [1.95, -0.15], [5.25, -0.15]]) {
    makeBox(0.14, 2.55, 0.14, darkWood, px, 11.77, pz, true);
  }
  for (let i = 0; i < 8; i++) {
    makeBox(3.5, 0.08, 0.12, oak, 3.6, 13.06, -3.35 + i * 0.44);
  }

  const jWater = new THREE.Mesh(
    new THREE.BoxGeometry(2.44, 0.1, 2.44),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, transparent: true, opacity: 0.84 })
  );
  jWater.position.set(3.6, 11.32, -1.8);
  state.scene.add(jWater);

  const bubMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), bubMat);
    b.position.set(3.6 + (Math.random() - 0.5) * 1.95, 11.36, -1.8 + (Math.random() - 0.5) * 1.95);
    state.scene.add(b);
    state.refs.jacuzziBubbles.push(b);
  }
  state.refs.jacuzziOn = true;
  registerInteractable(jWater, () => (state.refs.jacuzziOn ? '♨️ כבה בועות ג׳קוזי' : '♨️ הפעל ג׳קוזי'), () => {
    state.refs.jacuzziOn = !state.refs.jacuzziOn;
  });

  // 2 מיטות שיזוף נוחות לשכיבה + שולחן צד עם שייק טרופי
  for (const lz of [2.1, 3.7]) {
    makeRoundedBox(1.88, 0.24, 0.74, 0.03, oak, 3.6, 10.64, lz, { col: true });
    const pad = makeRoundedBox(1.78, 0.09, 0.66, 0.04, linenMat, 3.6, 10.80, lz);
    makeRoundedBox(0.46, 0.09, 0.64, 0.04, oliveMat, 2.9, 10.94, lz, { rotZ: -0.42 });
    registerInteractable(pad, '☀️ שכב במיטת השיזוף', () => {
      sitPlayer({ seatPos: new THREE.Vector3(3.15, 11.24, lz), yaw: -Math.PI / 2, pitch: 0.45, isBed: true, toast: '☀️ תופס צבע על הגג!' });
    }, 4.5);
  }

  // שולחן קטן בין מיטות השיזוף + כוס שייק טרופי עם קשית
  makeRoundedBox(0.46, 0.04, 0.46, 0.08, oak, 3.6, 10.92, 2.9);
  makeBox(0.06, 0.40, 0.06, matteBlack, 3.6, 10.70, 2.9);
  const drinkGrp = new THREE.Group();
  drinkGrp.position.set(3.6, 10.94, 2.9);
  state.scene.add(drinkGrp);
  const dCup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.034, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.25 }));
  dCup.position.y = 0.07; drinkGrp.add(dCup);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.20, 6), new THREE.MeshStandardMaterial({ color: 0xec4899 }));
  straw.position.set(0.015, 0.13, 0); straw.rotation.z = -0.22; drinkGrp.add(straw);
  registerInteractable(drinkGrp, '🍹 לגום שייק טרופי', () => {
    playSimpleTone(420, 620, 0.16, 0.07);
    showToast('🍹 מנגו-פסיפלורה קר על הגג! החיים הטובים');
  }, 4.2);

  // ==========================================
  // 4. חצר מגודרת (דשא מפוצל נקי מהמרתף), בריכה עם גלגל ים, מנגל חי וטרמפולינה
  // ==========================================
  const grassMat = new THREE.MeshStandardMaterial({ map: createTex('grass', 1, 1), roughness: 0.95 });
  const addGrassRect = (x1, x2, z1, z2) => {
    const w = x2 - x1, d = z2 - z1;
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const geo = new THREE.PlaneGeometry(w, d);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const wx = cx + pos.getX(i);
      const wz = cz - pos.getY(i);
      uv.setXY(i, wx / 3.4, wz / 3.4);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, grassMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, -0.02, cz);
    mesh.receiveShadow = true;
    state.scene.add(mesh);
  };
  addGrassRect(-17, 17, 6.0, 17);
  addGrassRect(-17, 17, -17, -6.0);
  addGrassRect(-17, -7.0, -6.0, 6.0);
  addGrassRect(7.0, 17, -6.0, 6.0);

  const fenceSides = [
    [0, 16, 32, 0.35], [0, -16, 32, 0.35],
    [16, 0, 0.35, 32], [-16, 0, 0.35, 32]
  ];
  for (const [fx, fz, fw, fd] of fenceSides) {
    makeBox(fw, 0.55, fd, concrete, fx, 0.275, fz, true, true);
    makeBox(fw, 1.48, fd * 0.65, darkWood, fx, 1.29, fz, true, true);
  }

  const bushMat = new THREE.MeshStandardMaterial({ color: 0x26592a, roughness: 0.9 });
  for (let p = -14; p <= 14; p += 4) {
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, 16, false, false);
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, -16, false, false);
    makeBox(0.4, 2.1, 0.16, metal, 16, 1.05, p, false, false);
    makeBox(0.4, 2.1, 0.16, metal, -16, 1.05, p, false, false);
    if (Math.abs(p) > 3) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), bushMat);
      b.position.set(p, 0.4, -15.2); state.scene.add(b);
    }
  }
  buildTree(-13.2, -12.8, 1.15);
  buildTree(-13.2, 3.5, 1.0);
  buildTree(13.2, -12.5, 1.1);
  buildTree(-13.5, 14.0, 0.9);

  for (let i = 0; i < 6; i++) {
    makeRoundedBox(2.2, 0.06, 1.15, 0.04, concrete, 2.0, 0.02, 7.1 + i * 1.45);
  }

  // טרמפולינה משודרגת עם רגלי מתכת
  const trampX = -10.5, trampZ = 10.5;
  const tramp = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.12, 24), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
  tramp.position.set(trampX, 0.56, trampZ); state.scene.add(tramp);
  const trampRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.13, 10, 28), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 }));
  trampRing.rotation.x = Math.PI / 2; trampRing.position.set(trampX, 0.59, trampZ); state.scene.add(trampRing);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8), chrome);
    leg.position.set(trampX + Math.cos(a) * 1.82, 0.28, trampZ + Math.sin(a) * 1.82);
    state.scene.add(leg);
  }
  state.refs.trampoline = { x: trampX, z: trampZ, r: 1.95 };

  // בריכת שחייה + סולם + גלגל ים ורוד שצף במים!
  makeBox(8.0, 0.26, 5.2, tile, 1.75, 0.13, -10.85, false);
  const poolW = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.8, roughness: 0.14 })
  );
  poolW.rotation.x = -Math.PI / 2;
  poolW.position.set(1.75, 0.27, -10.85);
  state.scene.add(poolW);
  for (const lx of [4.8, 5.25]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), chrome);
    rail.position.set(lx, 0.6, -8.55); state.scene.add(rail);
  }
  makeBox(0.45, 0.025, 0.06, chrome, 5.025, 0.42, -8.55);

  const floatie = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.14, 12, 24),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 })
  );
  floatie.rotation.x = Math.PI / 2;
  floatie.position.set(0.6, 0.32, -11.1);
  state.scene.add(floatie);
  addUpdater((dt, t) => {
    floatie.position.y = 0.32 + Math.sin(t * 2.2) * 0.03;
    floatie.position.x = 0.6 + Math.sin(t * 0.5) * 0.45;
    floatie.rotation.z = Math.sin(t * 1.4) * 0.12;
  });
  state.refs.pool = { mesh: poolW, minX: -1.8, maxX: 5.3, minZ: -13.0, maxZ: -8.7 };

  // מנגל משודרג עם המבורגרים מבעבעים, עשן ואינטראקציית אכילה!
  const gx = -5.5, gz = -10.5;
  makeRoundedBox(1.18, 0.88, 0.68, 0.02, matteBlack, gx, 0.44, gz, { col: true });
  makeBox(1.18, 0.36, 0.06, matteBlack, gx, 1.06, gz - 0.31);
  const coals = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.07, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.9 })
  );
  coals.position.set(gx, 0.90, gz); state.scene.add(coals);
  // רשת ברזל למנגל
  for (let i = 0; i < 8; i++) {
    makeBox(0.014, 0.012, 0.50, chrome, gx - 0.42 + i * 0.12, 0.945, gz, false, false);
  }
  // 3 המבורגרים על האש
  const burgerMat = new THREE.MeshStandardMaterial({ color: 0x5c2c0e, roughness: 0.85 });
  const burgersGrp = new THREE.Group();
  state.scene.add(burgersGrp);
  [-0.24, 0.02, 0.28].forEach(ox => {
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.082, 0.032, 12), burgerMat);
    patty.position.set(gx + ox, 0.968, gz + 0.04); burgersGrp.add(patty);
  });

  // חלקיקי עשן עולים כשהמנגל דולק
  const bbqSmoke = [];
  const bbqSmokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.32, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bbqSmokeMat);
    s.userData.ignoreRaycast = true;
    state.scene.add(s); bbqSmoke.push(s);
  }

  let grillOn = true;
  registerInteractable(coals, () => (grillOn ? '🥩 כבה מנגל' : '🔥 הדלק מנגל'), () => {
    grillOn = !grillOn;
    coals.material.emissiveIntensity = grillOn ? 0.9 : 0.0;
    bbqSmoke.forEach(s => { s.visible = grillOn; });
    showToast(grillOn ? '🔥 המנגל דולק! ריח של על האש בכל החצר' : '🥩 המנגל כובה');
  });

  registerInteractable(burgersGrp, '🍔 טעם המבורגר מהאש', () => {
    if (!grillOn) { showToast('🥶 ההמבורגר עוד קר — הדלק קודם את המנגל!'); return; }
    playSimpleTone(320, 480, 0.14, 0.08);
    showToast('🍔 מממ... עשוי מדיום-וול על הגחלים! תענוג');
  }, 4.2);

  addUpdater((dt, t) => {
    if (!grillOn) return;
    bbqSmoke.forEach((s, i) => {
      const p = (t * 0.4 + i * 0.2) % 1;
      s.position.set(gx + Math.sin(t * 2 + i * 1.4) * 0.18, 1.05 + p * 0.95, gz + Math.cos(t * 1.5 + i) * 0.12);
      s.scale.setScalar(0.5 + p * 1.2);
    });
  });

  // ספסל גינה נעים מול הבריכה
  const gBench = makeRoundedBox(1.55, 0.08, 0.48, 0.02, oak, -2.8, 0.46, -10.8, { col: true });
  makeRoundedBox(1.55, 0.42, 0.07, 0.02, oak, -2.8, 0.72, -11.02);
  for (const lx of [-0.66, 0.66]) makeBox(0.06, 0.44, 0.42, matteBlack, -2.8 + lx, 0.22, -10.8);
  registerInteractable(gBench, '🪑 שב על ספסל הגינה', () => {
    sitPlayer({ seatPos: new THREE.Vector3(-2.8, 1.18, -10.75), yaw: -Math.PI / 2, pitch: 0, toast: '🌳 נחים בגינה מול הבריכה' });
  }, 4.5);
}
