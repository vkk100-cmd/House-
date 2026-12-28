import {
  THREE, state, addCollider, registerInteractable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildPottedPlant, toggleRoomLight
} from './base.js';
import { playSimpleTone } from './basement_games.js';

// ==========================================
// טקסטורות פרוצדורליות לקומה 3 (שטיח וגלריה)
// ==========================================

function createLoftRugTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#e7dfd3'; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(130,110,90,0.09)' : 'rgba(255,250,240,0.09)';
    ctx.fillRect(0, y, 256, 3);
  }
  ctx.strokeStyle = '#a3927e'; ctx.lineWidth = 5; ctx.strokeRect(12, 12, 232, 232);
  ctx.strokeStyle = '#6b7b59'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const y = 44 + i * 56;
    ctx.beginPath(); ctx.moveTo(26, y); ctx.lineTo(230, y); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGalleryArtTex(variant) {
  const cv = document.createElement('canvas');
  cv.width = 192; cv.height = 256;
  const ctx = cv.getContext('2d');

  if (variant === 0) {
    ctx.fillStyle = '#0c1630'; ctx.fillRect(0, 0, 192, 256);
    ctx.strokeStyle = 'rgba(250,204,21,0.55)'; ctx.lineWidth = 1.5;
    [36, 62, 86].forEach(r => {
      ctx.beginPath(); ctx.arc(96, 122, r, 0, Math.PI * 2); ctx.stroke();
    });
    const stars = [[46, 78], [84, 62], [126, 86], [142, 134], [96, 152], [58, 146], [96, 122]];
    ctx.strokeStyle = 'rgba(125,211,252,0.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    stars.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)));
    ctx.stroke();
    stars.forEach(([sx, sy], i) => {
      ctx.fillStyle = i === 6 ? '#facc15' : '#f8fafc';
      ctx.beginPath(); ctx.arc(sx, sy, i === 6 ? 5 : 3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 14px serif'; ctx.textAlign = 'center';
    ctx.fillText('SKY ATLAS', 96, 232);
  } else if (variant === 1) {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#f59e0b'); g.addColorStop(0.55, '#fb923c'); g.addColorStop(1, '#fde68a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 192, 256);
    ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.arc(96, 98, 32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a3412';
    ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(54, 142); ctx.lineTo(118, 186); ctx.lineTo(164, 132); ctx.lineTo(192, 165); ctx.lineTo(192, 256); ctx.lineTo(0, 256); ctx.fill();
    ctx.fillStyle = '#431407';
    ctx.beginPath(); ctx.moveTo(0, 256); ctx.lineTo(38, 188); ctx.lineTo(96, 218); ctx.lineTo(154, 178); ctx.lineTo(192, 212); ctx.lineTo(192, 256); ctx.fill();
  } else {
    ctx.fillStyle = '#173766'; ctx.fillRect(0, 0, 192, 256);
    ctx.strokeStyle = 'rgba(186,230,253,0.16)'; ctx.lineWidth = 1;
    for (let x = 16; x < 192; x += 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
    for (let y = 16; y < 256; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(192, y); ctx.stroke(); }
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.2;
    ctx.strokeRect(36, 48, 120, 156);
    [98, 148, 176].forEach(y => { ctx.beginPath(); ctx.moveTo(36, y); ctx.lineTo(156, y); ctx.stroke(); });
    ctx.strokeRect(52, 62, 34, 24); ctx.strokeRect(106, 62, 34, 24);
    ctx.strokeRect(52, 112, 34, 24); ctx.strokeRect(106, 112, 34, 24);
    ctx.fillStyle = '#bae6fd'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText('HOUSE PLAN · 1:100', 96, 232);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildFloor3() {
  const { oak, darkWood, matteBlack, glass } = getMats();
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, side: THREE.DoubleSide });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x9a4e32, roughness: 0.65 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd4a03e, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0xd9d0c3, roughness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a84f, metalness: 0.82, roughness: 0.25 });

  const Y = 7.0;

  // ==========================================
  // 1. טלסקופ (נשמר ל-systems.js, ישודרג בשלב 2)
  // ==========================================
  const scopeGrp = new THREE.Group();
  scopeGrp.position.set(4.5, Y, 3.8);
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
  tube.position.set(0, 1.44, 0);
  tube.rotation.x = Math.PI / 2 - 0.28;
  scopeGrp.add(tube);
  const scopeRim = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.01, 8, 18), goldMat);
  scopeRim.position.set(0, 1.60, 0.54);
  scopeRim.rotation.x = -0.28;
  scopeGrp.add(scopeRim);
  state.refs.telescope = scopeGrp;

  // ==========================================
  // 2. לאונג׳ השקיעה ופינת התה (צפון-מזרח)
  // ==========================================
  const rug = makeBox(3.7, 0.016, 2.8, new THREE.MeshStandardMaterial({ map: createLoftRugTex(), roughness: 0.96 }), 4.15, Y + 0.008, -3.9, false, true);
  rug.castShadow = false;

  const sofa = new THREE.Group();
  sofa.position.set(3.8, Y, -4.85);
  state.scene.add(sofa);
  for (const [lx, lz] of [[-1.02, -0.34], [1.02, -0.34], [-1.02, 0.34], [1.02, 0.34]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 0.16, 8), oak);
    leg.position.set(lx, 0.08, lz); leg.castShadow = true; sofa.add(leg);
  }
  const sBase = makeRoundedBox(2.36, 0.20, 0.88, 0.05, sofaMat, 0, 0.25, 0, { parent: sofa });
  makeRoundedBox(2.36, 0.52, 0.20, 0.07, sofaMat, 0, 0.56, -0.34, { parent: sofa });
  for (const ax of [-1.09, 1.09]) makeRoundedBox(0.18, 0.40, 0.86, 0.05, sofaMat, ax, 0.45, 0, { parent: sofa });
  for (const cx of [-0.66, 0, 0.66]) {
    const cush = makeRoundedBox(0.64, 0.14, 0.66, 0.05, linenMat, cx, 0.41, 0.05, { parent: sofa });
    registerInteractable(cush, '🌇 שב בלאונג׳ השקיעה', () => {
      sitPlayer({ seatPos: new THREE.Vector3(3.8 + cx * 0.85, Y + 1.18, -4.72), yaw: Math.PI, pitch: 0.08, toast: '🌌 נוף פנורמי מדהים מקומה 3' });
    }, 4.5);
  }
  makeRoundedBox(0.34, 0.32, 0.12, 0.05, oliveMat, -0.78, 0.62, -0.14, { parent: sofa, rotY: 0.25, rotZ: 0.1 });
  makeRoundedBox(0.34, 0.30, 0.12, 0.05, mustardMat, 0.78, 0.61, -0.14, { parent: sofa, rotY: -0.28, rotZ: -0.1 });
  addCollider(3.8, Y + 0.45, -4.85, 2.38, 0.9, 0.9);
  registerInteractable(sBase, '🌇 שב בלאונג׳ השקיעה', () => {
    sitPlayer({ seatPos: new THREE.Vector3(3.8, Y + 1.18, -4.72), yaw: Math.PI, pitch: 0.08, toast: '🌌 נוף פנורמי מדהים מקומה 3' });
  }, 4.5);

  const sideChair = new THREE.Group();
  sideChair.position.set(5.68, Y, -3.65);
  sideChair.rotation.y = -Math.PI * 0.62;
  state.scene.add(sideChair);
  for (const [lx, lz] of [[-0.28, -0.26], [0.28, -0.26], [-0.28, 0.26], [0.28, 0.26]]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.014, 0.20, 8), oak);
    lg.position.set(lx, 0.10, lz); sideChair.add(lg);
  }
  const scSeat = makeRoundedBox(0.70, 0.16, 0.68, 0.05, oliveMat, 0, 0.28, 0, { parent: sideChair });
  makeRoundedBox(0.68, 0.44, 0.16, 0.06, oliveMat, 0, 0.56, -0.26, { parent: sideChair, rotX: -0.15 });
  for (const ax of [-0.32, 0.32]) makeRoundedBox(0.08, 0.24, 0.60, 0.03, oak, ax, 0.44, -0.02, { parent: sideChair });
  addCollider(5.68, Y + 0.44, -3.65, 0.78, 0.88, 0.78);
  registerInteractable(scSeat, '🪑 שב בכורסת התצפית', () => {
    sitPlayer({ seatPos: new THREE.Vector3(5.62, Y + 1.16, -3.62), yaw: Math.PI * 0.72, pitch: 0.05, toast: '🍵 פינה שקטה מול האופק' });
  }, 4.2);

  // שולחן קפה רחב מאלון
  const tX = 3.8, tZ = -3.55;
  makeRoundedBox(1.42, 0.05, 0.72, 0.06, oak, tX, Y + 0.42, tZ, { col: true });
  for (const [lx, lz] of [[-0.58, -0.26], [0.58, -0.26], [-0.58, 0.26], [0.58, 0.26]]) {
    makeBox(0.035, 0.40, 0.035, matteBlack, tX + lx, Y + 0.20, tZ + lz);
  }

  // עששית זכוכית מוארת על השולחן
  const lantGrp = new THREE.Group();
  lantGrp.position.set(tX - 0.46, Y + 0.445, tZ - 0.10);
  state.scene.add(lantGrp);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.02, 14), matteBlack);
  lBase.position.y = 0.01; lantGrp.add(lBase);
  const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.17, 14), glass);
  lGlass.position.y = 0.105; lantGrp.add(lGlass);
  const lTop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.025, 14), matteBlack);
  lTop.position.y = 0.20; lantGrp.add(lTop);
  const lCoreMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.95 });
  const lCore = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.09, 10), lCoreMat);
  lCore.position.y = 0.065; lantGrp.add(lCore);

  let lanternOn = true;
  registerInteractable(lantGrp, () => (lanternOn ? '🏮 כבה עששית' : '🏮 הדלק עששית'), () => {
    lanternOn = !lanternOn;
    lCoreMat.emissiveIntensity = lanternOn ? 0.95 : 0.0;
    playSimpleTone(lanternOn ? 880 : 520, lanternOn ? 1100 : 380, 0.08, 0.05);
  }, 4.2);

  // עמדת תה וחליטות עם משפטים קלילים ומשעשעים
  const teaGrp = new THREE.Group();
  teaGrp.position.set(tX + 0.18, Y + 0.445, tZ + 0.02);
  state.scene.add(teaGrp);
  makeRoundedBox(0.56, 0.022, 0.38, 0.02, darkWood, 0, 0.011, 0, { parent: teaGrp });

  const potGrp = new THREE.Group();
  teaGrp.add(potGrp);
  makeLathe([[0, 0], [0.06, 0], [0.085, 0.055], [0.072, 0.11], [0.045, 0.125], [0.05, 0.14], [0, 0.145]], clayMat, -0.12, 0.022, -0.02, { parent: potGrp, segments: 16 });
  makeTube([[-0.05, 0.07, -0.02], [-0.01, 0.10, -0.02], [0.01, 0.13, -0.02]], 0.011, clayMat, { parent: potGrp, tubularSegments: 8, radialSegments: 6 });
  makeTube([[-0.18, 0.11, -0.02], [-0.23, 0.09, -0.02], [-0.20, 0.05, -0.02]], 0.009, clayMat, { parent: potGrp, tubularSegments: 8, radialSegments: 6 });

  const caddy = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.10, 12), oliveMat);
  caddy.position.set(0.18, 0.072, -0.09); teaGrp.add(caddy);

  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false });
  const teaFlavors = [
    { name: 'תה נענע', col: 0x65a30d, pourMsg: '🫖 נענע טרייה נמזגה — ריח של גינה אחרי גשם' },
    { name: 'חליטת קמומיל', col: 0xd97706, pourMsg: '🫖 קמומיל ודבש... המוח עובר להילוך ראשון' },
    { name: 'צ׳אי קינמון', col: 0x9a3412, pourMsg: '🫖 צ׳אי קינמון והל — חמים כמו שמיכת פוך' },
    { name: 'תה יסמין', col: 0x84cc16, pourMsg: '🫖 תה יסמין עדין... האווירה פה עלתה קומה' }
  ];

  const fullQuips = [
    '🫖 עוד טיפה וזה הופך לבריכת תה',
    '🫖 הקומקום מוסר: "לאן בדיוק? אין מקום!"',
    '🫖 תה-רגע! הכוסות כבר מלאות עד השפה',
    '🫖 השולחן הזה ממש לא ביקש מקלחת של תה'
  ];
  const emptyCupQuips = [
    '🍵 לגמת אוויר חם בטעם שום-דבר',
    '🍵 כוס ריקה — אבל מלאה בפוטנציאל',
    '🍵 טעים! רק חסר פה קצת מים. ותה.'
  ];
  const sipQuips = [
    (f) => `🍵 תה-ענוג! ${f} ברמה של בית תה בקיוטו`,
    (f) => `🍵 שלוק חם של ${f}... פתאום אין מה למהר`,
    (f) => `🍵 ${f} מול הנוף — ככה סוגרים יום`,
    (f) => `🍵 לגימה איטית של ${f}. הדופק ירד ל-60`
  ];

  let teaIdx = 0, fullQuipIdx = 0, emptyIdx = 0, sipIdx = 0;
  let currentFlavor = teaFlavors[0];
  const cups = [];

  [[0.07, 0.08], [0.20, 0.08]].forEach(([cx, cz]) => {
    const cupGrp = new THREE.Group();
    cupGrp.position.set(cx, 0.022, cz);
    teaGrp.add(cupGrp);
    makeLathe([[0, 0], [0.028, 0], [0.036, 0.062], [0.031, 0.062], [0.026, 0.01], [0, 0.008]], ceramic, 0, 0, 0, { parent: cupGrp, segments: 12 });
    const liqMat = new THREE.MeshBasicMaterial({ color: 0x65a30d, transparent: true, opacity: 0.0 });
    const liq = new THREE.Mesh(new THREE.CircleGeometry(0.030, 12), liqMat);
    liq.rotation.x = -Math.PI / 2; liq.position.y = 0.048; cupGrp.add(liq);

    const puffs = [];
    for (let k = 0; k < 2; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), steamMat);
      s.visible = false; s.userData.ignoreRaycast = true;
      cupGrp.add(s); puffs.push(s);
    }

    const cupObj = { full: false, liqMat, puffs };
    cups.push(cupObj);

    registerInteractable(
      cupGrp,
      () => (cupObj.full ? `🍵 שתה ${currentFlavor.name}` : '🍵 כוס תה'),
      () => {
        if (!cupObj.full) {
          playSimpleTone(320, 260, 0.06, 0.04);
          showToast(emptyCupQuips[emptyIdx % emptyCupQuips.length]);
          emptyIdx++;
          return;
        }
        cupObj.full = false;
        cupObj.liqMat.opacity = 0.0;
        cupObj.puffs.forEach(p => { p.visible = false; });
        playSimpleTone(480, 740, 0.16, 0.07, 'sine');
        showToast(sipQuips[sipIdx % sipQuips.length](currentFlavor.name));
        sipIdx++;
      },
      4.5
    );
  });

  registerInteractable(
    potGrp,
    '🫖 מזוג תה',
    () => {
      if (cups.some(c => c.full)) {
        playSimpleTone(240, 190, 0.08, 0.05);
        showToast(fullQuips[fullQuipIdx % fullQuips.length]);
        fullQuipIdx++;
        return;
      }
      currentFlavor = teaFlavors[teaIdx % teaFlavors.length];
      teaIdx++;
      cups.forEach(c => {
        c.full = true;
        c.liqMat.color.setHex(currentFlavor.col);
        c.liqMat.opacity = 0.92;
        c.puffs.forEach(p => { p.visible = true; });
      });
      playSimpleTone(360, 620, 0.24, 0.07, 'sine');
      showToast(currentFlavor.pourMsg);
    },
    4.5
  );

  addUpdater((dt, t) => {
    cups.forEach((c, ci) => {
      if (!c.full) return;
      c.puffs.forEach((s, pi) => {
        const p = (t * 0.62 + ci * 0.35 + pi * 0.5) % 1;
        s.position.set(Math.sin(t * 2.5 + ci + pi) * 0.012, 0.065 + p * 0.20, 0);
        s.scale.setScalar(0.45 + p * 0.95);
      });
    });
  });

  // ==========================================
  // 3. 3 מנורות קיר סקנדינביות (פליז וזכוכית חלבית) + מפסקי תאורה
  // ==========================================
  const sconceGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7, emissive: 0xffd27d, emissiveIntensity: 0.72,
    roughness: 0.35
  });

  [2.15, 3.8, 5.45].forEach((sx) => {
    const scGrp = new THREE.Group();
    scGrp.position.set(sx, Y + 2.18, -5.87);
    state.scene.add(scGrp);

    // לוחית קיר מעץ אלון עגולה + זרוע פליז + כדור זכוכית חלבית
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.022, 16), oak);
    plate.rotation.x = Math.PI / 2; scGrp.add(plate);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.13, 8), brassMat);
    arm.rotation.x = Math.PI / 2; arm.position.z = 0.065; scGrp.add(arm);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.036, 12), brassMat);
    cup.position.set(0, 0.02, 0.13); scGrp.add(cup);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), sconceGlobeMat);
    globe.position.set(0, 0.11, 0.13); scGrp.add(globe);
  });

  makeBox(0.36, 0.22, 0.02, ceramic, 0.42, Y + 1.25, -5.87, false, false);
  const swMain = makeBox(0.09, 0.14, 0.035, matteBlack, 0.32, Y + 1.25, -5.85);
  registerInteractable(swMain, '💡 הדלק/כבה אור קומה 3', () => toggleRoomLight('floor3'));

  let sconcesOn = true;
  const swSconce = makeBox(0.09, 0.14, 0.035, mustardMat, 0.52, Y + 1.25, -5.85);
  registerInteractable(swSconce, () => (sconcesOn ? '✨ כבה מנורות קיר' : '✨ הדלק מנורות קיר'), () => {
    sconcesOn = !sconcesOn;
    sconceGlobeMat.emissiveIntensity = sconcesOn ? 0.72 : 0.0;
    playSimpleTone(sconcesOn ? 920 : 560, sconcesOn ? 1100 : 420, 0.06, 0.05);
  });

  buildPottedPlant(6.28, Y, -5.28, 1.18);
  buildPottedPlant(1.38, Y, -5.28, 1.08);

  // ==========================================
  // 4. גלריית הקיר המערבי (3 תמונות ממוסגרות + פסי תאורה)
  // ==========================================
  [-1.2, 0.3, 1.8].forEach((az, i) => {
    makeBox(0.04, 1.04, 0.80, oak, -6.85, Y + 1.72, az, false, true);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.70, 0.94),
      new THREE.MeshStandardMaterial({ map: createGalleryArtTex(i), roughness: 0.65 })
    );
    art.position.set(-6.825, Y + 1.72, az);
    art.rotation.y = Math.PI / 2;
    state.scene.add(art);
    makeBox(0.10, 0.025, 0.42, matteBlack, -6.78, Y + 2.32, az, false, false);
    makeBox(0.04, 0.012, 0.36, new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), -6.76, Y + 2.305, az, false, false);
  });
  buildPottedPlant(-6.45, Y, -2.55, 0.96);
}
