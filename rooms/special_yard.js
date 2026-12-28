import {
  THREE, state, createTex, addCollider, registerInteractable,
  registerPickable, addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildPottedPlant, toggleRoomLight
} from './base.js';

// ==========================================
// סאונד Web Audio למרתף, אגרוף, חצים ועמדת ה-DJ
// ==========================================

let syAudioCtx = null;
function getSyAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!syAudioCtx) syAudioCtx = new AC();
    if (syAudioCtx.state === 'suspended') syAudioCtx.resume();
    return syAudioCtx;
  } catch (_) {
    return null;
  }
}

function playSimpleTone(f1, f2, dur, vol = 0.08, type = 'triangle', delay = 0) {
  const ctx = getSyAudio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.03);
  } catch (_) {}
}

function createDjAudioEngine() {
  let master = null;
  let timer = null;
  let step = 0;
  let trackIdx = 0;
  let playing = false;

  const TRACKS = [
    { name: 'Classic Disco 79', bpmMs: 245, col: 0xec4899 },
    { name: 'Deep House VIP', bpmMs: 235, col: 0x38bdf8 },
    { name: 'Cyber Techno', bpmMs: 195, col: 0x22c55e }
  ];

  const ensureMaster = () => {
    const ctx = getSyAudio();
    if (!ctx) return null;
    if (!master) {
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
    }
    return ctx;
  };

  const note = (ctx, f1, f2, dur, vol, type = 'triangle') => {
    if (!master) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(25, f2), now + dur);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      osc.connect(g); g.connect(master);
      osc.start(now); osc.stop(now + dur + 0.02);
    } catch (_) {}
  };

  const tick = () => {
    const ctx = ensureMaster();
    if (!ctx || !playing) return;
    const s = step++;

    // בייסדראם (Kick) בכל פעימה שנייה
    if (s % 2 === 0) note(ctx, 135, 42, 0.14, 0.35, 'sine');
    // היי-האט קצבי
    if (s % 2 === 1) note(ctx, 3200, 1400, 0.035, 0.06, 'square');

    if (trackIdx === 0) {
      // Classic Disco (אוקטבות בס + מלודיה שמחה)
      const bass = [146.83, 293.66, 146.83, 293.66, 130.81, 261.63, 164.81, 329.63];
      const lead = [587.33, 0, 659.25, 587.33, 523.25, 587.33, 440, 0];
      note(ctx, bass[s % 8], bass[s % 8], 0.19, 0.18, 'triangle');
      if (lead[s % 8]) note(ctx, lead[s % 8], lead[s % 8], 0.18, 0.11, 'sawtooth');
    } else if (trackIdx === 1) {
      // Deep House
      const bass = [110, 0, 110, 130.81, 98, 0, 98, 123.47];
      const chords = [[220, 261.63, 329.63], [196, 246.94, 293.66]];
      if (bass[s % 8]) note(ctx, bass[s % 8], bass[s % 8], 0.22, 0.22, 'sine');
      if (s % 4 === 0) {
        const ch = chords[Math.floor(s / 8) % 2];
        ch.forEach(f => note(ctx, f, f, 0.36, 0.08, 'triangle'));
      }
    } else {
      // Cyber Techno
      const arp = [110, 164.81, 220, 261.63, 220, 164.81, 146.83, 196];
      note(ctx, arp[s % 8], arp[s % 8], 0.14, 0.16, 'sawtooth');
      if (s % 4 === 2) note(ctx, arp[s % 8] * 2, arp[s % 8] * 2, 0.12, 0.09, 'square');
    }
  };

  const startLoop = () => {
    if (timer) clearInterval(timer);
    tick();
    timer = setInterval(tick, TRACKS[trackIdx].bpmMs);
  };

  return {
    TRACKS,
    toggle: () => {
      playing = !playing;
      if (playing) { ensureMaster(); startLoop(); }
      else if (timer) { clearInterval(timer); timer = null; }
      return playing;
    },
    nextTrack: () => {
      trackIdx = (trackIdx + 1) % TRACKS.length;
      if (!playing) playing = true;
      ensureMaster();
      startLoop();
      return TRACKS[trackIdx];
    },
    stop: () => {
      playing = false;
      if (timer) { clearInterval(timer); timer = null; }
    },
    isPlaying: () => playing,
    getTrack: () => TRACKS[trackIdx],
    updateVolume: () => {
      if (!master || !syAudioCtx) return;
      const p = state.player.pos;
      let target = 0;
      if (playing && state.powerOn && p.y < -1.6) {
        // מלא בחדר הסודי, עמום דרך הקיר במרתף!
        target = p.x > 6.6 ? 0.32 : 0.09;
      }
      master.gain.setTargetAtTime(target, syAudioCtx.currentTime, 0.12);
    }
  };
}

// ==========================================
// טקסטורות למרתף ולחדר הדיסקו
// ==========================================

function createDartboardTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 256, 256);
  const cx = 128, cy = 128;
  for (let i = 0; i < 20; i++) {
    const a1 = (i * Math.PI * 2) / 20, a2 = ((i + 1) * Math.PI * 2) / 20;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 114, a1, a2); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#111827' : '#f5f0e6'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 108, a1, a2); ctx.arc(cx, cy, 96, a2, a1, true); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#16a34a'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 66, a1, a2); ctx.arc(cx, cy, 56, a2, a1, true); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#16a34a'; ctx.fill();
  }
  ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNeonSignTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 96;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0b0820'; ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5; ctx.strokeRect(8, 8, 240, 80);
  ctx.shadowColor = '#ec4899'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#f472b6'; ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SECRET CLUB', 128, 48);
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
  // 1. מרתף (B, y = -3.5): חשמל, כביסה, סדנה+כספת, שק אגרוף וקליעה למטרה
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

  // פינת כביסה (מכונת כביסה + מייבש + מדף חומרי ניקוי + סל כביסה)
  const washGrp = new THREE.Group();
  washGrp.position.set(0.85, -3.5, -5.42);
  state.scene.add(washGrp);
  const wmBody = makeRoundedBox(0.68, 0.86, 0.64, 0.02, ceramic, 0, 0.43, 0, { parent: washGrp });
  addCollider(0.85, -3.07, -5.42, 0.68, 0.86, 0.64);
  const wmDoorRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 10, 20), chrome);
  wmDoorRing.position.set(0, 0.42, 0.325); washGrp.add(wmDoorRing);
  const wmDrum = new THREE.Group(); wmDrum.position.set(0, 0.42, 0.305); washGrp.add(wmDrum);
  wmDrum.add(new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), new THREE.MeshStandardMaterial({ color: 0x1e293b })));
  [0xef4444, 0x38bdf8, 0xfacc15, 0xf8fafc].forEach((col, i) => {
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }));
    const a = (i * Math.PI) / 2; cloth.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.01); wmDrum.add(cloth);
  });
  const wmGlass = new THREE.Mesh(new THREE.CircleGeometry(0.20, 18), glass);
  wmGlass.position.set(0, 0.42, 0.335); washGrp.add(wmGlass);
  const wmLed = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), new THREE.MeshBasicMaterial({ color: 0x475569 }));
  wmLed.position.set(0.24, 0.78, 0.325); washGrp.add(wmLed);

  // מייבש כביסה ליד המכונה
  makeRoundedBox(0.68, 0.86, 0.64, 0.02, ceramic, 1.62, -3.07, -5.42, { col: true });
  const drDoor = new THREE.Mesh(new THREE.CircleGeometry(0.21, 18), matteBlack);
  drDoor.position.set(1.62, -3.08, -5.09); state.scene.add(drDoor);
  // מדף אבקת כביסה ומרכך מעל המכונות
  makeBox(1.45, 0.04, 0.28, oak, 1.24, -2.02, -5.72);
  makeRoundedBox(0.16, 0.24, 0.10, 0.015, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }), 0.82, -1.88, -5.70);
  makeRoundedBox(0.12, 0.22, 0.09, 0.015, new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 }), 1.04, -1.89, -5.70);
  makeLathe([[0, 0], [0.16, 0], [0.22, 0.44], [0.20, 0.44], [0.15, 0.02], [0, 0.02]], oak, 2.34, -3.5, -5.42, { segments: 14 });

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
      washGrp.position.x = 0.85 + Math.sin(t * 45) * 0.004;
    } else {
      washGrp.position.x = 0.85;
    }
  });

  // סדנת עבודה + כספת למפתח הזהב + פטיש להרמה
  makeRoundedBox(1.95, 0.06, 0.78, 0.015, darkWood, 4.35, -2.62, -5.45, { col: true });
  for (const [lx, lz] of [[-0.88, -0.32], [0.88, -0.32], [-0.88, 0.32], [0.88, 0.32]]) {
    makeBox(0.06, 0.86, 0.06, metal, 4.35 + lx, -3.07, -5.45 + lz);
  }
  makeBox(1.8, 0.76, 0.03, matteBlack, 4.35, -2.08, -5.85, false, false);
  // פס תאורת עבודה חם מעל הסדנה (ללא PointLight)
  makeBox(1.3, 0.025, 0.06, new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), 4.35, -1.62, -5.72, false, false);

  // פטיש פיזי להרמה על שולחן העבודה
  const hammerGrp = new THREE.Group();
  const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.28, 8), oak);
  hHandle.rotation.z = Math.PI / 2; hHandle.position.set(0, 0.022, 0); hammerGrp.add(hHandle);
  const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.11), metal);
  hHead.position.set(0.12, 0.024, 0); hammerGrp.add(hHead);
  hammerGrp.position.set(3.72, -2.59, -5.32);
  state.scene.add(hammerGrp);
  registerPickable(hammerGrp, 'פטיש עבודה', {
    radius: 0.08,
    useLabel: '🔨 דפוק בפטיש',
    onUse: () => { playSimpleTone(220, 90, 0.1, 0.1, 'square'); showToast('🔨 בום! כל בעיה נראית כמו מסמר כשיש פטיש ביד'); }
  });

  // הכספת הנעולה על שולחן העבודה (נפתחת עם מפתח הזהב מהמשרד!)
  const safeGrp = new THREE.Group();
  safeGrp.position.set(4.55, -2.59, -5.42);
  state.scene.add(safeGrp);
  const safeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.32 });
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

  let safeUnlocked = false, safeAng = 0, safeQuipIdx = 0;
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

  // מדף אחסון מתכתי עם ארגזים במרתף (צד מערבי-דרומי, נקי מהמדרגות)
  const rackX = -6.42, rackZ = 4.15;
  addCollider(rackX, -2.5, rackZ, 0.62, 2.0, 1.75);
  for (const [rx, rz] of [[-0.26, -0.8], [0.26, -0.8], [-0.26, 0.8], [0.26, 0.8]]) {
    makeBox(0.04, 1.96, 0.04, metal, rackX + rx, -2.52, rackZ + rz);
  }
  [-3.28, -2.58, -1.88].forEach((sy, idx) => {
    makeBox(0.56, 0.04, 1.68, oak, rackX, sy, rackZ);
    const boxCol = [0x92400e, 0x1e3a5f, 0x3f6212][idx];
    makeRoundedBox(0.42, 0.34, 0.52, 0.02, new THREE.MeshStandardMaterial({ color: boxCol, roughness: 0.85 }), rackX, sy + 0.20, rackZ - 0.42);
    makeRoundedBox(0.38, 0.28, 0.46, 0.02, new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 }), rackX, sy + 0.17, rackZ + 0.35);
  });

  // שק אגרוף תלוי עם פיזיקת נדנוד אמיתית!
  const bagPivot = new THREE.Group();
  bagPivot.position.set(-0.6, -0.15, 4.15);
  state.scene.add(bagPivot);
  const bagChain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 8), chrome);
  bagChain.position.y = -0.57; bagPivot.add(bagChain);
  const bagMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.22, 0.88, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 })
  );
  bagMesh.position.y = -1.68; bagMesh.castShadow = true; bagPivot.add(bagMesh);
  const bagStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.14, 16), matteBlack);
  bagStripe.position.y = -1.52; bagPivot.add(bagStripe);

  let bagAngX = 0, bagAngZ = 0, bagVelX = 0, bagVelZ = 0, punchCount = 0;
  const punchQuips = [
    '🥊 בום! אגרוף ימין ישר למרכז!',
    '🥊 וואו, איזו חבטה! השק עף אחורה',
    '🥊 פאוור-פאנץ׳! מוכן לקרב אליפות',
    '🥊 קומבו מטורף! המרתף רועד'
  ];
  registerInteractable(bagMesh, '🥊 תן אגרוף לשק', () => {
    const p = state.player.pos;
    const dx = -0.6 - p.x, dz = 4.15 - p.z;
    const len = Math.hypot(dx, dz) || 1;
    bagVelZ += (dx / len) * 5.2;
    bagVelX -= (dz / len) * 5.2;
    punchCount++;
    playSimpleTone(115, 42, 0.14, 0.15, 'sine');
    showToast(`${punchQuips[punchCount % punchQuips.length]} (מכות: ${punchCount})`);
  }, 4.2);

  addUpdater((dt) => {
    // משוואת מטוטלת דועכת
    const k = 18.0, damp = 2.6;
    bagVelX += (-k * bagAngX - damp * bagVelX) * dt;
    bagVelZ += (-k * bagAngZ - damp * bagVelZ) * dt;
    bagAngX += bagVelX * dt;
    bagAngZ += bagVelZ * dt;
    bagPivot.rotation.x = bagAngX;
    bagPivot.rotation.z = bagAngZ;
  });

  // לוח קליעה למטרה משודרג: 3 חצים בסיבוב + לוח תוצאות דיגיטלי חי
  const dbX = 2.4, dbY = -1.78, dbZ = 5.84;
  const dartBoard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.04, 24),
    new THREE.MeshStandardMaterial({ map: createDartboardTex(), roughness: 0.7 })
  );
  dartBoard.rotation.x = Math.PI / 2;
  dartBoard.position.set(dbX, dbY, dbZ);
  state.scene.add(dartBoard);

  // לוח תוצאות דיגיטלי לצד המטרה
  const dsbCv = document.createElement('canvas');
  dsbCv.width = 256; dsbCv.height = 160;
  const dsbCtx = dsbCv.getContext('2d');
  const dsbTex = new THREE.CanvasTexture(dsbCv);
  dsbTex.colorSpace = THREE.SRGBColorSpace;
  const dsbMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), new THREE.MeshBasicMaterial({ map: dsbTex }));
  dsbMesh.position.set(dbX - 0.88, dbY + 0.04, dbZ - 0.02);
  dsbMesh.rotation.y = Math.PI;
  state.scene.add(dsbMesh);

  let dartBest = Number(localStorage.getItem('hs_dart_best') || 0);
  let roundThrows = [];
  const drawDartScore = () => {
    dsbCtx.fillStyle = '#090d16'; dsbCtx.fillRect(0, 0, 256, 160);
    dsbCtx.strokeStyle = '#38bdf8'; dsbCtx.lineWidth = 5; dsbCtx.strokeRect(4, 4, 248, 152);
    dsbCtx.fillStyle = '#38bdf8'; dsbCtx.font = 'bold 20px monospace'; dsbCtx.textAlign = 'center';
    dsbCtx.fillText('DARTS CLUB', 128, 30);
    const total = roundThrows.reduce((a, b) => a + b, 0);
    dsbCtx.fillStyle = '#facc15'; dsbCtx.font = 'bold 34px monospace';
    dsbCtx.fillText(`ROUND: ${total}`, 128, 76);
    dsbCtx.fillStyle = '#e2e8f0'; dsbCtx.font = 'bold 18px monospace';
    const slots = [0, 1, 2].map(i => (roundThrows[i] !== undefined ? roundThrows[i] : '-')).join('  |  ');
    dsbCtx.fillText(slots, 128, 112);
    dsbCtx.fillStyle = '#4ade80'; dsbCtx.font = 'bold 16px monospace';
    dsbCtx.fillText(`BEST ROUND: ${dartBest}`, 128, 142);
    dsbTex.needsUpdate = true;
  };
  drawDartScore();

  // 3 חצים פיזיים צבעוניים
  const dartPins = [0xef4444, 0x38bdf8, 0xfacc15].map(col => {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 6), chrome);
    s.rotation.x = Math.PI / 2; g.add(s);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.045, 4), new THREE.MeshStandardMaterial({ color: col }));
    tail.rotation.x = Math.PI / 2; tail.position.z = -0.055; g.add(tail);
    g.visible = false;
    state.scene.add(g);
    return g;
  });

  registerInteractable(dartBoard, '🎯 זרוק חץ למטרה', () => {
    if (roundThrows.length >= 3) {
      roundThrows = [];
      dartPins.forEach(p => { p.visible = false; });
    }
    const idx = roundThrows.length;
    // מרחק השחקן משפיע על פיזור הזריקה!
    const dist = Math.hypot(state.player.pos.x - dbX, state.player.pos.z - dbZ);
    const spread = Math.min(0.28, Math.max(0.03, (dist - 1.2) * 0.085));
    const r = Math.random() * spread;
    const ang = Math.random() * Math.PI * 2;
    const pin = dartPins[idx];
    pin.position.set(dbX + Math.cos(ang) * r, dbY + Math.sin(ang) * r, dbZ - 0.07);
    pin.visible = true;

    const pts = r < 0.035 ? 50 : (r < 0.09 ? 25 : Math.max(5, Math.round((1 - r / 0.32) * 20)));
    roundThrows.push(pts);
    const sum = roundThrows.reduce((a, b) => a + b, 0);
    if (sum > dartBest) { dartBest = sum; localStorage.setItem('hs_dart_best', String(dartBest)); }
    drawDartScore();

    playSimpleTone(pts === 50 ? 960 : 320, pts === 50 ? 1280 : 160, 0.12, 0.09);
    if (pts === 50) showToast(`🎯 בול פגיעה!! 50 נקודות! (חץ ${idx + 1}/3)`);
    else if (idx === 2) showToast(`🎯 סוף סיבוב! סה״כ ${sum} נקודות (שיא: ${dartBest})`);
    else showToast(`🎯 פגעת ב-${pts} נקודות (חץ ${idx + 1}/3)`);
  }, 6.0);

  // ==========================================
  // 2. חדר הדיסקו הסודי (מועדון VIP עם DJ, לייזרים ובר!)
  // ==========================================
  const neonWall = new THREE.MeshStandardMaterial({ color: 0x16123a, roughness: 0.68 });
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -3.62, 0, true);
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -0.12, 0, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, -2.6, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, 2.6, true);
  makeBox(0.24, 3.5, 5.2, neonWall, 11.2, -1.75, 0, true);

  // שלט ניאון זוהר SECRET CLUB על הקיר המזרחי
  const neonSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.64),
    new THREE.MeshBasicMaterial({ map: createNeonSignTex() })
  );
  neonSign.position.set(11.06, -1.25, 0);
  neonSign.rotation.y = -Math.PI / 2;
  state.scene.add(neonSign);

  // רחבת ריקודים זוהרת
  const danceTiles = [];
  const neonColors = [0xec4899, 0x38bdf8, 0xa855f7, 0x22c55e, 0xfacc15];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const mat = new THREE.MeshBasicMaterial({ color: neonColors[(r + c) % neonColors.length] });
      const tileM = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.62), mat);
      tileM.position.set(7.88 + c * 0.66, -3.49, -0.99 + r * 0.66);
      state.scene.add(tileM);
      danceTiles.push({ mat, idx: r * 4 + c });
    }
  }

  // קרני לייזר צבעוניות מסתובבות מהתקרה (ללא PointLight!)
  const laserGrp = new THREE.Group();
  laserGrp.position.set(9.1, -0.35, 0);
  laserGrp.visible = false;
  state.scene.add(laserGrp);
  const laserColors = [0xec4899, 0x38bdf8, 0x22c55e, 0xa855f7];
  const lasers = laserColors.map((col, i) => {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 3.2, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    beam.position.y = -1.6;
    beam.userData.ignoreRaycast = true;
    const pivot = new THREE.Group();
    pivot.rotation.y = (i * Math.PI) / 2;
    pivot.rotation.z = 0.42;
    pivot.add(beam);
    laserGrp.add(pivot);
    return pivot;
  });

  // עמדת DJ אינטראקטיבית בדרום החדר הסודי (z = 2.05) + אקולייזר חי
  const djGrp = new THREE.Group();
  djGrp.position.set(8.95, -3.5, 2.02);
  state.scene.add(djGrp);
  const djDesk = makeRoundedBox(1.56, 0.96, 0.62, 0.03, matteBlack, 0, 0.48, 0, { parent: djGrp });
  addCollider(8.95, -3.02, 2.02, 1.56, 0.96, 0.62);
  // פס LED קדמי על עמדת ה-DJ
  const djFrontLed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.02), new THREE.MeshBasicMaterial({ color: 0xec4899 }));
  djFrontLed.position.set(0, 0.82, -0.315); djGrp.add(djFrontLed);
  // שני פטיפוני DJ מסתובבים + מיקסר באמצע
  const djDecks = [];
  for (const sx of [-0.42, 0.42]) {
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 18), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5 }));
    deck.position.set(sx, 0.975, 0); djGrp.add(deck);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.015), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    deck.add(dot);
    djDecks.push(deck);
  }
  makeBox(0.32, 0.04, 0.32, metal, 8.95, -2.52, 2.02, false, false);
  // אקולייזר 7 עמודות זוהרות על הקיר מאחורי ה-DJ
  const eqBars = [];
  for (let i = 0; i < 7; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.65, 0.04),
      new THREE.MeshBasicMaterial({ color: neonColors[i % neonColors.length] })
    );
    bar.position.set(8.23 + i * 0.24, -1.85, 2.45);
    state.scene.add(bar);
    eqBars.push(bar);
  }

  const djAudio = createDjAudioEngine();
  registerInteractable(
    djDesk,
    () => (djAudio.isPlaying() ? `🎧 החלף טראק (${djAudio.getTrack().name})` : '🎧 הפעל עמדת DJ ולייזרים'),
    () => {
      if (!state.powerOn) { showToast('🔌 אין חשמל למועדון!'); return; }
      if (!djAudio.isPlaying()) {
        djAudio.toggle();
        laserGrp.visible = true;
        djFrontLed.material.color.setHex(djAudio.getTrack().col);
        showToast(`🎧 המסיבה התחילה! מנגן: ${djAudio.getTrack().name}`);
      } else {
        const tr = djAudio.nextTrack();
        djFrontLed.material.color.setHex(tr.col);
        showToast(`🎧 מיקס חדש: ${tr.name}`);
      }
    },
    4.5
  );

  // כפתור כיבוי מהיר ליד המיקסר
  const djStopBtn = makeBox(0.14, 0.06, 0.14, new THREE.MeshBasicMaterial({ color: 0xef4444 }), 8.95, -2.49, 1.88, false, false);
  registerInteractable(djStopBtn, '⏹️ כבה מוזיקת דיסקו', () => {
    djAudio.stop();
    laserGrp.visible = false;
    showToast('🔇 עמדת ה-DJ כובתה');
  }, 4.2);

  addUpdater((dt, t) => {
    djAudio.updateVolume();
    if (!state.powerOn && djAudio.isPlaying()) {
      djAudio.stop();
      laserGrp.visible = false;
    }
    const fast = djAudio.isPlaying();
    if (state.powerOn) {
      const step = Math.floor(t * (fast ? 4.2 : 1.6));
      danceTiles.forEach(dtl => {
        dtl.mat.color.setHex(neonColors[(dtl.idx + step) % neonColors.length]);
      });
    }
    if (fast && state.powerOn) {
      laserGrp.rotation.y += dt * 1.4;
      lasers.forEach((lv, i) => { lv.rotation.z = 0.35 + Math.sin(t * 2.5 + i) * 0.25; });
      djDecks.forEach((dk, i) => { dk.rotation.y += dt * (i === 0 ? 4.5 : -4.5); });
      eqBars.forEach((b, i) => {
        const h = 0.25 + Math.abs(Math.sin(t * 8 + i * 1.1)) * 1.1;
        b.scale.y = h;
      });
    } else {
      eqBars.forEach(b => { b.scale.y = 0.15; });
    }
  });

  // מיני-בר VIP עם שייקר ומוקטייל זוהר
  makeRoundedBox(0.54, 0.96, 1.12, 0.025, matteBlack, 10.72, -3.02, 1.65, { col: true });
  const cocktail = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7, transparent: true, opacity: 0.85 })
  );
  cocktail.rotation.x = Math.PI; cocktail.position.set(10.66, -2.42, 1.55); state.scene.add(cocktail);
  registerInteractable(cocktail, '🍹 שתה מוקטייל VIP', () => {
    playSimpleTone(520, 780, 0.16, 0.07);
    showToast('🍹 מוקטייל ניאון מרענן! טעם של מסיבת VIP');
  }, 4.0);

  // ספת VIP סגולה
  const vipMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.75 });
  const vipSeat = makeRoundedBox(1.85, 0.38, 0.76, 0.06, vipMat, 9.1, -3.31, -2.02, { col: true });
  makeRoundedBox(1.85, 0.48, 0.18, 0.06, vipMat, 9.1, -2.96, -2.32);
  registerInteractable(vipSeat, '🪩 שב בספת ה-VIP', () => {
    sitPlayer({ seatPos: new THREE.Vector3(9.1, -2.42, -1.92), yaw: Math.PI, pitch: 0.05, toast: '🪩 אזור ה-VIP הסודי של הבית!' });
  }, 4.2);

  // הספרייה הסודית עם הספר האדום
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

  const trophy = makeLathe([[0, 0], [0.09, 0], [0.05, 0.06], [0.04, 0.14], [0.14, 0.28], [0.15, 0.36], [0.13, 0.36], [0.08, 0.22], [0, 0.18]], goldMat, 10.45, -2.60, 0, { segments: 16 });
  makeRoundedBox(0.6, 0.9, 0.6, 0.02, darkWood, 10.45, -3.05, 0, { col: true });
  registerPickable(trophy, '🏆 גביע הזהב הסודי', { radius: 0.16 });

  // ==========================================
  // 3. קומה 3 (y = 7.0): מרפסת תצפית אסטרונומית + טלסקופ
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

  const obsSofa = makeRoundedBox(2.2, 0.34, 0.84, 0.06, linenMat, 3.8, 7.26, -4.65, { col: true });
  makeRoundedBox(2.2, 0.46, 0.18, 0.06, linenMat, 3.8, 7.58, -5.00);
  makeRoundedBox(1.1, 0.05, 0.62, 0.04, oak, 3.8, 7.42, -3.55, { col: true });
  for (const [lx, lz] of [[-0.45, -0.22], [0.45, -0.22], [-0.45, 0.22], [0.45, 0.22]]) {
    makeBox(0.035, 0.40, 0.035, matteBlack, 3.8 + lx, 7.20, -3.55 + lz);
  }
  const lantMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.85 });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12), lantMat);
  lantern.position.set(3.8, 7.53, -3.55); state.scene.add(lantern);

  registerInteractable(obsSofa, '🔭 שב במרפסת התצפית', () => {
    sitPlayer({ seatPos: new THREE.Vector3(3.8, 8.15, -4.55), yaw: Math.PI, pitch: 0.12, toast: '🌌 נוף פנורמי מדהים מקומה 3' });
  }, 4.5);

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
  // 4. גג (y = 10.5): ג׳קוזי ספא עם פרגולה + מיטות שיזוף ושייק טרופי
  // ==========================================
  makeRoundedBox(2.96, 0.88, 2.96, 0.04, darkWood, 3.6, 10.94, -1.8, { col: true });
  makeRoundedBox(1.24, 0.34, 0.50, 0.02, oak, 1.98, 10.67, -1.8, { col: true });
  for (const [px, pz, rot] of [[3.6, -3.14, 0], [3.6, -0.46, 0], [4.94, -1.8, Math.PI / 2]]) {
    const headP = makeRoundedBox(0.46, 0.09, 0.16, 0.04, matteBlack, px, 11.41, pz);
    headP.rotation.y = rot;
  }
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

  for (const lz of [2.1, 3.7]) {
    makeRoundedBox(1.88, 0.24, 0.74, 0.03, oak, 3.6, 10.64, lz, { col: true });
    const pad = makeRoundedBox(1.78, 0.09, 0.66, 0.04, linenMat, 3.6, 10.80, lz);
    makeRoundedBox(0.46, 0.09, 0.64, 0.04, oliveMat, 2.9, 10.94, lz, { rotZ: -0.42 });
    registerInteractable(pad, '☀️ שכב במיטת השיזוף', () => {
      sitPlayer({ seatPos: new THREE.Vector3(3.15, 11.24, lz), yaw: -Math.PI / 2, pitch: 0.45, isBed: true, toast: '☀️ תופס צבע על הגג!' });
    }, 4.5);
  }

  makeRoundedBox(0.46, 0.04, 0.46, 0.08, oak, 3.6, 10.92, 2.9);
  makeBox(0.06, 0.40, 0.06, matteBlack, 3.6, 10.70, 2.9);
  const drinkGrp = new THREE.Group(); drinkGrp.position.set(3.6, 10.94, 2.9); state.scene.add(drinkGrp);
  const dCup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.034, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.25 }));
  dCup.position.y = 0.07; drinkGrp.add(dCup);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.20, 6), new THREE.MeshStandardMaterial({ color: 0xec4899 }));
  straw.position.set(0.015, 0.13, 0); straw.rotation.z = -0.22; drinkGrp.add(straw);
  registerInteractable(drinkGrp, '🍹 לגום שייק טרופי', () => {
    playSimpleTone(420, 620, 0.16, 0.07);
    showToast('🍹 מנגו-פסיפלורה קר על הגג! החיים הטובים');
  }, 4.2);

  // ==========================================
  // 5. חצר מגודרת, בריכה עם גלגל ים, מנגל חי וטרמפולינה
  // ==========================================
  const grassMat = new THREE.MeshStandardMaterial({ map: createTex('grass', 1, 1), roughness: 0.95 });
  const addGrassRect = (x1, x2, z1, z2) => {
    const w = x2 - x1, d = z2 - z1;
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const geo = new THREE.PlaneGeometry(w, d);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (cx + pos.getX(i)) / 3.4, (cz - pos.getY(i)) / 3.4);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, grassMat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(cx, -0.02, cz); mesh.receiveShadow = true;
    state.scene.add(mesh);
  };
  addGrassRect(-17, 17, 6.0, 17);
  addGrassRect(-17, 17, -17, -6.0);
  addGrassRect(-17, -7.0, -6.0, 6.0);
  addGrassRect(7.0, 17, -6.0, 6.0);

  for (const [fx, fz, fw, fd] of [[0, 16, 32, 0.35], [0, -16, 32, 0.35], [16, 0, 0.35, 32], [-16, 0, 0.35, 32]]) {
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

  for (let i = 0; i < 6; i++) makeRoundedBox(2.2, 0.06, 1.15, 0.04, concrete, 2.0, 0.02, 7.1 + i * 1.45);

  const trampX = -10.5, trampZ = 10.5;
  const tramp = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.12, 24), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
  tramp.position.set(trampX, 0.56, trampZ); state.scene.add(tramp);
  const trampRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.13, 10, 28), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 }));
  trampRing.rotation.x = Math.PI / 2; trampRing.position.set(trampX, 0.59, trampZ); state.scene.add(trampRing);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8), chrome);
    leg.position.set(trampX + Math.cos(a) * 1.82, 0.28, trampZ + Math.sin(a) * 1.82); state.scene.add(leg);
  }
  state.refs.trampoline = { x: trampX, z: trampZ, r: 1.95 };

  makeBox(8.0, 0.26, 5.2, tile, 1.75, 0.13, -10.85, false);
  const poolW = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.8, roughness: 0.14 })
  );
  poolW.rotation.x = -Math.PI / 2; poolW.position.set(1.75, 0.27, -10.85); state.scene.add(poolW);
  for (const lx of [4.8, 5.25]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), chrome);
    rail.position.set(lx, 0.6, -8.55); state.scene.add(rail);
  }
  makeBox(0.45, 0.025, 0.06, chrome, 5.025, 0.42, -8.55);

  const floatie = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 12, 24), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 }));
  floatie.rotation.x = Math.PI / 2; floatie.position.set(0.6, 0.32, -11.1); state.scene.add(floatie);
  addUpdater((dt, t) => {
    floatie.position.y = 0.32 + Math.sin(t * 2.2) * 0.03;
    floatie.position.x = 0.6 + Math.sin(t * 0.5) * 0.45;
    floatie.rotation.z = Math.sin(t * 1.4) * 0.12;
  });
  state.refs.pool = { mesh: poolW, minX: -1.8, maxX: 5.3, minZ: -13.0, maxZ: -8.7 };

  const gx = -5.5, gz = -10.5;
  makeRoundedBox(1.18, 0.88, 0.68, 0.02, matteBlack, gx, 0.44, gz, { col: true });
  makeBox(1.18, 0.36, 0.06, matteBlack, gx, 1.06, gz - 0.31);
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.52), new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.9 }));
  coals.position.set(gx, 0.90, gz); state.scene.add(coals);
  for (let i = 0; i < 8; i++) makeBox(0.014, 0.012, 0.50, chrome, gx - 0.42 + i * 0.12, 0.945, gz, false, false);

  const burgerMat = new THREE.MeshStandardMaterial({ color: 0x5c2c0e, roughness: 0.85 });
  const burgersGrp = new THREE.Group(); state.scene.add(burgersGrp);
  [-0.24, 0.02, 0.28].forEach(ox => {
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.082, 0.032, 12), burgerMat);
    patty.position.set(gx + ox, 0.968, gz + 0.04); burgersGrp.add(patty);
  });

  const bbqSmoke = [];
  const bbqSmokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.32, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bbqSmokeMat);
    s.userData.ignoreRaycast = true; state.scene.add(s); bbqSmoke.push(s);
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

  const gBench = makeRoundedBox(1.55, 0.08, 0.48, 0.02, oak, -2.8, 0.46, -10.8, { col: true });
  makeRoundedBox(1.55, 0.42, 0.07, 0.02, oak, -2.8, 0.72, -11.02);
  for (const lx of [-0.66, 0.66]) makeBox(0.06, 0.44, 0.42, matteBlack, -2.8 + lx, 0.22, -10.8);
  registerInteractable(gBench, '🪑 שב על ספסל הגינה', () => {
    sitPlayer({ seatPos: new THREE.Vector3(-2.8, 1.18, -10.75), yaw: -Math.PI / 2, pitch: 0, toast: '🌳 נחים בגינה מול הבריכה' });
  }, 4.5);
}
