import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildDrawer, buildPottedPlant, toggleRoomLight
} from './base.js';

// ==========================================
// טקסטורות פרוצדורליות לסלון, שטיחים ותמונות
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

function buildWallClock(x, y, z, rotY) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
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
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(isMajor ? 0.014 : 0.008, isMajor ? 0.036 : 0.02, 0.008),
      matteBlack
    );
    tick.position.set(Math.sin(ang) * 0.175, Math.cos(ang) * 0.175, 0.024);
    tick.rotation.z = -ang; grp.add(tick);
  }

  const makeHand = (w, len, color, zOff) => {
    const pivot = new THREE.Group();
    pivot.position.z = zOff;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(w, len, 0.006),
      new THREE.MeshStandardMaterial({ color, roughness: 0.4 })
    );
    bar.position.y = len / 2 - 0.02;
    pivot.add(bar); grp.add(pivot);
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
// סינתיסייזר Lo-Fi קל ונקי לפטיפון (Web Audio API)
// ==========================================

function createVinylSynth() {
  let ctx = null;
  let timer = null;
  let step = 0;

  // מהלך אקורדים רגוע (Cmaj7 -> Am7 -> Fmaj7 -> G6)
  const chords = [
    [261.63, 329.63, 392.00, 493.88],
    [220.00, 261.63, 329.63, 392.00],
    [174.61, 220.00, 261.63, 329.63],
    [196.00, 246.94, 293.66, 329.63]
  ];

  const playChord = () => {
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = chords[step % chords.length];
    step++;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.032, now + idx * 0.045 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + 1.9);
    });
  };

  return {
    start: () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!ctx) ctx = new AudioCtx();
        if (ctx.state === 'suspended') ctx.resume();
        if (timer) clearInterval(timer);
        playChord();
        timer = setInterval(playChord, 1950);
      } catch (_) {}
    },
    stop: () => {
      if (timer) { clearInterval(timer); timer = null; }
    }
  };
}

// ==========================================
// בניית החצי המערבי: פינת כניסה, מוזיקה, ספרייה ופינת אוכל
// ==========================================

function buildWestZones(shared) {
  const {
    oak, darkWood, matteBlack, chrome,
    sofaFabric, cushionFabric, oliveMat, mustardMat, ceramicMat
  } = shared;

  // --- 1. פינת כניסה (ליד דלת הכניסה, z = 5.5) ---
  const welcomeMat = makeBox(1.12, 0.014, 0.64, new THREE.MeshStandardMaterial({ map: createWelcomeMatTex(), roughness: 0.96 }), 2.0, 0.007, 5.25, false, true);
  welcomeMat.castShadow = false;

  // ספסל כניסה מאלון עם כרית ישיבה + נעלי בית מתחת
  const bench = new THREE.Group();
  bench.position.set(-0.3, 0, 5.56);
  state.scene.add(bench);

  makeRoundedBox(1.36, 0.05, 0.42, 0.018, oak, 0, 0.42, 0, { parent: bench });
  const benchCush = makeRoundedBox(1.26, 0.075, 0.36, 0.03, cushionFabric, 0, 0.48, 0, { parent: bench });
  makeBox(1.22, 0.025, 0.32, oak, 0, 0.14, 0, false, true); // מדף נעליים תחתון (לוקאלי נוסף למטה)
  // מתקנים למקם בתוך הקבוצה:
  state.scene.remove(state.scene.children[state.scene.children.length - 1]);
  const shoeShelf = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.025, 0.32), oak);
  shoeShelf.position.set(0, 0.14, 0); bench.add(shoeShelf);

  for (const [lx, lz] of [[-0.6, -0.15], [0.6, -0.15], [-0.6, 0.15], [0.6, 0.15]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.41, 8), oak);
    leg.position.set(lx, 0.205, lz); leg.castShadow = true; bench.add(leg);
  }
  // זוג נעלי בית מתחת לספסל
  const slipperMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
  for (const sx of [-0.26, -0.11]) {
    makeRoundedBox(0.095, 0.045, 0.23, 0.022, slipperMat, sx, 0.175, 0.02, { parent: bench });
  }

  addCollider(-0.3, 0.28, 5.56, 1.38, 0.56, 0.46);
  registerInteractable(benchCush, '🪑 שב בספסל הכניסה', () => {
    sitPlayer({
      seatPos: new THREE.Vector3(-0.3, 1.15, 5.42),
      yaw: 0,
      pitch: 0,
      toast: '👟 יושב בפינת הכניסה'
    });
  }, 4.2);

  // עציץ ירוק בין הספסל לדלת הכניסה
  buildPottedPlant(0.76, 0, 5.56, 0.98);

  // מראה עגולה, מדף מפתחות ומתלה מעילים (x = -2.15, z = 5.84)
  const mirrorRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.028, 10, 28), oak);
  mirrorRim.position.set(-2.15, 1.72, 5.85);
  state.scene.add(mirrorRim);
  const mirrorGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.40, 28),
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.9, roughness: 0.08 })
  );
  mirrorGlass.position.set(-2.15, 1.72, 5.84);
  mirrorGlass.rotation.y = Math.PI;
  state.scene.add(mirrorGlass);

  // מדף כניסה צר מתחת למראה + קערת מפתחות
  makeRoundedBox(0.92, 0.04, 0.22, 0.015, oak, -2.15, 1.08, 5.75);
  makeLathe([[0, 0], [0.05, 0], [0.08, 0.025], [0.072, 0.028], [0.045, 0.008], [0, 0.008]], ceramicMat, -2.35, 1.10, 5.73, { segments: 14 });

  // צרור מפתחות הבית (pickable)
  const keysGrp = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 });
  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 6, 12), chrome);
  keyRing.rotation.x = Math.PI / 2; keyRing.position.y = 0.012; keysGrp.add(keyRing);
  for (const ang of [-0.4, 0.3]) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, 0.055), goldMat);
    k.position.set(Math.sin(ang) * 0.032, 0.012, Math.cos(ang) * 0.032);
    k.rotation.y = ang; keysGrp.add(k);
  }
  keysGrp.position.set(-2.35, 1.11, 5.73);
  state.scene.add(keysGrp);
  registerPickable(keysGrp, 'צרור מפתחות', {
    radius: 0.06,
    useLabel: '🔑 נער מפתחות',
    onUse: () => showToast('🔑 צלינג צלינג! מפתחות הבית בידיים שלך')
  });

  // משקפי שמש (pickable — אפשר להרכיב ולהוריד!)
  const shadesGrp = new THREE.Group();
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.15 });
  for (const sx of [-0.034, 0.034]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.032, 0.008), lensMat);
    lens.position.set(sx, 0.018, 0); shadesGrp.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.006, 0.008), matteBlack);
  bridge.position.set(0, 0.024, 0); shadesGrp.add(bridge);
  for (const sx of [-0.06, 0.06]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.11), matteBlack);
    arm.position.set(sx, 0.024, -0.055); shadesGrp.add(arm);
  }
  shadesGrp.position.set(-1.92, 1.10, 5.73);
  state.scene.add(shadesGrp);

  const shadesOverlay = document.createElement('div');
  shadesOverlay.style.cssText = 'position:fixed;inset:0;z-index:11;pointer-events:none;opacity:0;transition:opacity 0.25s;background:rgba(30,22,12,0.28);';
  document.body.appendChild(shadesOverlay);
  let wearingShades = false;

  registerPickable(shadesGrp, 'משקפי שמש', {
    radius: 0.07,
    useLabel: () => (wearingShades ? '🕶️ הורד משקפי שמש' : '🕶️ הרכב משקפי שמש'),
    onUse: () => {
      wearingShades = !wearingShades;
      shadesOverlay.style.opacity = wearingShades ? '1' : '0';
      showToast(wearingShades ? '🕶️ סטייל! העולם נראה קול יותר' : '👀 הורדת את משקפי השמש');
    }
  });

  // מתלה מעילים קיר ליד הספסל (x = -0.3, z = 5.86)
  makeBox(0.95, 0.09, 0.03, oak, -0.3, 1.66, 5.86, false, true);
  for (let i = 0; i < 4; i++) {
    const hx = -0.66 + i * 0.24;
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8), matteBlack);
    peg.rotation.x = Math.PI / 2; peg.position.set(hx, 1.66, 5.81);
    state.scene.add(peg);
  }
  // מעיל תלוי + כובע
  makeRoundedBox(0.32, 0.72, 0.10, 0.04, oliveMat, -0.66, 1.24, 5.78);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.014, 14), mustardMat);
  hatBrim.rotation.x = Math.PI / 2 - 0.2; hatBrim.position.set(0.06, 1.72, 5.78); state.scene.add(hatBrim);
  const hatTop = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mustardMat);
  hatTop.rotation.x = -Math.PI / 2 + 0.2; hatTop.position.set(0.06, 1.72, 5.77); state.scene.add(hatTop);

  // --- 2. פינת מוזיקה וקריאה (דרום-מערב: x = -5.4, z = 3.8..5.6) ---
  const credX = -5.35, credZ = 5.56;
  makeRoundedBox(1.42, 0.56, 0.46, 0.025, darkWood, credX, 0.44, credZ, { col: true });
  for (const [lx, lz] of [[-0.6, -0.16], [0.6, -0.16], [-0.6, 0.16], [0.6, 0.16]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.18, 8), matteBlack);
    leg.position.set(credX + lx, 0.09, credZ + lz); state.scene.add(leg);
  }

  // פטיפון ויניל עובד (Web Audio API)
  const ttGrp = new THREE.Group();
  ttGrp.position.set(credX - 0.18, 0.72, credZ - 0.02);
  state.scene.add(ttGrp);

  const ttBase = makeRoundedBox(0.46, 0.065, 0.38, 0.015, oak, 0, 0.032, 0, { parent: ttGrp });
  const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.014, 24), matteBlack);
  platter.position.set(-0.04, 0.072, 0); ttGrp.add(platter);

  const vinylGrp = new THREE.Group();
  vinylGrp.position.set(-0.04, 0.082, 0);
  ttGrp.add(vinylGrp);
  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.148, 0.005, 24),
    new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.25, metalness: 0.35 })
  );
  vinylGrp.add(vinylDisc);
  const vinylLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.007, 16),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 })
  );
  vinylGrp.add(vinylLabel);
  // פס לבן עדין על התווית כדי שיראו היטב את הסיבוב
  const labelDot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.008), ceramicMat);
  labelDot.position.x = 0.02; vinylGrp.add(labelDot);

  const armPivot = new THREE.Group();
  armPivot.position.set(0.17, 0.09, 0.12);
  ttGrp.add(armPivot);
  const armBar = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 6), chrome);
  armBar.rotation.x = Math.PI / 2; armBar.position.set(0, 0, -0.11); armPivot.add(armBar);
  const armHead = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.032), matteBlack);
  armHead.position.set(0, -0.004, -0.23); armPivot.add(armHead);

  // רמקול מדף קטן + ארגז תקליטים ליד הפטיפון
  makeRoundedBox(0.22, 0.30, 0.20, 0.015, matteBlack, credX + 0.44, 0.87, credZ - 0.02);
  const spkCone = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.012, 16), new THREE.MeshStandardMaterial({ color: 0x334155 }));
  spkCone.rotation.x = Math.PI / 2; spkCone.position.set(credX + 0.44, 0.83, credZ - 0.122); state.scene.add(spkCone);
  const spkTweet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 12), mustardMat);
  spkTweet.rotation.x = Math.PI / 2; spkTweet.position.set(credX + 0.44, 0.94, credZ - 0.122); state.scene.add(spkTweet);

  const synth = createVinylSynth();
  let vinylPlaying = false;
  let armAngle = 0;

  registerInteractable(
    ttGrp,
    () => (vinylPlaying ? '🎵 עצור פטיפון' : '🎵 נגן תקליט ויניל'),
    () => {
      if (!state.powerOn) { showToast('🔌 אין חשמל לפטיפון'); return; }
      vinylPlaying = !vinylPlaying;
      if (vinylPlaying) {
        synth.start();
        showToast('🎵 Lo-Fi בוויניל ממלא את הסלון');
      } else {
        synth.stop();
        showToast('⏸️ הפטיפון נעצר');
      }
    },
    4.5
  );

  addUpdater((dt) => {
    if (vinylPlaying && !state.powerOn) {
      vinylPlaying = false;
      synth.stop();
    }
    const targetAng = vinylPlaying ? 0.44 : 0.0;
    armAngle += (targetAng - armAngle) * Math.min(1, dt * 5);
    armPivot.rotation.y = armAngle;
    if (vinylPlaying) vinylGrp.rotation.y -= dt * 3.4;
  });

  // שטיח עגול + כורסת קריאה מפנקת
  const roundRug = new THREE.Mesh(
    new THREE.CylinderGeometry(1.08, 1.08, 0.014, 28),
    new THREE.MeshStandardMaterial({ color: 0xe2d9cb, roughness: 0.96 })
  );
  roundRug.position.set(-5.45, 0.007, 3.85);
  roundRug.receiveShadow = true;
  state.scene.add(roundRug);

  const readChair = new THREE.Group();
  readChair.position.set(-5.45, 0, 3.85);
  readChair.rotation.y = Math.PI * 0.15;
  state.scene.add(readChair);

  for (const [lx, lz] of [[-0.28, -0.26], [0.28, -0.26], [-0.28, 0.26], [0.28, 0.26]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.22, 8), oak);
    leg.position.set(lx, 0.11, lz); leg.castShadow = true; readChair.add(leg);
  }
  const rSeat = makeRoundedBox(0.72, 0.18, 0.70, 0.06, oliveMat, 0, 0.31, 0, { parent: readChair });
  makeRoundedBox(0.70, 0.46, 0.18, 0.07, oliveMat, 0, 0.60, -0.26, { parent: readChair, rotX: -0.15 });
  for (const ax of [-0.33, 0.33]) {
    makeRoundedBox(0.09, 0.26, 0.62, 0.035, oak, ax, 0.47, -0.02, { parent: readChair });
  }
  addCollider(-5.45, 0.45, 3.85, 0.78, 0.9, 0.78);
  registerInteractable(rSeat, '📖 שב בפינת הקריאה', () => {
    sitPlayer({
      seatPos: new THREE.Vector3(-5.42, 1.15, 3.88),
      yaw: Math.PI,
      pitch: 0,
      toast: '📖 פינת קריאה ומוזיקה'
    });
  }, 4.2);

  // --- 3. ספרייה סקנדינבית לאורך הקיר המערבי (x = -6.62, z = 0.6) ---
  const bsX = -6.64, bsZ = 0.6;
  const bsW = 2.08, bsH = 2.15, bsD = 0.36;
  addCollider(bsX, bsH / 2, bsZ, bsD, bsH, bsW);

  // עמודי מתכת שחורים + 5 מדפי עץ אלון
  for (const sz of [-bsW / 2 + 0.04, 0, bsW / 2 - 0.04]) {
    makeBox(0.03, bsH, 0.03, matteBlack, bsX - bsD / 2 + 0.04, bsH / 2, bsZ + sz, false, true);
    makeBox(0.03, bsH, 0.03, matteBlack, bsX + bsD / 2 - 0.04, bsH / 2, bsZ + sz, false, true);
  }
  const shelfYs = [0.22, 0.70, 1.18, 1.66, 2.12];
  shelfYs.forEach(sy => {
    makeBox(bsD, 0.036, bsW, oak, bsX, sy, bsZ, false, true);
  });

  // ספרים צבעוניים מסודרים על המדפים + אגרטל קרמי
  const bookPalette = [0x3b4d3b, 0x9a3412, 0x1e3a5f, 0xd4a03e, 0x5c4033, 0x475569, 0x7c2d12];
  [0.24, 0.72, 1.20, 1.68].forEach((by, rowIdx) => {
    for (let i = 0; i < 9; i++) {
      if (rowIdx === 2 && i === 4) continue; // מקום פנוי ליומן הבית
      const bh = 0.22 + ((i * 7 + rowIdx * 3) % 5) * 0.025;
      const bw = 0.038 + (i % 3) * 0.01;
      const bz = bsZ - 0.86 + i * 0.21 + (rowIdx % 2) * 0.04;
      makeBox(0.22, bh, bw, new THREE.MeshStandardMaterial({ color: bookPalette[(i + rowIdx * 2) % bookPalette.length], roughness: 0.78 }), bsX + 0.02, by + bh / 2, bz, false, true);
    }
  });
  makeLathe([[0, 0], [0.05, 0], [0.085, 0.08], [0.055, 0.22], [0.062, 0.25]], ceramicMat, bsX + 0.02, 1.68, bsZ + 0.84, { segments: 14 });

  // יומן הבית המסתורי (אינטראקציה עם רמזים עדינים לסודות הבית)
  const journal = makeRoundedBox(0.24, 0.28, 0.055, 0.01, new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.55 }), bsX + 0.06, 1.34, bsZ - 0.02);
  const journalEntries = [
    '📖 יומן הבית: "שמועות אומרות שבמרתף יש ספר אחד שלא דומה לאחרים..."',
    '📖 יומן הבית: "מהטלסקופ בקומה 3 רואים לפעמים דברים מוזרים מרחפים באופק..."',
    '📖 יומן הבית: "הבריסטה במטבח מתעקש על ספל נקי — אחרת אל תנסו אפילו."'
  ];
  let entryIdx = 0;
  registerInteractable(journal, '📖 עיין ביומן הבית', () => {
    showToast(journalEntries[entryIdx % journalEntries.length]);
    entryIdx++;
  }, 4.2);

  buildPottedPlant(-6.45, 0, -1.15, 1.05);

  // --- 4. פינת אוכל סקנדינבית (צפון-מערב, ליד המטבח: x = -1.4, z = -4.4) ---
  const dtX = -1.4, dtZ = -4.4;
  makeRoundedBox(1.56, 0.055, 0.92, 0.08, oak, dtX, 0.76, dtZ, { col: true });
  for (const [lx, lz] of [[-0.64, -0.34], [0.64, -0.34], [-0.64, 0.34], [0.64, 0.34]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.74, 8), oak);
    leg.position.set(dtX + lx, 0.37, dtZ + lz); leg.castShadow = true; state.scene.add(leg);
  }
  // ראנר פשתן ואגרטל מרכזי על שולחן האוכל
  makeBox(1.36, 0.006, 0.28, cushionFabric, dtX, 0.79, dtZ, false, false);
  makeLathe([[0, 0], [0.05, 0], [0.08, 0.07], [0.06, 0.17], [0.04, 0.22], [0.05, 0.25]], ceramicMat, dtX, 0.795, dtZ, { segments: 14 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.55;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22, 6), oliveMat);
    stem.position.set(dtX + Math.cos(a) * 0.03, 1.04, dtZ + Math.sin(a) * 0.03);
    stem.rotation.z = Math.cos(a) * 0.25; stem.rotation.x = Math.sin(a) * 0.25;
    state.scene.add(stem);
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), i % 2 ? mustardMat : ceramicMat);
    bud.position.set(dtX + Math.cos(a) * 0.06, 1.15, dtZ + Math.sin(a) * 0.06);
    state.scene.add(bud);
  }

  // 4 כיסאות אוכל מעוגלים הניתנים לישיבה
  const buildDiningChair = (cx, cz, rotY, sitYaw, idx) => {
    const ch = new THREE.Group();
    ch.position.set(cx, 0, cz);
    ch.rotation.y = rotY;
    state.scene.add(ch);
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.011, 0.45, 8), oak);
      leg.position.set(lx, 0.225, lz); leg.castShadow = true; ch.add(leg);
    }
    const seat = makeRoundedBox(0.44, 0.05, 0.44, 0.035, cushionFabric, 0, 0.46, 0, { parent: ch });
    makeRoundedBox(0.42, 0.38, 0.05, 0.035, oak, 0, 0.68, -0.20, { parent: ch });
    addCollider(cx, 0.42, cz, 0.46, 0.85, 0.46);
    registerInteractable(seat, `🪑 שב בשולחן האוכל`, () => {
      sitPlayer({
        seatPos: new THREE.Vector3(cx, 1.16, cz),
        yaw: sitYaw,
        pitch: 0,
        toast: '🍽️ יושב בפינת האוכל'
      });
    }, 4.0);
  };

  buildDiningChair(dtX - 0.42, dtZ - 0.62, 0, Math.PI, 1);
  buildDiningChair(dtX + 0.42, dtZ - 0.62, 0, Math.PI, 2);
  buildDiningChair(dtX - 0.42, dtZ + 0.62, Math.PI, 0, 3);
  buildDiningChair(dtX + 0.42, dtZ + 0.62, Math.PI, 0, 4);

  // טריפטיך 3 תמונות סקנדינביות ממוסגרות על הקיר הצפוני מעל פינת האוכל
  for (let i = 0; i < 3; i++) {
    const px = dtX + (i - 1) * 0.74;
    makeBox(0.58, 0.82, 0.035, oak, px, 1.85, -5.85, false, true);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.50, 0.74),
      new THREE.MeshStandardMaterial({ map: createScandiArtTex(i), roughness: 0.7 })
    );
    art.position.set(px, 1.85, -5.825);
    state.scene.add(art);
  }
}

export function buildLivingRoom() {
  const { oak, darkWood, matteBlack, chrome, worldPlaster } = getMats();

  const sofaFabric = new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.92 });
  const cushionFabric = new THREE.MeshStandardMaterial({ color: 0xe3dbd0, roughness: 0.94 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd4a03e, roughness: 0.88 });
  const throwMat = new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.95 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.82 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf4efe8, roughness: 0.45, side: THREE.DoubleSide });

  // בניית החצי המערבי (כניסה, מוזיקה וקריאה, ספרייה ופינת אוכל)
  buildWestZones({
    oak, darkWood, matteBlack, chrome,
    sofaFabric, cushionFabric, oliveMat, mustardMat, ceramicMat
  });

  // ==========================================
  // 1. שטיח סקנדינבי גיאומטרי
  // ==========================================
  const rugMat = new THREE.MeshStandardMaterial({ map: createRugTex(), roughness: 0.96 });
  const rug = makeBox(3.2, 0.016, 3.6, rugMat, 4.75, 0.008, 2.95, false, true);
  rug.castShadow = false;

  // ==========================================
  // 2. קיר מדיה שטוח על הקיר המזרחי (x = 7.0, z = 3.1)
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
    leg.position.set(lx, 0.09, lz);
    tvStand.add(leg);
  }
  addCollider(6.58, 0.29, tvZ, 0.54, 0.58, 2.48);

  buildDrawer(tvStand, -0.58, 0.37, 0.04, 1.02, 0.3, 0.44, 'מגירת מזנון', [
    { name: 'שלט טלוויזיה', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.18), new THREE.MeshStandardMaterial({ color: 0x111827 })) },
    { name: 'שלט גיימינג', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0x2563eb })) }
  ]);
  buildDrawer(tvStand, 0.58, 0.37, 0.04, 1.02, 0.3, 0.44, 'מגירת מזנון', [
    { name: 'נר ריחני', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xfef08a })) },
    { name: 'מיני גלובוס', make: () => new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), new THREE.MeshStandardMaterial({ color: 0x0ea5e9 })) }
  ]);

  makeLathe([[0, 0], [0.05, 0], [0.095, 0.03], [0.11, 0.08], [0.095, 0.085], [0.08, 0.035], [0, 0.02]], ceramicMat, 6.55, 0.58, tvZ - 0.92, { segments: 14 });
  buildPottedPlant(6.48, 0, 5.18, 1.12);

  // ==========================================
  // 3. קמין אדריכלי בנוי על הקיר המזרחי (z = 0.0)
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
  [
    [0.2, -0.8], [0.2, -0.68], [0.2, -0.57],
    [0.31, -0.75], [0.31, -0.63],
    [0.42, -0.7]
  ].forEach(([ly, lz], idx) => {
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.055, 0.38, 7),
      [barkMat, splitWoodMat, splitWoodMat]
    );
    log.rotation.z = Math.PI / 2; log.rotation.x = idx * 0.4;
    log.position.set(6.58, ly, fpZ + lz); state.scene.add(log);
  });

  const fireBrickMat = new THREE.MeshStandardMaterial({ color: 0x4a342a, roughness: 0.95 });
  makeBox(0.12, 0.72, 1.06, fireBrickMat, 6.82, 0.48, fpZ + 0.17, false, false);
  makeBox(0.42, 0.04, 1.04, stoneDark, 6.58, 0.14, fpZ + 0.17, false, false);

  for (let i = 0; i < 5; i++) {
    makeBox(0.32, 0.022, 0.025, matteBlack, 6.58, 0.2, fpZ - 0.1 + i * 0.14, false, false);
  }
  makeBox(0.025, 0.025, 0.68, matteBlack, 6.45, 0.19, fpZ + 0.18, false, false);

  for (const [lz, rot] of [[0.02, 0.15], [0.18, -0.08], [0.34, -0.18]]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.38, 8), barkMat);
    log.rotation.z = Math.PI / 2; log.rotation.y = rot;
    log.position.set(6.56, 0.26, fpZ + lz); state.scene.add(log);
  }
  const embers = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.05, 0.64),
    new THREE.MeshBasicMaterial({ color: 0xea580c })
  );
  embers.position.set(6.57, 0.18, fpZ + 0.18); state.scene.add(embers);

  const screenGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.16, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false })
  );
  screenGlass.position.set(6.32, 0.31, fpZ + 0.17);
  screenGlass.rotation.y = -Math.PI / 2;
  screenGlass.userData.ignoreRaycast = true;
  state.scene.add(screenGlass);

  const fireGroup = new THREE.Group();
  fireGroup.position.set(6.56, 0.3, fpZ + 0.18);
  state.scene.add(fireGroup);

  const flames = [];
  const outerFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72, depthWrite: false });
  const innerFlameMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const fz = (i - 2) * 0.125;
    const fx = i % 2 ? 0.025 : -0.025;
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 7), outerFlameMat);
    outer.position.set(fx, 0.15, fz); outer.userData.ignoreRaycast = true;
    fireGroup.add(outer); flames.push(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.22, 6), innerFlameMat);
    inner.position.set(fx - 0.01, 0.1, fz); inner.userData.ignoreRaycast = true;
    fireGroup.add(inner); flames.push(inner);
  }

  const fireGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.95),
    new THREE.MeshBasicMaterial({
      map: createFireGlowTex(), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    })
  );
  fireGlow.position.set(-0.18, 0.18, 0);
  fireGlow.rotation.y = -Math.PI / 2;
  fireGlow.userData.ignoreRaycast = true;
  fireGroup.add(fireGlow);

  const sparks = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    sp.position.set(0, 0.18 + i * 0.07, (Math.random() - 0.5) * 0.42);
    sp.userData.ignoreRaycast = true;
    fireGroup.add(sp); sparks.push(sp);
  }

  state.refs.fireplace = { group: fireGroup, flames, on: true };
  addUpdater((dt, t) => {
    if (!state.refs.fireplace.on) return;
    fireGlow.material.opacity = 0.78 + Math.sin(t * 9) * 0.14;
    sparks.forEach((sp, i) => {
      sp.position.y = 0.14 + ((t * 0.52 + i * 0.18) % 0.52);
      sp.position.z = Math.sin(t * 3.2 + i * 2) * 0.24;
    });
  });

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
  // 4. ספה סקנדינבית מעוגלת (מחוברת ל-sitPlayer)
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

  for (const cx of [-0.74, 0, 0.74]) {
    makeRoundedBox(0.72, 0.15, 0.7, 0.055, cushionFabric, cx, 0.45, 0.06, { parent: sofa });
    makeRoundedBox(0.7, 0.38, 0.17, 0.065, cushionFabric, cx, 0.68, -0.18, { parent: sofa, rotX: -0.14 });
  }

  makeRoundedBox(0.36, 0.34, 0.13, 0.06, oliveMat, -0.88, 0.68, -0.05, { parent: sofa, rotY: 0.35, rotZ: 0.12 });
  makeRoundedBox(0.34, 0.32, 0.12, 0.06, mustardMat, 0.88, 0.67, -0.05, { parent: sofa, rotY: -0.32, rotZ: -0.14 });
  makeRoundedBox(0.32, 0.28, 0.11, 0.05, oliveMat, 0.62, 0.64, -0.03, { parent: sofa, rotY: -0.18, rotZ: 0.08 });

  makeRoundedBox(0.24, 0.05, 0.56, 0.02, throwMat, -1.18, 0.72, 0.04, { parent: sofa });
  makeRoundedBox(0.045, 0.42, 0.52, 0.02, throwMat, -1.29, 0.52, 0.04, { parent: sofa });

  addCollider(3.38, 0.48, tvZ, 0.96, 0.96, 2.58);
  registerInteractable(sBase, '🛋️ שב על הספה', () => {
    sitPlayer({
      seatPos: new THREE.Vector3(3.48, 1.16, tvZ),
      yaw: -Math.PI / 2,
      pitch: 0,
      toast: '🛋️ יושב בסלון'
    });
  });

  // ==========================================
  // 5. שולחן קפה + כורסה מול הקמין + מנורת קשת
  // ==========================================
  const tableX = 4.92, tableZ = tvZ;
  makeRoundedBox(0.76, 0.045, 1.32, 0.14, oak, tableX, 0.42, tableZ, { col: true });
  for (const [lx, lz] of [[-0.26, -0.48], [0.26, -0.48], [-0.26, 0.48], [0.26, 0.48]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.4, 8), matteBlack);
    leg.position.set(tableX + lx, 0.2, tableZ + lz); leg.castShadow = true; state.scene.add(leg);
  }
  makeBox(0.22, 0.032, 0.28, new THREE.MeshStandardMaterial({ color: 0x3b4d3b, roughness: 0.8 }), tableX - 0.08, 0.46, tableZ - 0.26);
  makeBox(0.19, 0.028, 0.24, new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.8 }), tableX - 0.07, 0.49, tableZ - 0.24);
  makeLathe([[0, 0], [0.08, 0], [0.13, 0.015], [0.13, 0.035], [0.115, 0.035], [0.09, 0.015], [0, 0.01]], ceramicMat, tableX + 0.06, 0.445, tableZ + 0.26, { segments: 14 });
  makeBox(0.055, 0.08, 0.055, mustardMat, tableX + 0.06, 0.495, tableZ + 0.26, false, false);

  const chair = new THREE.Group();
  chair.position.set(4.32, 0, 0.85);
  chair.rotation.y = Math.PI * 0.34;
  state.scene.add(chair);

  for (const [lx, lz] of [[-0.3, -0.28], [0.3, -0.28], [-0.3, 0.28], [0.3, 0.28]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.22, 8), oak);
    leg.position.set(lx, 0.11, lz); leg.castShadow = true; chair.add(leg);
  }
  const cSeat = makeRoundedBox(0.74, 0.18, 0.72, 0.06, cushionFabric, 0, 0.31, 0, { parent: chair });
  makeRoundedBox(0.72, 0.46, 0.18, 0.07, sofaFabric, 0, 0.6, -0.27, { parent: chair, rotX: -0.15 });
  for (const ax of [-0.34, 0.34]) {
    makeRoundedBox(0.1, 0.28, 0.66, 0.04, oak, ax, 0.48, -0.02, { parent: chair });
  }
  makeRoundedBox(0.28, 0.26, 0.1, 0.05, mustardMat, 0.06, 0.54, -0.12, { parent: chair, rotZ: -0.1 });
  addCollider(4.32, 0.45, 0.85, 0.8, 0.9, 0.8);
  registerInteractable(cSeat, '🪑 שב בכורסה מול הקמין', () => {
    sitPlayer({
      seatPos: new THREE.Vector3(4.38, 1.15, 0.85),
      yaw: -Math.PI * 0.38,
      pitch: 0,
      toast: '🔥 יושב מול הקמין'
    });
  });

  const lampGrp = new THREE.Group();
  lampGrp.position.set(3.02, 0, 4.78);
  lampGrp.rotation.y = -Math.PI * 0.22;
  state.scene.add(lampGrp);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 16), stoneDark);
  lampBase.position.y = 0.025; lampBase.castShadow = true; lampGrp.add(lampBase);

  makeTube([
    [0, 0.05, 0], [0, 1.35, 0], [0.14, 1.95, 0], [0.52, 2.22, 0], [0.86, 2.08, 0], [0.92, 1.92, 0]
  ], 0.015, matteBlack, { parent: lampGrp, tubularSegments: 16, radialSegments: 7 });

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xf7f1e3, emissive: 0xffe4b5, emissiveIntensity: 0.42,
    roughness: 0.6, side: THREE.DoubleSide
  });
  makeLathe([[0.03, 0.24], [0.11, 0.2], [0.18, 0.06], [0.19, 0]], shadeMat, 0.92, 1.68, 0, { parent: lampGrp, segments: 16 });

  let lampOn = true;
  registerInteractable(lampGrp, () => (lampOn ? '🛋️ כבה מנורת רצפה' : '🛋️ הדלק מנורת רצפה'), () => {
    lampOn = !lampOn;
    shadeMat.emissiveIntensity = lampOn ? 0.42 : 0.0;
  }, 4.5);

  // ==========================================
  // 6. וילונות בצידי חלון הסלון
  // ==========================================
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.86, 10), matteBlack);
  rod.rotation.z = Math.PI / 2; rod.position.set(4.8, 2.74, 5.76); state.scene.add(rod);

  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xf7f3eb, transparent: true, opacity: 0.72,
    roughness: 0.95, side: THREE.DoubleSide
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
