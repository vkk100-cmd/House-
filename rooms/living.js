import {
  THREE, state, addCollider, registerInteractable, addUpdater, showToast
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildDrawer, buildPottedPlant, toggleRoomLight
} from './base.js';

function createRugTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ebe4d8';
  ctx.fillRect(0, 0, 256, 256);

  // מרקם אריגה עדין
  ctx.fillStyle = 'rgba(140, 125, 105, 0.08)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 1);

  // מסגרת פנימית ודוגמה גיאומטרית סקנדינבית
  ctx.strokeStyle = '#9e9181';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.strokeStyle = '#b4a796';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const cy = 44 + i * 56;
    ctx.beginPath();
    ctx.moveTo(24, cy);
    for (let x = 24; x <= 232; x += 26) {
      ctx.lineTo(x + 13, cy - 14);
      ctx.lineTo(x + 26, cy);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = '#6b7b59';
  ctx.lineWidth = 2.5;
  for (let row = 0; row < 3; row++) {
    const cy = 72 + row * 56;
    for (let col = 0; col < 3; col++) {
      const cx = 64 + col * 64;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx + 16, cy);
      ctx.lineTo(cx, cy + 12);
      ctx.lineTo(cx - 16, cy);
      ctx.closePath();
      ctx.stroke();
    }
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

  // מסגרת עגולה מעץ אלון + פני שעון לבנים
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 24), oak);
  rim.rotation.x = Math.PI / 2;
  grp.add(rim);

  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.044, 24),
    new THREE.MeshStandardMaterial({ color: 0xfbf8f3, roughness: 0.7 })
  );
  face.rotation.x = Math.PI / 2;
  grp.add(face);

  // שנתות 12 השעות
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI * 2) / 12;
    const isMajor = i % 3 === 0;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(isMajor ? 0.014 : 0.008, isMajor ? 0.036 : 0.02, 0.008),
      matteBlack
    );
    tick.position.set(Math.sin(ang) * 0.175, Math.cos(ang) * 0.175, 0.024);
    tick.rotation.z = -ang;
    grp.add(tick);
  }

  // מחוגים עובדים לפי השעה האמיתית
  const makeHand = (w, len, color, zOff) => {
    const pivot = new THREE.Group();
    pivot.position.z = zOff;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(w, len, 0.006),
      new THREE.MeshStandardMaterial({ color, roughness: 0.4 })
    );
    bar.position.y = len / 2 - 0.02;
    pivot.add(bar);
    grp.add(pivot);
    return pivot;
  };

  const hourHand = makeHand(0.014, 0.105, 0x1e242b, 0.028);
  const minHand = makeHand(0.01, 0.15, 0x1e242b, 0.033);
  const secHand = makeHand(0.005, 0.165, 0xc2410c, 0.038);

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10), matteBlack);
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 0.038;
  grp.add(pin);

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

export function buildLivingRoom() {
  const { oak, darkWood, matteBlack, metal, chrome, glass, worldPlaster } = getMats();

  // חומרים סקנדינביים חמים ובהירים
  const sofaFabric = new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.92 });
  const cushionFabric = new THREE.MeshStandardMaterial({ color: 0xe3dbd0, roughness: 0.94 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd4a03e, roughness: 0.88 });
  const throwMat = new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.95 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.82 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf4efe8, roughness: 0.45 });

  // ==========================================
  // 1. שטיח סקנדינבי גיאומטרי (ללא Z-fighting)
  // ==========================================
  const rugMat = new THREE.MeshStandardMaterial({ map: createRugTex(), roughness: 0.96 });
  const rug = makeBox(3.2, 0.016, 3.6, rugMat, 4.75, 0.008, 2.95, false, true);
  rug.castShadow = false;

  // ==========================================
  // 2. קיר מדיה שטוח על הקיר המזרחי (x = 7.0, z = 3.1)
  // ==========================================
  const tvZ = 3.1;

  // חיפוי פסי עץ אלון אנכיים (סלאטים) + רקע כהה דק ליצירת עומק
  makeBox(0.02, 2.25, 2.52, matteBlack, 6.86, 1.68, tvZ, false, false);
  for (let i = 0; i < 19; i++) {
    const sz = (tvZ - 1.2) + i * (2.4 / 18);
    makeBox(0.036, 2.25, 0.068, oak, 6.845, 1.68, sz, false, true);
  }

  // הילת תאורה אחורית רכה מאחורי הטלוויזיה (ללא PointLight)
  const tvGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.26, 1.32),
    new THREE.MeshBasicMaterial({ color: 0xffe8c2, transparent: true, opacity: 0.24, depthWrite: false })
  );
  tvGlow.position.set(6.81, 1.62, tvZ);
  tvGlow.rotation.y = -Math.PI / 2;
  state.scene.add(tvGlow);

  // מסגרת טלוויזיה דקה + מסך (מונפש ב-systems.js)
  makeBox(0.055, 1.18, 2.06, matteBlack, 6.77, 1.62, tvZ, false, true);
  const tvMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.08), tvMat);
  tvScreen.position.set(6.735, 1.62, tvZ);
  tvScreen.rotation.y = -Math.PI / 2;
  state.scene.add(tvScreen);
  state.refs.tvScreen = tvScreen;
  state.refs.tvMat = tvMat;

  // סאונדבר מתחת לטלוויזיה
  makeRoundedBox(0.08, 0.075, 1.18, 0.025, matteBlack, 6.76, 0.86, tvZ);

  // מזנון אלון מודרני על רגלי מתכת + 2 מגירות חלולות נפתחות פנימה (-X)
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

  // אקססוריז קטנים על המזנון (קערה קרמית + עציץ קטן)
  makeLathe([[0.05, 0], [0.095, 0.03], [0.11, 0.08], [0.095, 0.085], [0.08, 0.035], [0, 0.02]], ceramicMat, 6.55, 0.58, tvZ - 0.92, { segments: 14 });
  buildPottedPlant(6.48, 0, 5.18, 1.12);

  // ==========================================
  // 3. קמין אדריכלי בנוי על הקיר המזרחי (z = 0.0)
  // ==========================================
  const fpZ = 0.0;

  // מדרגת אבן כהה רחבה
  makeRoundedBox(0.76, 0.12, 2.08, 0.02, stoneDark, 6.5, 0.06, fpZ, { col: true });

  // גוף אח בנוי (מסגרת סביב תא הבעירה השקוע ונישת עצי ההסקה)
  makeBox(0.56, 1.08, 0.18, worldPlaster, 6.6, 0.66, fpZ + 0.78, true);        // עמוד דרומי
  makeBox(0.56, 1.08, 0.14, worldPlaster, 6.6, 0.66, fpZ - 0.44, true);        // מחיצה בין אש לנישת עצים
  makeBox(0.56, 1.08, 0.14, worldPlaster, 6.6, 0.66, fpZ - 0.96, true);        // עמוד צפוני
  makeBox(0.56, 0.36, 1.9, worldPlaster, 6.6, 1.02, fpZ - 0.09, true);         // קורה עליונה מעל הפתחים
  makeBox(0.46, 2.28, 1.56, worldPlaster, 6.65, 2.36, fpZ + 0.08, true);       // ארובה נקייה עד התקרה

  // מדף עץ אלון עליון + אקססוריז (אגרטל + נר + תמונה קטנה)
  makeRoundedBox(0.64, 0.075, 2.0, 0.02, oak, 6.56, 1.24, fpZ - 0.08);
  makeLathe([[0.055, 0], [0.09, 0.07], [0.075, 0.19], [0.045, 0.27], [0.052, 0.31]], ceramicMat, 6.52, 1.28, fpZ + 0.62, { segments: 14 });
  makeBox(0.05, 0.14, 0.05, new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 }), 6.52, 1.35, fpZ + 0.44, false, false);
  makeBox(0.03, 0.34, 0.26, oak, 6.46, 1.45, fpZ - 0.68, false, true);
  makeBox(0.036, 0.28, 0.2, new THREE.MeshStandardMaterial({ color: 0xe6ddd0 }), 6.45, 1.45, fpZ - 0.68, false, false);

  // שעון קיר עובד על גוף הארובה מעל המדף
  buildWallClock(6.41, 2.32, fpZ + 0.08, -Math.PI / 2);

  // נישה צדדית לעצי הסקה חצויים (z: -0.9 .. -0.5)
  makeBox(0.46, 0.72, 0.4, stoneDark, 6.64, 0.48, fpZ - 0.7, false, false);
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 });
  const splitWoodMat = new THREE.MeshStandardMaterial({ color: 0xd6b084, roughness: 0.85 });
  const logStack = [
    [0.2, -0.8], [0.2, -0.68], [0.2, -0.57],
    [0.31, -0.75], [0.31, -0.63],
    [0.42, -0.7]
  ];
  logStack.forEach(([ly, lz], idx) => {
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.055, 0.38, 7),
      [barkMat, splitWoodMat, splitWoodMat]
    );
    log.rotation.z = Math.PI / 2;
    log.rotation.x = idx * 0.4;
    log.position.set(6.58, ly, fpZ + lz);
    state.scene.add(log);
  });

  // תא בעירה שקוע עם לבני אש, רשת ברזל ומסך מגן זכוכית עדין
  const fireBrickMat = new THREE.MeshStandardMaterial({ color: 0x4a342a, roughness: 0.95 });
  makeBox(0.12, 0.72, 1.06, fireBrickMat, 6.82, 0.48, fpZ + 0.17, false, false);
  makeBox(0.42, 0.04, 1.04, stoneDark, 6.58, 0.14, fpZ + 0.17, false, false);

  // רשת ברזל יצוק בתוך התא
  for (let i = 0; i < 5; i++) {
    makeBox(0.32, 0.022, 0.025, matteBlack, 6.58, 0.2, fpZ - 0.1 + i * 0.14, false, false);
  }
  makeBox(0.025, 0.025, 0.68, matteBlack, 6.45, 0.19, fpZ + 0.18, false, false);

  // עצי בעירה וגחלים
  for (const [lz, rot] of [[0.02, 0.15], [0.18, -0.08], [0.34, -0.18]]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.38, 8), barkMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = rot;
    log.position.set(6.56, 0.26, fpZ + lz);
    state.scene.add(log);
  }
  const embers = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.05, 0.64),
    new THREE.MeshBasicMaterial({ color: 0xea580c })
  );
  embers.position.set(6.57, 0.18, fpZ + 0.18);
  state.scene.add(embers);

  // מסך מגן זכוכית עדין בחזית תא הבעירה
  const screenGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.16, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false })
  );
  screenGlass.position.set(6.32, 0.31, fpZ + 0.17);
  screenGlass.rotation.y = -Math.PI / 2;
  state.scene.add(screenGlass);

  // להבות רב-שכבתיות חצי-שקופות + הילה חמה (Sprite/Plane ללא PointLight)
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
    outer.position.set(fx, 0.15, fz);
    fireGroup.add(outer);
    flames.push(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.22, 6), innerFlameMat);
    inner.position.set(fx - 0.01, 0.1, fz);
    fireGroup.add(inner);
    flames.push(inner);
  }

  const fireGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.95),
    new THREE.MeshBasicMaterial({
      map: createFireGlowTex(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  fireGlow.position.set(-0.18, 0.18, 0);
  fireGlow.rotation.y = -Math.PI / 2;
  fireGroup.add(fireGlow);

  const sparks = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    sp.position.set(0, 0.18 + i * 0.07, (Math.random() - 0.5) * 0.42);
    fireGroup.add(sp);
    sparks.push(sp);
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
  // 4. ספה סקנדינבית מעוגלת (פונה לטלוויזיה במזרח)
  // ==========================================
  const sofa = new THREE.Group();
  sofa.position.set(3.38, 0, tvZ);
  sofa.rotation.y = Math.PI / 2; // חזית (+Z לוקאלי) פונה ל-+X (לטלוויזיה)
  state.scene.add(sofa);

  // רגלי עץ אלון מחודדות
  for (const [lx, lz] of [[-1.12, -0.34], [1.12, -0.34], [-1.12, 0.34], [1.12, 0.34]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.016, 0.18, 8), oak);
    leg.position.set(lx, 0.09, lz);
    leg.castShadow = true;
    sofa.add(leg);
  }

  // שלד מרופד מעוגל + משענת + ידיות
  const sBase = makeRoundedBox(2.56, 0.22, 0.92, 0.06, sofaFabric, 0, 0.28, 0, { parent: sofa });
  makeRoundedBox(2.56, 0.58, 0.22, 0.08, sofaFabric, 0, 0.62, -0.35, { parent: sofa });
  for (const ax of [-1.19, 1.19]) {
    makeRoundedBox(0.18, 0.44, 0.9, 0.06, sofaFabric, ax, 0.49, 0, { parent: sofa });
  }

  // 3 כריות מושב ו-3 כריות גב מעוגלות
  for (const cx of [-0.74, 0, 0.74]) {
    makeRoundedBox(0.72, 0.15, 0.7, 0.055, cushionFabric, cx, 0.45, 0.06, { parent: sofa });
    makeRoundedBox(0.7, 0.38, 0.17, 0.065, cushionFabric, cx, 0.68, -0.18, { parent: sofa, rotX: -0.14 });
  }

  // כריות נוי ירוק זית וחרדל
  makeRoundedBox(0.36, 0.34, 0.13, 0.06, oliveMat, -0.88, 0.68, -0.05, { parent: sofa, rotY: 0.35, rotZ: 0.12 });
  makeRoundedBox(0.34, 0.32, 0.12, 0.06, mustardMat, 0.88, 0.67, -0.05, { parent: sofa, rotY: -0.32, rotZ: -0.14 });
  makeRoundedBox(0.32, 0.28, 0.11, 0.05, oliveMat, 0.62, 0.64, -0.03, { parent: sofa, rotY: -0.18, rotZ: 0.08 });

  // כרבולית מונחת ברכות על ידית הספה
  makeRoundedBox(0.24, 0.05, 0.56, 0.02, throwMat, -1.18, 0.72, 0.04, { parent: sofa });
  makeRoundedBox(0.045, 0.42, 0.52, 0.02, throwMat, -1.29, 0.52, 0.04, { parent: sofa });

  addCollider(3.38, 0.48, tvZ, 0.96, 0.96, 2.58);
  registerInteractable(sBase, '🛋️ שב על הספה', () => {
    state.player.sitting = new THREE.Vector3(3.48, 1.16, tvZ);
    state.player.yaw = -Math.PI / 2;
    showToast('🛋️ יושב בסלון (הזז ג׳ויסטיק לקום)');
  });

  // ==========================================
  // 5. שולחן קפה מעוגל + כורסת יחיד + מנורת קשת
  // ==========================================
  const tableX = 4.92, tableZ = tvZ;
  makeRoundedBox(0.76, 0.045, 1.32, 0.14, oak, tableX, 0.42, tableZ, { col: true });
  for (const [lx, lz] of [[-0.26, -0.48], [0.26, -0.48], [-0.26, 0.48], [0.26, 0.48]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.4, 8), matteBlack);
    leg.position.set(tableX + lx, 0.2, tableZ + lz);
    leg.castShadow = true;
    state.scene.add(leg);
  }
  // ספרים ומגש קרמי על שולחן הקפה
  makeBox(0.22, 0.032, 0.28, new THREE.MeshStandardMaterial({ color: 0x3b4d3b, roughness: 0.8 }), tableX - 0.08, 0.46, tableZ - 0.26);
  makeBox(0.19, 0.028, 0.24, new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.8 }), tableX - 0.07, 0.49, tableZ - 0.24);
  makeLathe([[0.08, 0], [0.13, 0.015], [0.13, 0.035], [0.115, 0.035], [0.09, 0.015]], ceramicMat, tableX + 0.06, 0.445, tableZ + 0.26, { segments: 14 });
  makeBox(0.055, 0.08, 0.055, mustardMat, tableX + 0.06, 0.495, tableZ + 0.26, false, false);

  // כורסת יחיד נעימה מול הקמין והסלון
  const chair = new THREE.Group();
  chair.position.set(4.32, 0, 0.85);
  chair.rotation.y = Math.PI * 0.34;
  state.scene.add(chair);

  for (const [lx, lz] of [[-0.3, -0.28], [0.3, -0.28], [-0.3, 0.28], [0.3, 0.28]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.22, 8), oak);
    leg.position.set(lx, 0.11, lz);
    leg.castShadow = true;
    chair.add(leg);
  }
  const cSeat = makeRoundedBox(0.74, 0.18, 0.72, 0.06, cushionFabric, 0, 0.31, 0, { parent: chair });
  makeRoundedBox(0.72, 0.46, 0.18, 0.07, sofaFabric, 0, 0.6, -0.27, { parent: chair, rotX: -0.15 });
  for (const ax of [-0.34, 0.34]) {
    makeRoundedBox(0.1, 0.28, 0.66, 0.04, oak, ax, 0.48, -0.02, { parent: chair });
  }
  makeRoundedBox(0.28, 0.26, 0.1, 0.05, mustardMat, 0.06, 0.54, -0.12, { parent: chair, rotZ: -0.1 });
  addCollider(4.32, 0.45, 0.85, 0.8, 0.9, 0.8);
  registerInteractable(cSeat, '🪑 שב בכורסה מול הקמין', () => {
    state.player.sitting = new THREE.Vector3(4.38, 1.15, 0.85);
    state.player.yaw = -Math.PI * 0.38;
    showToast('🔥 יושב בכורסה מול הקמין');
  });

  // מנורת רצפה קשתית (TubeGeometry + LatheGeometry)
  const lampGrp = new THREE.Group();
  lampGrp.position.set(3.02, 0, 4.78);
  lampGrp.rotation.y = -Math.PI * 0.22;
  state.scene.add(lampGrp);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 16), stoneDark);
  lampBase.position.y = 0.025;
  lampBase.castShadow = true;
  lampGrp.add(lampBase);

  makeTube([
    [0, 0.05, 0],
    [0, 1.35, 0],
    [0.14, 1.95, 0],
    [0.52, 2.22, 0],
    [0.86, 2.08, 0],
    [0.92, 1.92, 0]
  ], 0.015, matteBlack, { parent: lampGrp, tubularSegments: 16, radialSegments: 7 });

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xf7f1e3, emissive: 0xffe4b5, emissiveIntensity: 0.42,
    roughness: 0.6, side: THREE.DoubleSide
  });
  makeLathe([
    [0.03, 0.24], [0.11, 0.2], [0.18, 0.06], [0.19, 0]
  ], shadeMat, 0.92, 1.68, 0, { parent: lampGrp, segments: 16 });

  let lampOn = true;
  registerInteractable(lampGrp, () => (lampOn ? '🛋️ כבה מנורת רצפה' : '🛋️ הדלק מנורת רצפה'), () => {
    lampOn = !lampOn;
    shadeMat.emissiveIntensity = lampOn ? 0.42 : 0.0;
  }, 4.5);

  // ==========================================
  // 6. וילונות חצי-שקופים בצידי חלון הסלון (x = 4.8, z = 6.0)
  // ==========================================
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.86, 10), matteBlack);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(4.8, 2.74, 5.76);
  state.scene.add(rod);

  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xf7f3eb, transparent: true, opacity: 0.72,
    roughness: 0.95, side: THREE.DoubleSide
  });
  for (const sideX of [3.52, 6.08]) {
    for (let f = -1; f <= 1; f++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.66, 8, 1, false), curtainMat);
      fold.position.set(sideX + f * 0.095, 1.4, 5.76 + (f === 0 ? -0.025 : 0.015));
      fold.scale.z = 0.65;
      state.scene.add(fold);
    }
  }

  // עציץ נוסף בפינת המעבר
  buildPottedPlant(0.15, 0, 5.35, 0.98);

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
  fanLightCap.position.y = -0.11;
  fanPivot.add(fanLightCap);

  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.02, 0.15), oak);
    blade.position.x = 0.52;
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 2;
    holder.add(blade);
    fanPivot.add(holder);
  }
  state.refs.fan = { pivot: fanPivot, on: true };

  // מפסקים ליד דלת הכניסה
  const swPlate = makeBox(0.38, 0.24, 0.02, ceramicMat, 2.92, 1.25, 5.87, false, false);
  swPlate.castShadow = false;
  const swLight = makeBox(0.1, 0.15, 0.035, matteBlack, 2.82, 1.25, 5.85);
  registerInteractable(swLight, '💡 הדלק/כבה אור קומה 1', () => toggleRoomLight('floor1'));
  const swFan = makeBox(0.1, 0.15, 0.035, new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.5 }), 3.02, 1.25, 5.85);
  registerInteractable(swFan, '🌀 הפעל/כבה מאוורר', () => { state.refs.fan.on = !state.refs.fan.on; });
}
