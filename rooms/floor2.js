import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildDoor, buildDrawer, buildPottedPlant, toggleRoomLight
} from './base.js';

// ==========================================
// סאונד קל ב-Web Audio לאינטראקציות קומה 2
// ==========================================

let f2AudioCtx = null;
function getF2Audio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!f2AudioCtx) f2AudioCtx = new AC();
    if (f2AudioCtx.state === 'suspended') f2AudioCtx.resume();
    return f2AudioCtx;
  } catch (_) {
    return null;
  }
}

function playToiletFlush() {
  const ctx = getF2Audio();
  if (!ctx) return;
  try {
    const dur = 1.7;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const env = p < 0.15 ? p / 0.15 : Math.pow(1 - (p - 0.15) / 0.85, 1.4);
      d[i] = (Math.random() * 2 - 1) * env * 0.25;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(950, ctx.currentTime);
    flt.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + dur);
    flt.Q.value = 1.4;
    src.connect(flt); flt.connect(ctx.destination);
    src.start();
  } catch (_) {}
}

function playBrushSound() {
  const ctx = getF2Audio();
  if (!ctx) return;
  try {
    for (let k = 0; k < 4; k++) {
      const len = Math.floor(ctx.sampleRate * 0.09);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.14;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'highpass'; flt.frequency.value = 2400;
      src.connect(flt); flt.connect(ctx.destination);
      src.start(ctx.currentTime + k * 0.14);
    }
  } catch (_) {}
}

function playAlarmBell() {
  const ctx = getF2Audio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (let i = 0; i < 10; i++) {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i % 2 ? 1560 : 1840, t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.06);
    }
  } catch (_) {}
}

function playGuitarChord(idx) {
  const ctx = getF2Audio();
  if (!ctx) return;
  const chords = [
    [130.81, 164.81, 196.00, 261.63, 329.63], // C
    [196.00, 246.94, 293.66, 392.00, 493.88], // G
    [110.00, 164.81, 220.00, 261.63, 329.63], // Am
    [174.61, 220.00, 261.63, 349.23, 440.00]  // F
  ];
  const notes = chords[idx % chords.length];
  const now = ctx.currentTime;
  notes.forEach((f, i) => {
    try {
      const t = now + i * 0.032;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.35);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 1.4);
    } catch (_) {}
  });
}

function playClick(freq = 900) {
  const ctx = getF2Audio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + 0.04);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.05);
  } catch (_) {}
}

// ==========================================
// טקסטורות פרוצדורליות לקומה 2
// ==========================================

function createPcScreenTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 144;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 144);
  g.addColorStop(0, '#0f172a'); g.addColorStop(0.6, '#1e3a8a'); g.addColorStop(1, '#0284c7');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 144);
  // אייקונים על הדסקטופ
  ['#38bdf8', '#22c55e', '#facc15', '#f472b6'].forEach((c, i) => {
    ctx.fillStyle = c; ctx.fillRect(18, 16 + i * 26, 16, 16);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HouseOS 2.0', 142, 68);
  ctx.fillStyle = '#bae6fd'; ctx.font = '12px sans-serif';
  ctx.fillText('Smart Home • Snake • Notes', 142, 90);
  // שורת משימות תחתונה
  ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(0, 126, 256, 18);
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(8, 130, 10, 10);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRubikTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, 128, 128);
  const cols = ['#ef4444', '#22c55e', '#3b82f6', '#facc15', '#f97316', '#f8fafc'];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = cols[(r * 3 + c * 2) % cols.length];
      ctx.fillRect(6 + c * 40, 6 + r * 40, 34, 34);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChessBoardTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#5c3a21'; ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f3e5d0' : '#6b4423';
      ctx.fillRect(16 + c * 28, 16 + r * 28, 28, 28);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCorkBoardTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#c19a6b'; ctx.fillRect(0, 0, 256, 160);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(90,55,20,0.12)' : 'rgba(255,240,210,0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 160, 3, 3);
  }
  // פתקים צבעוניים נעוצים
  const notes = [[22, 20, 56, 52, '#fef08a'], [96, 18, 64, 48, '#bae6fd'], [178, 28, 54, 56, '#fecdd3'], [54, 88, 62, 48, '#bbf7d0'], [142, 84, 72, 50, '#fef9c3']];
  notes.forEach(([x, y, w, h, col]) => {
    ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(x + w / 2, y + 6, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(30,41,59,0.35)';
    ctx.fillRect(x + 8, y + 18, w - 16, 3);
    ctx.fillRect(x + 8, y + 27, w - 22, 3);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==========================================
// יצרני חפצים מפורטים לקומה 2
// ==========================================

function makeAlarmClockMesh(chromeMat) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.036, 18), bodyMat);
  body.rotation.x = Math.PI / 2; body.position.y = 0.062; g.add(body);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.039, 18), new THREE.MeshStandardMaterial({ color: 0xfbf8f3 }));
  face.rotation.x = Math.PI / 2; face.position.y = 0.062; g.add(face);
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.028, 0.004), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  h1.position.set(0, 0.072, 0.021); g.add(h1);
  const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  h2.position.set(0.01, 0.062, 0.021); g.add(h2);
  for (const sx of [-0.038, 0.038]) {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), chromeMat);
    bell.position.set(sx, 0.112, 0); bell.rotation.z = sx < 0 ? 0.55 : -0.55; g.add(bell);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.022, 6), chromeMat);
    foot.position.set(sx * 0.75, 0.012, 0); foot.rotation.z = sx < 0 ? 0.35 : -0.35; g.add(foot);
  }
  return g;
}

function makeFlashlightMesh(chromeMat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.4, roughness: 0.35 }));
  body.rotation.x = Math.PI / 2; body.position.y = 0.026; g.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.045, 12), chromeMat);
  head.rotation.x = Math.PI / 2; head.position.set(0, 0.026, -0.095); g.add(head);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 12), lensMat);
  lens.position.set(0, 0.026, -0.119); lens.rotation.y = Math.PI; g.add(lens);
  // אלומת אור חצי-שקופה (בלי PointLight!)
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 2.2, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.026, -1.22);
  beam.visible = false;
  beam.userData.ignoreRaycast = true;
  g.add(beam);
  return { mesh: g, lensMat, beam };
}

function makeDumbbellMesh(matteBlack, chromeMat) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 10), chromeMat);
  bar.rotation.z = Math.PI / 2; bar.position.y = 0.062; g.add(bar);
  for (const sx of [-0.095, 0.095]) {
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.032, 14), matteBlack);
    p1.rotation.z = Math.PI / 2; p1.position.set(sx, 0.062, 0); p1.castShadow = true; g.add(p1);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.024, 14), matteBlack);
    p2.rotation.z = Math.PI / 2; p2.position.set(sx * 1.24, 0.062, 0); g.add(p2);
  }
  return g;
}

function makeGoldKeyMesh() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 });
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 14), gold);
  head.rotation.x = Math.PI / 2; head.position.set(0, 0.012, -0.04); g.add(head);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.005, 0.085), gold);
  shaft.position.set(0, 0.012, 0.018); g.add(shaft);
  for (let i = 0; i < 3; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, 0.008), gold);
    t.position.set(0.009, 0.012, 0.032 + i * 0.012); g.add(t);
  }
  return g;
}

function makeAcousticGuitarMesh(oakMat, darkWoodMat, matteBlack, chromeMat) {
  const g = new THREE.Group();
  const spruceMat = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.42 });
  // גוף הגיטרה בצורת 8 מעוגלת
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.095, 20), spruceMat);
  lower.rotation.x = Math.PI / 2; lower.position.set(0, 0.24, 0); lower.castShadow = true; g.add(lower);
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.095, 20), spruceMat);
  upper.rotation.x = Math.PI / 2; upper.position.set(0, 0.45, 0); upper.castShadow = true; g.add(upper);
  const soundHole = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), new THREE.MeshBasicMaterial({ color: 0x1c1917 }));
  soundHole.position.set(0, 0.36, 0.049); g.add(soundHole);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.014), darkWoodMat);
  bridge.position.set(0, 0.21, 0.05); g.add(bridge);
  // צוואר + ראש + מפתחות כיוון
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.52, 0.028), darkWoodMat);
  neck.position.set(0, 0.78, 0.02); g.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.13, 0.024), darkWoodMat);
  head.position.set(0, 1.09, 0.015); head.rotation.x = -0.14; g.add(head);
  for (const sx of [-0.04, 0.04]) {
    for (let k = 0; k < 3; k++) {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 6), chromeMat);
      peg.rotation.z = Math.PI / 2; peg.position.set(sx, 1.05 + k * 0.032, 0.015); g.add(peg);
    }
  }
  // 4 מיתרים עדינים
  for (let s = 0; s < 4; s++) {
    const str = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.84, 0.002), chromeMat);
    str.position.set(-0.015 + s * 0.01, 0.63, 0.052); g.add(str);
  }
  // סטנד מתכת קטן
  for (const sx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.32, 6), matteBlack);
    leg.position.set(sx, 0.15, -0.04); leg.rotation.x = 0.28; g.add(leg);
  }
  return g;
}

export function buildFloor2() {
  const { oak, darkWood, tile, marble, metal, matteBlack, chrome, glass, worldPlaster } = getMats();

  const cabCream = new THREE.MeshStandardMaterial({ color: 0xf0ebe1, roughness: 0.52 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, side: THREE.DoubleSide });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.9 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd4a03e, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });
  const fabricDark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.24 });

  // ==========================================
  // 1. חדר אמבטיה ספא סקנדינבי (דרום-מזרח)
  // ==========================================
  makeBox(3.5, 0.025, 4.1, tile, 5.15, 3.512, 3.85, false, true);
  makeBox(0.2, 3.5, 2.8, worldPlaster, 3.4, 5.25, 4.5, true);
  makeBox(0.2, 1.25, 1.1, worldPlaster, 3.4, 6.37, 2.45, true);
  makeBox(3.6, 3.5, 0.2, worldPlaster, 5.2, 5.25, 1.8, true);
  buildDoor(3.4, 3.5, 1.9, -Math.PI / 2, 'דלת אמבטיה');

  // מפסק אור קומה 2 ליד דלת האמבטיה
  const swF2 = makeBox(0.035, 0.16, 0.1, matteBlack, 3.28, 4.75, 3.25);
  registerInteractable(swF2, '💡 הדלק/כבה אור קומה 2', () => toggleRoomLight('floor2'));

  // שטיחון אמבטיה רך
  makeRoundedBox(0.86, 0.018, 0.52, 0.03, linenMat, 4.92, 3.53, 5.05);

  // מקלחון גשם + מדף שמפו + אדים חמים
  makeBox(1.3, 0.12, 1.3, marble, 6.18, 3.56, 5.18, true);
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 14), chrome);
  drain.position.set(6.22, 3.63, 5.18); state.scene.add(drain);
  makeBox(0.05, 2.15, 1.3, glass, 5.52, 4.68, 5.18, true, false);
  makeBox(0.07, 0.045, 1.32, matteBlack, 5.52, 5.75, 5.18);
  makeBox(0.035, 2.05, 0.035, chrome, 6.72, 4.64, 5.18);
  makeBox(0.52, 0.03, 0.03, chrome, 6.46, 5.65, 5.18);
  const shHead = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.045, 16), chrome);
  shHead.position.set(6.22, 5.6, 5.18); state.scene.add(shHead);

  // מדף שמפו וסבון במקלחון
  makeBox(0.14, 0.025, 0.42, matteBlack, 6.76, 4.55, 5.52, false, false);
  const shampoo = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }));
  shampoo.position.set(6.75, 4.65, 5.44); state.scene.add(shampoo);
  const bodyWash = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.4 }));
  bodyWash.position.set(6.75, 4.64, 5.58); state.scene.add(bodyWash);

  const shStreamGroup = new THREE.Group();
  shStreamGroup.visible = false;
  state.scene.add(shStreamGroup);
  const shCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.17, 1.94, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
  );
  shCore.position.set(6.22, 4.6, 5.18); shCore.userData.ignoreRaycast = true; shStreamGroup.add(shCore);

  const shDrops = [];
  for (let i = 0; i < 10; i++) {
    const drop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
    );
    drop.position.set(6.22 + (Math.random() - 0.5) * 0.22, 3.8 + Math.random() * 1.6, 5.18 + (Math.random() - 0.5) * 0.22);
    drop.userData.ignoreRaycast = true;
    shStreamGroup.add(drop); shDrops.push(drop);
  }
  const shSteam = [];
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const st = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), steamMat);
    st.userData.ignoreRaycast = true;
    shStreamGroup.add(st); shSteam.push(st);
  }

  const shValve = makeRoundedBox(0.09, 0.14, 0.14, 0.015, chrome, 6.72, 4.65, 5.18);
  registerInteractable(shValve, () => (shStreamGroup.visible ? '🚿 סגור מקלחת' : '🚿 פתח מקלחת גשם'), () => {
    shStreamGroup.visible = !shStreamGroup.visible;
    showToast(shStreamGroup.visible ? '🚿 מים חמים ונעימים! אדים ממלאים את המקלחון' : '🚿 המקלחת נסגרה');
  });
  addUpdater((dt, t) => {
    if (!shStreamGroup.visible) return;
    shDrops.forEach(d => {
      d.position.y -= dt * 3.8;
      if (d.position.y < 3.72) d.position.y = 5.52;
    });
    shSteam.forEach((st, i) => {
      const p = (t * 0.35 + i * 0.2) % 1;
      st.position.set(6.18 + Math.sin(t + i * 1.4) * 0.28, 4.1 + p * 1.5, 5.18 + Math.cos(t + i) * 0.25);
      st.scale.setScalar(0.6 + p * 1.1);
    });
  });

  // ארונית כיור סקנדינבית עם כיור שקוע אמיתי + מראה מוארת + מברשת שיניים וסבון
  const vanX = 5.2, vanZ = 2.22;
  makeBox(0.32, 0.80, 0.52, oak, vanX - 0.36, 3.90, vanZ, true);
  makeBox(0.32, 0.80, 0.52, oak, vanX + 0.36, 3.90, vanZ, true);
  makeBox(0.42, 0.64, 0.52, oak, vanX, 3.82, vanZ, true);
  // שיש מפוצל סביב אגן הכיור
  makeBox(0.34, 0.05, 0.56, marble, vanX - 0.36, 4.325, vanZ);
  makeBox(0.34, 0.05, 0.56, marble, vanX + 0.36, 4.325, vanZ);
  makeBox(0.42, 0.05, 0.14, marble, vanX, 4.325, vanZ - 0.21);
  makeBox(0.42, 0.05, 0.12, marble, vanX, 4.325, vanZ + 0.22);
  // אגן כיור שקוע (15 ס״מ עומק)
  const bBasinY = 4.20;
  makeBox(0.42, 0.02, 0.32, ceramic, vanX, bBasinY, vanZ + 0.01, false, true);
  makeBox(0.42, 0.15, 0.02, ceramic, vanX, bBasinY + 0.075, vanZ - 0.14, false, false);
  makeBox(0.42, 0.15, 0.02, ceramic, vanX, bBasinY + 0.075, vanZ + 0.16, false, false);
  makeBox(0.02, 0.15, 0.32, ceramic, vanX - 0.20, bBasinY + 0.075, vanZ + 0.01, false, false);
  makeBox(0.02, 0.15, 0.32, ceramic, vanX + 0.20, bBasinY + 0.075, vanZ + 0.01, false, false);
  const bDrain = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 12), chrome);
  bDrain.position.set(vanX, bBasinY + 0.012, vanZ + 0.01); state.scene.add(bDrain);

  // ברז ברבור קשתי (TubeGeometry) + סילון מים
  const bfGrp = new THREE.Group();
  bfGrp.position.set(vanX, 4.35, vanZ - 0.18);
  state.scene.add(bfGrp);
  makeTube([[0, 0, 0], [0, 0.16, 0.02], [0, 0.21, 0.11], [0, 0.16, 0.17]], 0.011, chrome, { parent: bfGrp, tubularSegments: 14, radialSegments: 7 });
  const bWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.011, 0.28, 8),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78 })
  );
  bWater.position.set(vanX, 4.36, vanZ - 0.01); bWater.visible = false; state.scene.add(bWater);
  registerInteractable(bfGrp, () => (bWater.visible ? '🚰 סגור ברז' : '🚰 פתח ברז'), () => {
    bWater.visible = !bWater.visible;
  });

  // סבון ידיים לחיץ + כוס מברשת שיניים אינטראקטיבית
  const soapDisp = makeLathe([[0, 0], [0.028, 0], [0.032, 0.08], [0.014, 0.11], [0.014, 0.125]], oliveMat, vanX - 0.36, 4.35, vanZ - 0.12, { segments: 12 });
  registerInteractable(soapDisp, '🧼 שטוף ידיים בסבון', () => {
    playBrushSound();
    showToast('🫧 הידיים נקיות ובריח אקליפטוס!');
  }, 4.0);

  const tbGrp = new THREE.Group();
  tbGrp.position.set(vanX + 0.36, 4.35, vanZ - 0.12);
  state.scene.add(tbGrp);
  makeLathe([[0, 0], [0.028, 0], [0.032, 0.085], [0.028, 0.085], [0.025, 0.01], [0, 0.008]], ceramic, 0, 0, 0, { parent: tbGrp, segments: 12 });
  const tbStick = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 6), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
  tbStick.position.set(0.006, 0.08, 0); tbStick.rotation.z = -0.18; tbGrp.add(tbStick);
  const tbHead = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.012), ceramic);
  tbHead.position.set(0.022, 0.15, 0); tbGrp.add(tbHead);
  let brushIdx = 0;
  const brushQuips = ['🪥 צחצוח בוקר מושלם! ריח מנטה רענן', '🪥 רופא השיניים שלך יהיה גאה בך', '🪥 שיניים מבריקות ב-360 מעלות!'];
  registerInteractable(tbGrp, '🪥 צחצח שיניים', () => {
    playBrushSound();
    showToast(brushQuips[brushIdx % brushQuips.length]);
    brushIdx++;
  }, 4.0);

  // מראה עגולה מוארת LED (ניתנת להדלקה/כיבוי)
  const mGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0.72 });
  const mHalo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.47, 28), mGlowMat);
  mHalo.position.set(vanX, 5.18, 1.925); state.scene.add(mHalo);
  const mGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 28),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.9, roughness: 0.08 })
  );
  mGlass.position.set(vanX, 5.18, 1.935); state.scene.add(mGlass);
  let mirrorLedOn = true;
  registerInteractable(mGlass, () => (mirrorLedOn ? '🪞 כבה תאורת מראה' : '🪞 הדלק תאורת מראה'), () => {
    mirrorLedOn = !mirrorLedOn;
    mGlowMat.opacity = mirrorLedOn ? 0.72 : 0.06;
    playClick(1100);
  }, 4.2);

  // מתלה מגבות על הקיר המערבי של האמבטיה
  makeBox(0.04, 0.03, 0.56, matteBlack, 3.54, 4.65, 3.85);
  makeRoundedBox(0.05, 0.54, 0.36, 0.015, oliveMat, 3.57, 4.40, 3.85);

  // אסלה מפורטת עם סאונד הורדת מים ומתקן נייר טואלט
  const toilet = new THREE.Group();
  toilet.position.set(4.25, 3.5, 5.38);
  state.scene.add(toilet);
  makeLathe([[0, 0], [0.15, 0], [0.17, 0.22], [0.22, 0.38], [0.21, 0.42], [0.16, 0.41], [0.13, 0.22], [0, 0.18]], ceramic, 0, 0, 0, { parent: toilet, segments: 18 });
  const tWater = new THREE.Mesh(new THREE.CircleGeometry(0.135, 14), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }));
  tWater.rotation.x = -Math.PI / 2; tWater.position.y = 0.26; toilet.add(tWater);
  const tSeat = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.032, 8, 18), ceramic);
  tSeat.rotation.x = Math.PI / 2; tSeat.position.y = 0.43; toilet.add(tSeat);
  makeRoundedBox(0.42, 0.46, 0.20, 0.025, ceramic, 0, 0.62, 0.22, { parent: toilet });
  const tBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 12), chrome);
  tBtn.position.set(0, 0.86, 0.22); toilet.add(tBtn);
  // גליל נייר טואלט ליד האסלה
  const tpRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.10, 14), ceramic);
  tpRoll.rotation.z = Math.PI / 2; tpRoll.position.set(3.62, 4.18, 5.25); state.scene.add(tpRoll);

  let flushAnim = 0;
  registerInteractable(toilet, '🚽 הורד מים באסלה', () => {
    flushAnim = 1.5;
    playToiletFlush();
    showToast('🌊 פשששש... מים ירדו באסלה');
  });
  addUpdater((dt) => {
    if (flushAnim > 0) {
      flushAnim = Math.max(0, flushAnim - dt);
      tWater.rotation.z += dt * 12;
      tWater.scale.setScalar(0.85 + Math.sin(flushAnim * 12) * 0.12);
    }
  });

  // ==========================================
  // 2. חדר שינה סקנדינבי חם (צפון-מזרח)
  // ==========================================
  // שטיח רך מתחת למיטה
  const bedRug = makeBox(3.4, 0.016, 2.9, linenMat, 5.05, 3.508, -4.15, false, true);
  bedRug.castShadow = false;

  const bed = new THREE.Group();
  bed.position.set(5.05, 3.5, -4.32);
  state.scene.add(bed);
  // רגלי אלון + שלד מעוגל + ראש מיטה מרופד
  for (const [lx, lz] of [[-0.98, -1.04], [0.98, -1.04], [-0.98, 1.04], [0.98, 1.04]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.18, 8), oak);
    leg.position.set(lx, 0.09, lz); bed.add(leg);
  }
  makeRoundedBox(2.18, 0.26, 2.28, 0.04, oak, 0, 0.27, 0, { parent: bed });
  makeRoundedBox(2.22, 0.98, 0.14, 0.06, linenMat, 0, 0.72, -1.12, { parent: bed });
  const mattress = makeRoundedBox(2.02, 0.22, 2.12, 0.05, ceramic, 0, 0.48, 0, { parent: bed });
  const blanket = makeRoundedBox(2.08, 0.24, 1.44, 0.06, oliveMat, 0, 0.50, 0.34, { parent: bed });
  // קיפול שמיכה בהיר בחזית
  makeRoundedBox(2.06, 0.08, 0.26, 0.03, linenMat, 0, 0.61, -0.32, { parent: bed });
  for (const px of [-0.50, 0.50]) {
    makeRoundedBox(0.68, 0.15, 0.42, 0.06, ceramic, px, 0.64, -0.78, { parent: bed });
    makeRoundedBox(0.42, 0.16, 0.24, 0.05, px < 0 ? mustardMat : oliveMat, px, 0.67, -0.52, { parent: bed, rotX: -0.25 });
  }
  addCollider(5.05, 3.9, -4.32, 2.18, 0.82, 2.28);

  const lieOnBed = () => {
    sitPlayer({
      seatPos: new THREE.Vector3(5.52, 4.32, -5.06),
      yaw: Math.PI,
      pitch: 0.86,
      isBed: true,
      toast: '🛏️ איזה כיף להישכב על הכרית...'
    });
  };
  registerInteractable(mattress, '🛏️ שכב במיטה', lieOnBed);
  registerInteractable(blanket, '🛏️ שכב במיטה', lieOnBed);

  // וילונות רכים בצידי חלון חדר השינה (x = 4.8, z = -6.0)
  const bRod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 3.0, 10), matteBlack);
  bRod.rotation.z = Math.PI / 2; bRod.position.set(4.8, 6.24, -5.76); state.scene.add(bRod);
  const bCurtMat = new THREE.MeshStandardMaterial({ color: 0xf7f3eb, transparent: true, opacity: 0.72, roughness: 0.95, side: THREE.DoubleSide });
  for (const sx of [3.42, 6.18]) {
    for (let f = -1; f <= 1; f++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.66, 8), bCurtMat);
      fold.position.set(sx + f * 0.09, 4.90, -5.76 + (f === 0 ? 0.025 : -0.015));
      fold.scale.z = 0.65; state.scene.add(fold);
    }
  }

  // שידת לילה שמאלית + מנורת לילה + פנס LED עובד במגירה
  const nsLeft = new THREE.Group();
  nsLeft.position.set(3.55, 3.5, -5.2);
  state.scene.add(nsLeft);
  makeRoundedBox(0.56, 0.54, 0.46, 0.02, oak, 0, 0.27, 0, { parent: nsLeft });

  const flashObj = makeFlashlightMesh(chrome);
  let flashOn = false;
  buildDrawer(nsLeft, 0, 0.34, 0.04, 0.48, 0.2, 0.40, 'שידת לילה', [
    {
      name: 'פנס LED',
      make: () => flashObj.mesh,
      useLabel: () => (flashOn ? '🔦 כבה פנס' : '🔦 הדלק פנס'),
      onUse: () => {
        flashOn = !flashOn;
        flashObj.beam.visible = flashOn;
        flashObj.lensMat.color.setHex(flashOn ? 0xfef9c3 : 0x475569);
        playClick(1300);
      }
    }
  ]);

  const lamp1ShadeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.55, roughness: 0.6, side: THREE.DoubleSide });
  const lamp1Grp = new THREE.Group(); lamp1Grp.position.set(3.55, 4.04, -5.2); state.scene.add(lamp1Grp);
  makeLathe([[0, 0], [0.065, 0], [0.055, 0.14], [0.035, 0.18]], ceramic, 0, 0, 0, { parent: lamp1Grp, segments: 14 });
  makeLathe([[0.09, 0.34], [0.13, 0.18]], lamp1ShadeMat, 0, 0, 0, { parent: lamp1Grp, segments: 14 });
  let lamp1On = true;
  registerInteractable(lamp1Grp, () => (lamp1On ? '💡 כבה מנורת לילה' : '💡 הדלק מנורת לילה'), () => {
    lamp1On = !lamp1On; lamp1ShadeMat.emissiveIntensity = lamp1On ? 0.55 : 0; playClick(1000);
  }, 4.2);

  // שידת לילה ימנית + שעון מעורר מצלצל + פנקס
  const nsRight = new THREE.Group();
  nsRight.position.set(6.50, 3.5, -5.2);
  state.scene.add(nsRight);
  makeRoundedBox(0.56, 0.54, 0.46, 0.02, oak, 0, 0.27, 0, { parent: nsRight });

  const alarmMesh = makeAlarmClockMesh(chrome);
  alarmMesh.position.set(6.50, 4.04, -5.16);
  state.scene.add(alarmMesh);
  let alarmRingTimer = 0;
  registerInteractable(alarmMesh, '⏰ בדוק שעון מעורר', () => {
    alarmRingTimer = 1.4;
    playAlarmBell();
    showToast('⏰ בררררר!! 07:00 בבוקר! רק עוד חמש דקות...');
  }, 4.2);
  addUpdater((dt, t) => {
    if (alarmRingTimer > 0) {
      alarmRingTimer = Math.max(0, alarmRingTimer - dt);
      alarmMesh.rotation.z = Math.sin(t * 58) * 0.22;
      if (alarmRingTimer === 0) alarmMesh.rotation.z = 0;
    }
  });

  buildDrawer(nsRight, 0, 0.34, 0.04, 0.48, 0.2, 0.40, 'שידת לילה', [
    { name: 'פנקס אישי', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.19), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 })) }
  ]);

  // ארון בגדים סקנדינבי נפתח על הקיר המזרחי (x = 6.52, z = -0.3)
  const wdGrp = new THREE.Group();
  wdGrp.position.set(6.54, 3.5, -0.3);
  wdGrp.rotation.y = -Math.PI / 2;
  state.scene.add(wdGrp);
  const wdW = 1.66, wdH = 2.22, wdD = 0.62, wt = 0.04;
  const addWd = (pw, ph, pd, px, py, pz, mat = cabCream) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; wdGrp.add(m);
  };
  addWd(wdW, wdH, wt, 0, wdH / 2, -wdD / 2 + wt / 2);
  addWd(wdW, wt, wdD, 0, wt / 2, 0);
  addWd(wdW, wt, wdD, 0, wdH - wt / 2, 0);
  addWd(wt, wdH, wdD, -wdW / 2 + wt / 2, wdH / 2, 0);
  addWd(wt, wdH, wdD, wdW / 2 - wt / 2, wdH / 2, 0);
  addWd(wt, wdH - wt * 2, wdD - 0.06, 0, wdH / 2, -0.02); // מחיצה אמצעית
  // מדפים בצד ימין + בגדים מקופלים
  [0.55, 1.05, 1.55].forEach((sy, idx) => {
    addWd(wdW / 2 - wt, 0.025, wdD - 0.08, wdW / 4, sy, -0.02, oak);
    const foldCol = [0x3b4d3b, 0xd4a03e, 0x1e3a5f][idx];
    makeRoundedBox(0.36, 0.14, 0.34, 0.025, new THREE.MeshStandardMaterial({ color: foldCol, roughness: 0.9 }), wdW / 4, sy + 0.09, -0.02, { parent: wdGrp });
  });
  // מוט תלייה וחולצות בצד שמאל
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, wdW / 2 - 0.08, 8), chrome);
  rail.rotation.z = Math.PI / 2; rail.position.set(-wdW / 4, 1.88, -0.02); wdGrp.add(rail);
  [0x334155, 0x6b7b59, 0x9a3412, 0xe2e8f0, 0x1d4ed8].forEach((col, i) => {
    const shirt = makeRoundedBox(0.065, 0.64, 0.38, 0.02, new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 }), -0.66 + i * 0.13, 1.50, -0.02, { parent: wdGrp });
    shirt.castShadow = false;
  });
  // כדור טניס קטן מוחבא על המדף העליון של הארון (pickable!)
  const tennisBall = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.85 }));
  tennisBall.position.set(6.52, 5.14, 0.16);
  state.scene.add(tennisBall);
  registerPickable(tennisBall, 'כדור טניס', { radius: 0.045, isBasketball: true });

  addCollider(6.54, 4.61, -0.3, wdD, wdH, wdW);

  // דלתות כפולות לארון הבגדים
  const wdDoors = [];
  const dW = (wdW - 0.03) / 2;
  for (const side of [-1, 1]) {
    const pv = new THREE.Group();
    pv.position.set(side * (wdW / 2 - 0.01), wdH / 2, wdD / 2 + 0.015);
    wdGrp.add(pv);
    const pan = makeRoundedBox(dW - 0.015, wdH - 0.04, 0.03, 0.01, oak, -side * (dW / 2), 0, 0, { parent: pv });
    const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.028), matteBlack);
    hnd.position.set(-side * (dW - 0.08), -0.05, 0.024); pv.add(hnd);
    wdDoors.push({ pv, pan, side });
  }
  let wdOpen = false, wdAng = 0;
  const toggleWd = () => { wdOpen = !wdOpen; };
  wdDoors.forEach(d => registerInteractable(d.pan, () => (wdOpen ? '🚪 סגור ארון בגדים' : '🚪 פתח ארון בגדים'), toggleWd, 4.5));
  addUpdater((dt) => {
    wdAng += ((wdOpen ? Math.PI * 0.56 : 0) - wdAng) * Math.min(1, dt * 7);
    wdDoors.forEach(d => { d.pv.rotation.y = d.side * wdAng; });
  });

  // ==========================================
  // 3. משרד ביתי ומחשב HouseOS (דרום-מרכז)
  // ==========================================
  const desk = new THREE.Group();
  desk.position.set(0.8, 3.5, 5.18);
  desk.rotation.y = Math.PI; // חזית (+Z לוקאלי) פונה ל--Z (לכיסא) כך שהמגירות נפתחות החוצה!
  state.scene.add(desk);

  makeRoundedBox(1.88, 0.065, 0.82, 0.02, oak, 0, 0.78, 0, { parent: desk });
  for (const dx of [-0.84, 0.84]) {
    makeBox(0.05, 0.76, 0.72, matteBlack, 0, 0, 0, false, false);
    state.scene.remove(state.scene.children[state.scene.children.length - 1]);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.76, 0.72), matteBlack);
    leg.position.set(dx, 0.38, 0); leg.castShadow = true; desk.add(leg);
  }
  addCollider(0.8, 3.9, 5.18, 1.9, 0.8, 0.84);

  // קובייה הונגרית, מפתח זהב וכדור לחץ אינטראקטיביים במגירות המשרד
  const rubikMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.075, 0.075),
    new THREE.MeshStandardMaterial({ map: createRubikTex(), roughness: 0.4 })
  );
  let rubikStep = 0;
  const rubikQuips = [
    '🧊 קליק-קלאק... כמעט סידרת צד אחד!',
    '🧊 ערבבת עוד יותר. עכשיו זה בלתי פתיר',
    '🧊 וואו! פתרת את הקובייה ההונגרית! (בערך)'
  ];

  const stressBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 })
  );
  let squeezeTimer = 0;

  buildDrawer(desk, -0.46, 0.62, 0.14, 0.68, 0.18, 0.50, 'מגירת משרד', [
    {
      name: 'קובייה הונגרית',
      make: () => rubikMesh,
      useLabel: '🧊 סובב קובייה הונגרית',
      onUse: () => {
        playClick(780 + (rubikStep % 3) * 140);
        rubikMesh.rotation.y += Math.PI / 2;
        rubikMesh.rotation.x += Math.PI / 4;
        showToast(rubikQuips[rubikStep % rubikQuips.length]);
        rubikStep++;
      }
    },
    { name: 'מפתח זהב', make: () => makeGoldKeyMesh() }
  ]);
  buildDrawer(desk, 0.46, 0.62, 0.14, 0.68, 0.18, 0.50, 'מגירת משרד', [
    {
      name: 'כדור לחץ',
      make: () => stressBall,
      useLabel: '🟢 מעך כדור לחץ',
      onUse: () => {
        squeezeTimer = 0.35;
        playClick(340);
        showToast('😌 נשימה עמוקה... הלחץ ירד ב-50%');
      }
    }
  ]);
  addUpdater((dt) => {
    if (squeezeTimer > 0) {
      squeezeTimer = Math.max(0, squeezeTimer - dt);
      const s = 1 - Math.sin((squeezeTimer / 0.35) * Math.PI) * 0.38;
      stressBall.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    }
  });

  // מסך מחשב HouseOS + מקלדת + עכבר + משטח + מנורת שולחן + לוח שעם
  makeRoundedBox(0.88, 0.52, 0.04, 0.015, matteBlack, 0.8, 4.66, 5.34);
  makeBox(0.12, 0.22, 0.06, matteBlack, 0.8, 4.38, 5.36);
  makeBox(0.28, 0.02, 0.18, matteBlack, 0.8, 4.32, 5.34);
  makeBox(0.76, 0.006, 0.30, fabricDark, 0.84, 4.316, 4.98, false, false);
  makeRoundedBox(0.42, 0.018, 0.14, 0.008, matteBlack, 0.72, 4.325, 4.98);
  makeRoundedBox(0.065, 0.024, 0.105, 0.02, matteBlack, 1.10, 4.328, 4.98);

  const pcScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.81, 0.46),
    new THREE.MeshBasicMaterial({ map: createPcScreenTex() })
  );
  pcScreen.position.set(0.8, 4.66, 5.316);
  pcScreen.rotation.y = Math.PI;
  state.scene.add(pcScreen);
  state.refs.pcScreen = pcScreen;

  // מנורת שולחן משרדית (TubeGeometry + אהיל נדלק)
  const dLampGrp = new THREE.Group(); dLampGrp.position.set(1.52, 4.31, 5.32); state.scene.add(dLampGrp);
  const dBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.025, 14), matteBlack);
  dBase.position.y = 0.012; dLampGrp.add(dBase);
  makeTube([[0, 0.02, 0], [0.06, 0.28, 0.04], [-0.08, 0.48, -0.06]], 0.01, matteBlack, { parent: dLampGrp, tubularSegments: 10, radialSegments: 6 });
  const dShadeMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, emissive: 0xffe4b5, emissiveIntensity: 0.48, side: THREE.DoubleSide });
  makeLathe([[0.02, 0.12], [0.09, 0]], dShadeMat, -0.08, 0.36, -0.06, { parent: dLampGrp, segments: 12 });
  let dLampOn = true;
  registerInteractable(dLampGrp, () => (dLampOn ? '💡 כבה מנורת שולחן' : '💡 הדלק מנורת שולחן'), () => {
    dLampOn = !dLampOn; dShadeMat.emissiveIntensity = dLampOn ? 0.48 : 0; playClick(1050);
  }, 4.0);

  // לוח שעם ממוסגר מעל השולחן
  makeBox(1.12, 0.72, 0.035, oak, 0.8, 5.42, 5.86, false, true);
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.64), new THREE.MeshStandardMaterial({ map: createCorkBoardTex(), roughness: 0.9 }));
  cork.position.set(0.8, 5.42, 5.84); cork.rotation.y = Math.PI; state.scene.add(cork);

  // כיסא משרדי ארגונומי מעוגל
  const chair = new THREE.Group();
  chair.position.set(0.8, 3.5, 4.32);
  state.scene.add(chair);
  const chSeat = makeRoundedBox(0.56, 0.09, 0.54, 0.04, fabricDark, 0, 0.48, 0, { parent: chair });
  makeRoundedBox(0.52, 0.60, 0.09, 0.05, fabricDark, 0, 0.84, -0.24, { parent: chair, rotX: -0.1 });
  for (const ax of [-0.28, 0.28]) makeRoundedBox(0.05, 0.20, 0.34, 0.015, matteBlack, ax, 0.60, -0.04, { parent: chair });
  const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.40, 8), chrome);
  chStem.position.y = 0.24; chair.add(chStem);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.28), matteBlack);
    arm.position.set(Math.sin(a) * 0.14, 0.05, Math.cos(a) * 0.14); arm.rotation.y = a; chair.add(arm);
  }
  registerInteractable(chSeat, '🪑 שב בכיסא המשרד', () => {
    sitPlayer({ seatPos: new THREE.Vector3(0.8, 4.55, 4.38), yaw: Math.PI, pitch: 0, toast: '💻 יושב מול המחשב' });
  });

  // ==========================================
  // 4. פינת שחמט (צפון-מרכז, ניצול החלל הפנוי!)
  // ==========================================
  const chX = 0.6, chZ = -4.75;
  makeRoundedBox(0.86, 0.05, 0.86, 0.03, oak, chX, 4.24, chZ, { col: true });
  const chPed = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.72, 12), matteBlack);
  chPed.position.set(chX, 3.86, chZ); state.scene.add(chPed);
  const chBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.04, 16), matteBlack);
  chBase.position.set(chX, 3.52, chZ); state.scene.add(chBase);

  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.02, 0.56),
    new THREE.MeshStandardMaterial({ map: createChessBoardTex(), roughness: 0.45 })
  );
  boardMesh.position.set(chX, 4.275, chZ); state.scene.add(boardMesh);

  // כלי שחמט מינימליסטיים + מהלך אינטראקטיבי
  const chessPieces = [];
  const pWhite = new THREE.MeshStandardMaterial({ color: 0xf8f5ef, roughness: 0.3 });
  const pBlack = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.3 });
  [
    [-0.18, -0.18, pWhite, 0.075], [0.0, -0.18, pWhite, 0.095], [0.16, -0.12, pWhite, 0.06],
    [-0.12, 0.18, pBlack, 0.075], [0.06, 0.18, pBlack, 0.095], [-0.04, 0.06, pBlack, 0.06]
  ].forEach(([ox, oz, mat, h]) => {
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, h, 10), mat);
    piece.position.set(chX + ox, 4.285 + h / 2, chZ + oz);
    state.scene.add(piece);
    chessPieces.push(piece);
  });
  let chessMoves = 0;
  const chessQuips = ['♟️ פרש ל-ו3! מהלך אמיץ', '♛ מלכה ל-ה4 — שח!', '♚ הצרחה מושלמת! גראנדמאסטר של הבית'];
  registerInteractable(boardMesh, '♟️ בצע מהלך בשחמט', () => {
    const p = chessPieces[chessMoves % chessPieces.length];
    p.position.x = chX + (Math.random() - 0.5) * 0.36;
    p.position.z = chZ + (Math.random() - 0.5) * 0.36;
    playClick(620);
    showToast(chessQuips[chessMoves % chessQuips.length]);
    chessMoves++;
  }, 4.2);

  // 2 כיסאות ליד שולחן השחמט
  for (const [sx, rotY, sitYaw] of [[chX - 0.72, Math.PI / 2, -Math.PI / 2], [chX + 0.72, -Math.PI / 2, Math.PI / 2]]) {
    const sc = new THREE.Group(); sc.position.set(sx, 3.5, chZ); sc.rotation.y = rotY; state.scene.add(sc);
    for (const [lx, lz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.011, 0.44, 8), oak);
      l.position.set(lx, 0.22, lz); sc.add(l);
    }
    const st = makeRoundedBox(0.42, 0.05, 0.42, 0.03, linenMat, 0, 0.45, 0, { parent: sc });
    makeRoundedBox(0.40, 0.36, 0.045, 0.03, oak, 0, 0.66, -0.19, { parent: sc });
    addCollider(sx, 3.9, chZ, 0.46, 0.82, 0.46);
    registerInteractable(st, '🪑 שב ליד השחמט', () => {
      sitPlayer({ seatPos: new THREE.Vector3(sx, 4.65, chZ), yaw: sitYaw, pitch: -0.18, toast: '♟️ חושב על המהלך הבא...' });
    }, 4.0);
  }
  buildPottedPlant(-1.05, 3.5, -5.35, 1.05);

  // ==========================================
  // 5. פינת גיטרה וכושר (דרום-מערב, ניצול החלל הפנוי!)
  // ==========================================
  // מזרן יוגה בגוון מרווה
  makeRoundedBox(0.78, 0.018, 1.78, 0.02, oliveMat, -5.55, 3.51, 4.42);
  // מראת גוף גבוהה על הקיר המערבי
  makeBox(0.04, 1.85, 0.72, oak, -6.85, 4.55, 4.42, false, true);
  const tallMirror = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 1.76),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.9, roughness: 0.08 })
  );
  tallMirror.position.set(-6.825, 4.55, 4.42); tallMirror.rotation.y = Math.PI / 2;
  state.scene.add(tallMirror);

  // זוג משקולות יד (Dumbbells) להרמה ואימון!
  let reps = 0;
  [4.12, 4.58].forEach((dz, idx) => {
    const db = makeDumbbellMesh(matteBlack, chrome);
    db.position.set(-6.32, 3.5, dz);
    state.scene.add(db);
    let curlTimer = 0;
    registerPickable(db, `משקולת ${idx + 1} (10 ק״ג)`, {
      radius: 0.08,
      useLabel: '💪 בצע חזרה',
      onUse: () => {
        reps++;
        curlTimer = 0.55;
        playClick(420);
        showToast(reps % 5 === 0
          ? `🔥 סט של ${reps} חזרות! מרגישים את השריר!`
          : `💪 חזרה #${reps}! קדימה, לא לוותר`);
      }
    });
    addUpdater((dt) => {
      if (curlTimer > 0) {
        curlTimer = Math.max(0, curlTimer - dt);
        db.rotation.x = Math.sin((curlTimer / 0.55) * Math.PI) * 1.1;
      }
    });
  });

  // גיטרה אקוסטית על סטנד בפינה הדרום-מערבית (פורטת אקורדים אמיתיים!)
  const guitar = makeAcousticGuitarMesh(oak, darkWood, matteBlack, chrome);
  guitar.position.set(-6.28, 3.5, 5.45);
  guitar.rotation.y = Math.PI * 0.78;
  state.scene.add(guitar);
  let chordIdx = 0;
  const chordNames = ['C מז׳ור', 'G מז׳ור', 'Am מינור', 'F מז׳ור'];
  registerInteractable(guitar, '🎸 פרוט על הגיטרה', () => {
    playGuitarChord(chordIdx);
    showToast(`🎸 פורט אקורד ${chordNames[chordIdx % chordNames.length]} — אחלה וייב!`);
    chordIdx++;
  }, 4.5);
}
