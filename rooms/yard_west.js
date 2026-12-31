import {
  THREE, state, addCollider, registerInteractable,
  addUpdater, showToast, sitPlayer, registerAudio
} from '../engine.js';
import {
  makeBox, makeRoundedBox, makeTube, placeModel
} from './base.js';
import { playSimpleTone } from './basement_games.js';

function addLocalBox(parent, w, h, d, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const pickQuip = (arr, ref) => {
  const msg = arr[ref.i % arr.length];
  ref.i++;
  return msg;
};

// ==========================================
// 1. פינת מדורה (Firepit) + סאונד פצפוץ + ספסלים + צליית מרשמלו
// ==========================================
function buildFirepitZone(mats) {
  const { oak, darkWood } = mats;
  const cx = -11.4, cz = 0.0;
  const baseY = 0.06;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x646b73, roughness: 0.92 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.95 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.9 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd4a03e, roughness: 0.88 });

  const ringR = 0.82;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const st = makeRoundedBox(0.42, 0.34, 0.28, 0.04, i % 2 === 0 ? stoneMat : darkStoneMat,
      cx + Math.cos(a) * ringR, baseY + 0.17, cz + Math.sin(a) * ringR);
    st.rotation.y = -a + Math.PI / 2;
  }
  addCollider(cx, baseY + 0.35, cz, 1.9, 0.7, 1.9);

  const ashBed = new THREE.Mesh(
    new THREE.CylinderGeometry(ringR - 0.12, ringR - 0.12, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.98 })
  );
  ashBed.position.set(cx, baseY + 0.06, cz);
  state.scene.add(ashBed);

  const embersMat = new THREE.MeshStandardMaterial({
    color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 1.0, roughness: 0.85
  });
  const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.09, 14), embersMat);
  embers.position.set(cx, baseY + 0.14, cz);
  state.scene.add(embers);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4 + 0.2;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.92, 8), barkMat);
    log.position.set(cx + Math.cos(a) * 0.08, baseY + 0.28, cz + Math.sin(a) * 0.08);
    log.rotation.z = Math.PI / 2 - 0.32;
    log.rotation.y = a;
    log.castShadow = true;
    state.scene.add(log);
  }

  const fireGrp = new THREE.Group();
  fireGrp.position.set(cx, baseY + 0.22, cz);
  state.scene.add(fireGrp);

  const outerMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78, depthWrite: false });
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, depthWrite: false });
  const flames = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const r = i === 0 ? 0 : 0.17;
    const h = i === 0 ? 0.64 : 0.44 + (i % 2) * 0.1;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(i === 0 ? 0.18 : 0.12, h, 7), i % 2 === 0 ? outerMat : innerMat);
    cone.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    cone.userData.ignoreRaycast = true;
    fireGrp.add(cone);
    flames.push({ mesh: cone, baseH: h, phase: i * 1.4 });
  }

  const sparks = [];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), sparkMat);
    sp.userData.ignoreRaycast = true;
    fireGrp.add(sp);
    sparks.push(sp);
  }

  const fireLight = new THREE.PointLight(0xff8c38, 12, 13, 1.4);
  fireLight.position.set(cx, baseY + 0.95, cz);
  state.scene.add(fireLight);

  let fireAudio = null;
  let fireAudioVol = 0;
  let audioUnlocked = false;
  const unlockFireAudio = () => { audioUnlocked = true; };
  window.addEventListener('pointerdown', unlockFireAudio, { once: true });
  window.addEventListener('keydown', unlockFireAudio, { once: true });

  const ensureFireAudio = () => {
    if (!fireAudio) {
      fireAudio = new Audio('./assets/audio/fire_crackle.mp3');
      fireAudio.loop = true;
      fireAudio.preload = 'none';
      fireAudio.volume = 0;
      registerAudio(fireAudio, 'ambient');
    }
    return fireAudio;
  };

  const fireOnQuips = [
    '🔥 האש נדלקה. חסר רק מישהו עם גיטרה שיודע שלוש אקורדים',
    '🔥 ריח של עשן שיישאר בבגדים עד יום שלישי',
    '🔥 מדורה לתפארת. אפילו הגחלים מרוצות מעצמן'
  ];
  const fireOffQuips = [
    '🧯 האש כובתה. השכנים נושמים לרווחה',
    '🧯 סוף קומזיץ. נשארו רק גחלים ופילוסופיה'
  ];
  const fOnQ = { i: 0 }, fOffQ = { i: 0 };

  let fireOn = true;
  const fireHit = makeBox(1.85, 0.95, 1.85, new THREE.MeshBasicMaterial({ visible: false }), cx, baseY + 0.48, cz, false, false);
  registerInteractable(fireHit, () => (fireOn ? '🧯 כבה מדורה' : '🔥 הדלק מדורה'), () => {
    audioUnlocked = true;
    fireOn = !fireOn;
    fireGrp.visible = fireOn;
    if (!fireOn) {
      embersMat.emissiveIntensity = 0;
      fireLight.intensity = 0;
    }
    playSimpleTone(fireOn ? 280 : 180, fireOn ? 460 : 110, 0.14, 0.07);
    showToast(fireOn ? pickQuip(fireOnQuips, fOnQ) : pickQuip(fireOffQuips, fOffQ));
  }, 4.8);

  const benchQuips = [
    '🔥 המקום הכי חם בגינה — ולא משנה לאן העשן פונה, הוא תמיד עליך',
    '🔥 זמן טוב לבהות בלהבות ולהרגיש עמוק',
    '🔥 ספסל של אנשים שלא ממהרים לשום מקום'
  ];
  const benchQ = { i: 0 };

  const benchAngles = [Math.PI, -Math.PI * 0.62, Math.PI * 0.62];
  benchAngles.forEach((ang, idx) => {
    const r = 2.38;
    const bx = cx + Math.cos(ang) * r;
    const bz = cz + Math.sin(ang) * r;
    const faceYaw = Math.atan2(cx - bx, cz - bz);

    const bGrp = new THREE.Group();
    bGrp.position.set(bx, baseY, bz);
    bGrp.rotation.y = faceYaw;
    state.scene.add(bGrp);

    const seat = makeRoundedBox(1.52, 0.07, 0.46, 0.02, oak, 0, 0.44, 0, { parent: bGrp });
    for (const lx of [-0.60, 0.60]) {
      addLocalBox(bGrp, 0.08, 0.42, 0.38, darkWood, lx, 0.21, 0, true);
    }
    makeRoundedBox(0.40, 0.12, 0.36, 0.04, idx % 2 === 0 ? oliveMat : mustardMat, -0.44, 0.52, -0.02, { parent: bGrp, rotY: 0.12 });
    makeRoundedBox(0.38, 0.12, 0.34, 0.04, idx % 2 === 0 ? mustardMat : oliveMat, 0.46, 0.52, -0.02, { parent: bGrp, rotY: -0.15 });

    addCollider(bx, baseY + 0.26, bz, 1.35, 0.52, 1.35);

    const lookYaw = Math.atan2(-(cx - bx), -(cz - bz));
    registerInteractable(seat, '🔥 שב ליד המדורה', () => {
      sitPlayer({
        seatPos: new THREE.Vector3(bx, baseY + 1.15, bz),
        yaw: lookYaw,
        pitch: -0.08,
        standLabel: '🧍 קום מהספסל',
        toast: pickQuip(benchQuips, benchQ)
      });
    }, 4.5);
  });

  // --- עמדת צליית מרשמלו ---
  const sx = cx + 1.75, sz = cz - 1.55;
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.48, 12), barkMat);
  stump.position.set(sx, baseY + 0.24, sz); stump.castShadow = true; state.scene.add(stump);
  addCollider(sx, baseY + 0.24, sz, 0.56, 0.48, 0.56);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.09, 14), new THREE.MeshStandardMaterial({ color: 0xf4efe8, roughness: 0.4 }));
  bowl.position.set(sx, baseY + 0.525, sz); state.scene.add(bowl);

  const mallowWhite = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.7 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.036, 10), mallowWhite);
    m.position.set(sx + Math.cos(a) * 0.06, baseY + 0.565, sz + Math.sin(a) * 0.06);
    m.rotation.z = 0.4 * (i % 2 ? 1 : -1);
    state.scene.add(m);
  }

  const roastPivot = new THREE.Group();
  roastPivot.position.set(cx + 0.92, baseY + 0.62, cz - 0.82);
  roastPivot.rotation.y = Math.atan2(-0.92, 0.82);
  roastPivot.visible = false;
  state.scene.add(roastPivot);

  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 1.05, 6), oak);
  stick.rotation.x = Math.PI / 2;
  stick.position.z = 0.42;
  roastPivot.add(stick);

  const roastMallowMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.6 });
  const roastMallow = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.048, 12), roastMallowMat);
  roastMallow.rotation.x = Math.PI / 2;
  roastMallow.position.z = 0.93;
  roastPivot.add(roastMallow);

  let roastTimer = 0;
  const mallowQ = { i: 0 };
  const mallowQuips = [
    '🍡 זהוב מבחוץ, נמס מבפנים. נס קולינרי שלא נשרף',
    '🍡 כמעט הפך לפחם, אבל עצרנו בשנייה הנכונה',
    '🍡 טעם של קומזיץ וסוכר טהור',
    '🍡 שף מרשמלו מוסמך. תואר שאין מה לעשות איתו'
  ];

  const mallowHit = makeBox(0.55, 0.65, 0.55, new THREE.MeshBasicMaterial({ visible: false }), sx, baseY + 0.35, sz, false, false);
  registerInteractable(mallowHit, '🍡 צלה מרשמלו', () => {
    if (!fireOn) { showToast('🥶 מרשמלו על אפר קר זה כבר סתם ממתק עצוב'); return; }
    if (roastTimer > 0) return;
    roastTimer = 2.4;
    roastMallowMat.color.setHex(0xfffbeb);
    roastPivot.visible = true;
    playSimpleTone(420, 560, 0.1, 0.06);
  }, 4.5);

  const whiteCol = new THREE.Color(0xfffbeb);
  const toastedCol = new THREE.Color(0xc2782e);

  addUpdater((dt, t) => {
    if (roastTimer > 0) {
      roastTimer = Math.max(0, roastTimer - dt);
      const u = 1 - roastTimer / 2.4;
      roastPivot.rotation.z = Math.sin(t * 7) * 0.18;
      roastPivot.position.y = baseY + 0.62 + Math.sin(t * 4) * 0.03;
      roastMallowMat.color.lerpColors(whiteCol, toastedCol, Math.min(1, u * 1.15));
      if (roastTimer === 0) {
        roastPivot.visible = false;
        playSimpleTone(540, 780, 0.14, 0.07);
        showToast(pickQuip(mallowQuips, mallowQ));
      }
    }

    if (fireOn) {
      embersMat.emissiveIntensity = 0.85 + Math.sin(t * 5.2) * 0.2;
      fireLight.intensity = 10.5 + Math.sin(t * 11.5) * 2.2 + Math.cos(t * 7.3) * 1.1;
      flames.forEach((f) => {
        const s = 0.82 + Math.sin(t * 13 + f.phase) * 0.28;
        f.mesh.scale.set(0.92 + Math.cos(t * 9 + f.phase) * 0.1, s, 0.92 + Math.sin(t * 8 + f.phase) * 0.1);
      });
      sparks.forEach((sp, i) => {
        const p = (t * 0.55 + i * 0.125) % 1;
        sp.position.set(Math.sin(t * 3.1 + i * 1.7) * (0.22 + p * 0.25), 0.25 + p * 1.45, Math.cos(t * 2.7 + i * 1.3) * (0.22 + p * 0.25));
      });
    }

    if (!audioUnlocked) return;
    const p = state.player.pos;
    const dist = Math.hypot(p.x - cx, p.z - cz);
    const onGroundFloor = p.y > -1.0 && p.y < 2.8;
    const muted = state.ambientMuted || state.pageHidden || document.hidden;
    const targetVol = (fireOn && !muted && onGroundFloor && state.isOutside() && dist < 11.5)
      ? Math.max(0, 1 - Math.max(0, dist - 2.2) / 9.3) * 0.42
      : 0;

    if (targetVol > 0 && !fireAudio) ensureFireAudio();
    if (!fireAudio) return;

    fireAudioVol += (targetVol - fireAudioVol) * Math.min(1, dt * 3.5);
    if (fireAudioVol < 0.004 && targetVol === 0) {
      fireAudioVol = 0;
      if (!fireAudio.paused) fireAudio.pause();
    } else {
      fireAudio.volume = Math.max(0, Math.min(1, fireAudioVol));
      if (fireAudio.paused && targetVol > 0) fireAudio.play().catch(() => {});
    }
  });
}

// ==========================================
// 2. ערסל מוצל ומתנדנד בפינה הדרום-מערבית
// ==========================================
function buildHammockZone(mats) {
  const { oak, darkWood, matteBlack } = mats;
  const hx = -11.6, hz = 9.4, rotY = 0.28;

  const grp = new THREE.Group();
  grp.position.set(hx, 0, hz);
  grp.rotation.y = rotY;
  state.scene.add(grp);

  makeRoundedBox(0.24, 0.08, 3.25, 0.02, darkWood, 0, 0.04, 0, { parent: grp });
  for (const sz of [-1.45, 1.45]) {
    makeRoundedBox(1.15, 0.07, 0.14, 0.02, darkWood, 0, 0.035, sz, { parent: grp });
    const post = makeRoundedBox(0.11, 1.56, 0.11, 0.02, oak, 0, 0.72, sz * 1.14, { parent: grp });
    post.rotation.x = sz > 0 ? 0.34 : -0.34;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 12), matteBlack);
    hook.position.set(0, 1.38, sz * 1.32);
    grp.add(hook);
  }

  const swayPivot = new THREE.Group();
  swayPivot.position.set(0, 1.38, 0);
  grp.add(swayPivot);

  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.92 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0xeae2d3, roughness: 0.92 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.9 });

  for (const sz of [-1.08, 1.08]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.94, 8), oak);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, -0.34, sz);
    swayPivot.add(bar);

    const endZ = sz > 0 ? 1.90 : -1.90;
    for (const sx of [-0.38, 0, 0.38]) {
      makeTube([[0, 0, endZ], [sx * 0.5, -0.18, (endZ + sz) / 2], [sx, -0.34, sz]], 0.009, ropeMat, {
        parent: swayPivot, tubularSegments: 8, radialSegments: 5, shadow: false
      });
    }
  }

  const segs = 9;
  for (let i = 0; i < segs; i++) {
    const u = (i + 0.5) / segs;
    const zPos = -1.04 + u * 2.08;
    const sag = Math.sin(u * Math.PI) * 0.36;
    const slope = Math.cos(u * Math.PI) * 0.42;
    const mat = i % 2 === 0 ? fabricMat : stripeMat;
    const plank = makeRoundedBox(0.92, 0.038, 0.26, 0.015, mat, 0, -0.36 - sag, zPos, { parent: swayPivot });
    plank.rotation.x = slope;
  }

  const pillow = makeRoundedBox(0.62, 0.13, 0.34, 0.05, new THREE.MeshStandardMaterial({ color: 0xd4a03e, roughness: 0.88 }), 0, -0.45, -0.78, { parent: swayPivot });
  pillow.rotation.x = 0.28;

  addCollider(hx, 0.55, hz, 1.35, 1.1, 3.6);

  const headOffset = new THREE.Vector3(0, 1.06, -0.62).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  const seatPos = new THREE.Vector3(hx + headOffset.x, headOffset.y, hz + headOffset.z);

  const hamQuips = [
    '🌿 המצב האנכי מוערך יתר על המידה',
    '🌿 פגישת עבודה חשובה עם העננים',
    '🌿 אם מישהו מחפש אותך — אתה "בשלב האסטרטגיה"'
  ];
  const hamQ = { i: 0 };

  const hamHit = makeBox(1.25, 0.9, 2.8, new THREE.MeshBasicMaterial({ visible: false }), hx, 0.72, hz, false, false);
  registerInteractable(hamHit, '🌿 שכב בערסל', () => {
    sitPlayer({
      seatPos,
      yaw: Math.PI + rotY,
      pitch: 0.62,
      isBed: true,
      standLabel: '🌿 קום מהערסל',
      sway: { amp: 0.075, freq: 1.15, radius: 0.58, rotY },
      toast: pickQuip(hamQuips, hamQ)
    });
  }, 4.5);

  addUpdater((_dt, t) => {
    swayPivot.rotation.z = Math.sin(t * 1.15) * 0.075;
  });
}

// ==========================================
// 3. תיבת דואר אינטראקטיבית ליד שער הכניסה
// ==========================================
function buildMailbox(mats) {
  const { oak, matteBlack } = mats;
  const mx = 4.25, mz = 15.05;

  const grp = new THREE.Group();
  grp.position.set(mx, 0, mz);
  grp.rotation.y = Math.PI - 0.22;
  state.scene.add(grp);

  addLocalBox(grp, 0.11, 1.12, 0.11, oak, 0, 0.56, 0, true);
  makeRoundedBox(0.28, 0.04, 0.44, 0.01, matteBlack, 0, 1.12, 0, { parent: grp });
  makeRoundedBox(0.26, 0.20, 0.42, 0.04, matteBlack, 0, 1.24, 0, { parent: grp });

  const doorPivot = new THREE.Group();
  doorPivot.position.set(0, 1.15, 0.215);
  grp.add(doorPivot);
  makeRoundedBox(0.23, 0.18, 0.025, 0.01, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }), 0, 0.09, 0, { parent: doorPivot });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.02), oak);
  handle.position.set(0, 0.15, 0.02);
  doorPivot.add(handle);

  const flagPivot = new THREE.Group();
  flagPivot.position.set(0.14, 1.24, 0.08);
  grp.add(flagPivot);
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const flagArm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.016), redMat);
  flagArm.position.y = 0.08;
  flagPivot.add(flagArm);
  const flagTab = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.055, 0.075), redMat);
  flagTab.position.set(0, 0.14, 0.032);
  flagPivot.add(flagTab);

  addCollider(mx, 0.65, mz, 0.42, 1.3, 0.52);

  const letters = [
    '📬 חשבון חשמל: 1,420 ₪ — "הג׳קוזי על הגג עובד שעות נוספות"',
    '💌 גלויה משבתאי: "ראינו אותך בטלסקופ, תגיד שלום פעם הבאה"',
    '📬 ועד השכונה: "שואב הרומבה שלך שוב חצה את הכביש בלי להסתכל"',
    '🍕 קופון פיצה חינם — תוקף: אתמול',
    '📬 דואר רשום: "החבילה של הברגים המיותרים מאיקאה ממתינה לאיסוף"',
    '📬 ארנונה: "גילינו שיש לך בריכה. שיהיה בהצלחה"'
  ];
  let mailIdx = 0;
  let openAnim = 0;
  let flagUp = true;

  const hit = makeBox(0.45, 1.4, 0.55, new THREE.MeshBasicMaterial({ visible: false }), mx, 0.72, mz, false, false);
  registerInteractable(hit, '📬 בדוק דואר', () => {
    openAnim = 1.6;
    flagUp = false;
    playSimpleTone(520, 740, 0.1, 0.06);
    showToast(letters[mailIdx % letters.length]);
    mailIdx++;
  }, 4.2);

  addUpdater((dt) => {
    if (openAnim > 0) openAnim = Math.max(0, openAnim - dt);
    const targetFlap = openAnim > 0 ? Math.PI * 0.48 : 0;
    doorPivot.rotation.x += (targetFlap - doorPivot.rotation.x) * Math.min(1, dt * 10);
    const targetFlag = flagUp ? 0 : Math.PI / 2;
    flagPivot.rotation.x += (targetFlag - flagPivot.rotation.x) * Math.min(1, dt * 8);
  });
}

// ==========================================
// 4. סככת אופניים מסודרת בצד המזרחי של הבית
// ==========================================
function buildBikeShelter(mats) {
  const { oak, darkWood, matteBlack, chrome } = mats;
  const bx = 7.85, bz = 3.6;

  makeRoundedBox(1.35, 0.06, 2.35, 0.02, darkWood, bx, 0.03, bz, { col: true });
  for (const [px, pz, h] of [
    [bx - 0.58, bz - 1.05, 2.18], [bx - 0.58, bz + 1.05, 2.18],
    [bx + 0.58, bz - 1.05, 1.96], [bx + 0.58, bz + 1.05, 1.96]
  ]) {
    makeBox(0.07, h, 0.07, matteBlack, px, h / 2, pz, false, true);
  }
  makeBox(0.07, 0.08, 2.25, matteBlack, bx - 0.58, 2.18, bz, false, true);
  makeBox(0.07, 0.08, 2.25, matteBlack, bx + 0.58, 1.96, bz, false, true);
  for (let i = 0; i < 7; i++) {
    const sz = bz - 0.96 + i * 0.32;
    const slat = makeBox(1.42, 0.045, 0.14, oak, bx, 2.09, sz, false, true);
    slat.rotation.z = -0.18;
  }

  makeTube([[bx - 0.25, 0.06, bz - 0.65], [bx - 0.25, 0.68, bz - 0.65], [bx - 0.25, 0.68, bz + 0.65], [bx - 0.25, 0.06, bz + 0.65]], 0.02, chrome, { tubularSegments: 12, radialSegments: 7 });

  placeModel('./assets/models/bicycle.glb', bx + 0.06, 0.06, bz, {
    height: 1.08,
    rotY: 0.08,
    rotZ: -0.10,
    col: [0.65, 1.05, 1.7]
  });

  const bikeQuips = [
    '🚲 טרינג טרינג! פנו דרך (אין פה אף אחד, אבל העיקרון חשוב)',
    '🚲 הצמיגים מנופחים, השרשרת משומנת, המוטיבציה — מחר',
    '🚲 אופני כביש בכוננות עלייה'
  ];
  const bikeQ = { i: 0 };

  const bikeHit = makeBox(0.85, 1.15, 1.85, new THREE.MeshBasicMaterial({ visible: false }), bx + 0.06, 0.62, bz, false, false);
  registerInteractable(bikeHit, '🚲 צלצל בפעמון', () => {
    playSimpleTone(1480, 1520, 0.12, 0.07);
    setTimeout(() => playSimpleTone(1480, 1520, 0.16, 0.07), 130);
    showToast(pickQuip(bikeQuips, bikeQ));
  }, 4.5);
}

export function buildYardWest(mats) {
  buildFirepitZone(mats);
  buildHammockZone(mats);
  buildMailbox(mats);
  buildBikeShelter(mats);
}
