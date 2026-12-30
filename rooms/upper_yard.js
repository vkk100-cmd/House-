import {
  THREE, state, createTex, addCollider, registerInteractable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeWorldBox, makeRoundedBox, placeModel
} from './base.js';
import { playSimpleTone } from './basement_games.js';

const TREE_MODELS = [
  './assets/models/tree_1.glb',
  './assets/models/tree_2.glb',
  './assets/models/tree_3.glb'
];

const texLoader = new THREE.TextureLoader();

function loadRepeatingTex(mat, url, rx = 1, ry = 1) {
  const fallback = mat.map;
  texLoader.load(url, (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (state.renderer?.capabilities) {
      tex.anisotropy = Math.min(4, state.renderer.capabilities.getMaxAnisotropy());
    }
    mat.map = tex;
    mat.color.setHex(0xffffff);
    mat.needsUpdate = true;
    if (fallback && fallback !== tex) fallback.dispose();
  });
}

function placeRock(variant, x, y, z, maxSize = 0.65, rotY = 0) {
  const url = variant === 2 ? './assets/models/rock_2.glb' : './assets/models/rock_1.glb';
  placeModel(url, x, y, z, {
    maxSize,
    rotY,
    onLoad: (_w, _a, model) => {
      if (variant !== 1) return;
      model.traverse((ch) => {
        if (!ch.isMesh || !ch.material) return;
        const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
        mats.forEach((m) => {
          m.roughness = 0.92;
          m.metalness = 0.05;
          m.needsUpdate = true;
        });
      });
    }
  });
}

function buildTree(x, z, scale = 1, yBase = 0) {
  const grp = new THREE.Group();
  grp.position.set(x, yBase, z);
  state.scene.add(grp);

  const fallback = new THREE.Group();
  fallback.scale.setScalar(scale);
  grp.add(fallback);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 2.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 })
  );
  trunk.position.y = 1.15; trunk.castShadow = true; fallback.add(trunk);

  const f1 = new THREE.MeshStandardMaterial({ color: 0x2d6a31, roughness: 0.9 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), f1);
  c1.position.set(0, 3.0, 0); c1.castShadow = true; fallback.add(c1);

  addCollider(x, yBase + 1.2, z, 0.65 * scale, 2.6 * scale, 0.65 * scale);

  const idx = Math.abs(Math.round(x * 3 + z * 5)) % TREE_MODELS.length;
  placeModel(TREE_MODELS[idx], 0, 0, 0, {
    parent: grp,
    height: 4.8 * scale,
    rotY: (x + z) * 0.7,
    alphaTest: 0.4,
    fallback
  });
}

// ==========================================
// 1. גג (y = 10.5): ג׳קוזי ספא + פרגולה + מיטות שיזוף + אדניות
// ==========================================
function buildRoof(mats) {
  const { oak, darkWood, matteBlack } = mats;
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });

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
  jWater.position.set(3.6, 11.32, -1.8); state.scene.add(jWater);

  const bubMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), bubMat);
    b.position.set(3.6 + (Math.random() - 0.5) * 1.95, 11.36, -1.8 + (Math.random() - 0.5) * 1.95);
    state.scene.add(b); state.refs.jacuzziBubbles.push(b);
  }
  state.refs.jacuzziOn = true;
  registerInteractable(jWater, () => (state.refs.jacuzziOn ? '♨️ כבה בועות ג׳קוזי' : '♨️ הפעל ג׳קוזי'), () => {
    state.refs.jacuzziOn = !state.refs.jacuzziOn;
  });

  for (const lz of [1.85, 3.95]) {
    const fallbackLounger = new THREE.Group();
    state.scene.add(fallbackLounger);
    makeRoundedBox(1.88, 0.24, 0.74, 0.03, oak, 3.6, 10.64, lz, { parent: fallbackLounger });
    makeRoundedBox(1.78, 0.09, 0.66, 0.04, linenMat, 3.6, 10.80, lz, { parent: fallbackLounger });
    makeRoundedBox(0.46, 0.09, 0.64, 0.04, oliveMat, 2.9, 10.94, lz, { parent: fallbackLounger, rotZ: -0.42 });

    addCollider(3.6, 10.8, lz, 1.88, 0.55, 0.78);
    placeModel('./assets/models/sun_lounger.glb', 3.6, 10.5, lz, {
      maxSize: 1.85,
      rotY: 0,
      fallback: fallbackLounger
    });

    const sitHit = makeBox(1.85, 0.45, 0.76, new THREE.MeshBasicMaterial({ visible: false }), 3.6, 10.78, lz, false, false);
    registerInteractable(sitHit, '☀️ שכב במיטת השיזוף', () => {
      sitPlayer({ seatPos: new THREE.Vector3(3.15, 11.24, lz), yaw: -Math.PI / 2, pitch: 0.45, isBed: true, toast: '☀️ תופס צבע על הגג!' });
    }, 4.5);
  }

  placeModel('./assets/models/bush (3).glb', -5.7, 10.5, 4.9, { maxSize: 1.7, col: [1.6, 0.85, 0.65] });
  placeModel('./assets/models/bush (3).glb', 5.8, 10.5, 4.9, { maxSize: 1.7, col: [1.6, 0.85, 0.65] });
  placeModel('./assets/models/bush (3).glb', -5.7, 10.5, -5.0, { maxSize: 1.7, col: [1.6, 0.85, 0.65] });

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
}

// ==========================================
// 2. גדר סרגלי עץ פתוחה לנוף + שער כניסה
// ==========================================
function buildSlattedFenceAndGate(mats, nightEmissives) {
  const { concrete, oak, darkWood, matteBlack } = mats;
  const slatHeights = [0.76, 1.02, 1.28, 1.54, 1.80];

  const buildFenceRunZ = (x1, x2, z) => {
    const len = x2 - x1;
    const cx = (x1 + x2) / 2;
    // בסיס אבן/בטון נמוך + קוליידר מלא למניעת יציאה
    makeWorldBox(len, 0.56, 0.28, concrete, cx, 0.28, z, 2.0, false, true);
    addCollider(cx, 1.0, z, len, 2.0, 0.34);

    // 5 סרגלי עץ אופקיים מרווחים לנוף פתוח
    for (const sy of slatHeights) {
      makeBox(len, 0.15, 0.055, oak, cx, sy, z, false, true);
    }

    // עמודי מתכת שחורים כל ~3.2 מטר
    const steps = Math.max(1, Math.round(len / 3.2));
    for (let i = 0; i <= steps; i++) {
      const px = x1 + (len * i) / steps;
      makeBox(0.11, 1.96, 0.14, matteBlack, px, 0.98, z, false, true);
    }
  };

  const buildFenceRunX = (z1, z2, x) => {
    const len = z2 - z1;
    const cz = (z1 + z2) / 2;
    makeWorldBox(0.28, 0.56, len, concrete, x, 0.28, cz, 2.0, false, true);
    addCollider(x, 1.0, cz, 0.34, 2.0, len);

    for (const sy of slatHeights) {
      makeBox(0.055, 0.15, len, oak, x, sy, cz, false, true);
    }

    const steps = Math.max(1, Math.round(len / 3.2));
    for (let i = 0; i <= steps; i++) {
      const pz = z1 + (len * i) / steps;
      makeBox(0.14, 1.96, 0.11, matteBlack, x, 0.98, pz, false, true);
    }
  };

  // גדרות היקף (בדרום פתח לשער הכניסה ב-x = 0.7..3.3)
  buildFenceRunZ(-16.0, 0.7, 16.0);
  buildFenceRunZ(3.3, 16.0, 16.0);
  buildFenceRunZ(-16.0, 16.0, -16.0);
  buildFenceRunX(-16.0, 16.0, 16.0);
  buildFenceRunX(-16.0, 16.0, -16.0);

  // --- שער כניסה מעוצב (x = 2.0, z = 16.0) ---
  const gateLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff7e6, emissive: 0xffc870, emissiveIntensity: 0.0, roughness: 0.3
  });
  nightEmissives.push(gateLampMat);

  for (const px of [0.7, 3.3]) {
    makeWorldBox(0.46, 2.12, 0.46, concrete, px, 1.06, 16.0, 1.5, true, true);
    makeBox(0.54, 0.08, 0.54, matteBlack, px, 2.15, 16.0, false, true);
    // פנס ראש עמוד
    const capLamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.24), gateLampMat);
    capLamp.position.set(px, 2.28, 16.0);
    state.scene.add(capLamp);
    makeBox(0.30, 0.04, 0.30, matteBlack, px, 2.38, 16.0, false, false);
  }

  // כנפי השער (סרגלי עץ כהים + מסגרת ברזל)
  const gateGrp = new THREE.Group();
  gateGrp.position.set(2.0, 0, 16.0);
  state.scene.add(gateGrp);

  makeBox(2.14, 0.08, 0.08, matteBlack, 2.0, 1.88, 16.0, false, true);
  makeBox(2.14, 0.08, 0.08, matteBlack, 2.0, 0.16, 16.0, false, true);
  for (const gx of [0.96, 1.97, 2.03, 3.04]) {
    makeBox(0.06, 1.76, 0.08, matteBlack, gx, 1.02, 16.0, false, true);
  }
  for (let i = 0; i < 6; i++) {
    makeBox(2.02, 0.16, 0.045, darkWood, 2.0, 0.34 + i * 0.26, 16.0, false, true);
  }
  addCollider(2.0, 1.0, 16.0, 2.3, 2.0, 0.24);

  // שלט מספר בית על העמוד הימני
  const plaqueCv = document.createElement('canvas');
  plaqueCv.width = 128; plaqueCv.height = 64;
  const pctx = plaqueCv.getContext('2d');
  pctx.fillStyle = '#1e242b'; pctx.fillRect(0, 0, 128, 64);
  pctx.strokeStyle = '#d4a03e'; pctx.lineWidth = 4; pctx.strokeRect(4, 4, 120, 56);
  pctx.fillStyle = '#f8fafc'; pctx.font = 'bold 28px serif';
  pctx.textAlign = 'center'; pctx.textBaseline = 'middle';
  pctx.fillText('VILLA 26', 64, 34);
  const plaqueTex = new THREE.CanvasTexture(plaqueCv);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.18),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaque.position.set(3.3, 1.48, 15.76);
  plaque.rotation.y = Math.PI;
  state.scene.add(plaque);

  const gateHit = makeBox(2.15, 1.85, 0.32, new THREE.MeshBasicMaterial({ visible: false }), 2.0, 1.0, 15.9, false, false);
  let gateClicks = 0;
  const gateQuips = [
    '🔒 השער נעול מבחוץ — השכונה שקטה היום',
    '🚪 לאן ממהרים? הבריכה והג׳קוזי בדיוק התחממו',
    '🔑 שער חכם: נפתח רק לשליח של הפיצה'
  ];
  registerInteractable(gateHit, '🚪 בדוק שער כניסה', () => {
    playSimpleTone(220, 170, 0.09, 0.06);
    showToast(gateQuips[gateClicks % gateQuips.length]);
    gateClicks++;
  }, 4.5);
}

// ==========================================
// 3. ערוגות מוגבהות, גינון, סלעים ופנסי גינה
// ==========================================
function buildPlanterBed(x, z, w, d, darkWood, soilMat) {
  const h = 0.24;
  makeRoundedBox(w, h, d, 0.02, darkWood, x, h / 2, z, { col: true });
  makeBox(w - 0.16, 0.04, d - 0.16, soilMat, x, h - 0.01, z, false, true);
}

function buildBollardLight(x, z, matteBlack, lensMat) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  state.scene.add(grp);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.44, 10), matteBlack);
  base.position.y = 0.22; base.castShadow = true; grp.add(base);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.14, 10), lensMat);
  lens.position.y = 0.51; grp.add(lens);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.04, 10), matteBlack);
  cap.position.y = 0.60; grp.add(cap);
}

export function buildUpperAndYard() {
  const mats = getMats();
  const { oak, darkWood, concrete, marble, matteBlack, chrome } = mats;

  // מוודא שהטרמפולינה הוסרה לגמרי
  state.refs.trampoline = null;

  // 1. גג
  buildRoof(mats);

  // 2. חומרי חוץ (דשא, דק עץ חדש, ריצוף אבן חדש)
  const grassMat = new THREE.MeshStandardMaterial({ map: createTex('grass', 1, 1), roughness: 0.95 });
  loadRepeatingTex(grassMat, './assets/tex/grass.jpg', 1, 1);

  const deckMat = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 1), roughness: 0.72 });
  loadRepeatingTex(deckMat, './assets/tex/deck_wood.jpg', 1, 1);

  const paverMat = new THREE.MeshStandardMaterial({ map: createTex('tile', 1, 1), color: 0xe6ddd0, roughness: 0.85 });
  loadRepeatingTex(paverMat, './assets/tex/stone_paver.jpg', 1, 1);

  const patioMat = new THREE.MeshStandardMaterial({ map: createTex('tile', 1, 1), color: 0xe6ddd0, roughness: 0.85 });
  loadRepeatingTex(patioMat, './assets/tex/stone_paver.jpg', 3.5, 3.5);

  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.98 });

  // משטחי הדשא סביב הבית
  const addGrassRect = (x1, x2, z1, z2) => {
    const w = x2 - x1, d = z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const geo = new THREE.PlaneGeometry(w, d);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (cx + pos.getX(i)) / 3.4, (cz - pos.getY(i)) / 3.4);
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, grassMat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(cx, -0.02, cz); mesh.receiveShadow = true;
    state.scene.add(mesh);
  };
  addGrassRect(-17, 17, 6.0, 17);
  addGrassRect(-17, 17, -17, -6.0);
  addGrassRect(-17, -7.0, -6.0, 6.0);
  addGrassRect(7.0, 17, -6.0, 6.0);

  // תאורת לילה אוטומטית לחצר
  const nightEmissives = [];
  const nightLights = [];

  // 3. גדר סרגלי עץ + שער כניסה
  buildSlattedFenceAndGate(mats, nightEmissives);

  // 4. שביל כניסה קדמי (אבני מדרך + פנסי גינה)
  for (let i = 0; i < 6; i++) {
    const pz = 7.0 + i * 1.48;
    makeWorldBox(2.15, 0.06, 1.08, paverMat, 2.0, 0.02, pz, 1.6, false, true);
  }

  // 5. דק עץ צפוני רחב + בריכה שקועה (מפוצל נקי סביב חלל הבריכה)
  const deckH = 0.14;
  const deckY = 0.08 - deckH / 2; // פני הדק בגובה y = 0.08
  // רצועה צמודה לבית (בין הדלת האחורית לבריכה)
  makeWorldBox(13.6, deckH, 2.7, deckMat, 0.0, deckY, -7.35, 1.8, true, true);
  // רצועה מאחורי הבריכה
  makeWorldBox(13.6, deckH, 1.7, deckMat, 0.0, deckY, -13.95, 1.8, true, true);
  // רחבת מערב הדק (מוכנה למטבח חוץ + שולחן אוכל בשלב 2)
  makeWorldBox(5.0, deckH, 4.4, deckMat, -4.3, deckY, -10.9, 1.8, true, true);
  // רצועת מזרח הבריכה
  makeWorldBox(1.4, deckH, 4.4, deckMat, 6.1, deckY, -10.9, 1.8, true, true);

  // מסגרת אבן סביב הבריכה + מים
  const pMinX = -1.8, pMaxX = 5.4, pMinZ = -13.1, pMaxZ = -8.7;
  const pCx = (pMinX + pMaxX) / 2, pCz = (pMinZ + pMaxZ) / 2;
  const pW = pMaxX - pMinX, pD = pMaxZ - pMinZ;

  makeWorldBox(pW + 0.44, 0.035, 0.22, marble, pCx, 0.095, pMinZ - 0.11, 1.6, false, true);
  makeWorldBox(pW + 0.44, 0.035, 0.22, marble, pCx, 0.095, pMaxZ + 0.11, 1.6, false, true);
  makeWorldBox(0.22, 0.035, pD, marble, pMinX - 0.11, 0.095, pCz, 1.6, false, true);
  makeWorldBox(0.22, 0.035, pD, marble, pMaxX + 0.11, 0.095, pCz, 1.6, false, true);

  const poolFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(pW, pD),
    new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.4 })
  );
  poolFloor.rotation.x = -Math.PI / 2;
  poolFloor.position.set(pCx, -0.01, pCz);
  state.scene.add(poolFloor);

  const poolW = new THREE.Mesh(
    new THREE.PlaneGeometry(pW, pD),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.78, roughness: 0.12, metalness: 0.1 })
  );
  poolW.rotation.x = -Math.PI / 2;
  poolW.position.set(pCx, 0.055, pCz);
  state.scene.add(poolW);

  // סולם כרום + גלגל ים צף
  for (const lx of [4.65, 5.10]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.92, 8), chrome);
    rail.position.set(lx, 0.52, -8.62); state.scene.add(rail);
  }
  makeBox(0.45, 0.024, 0.05, chrome, 4.875, 0.36, -8.62, false, false);

  const floatie = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.14, 12, 24),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 })
  );
  floatie.rotation.x = Math.PI / 2;
  floatie.position.set(0.8, 0.11, -11.0);
  state.scene.add(floatie);
  addUpdater((dt, t) => {
    floatie.position.y = 0.11 + Math.sin(t * 2.2) * 0.025;
    floatie.position.x = 0.8 + Math.sin(t * 0.5) * 0.45;
    floatie.rotation.z = Math.sin(t * 1.4) * 0.12;
  });

  state.refs.pool = { mesh: poolW, minX: pMinX, maxX: pMaxX, minZ: pMinZ, maxZ: pMaxZ };

  // 6. רחבת המדורה במערב + אבני מדרך שמחברות את כל החצר
  const firePatio = new THREE.Mesh(
    new THREE.CylinderGeometry(3.35, 3.45, 0.08, 16),
    patioMat
  );
  firePatio.position.set(-11.4, 0.02, 0.0);
  firePatio.receiveShadow = true;
  state.scene.add(firePatio);

  // אבני מדרך: מהדק הצפוני לרחבת המדורה
  [[-7.8, -6.4], [-9.0, -5.3], [-10.0, -4.1]].forEach(([sx, sz], i) => {
    const st = makeWorldBox(0.95, 0.05, 0.72, paverMat, sx, 0.015, sz, 1.4, false, true);
    st.rotation.y = 0.55 + i * 0.1;
  });

  // אבני מדרך: משביל הכניסה הדרומי לרחבת המדורה
  [[0.1, 8.2], [-1.5, 8.3], [-3.1, 8.3], [-4.7, 8.2], [-6.3, 7.9], [-7.8, 7.0], [-9.1, 5.7], [-10.2, 4.3]].forEach(([sx, sz], i) => {
    const st = makeWorldBox(0.95, 0.05, 0.72, paverMat, sx, 0.015, sz, 1.4, false, true);
    st.rotation.y = i >= 5 ? -0.65 : 0;
  });

  // 7. ערוגות מוגבהות, עצים, שיחים וסלעים
  // ערוגת חזית משמאל לדלת הכניסה
  buildPlanterBed(-3.6, 6.75, 4.8, 1.1, darkWood, soilMat);
  placeModel('./assets/models/bush (1).glb', -5.2, 0.24, 6.75, { height: 0.92, rotY: 0.4 });
  placeModel('./assets/models/bush.glb', -3.6, 0.24, 6.75, { height: 0.98, rotY: 1.5, alphaTest: 0.45 });
  placeModel('./assets/models/bush (1).glb', -2.0, 0.24, 6.75, { height: 0.88, rotY: 2.3 });
  placeRock(1, -4.4, 0.24, 6.9, 0.46, 0.6);
  placeRock(2, -2.7, 0.24, 6.85, 0.55, 1.8);

  // ערוגה ליד הקיר המערבי של הבית
  buildPlanterBed(-7.7, 0.0, 1.0, 5.4, darkWood, soilMat);
  placeModel('./assets/models/bush (1).glb', -7.7, 0.24, -1.7, { height: 0.9, rotY: 1.1 });
  placeModel('./assets/models/bush.glb', -7.7, 0.24, 0.0, { height: 0.95, rotY: 0.3, alphaTest: 0.45 });
  placeModel('./assets/models/bush (1).glb', -7.7, 0.24, 1.7, { height: 0.9, rotY: 2.6 });
  placeRock(2, -7.7, 0.24, -0.85, 0.52, 0.9);
  placeRock(1, -7.7, 0.24, 0.9, 0.42, 2.1);

  // עצים בפינות החצר בתוך גינון סלעים ושיחים (בלי לחסום את מגרש הכדורסל)
  const treeSpots = [
    [-13.4, -13.0, 1.18],
    [13.2, -12.8, 1.12],
    [-13.2, 12.8, 1.08],
    [-13.8, -5.8, 0.96],
    [13.4, -3.5, 1.0]
  ];
  treeSpots.forEach(([tx, tz, sc], idx) => {
    buildTree(tx, tz, sc, 0);
    placeRock(1, tx + 0.95, 0, tz + 0.65, 0.72, idx * 1.1);
    placeRock(2, tx - 0.85, 0, tz + 0.8, 0.85, idx * 1.7);
    placeModel(idx % 2 === 0 ? './assets/models/bush.glb' : './assets/models/bush (1).glb', tx + 0.3, 0, tz - 1.05, {
      height: 0.95,
      rotY: idx * 0.9,
      alphaTest: idx % 2 === 0 ? 0.45 : 0
    });
  });

  // שיחי גבול לאורך הגדר הצפונית והמערבית
  [-10.2, -6.5, 8.8, 11.4].forEach((bx, i) => {
    placeModel(i % 2 === 0 ? './assets/models/bush (1).glb' : './assets/models/bush.glb', bx, 0, -15.1, {
      height: 1.05,
      rotY: i * 1.2,
      alphaTest: i % 2 === 1 ? 0.45 : 0
    });
  });
  [-9.5, 5.5, 9.2].forEach((bz, i) => {
    placeModel(i % 2 === 0 ? './assets/models/bush.glb' : './assets/models/bush (1).glb', -15.1, 0, bz, {
      height: 1.05,
      rotY: i * 1.5,
      alphaTest: i % 2 === 0 ? 0.45 : 0
    });
  });

  // 8. פנסי גינה נמוכים (נדלקים אוטומטית בשקיעה ובלילה)
  const bollardLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7, emissive: 0xffc870, emissiveIntensity: 0.0, roughness: 0.25
  });
  nightEmissives.push(bollardLensMat);

  const bollardCoords = [
    [0.65, 7.6], [3.35, 7.6],
    [0.65, 11.2], [3.35, 11.2],
    [0.65, 14.5], [3.35, 14.5],
    [-6.9, -8.2], [6.9, -8.2],
    [-8.4, -2.5], [-8.4, 2.5]
  ];
  bollardCoords.forEach(([lx, lz]) => buildBollardLight(lx, lz, matteBlack, bollardLensMat));

  // 4 נקודות אור חמות לחצר בלילה (אופטימלי למובייל)
  [
    [2.0, 2.4, 11.0, 12, 14],
    [2.0, 2.6, 15.2, 10, 11],
    [-1.0, 2.5, -10.5, 13, 15],
    [-11.2, 2.4, 0.0, 11, 13]
  ].forEach(([lx, ly, lz, intensity, dist]) => {
    const pt = new THREE.PointLight(0xffd28a, 0, dist, 1.4);
    pt.position.set(lx, ly, lz);
    state.scene.add(pt);
    nightLights.push({ light: pt, max: intensity });
  });

  let nightBlend = 0;
  addUpdater((dt) => {
    const shouldGlow = state.powerOn && (state.timeMode === 'night' || state.timeMode === 'sunset');
    const target = shouldGlow ? (state.timeMode === 'night' ? 1.0 : 0.65) : 0.0;
    if (Math.abs(nightBlend - target) < 0.005) return;
    nightBlend += (target - nightBlend) * Math.min(1, dt * 3.5);
    nightEmissives.forEach((m) => { m.emissiveIntensity = nightBlend * 1.15; });
    nightLights.forEach((nl) => { nl.light.intensity = nightBlend * nl.max; });
  });
}
