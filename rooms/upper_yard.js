import {
  THREE, state, createTex, addCollider, addRamp, registerInteractable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeWorldBox, makeRoundedBox, makeLathe, makeTube, placeModel
} from './base.js';
import { playSimpleTone } from './basement_games.js';
import { buildYardWest } from './yard_west.js';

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

function createPoolTileTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  const cols = ['#0284c7', '#0369a1', '#0ea5e9', '#38bdf8', '#075985'];
  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.fillStyle = cols[((x / step) * 3 + (y / step) * 5) % cols.length];
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 2, y + 2, step - 4, 4);
    }
  }
  ctx.strokeStyle = 'rgba(224,242,254,0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
      sitPlayer({ seatPos: new THREE.Vector3(3.15, 11.24, lz), yaw: -Math.PI / 2, pitch: 0.45, isBed: true, standLabel: '☀️ קום ממיטת השיזוף', toast: '☀️ תופס צבע על הגג!' });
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
    makeWorldBox(len, 0.56, 0.28, concrete, cx, 0.28, z, 2.0, false, true);
    addCollider(cx, 1.0, z, len, 2.0, 0.34);

    for (const sy of slatHeights) {
      makeBox(len, 0.15, 0.055, oak, cx, sy, z, false, true);
    }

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

  buildFenceRunZ(-16.0, 0.7, 16.0);
  buildFenceRunZ(3.3, 16.0, 16.0);
  buildFenceRunZ(-16.0, 16.0, -16.0);
  buildFenceRunX(-16.0, 16.0, 16.0);
  buildFenceRunX(-16.0, 16.0, -16.0);

  const gateLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff7e6, emissive: 0xffc870, emissiveIntensity: 0.0, roughness: 0.3
  });
  nightEmissives.push(gateLampMat);

  for (const px of [0.7, 3.3]) {
    makeWorldBox(0.46, 2.12, 0.46, concrete, px, 1.06, 16.0, 1.5, true, true);
    makeBox(0.54, 0.08, 0.54, matteBlack, px, 2.15, 16.0, false, true);
    const capLamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.24), gateLampMat);
    capLamp.position.set(px, 2.28, 16.0);
    state.scene.add(capLamp);
    makeBox(0.30, 0.04, 0.30, matteBlack, px, 2.38, 16.0, false, false);
  }

  makeBox(2.14, 0.08, 0.08, matteBlack, 2.0, 1.88, 16.0, false, true);
  makeBox(2.14, 0.08, 0.08, matteBlack, 2.0, 0.16, 16.0, false, true);
  for (const gx of [0.96, 1.97, 2.03, 3.04]) {
    makeBox(0.06, 1.76, 0.08, matteBlack, gx, 1.02, 16.0, false, true);
  }
  for (let i = 0; i < 6; i++) {
    makeBox(2.02, 0.16, 0.045, darkWood, 2.0, 0.34 + i * 0.26, 16.0, false, true);
  }
  addCollider(2.0, 1.0, 16.0, 2.3, 2.0, 0.24);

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
// 3. אזור הבריכה המשופץ: אגן שקוע עם פסיפס, מדרגות, שחייה ומקלחת חוץ
// ==========================================
function buildPoolZone(mats, deckMat, nightEmissives, nightLights) {
  const { oak, darkWood, marble, matteBlack, chrome } = mats;
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xf1ece1, roughness: 0.9 });

  const deckH = 0.14;
  const deckTopY = 0.08;
  const deckY = deckTopY - deckH / 2;

  makeWorldBox(13.6, deckH, 2.7, deckMat, 0.0, deckY, -7.35, 1.8, true, true);
  makeWorldBox(13.6, deckH, 1.7, deckMat, 0.0, deckY, -13.95, 1.8, true, true);
  makeWorldBox(5.0, deckH, 4.4, deckMat, -4.3, deckY, -10.9, 1.8, true, true);
  makeWorldBox(4.8, deckH, 4.4, deckMat, 7.8, deckY, -10.9, 1.8, true, true);

  const pMinX = -1.8, pMaxX = 5.4, pMinZ = -13.1, pMaxZ = -8.7;
  const pCx = (pMinX + pMaxX) / 2, pCz = (pMinZ + pMaxZ) / 2;
  const pW = pMaxX - pMinX, pD = pMaxZ - pMinZ;
  const floorY = -1.22;
  const depth = deckTopY - floorY;

  // מסגרת שיש סביב הבריכה
  makeWorldBox(pW + 0.44, 0.04, 0.24, marble, pCx, 0.098, pMinZ - 0.12, 1.6, false, true);
  makeWorldBox(pW + 0.44, 0.04, 0.24, marble, pCx, 0.098, pMaxZ + 0.12, 1.6, false, true);
  makeWorldBox(0.24, 0.04, pD, marble, pMinX - 0.12, 0.098, pCz, 1.6, false, true);
  makeWorldBox(0.24, 0.04, pD, marble, pMaxX + 0.12, 0.098, pCz, 1.6, false, true);

  // אגן שקוע מצופה אריחי פסיפס תכלת (קרקעית + 4 קירות פנימיים)
  const poolTileTex = createPoolTileTex();
  const poolTileMat = new THREE.MeshStandardMaterial({ map: poolTileTex, roughness: 0.32, metalness: 0.05 });

  makeWorldBox(pW, 0.12, pD, poolTileMat, pCx, floorY - 0.06, pCz, 1.1, false, true);
  makeWorldBox(pW, depth, 0.16, poolTileMat, pCx, floorY + depth / 2, pMinZ - 0.08, 1.1, true, true);
  makeWorldBox(pW, depth, 0.16, poolTileMat, pCx, floorY + depth / 2, pMaxZ + 0.08, 1.1, true, true);
  makeWorldBox(0.16, depth, pD, poolTileMat, pMinX - 0.08, floorY + depth / 2, pCz, 1.1, true, true);
  makeWorldBox(0.16, depth, pD, poolTileMat, pMaxX + 0.08, floorY + depth / 2, pCz, 1.1, true, true);

  // 3 מדרגות שקועות בפינה הדרום-מזרחית + רמפה ליציאה חלקה בהליכה
  const stepX = 4.78;
  makeWorldBox(1.22, 0.32, 0.44, poolTileMat, stepX, floorY + 0.16, -9.78, 1.0, false, true);
  makeWorldBox(1.22, 0.64, 0.44, poolTileMat, stepX, floorY + 0.32, -9.34, 1.0, false, true);
  makeWorldBox(1.22, 0.96, 0.44, poolTileMat, stepX, floorY + 0.48, -8.90, 1.0, false, true);
  addRamp(4.15, 5.4, -10.05, -8.65, floorY, deckTopY, 'z', 1);

  // פסי תאורה תת-מימיים לאורך הדפנות
  const poolLedMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.25, roughness: 0.2
  });
  nightEmissives.push(poolLedMat);
  makeBox(pW - 0.25, 0.04, 0.03, poolLedMat, pCx, -0.32, pMinZ + 0.02, false, false);
  makeBox(pW - 0.25, 0.04, 0.03, poolLedMat, pCx, -0.32, pMaxZ - 0.02, false, false);

  const poolGlowLight = new THREE.PointLight(0x22d3ee, 2.0, 12, 1.4);
  poolGlowLight.position.set(pCx, -0.25, pCz);
  state.scene.add(poolGlowLight);
  nightLights.push({ light: poolGlowLight, max: 9.0 });

  // פני המים שקופים משני הצדדים (כדי שאפשר יהיה לראות גם בצלילה)
  const poolWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.62,
    roughness: 0.08,
    metalness: 0.14,
    side: THREE.DoubleSide
  });
  const poolW = new THREE.Mesh(new THREE.PlaneGeometry(pW, pD, 1, 1), poolWaterMat);
  poolW.rotation.x = -Math.PI / 2;
  poolW.position.set(pCx, 0.035, pCz);
  poolW.userData.ignoreRaycast = true;
  state.scene.add(poolW);

  // סולם כרום בירידה למים + גלגל ים צף
  for (const lx of [4.65, 5.10]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.35, 8), chrome);
    rail.position.set(lx, 0.16, -8.62); state.scene.add(rail);
  }
  for (const ry of [-0.42, -0.08, 0.36]) {
    makeBox(0.45, 0.024, 0.05, chrome, 4.875, ry, -8.62, false, false);
  }

  const floatie = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.14, 12, 24),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 })
  );
  floatie.rotation.x = Math.PI / 2;
  floatie.position.set(0.8, 0.06, -11.0);
  state.scene.add(floatie);
  addUpdater((_dt, t) => {
    poolW.position.y = 0.035 + Math.sin(t * 1.8) * 0.012;
    floatie.position.y = 0.06 + Math.sin(t * 2.2) * 0.025;
    floatie.position.x = 0.8 + Math.sin(t * 0.5) * 0.45;
    floatie.rotation.z = Math.sin(t * 1.4) * 0.12;
  });

  state.refs.pool = { mesh: poolW, minX: pMinX, maxX: pMaxX, minZ: pMinZ, maxZ: pMaxZ, floorY, waterY: 0.04 };

  // --- מיטות שיזוף + שמשייה על הרחבה המזרחית של הבריכה ---
  const lX = 8.15;
  for (const lz of [-9.75, -12.05]) {
    const fb = new THREE.Group();
    state.scene.add(fb);
    makeRoundedBox(1.82, 0.22, 0.72, 0.03, oak, lX, deckTopY + 0.12, lz, { parent: fb });
    makeRoundedBox(1.72, 0.08, 0.64, 0.04, linenMat, lX, deckTopY + 0.27, lz, { parent: fb });

    addCollider(lX, deckTopY + 0.28, lz, 1.85, 0.55, 0.76);
    placeModel('./assets/models/sun_lounger.glb', lX, deckTopY, lz, {
      maxSize: 1.85,
      rotY: Math.PI,
      fallback: fb
    });

    const sitHit = makeBox(1.85, 0.48, 0.76, new THREE.MeshBasicMaterial({ visible: false }), lX, deckTopY + 0.28, lz, false, false);
    registerInteractable(sitHit, '☀️ שכב ליד הבריכה', () => {
      sitPlayer({ seatPos: new THREE.Vector3(lX + 0.35, deckTopY + 0.72, lz), yaw: Math.PI / 2, pitch: 0.32, isBed: true, standLabel: '☀️ קום ממיטת השיזוף', toast: '🏖️ רגל על רגל ליד הבריכה!' });
    }, 4.5);
  }

  const umbX = 8.55, umbZ = -10.9;
  const umbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.12, 12), matteBlack);
  umbBase.position.set(umbX, deckTopY + 0.06, umbZ); umbBase.castShadow = true; state.scene.add(umbBase);
  const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 2.48, 10), oak);
  umbPole.position.set(umbX, deckTopY + 1.30, umbZ); umbPole.castShadow = true; state.scene.add(umbPole);
  addCollider(umbX, deckTopY + 1.2, umbZ, 0.45, 2.4, 0.45);

  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.85, side: THREE.DoubleSide });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.46, 8, 1, true), canopyMat);
  canopy.position.set(umbX, deckTopY + 2.38, umbZ); canopy.castShadow = true; state.scene.add(canopy);
  const canopyCap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), oak);
  canopyCap.position.set(umbX, deckTopY + 2.62, umbZ); state.scene.add(canopyCap);

  const stX = 7.75, stZ = -10.9;
  makeRoundedBox(0.46, 0.04, 0.46, 0.08, oak, stX, deckTopY + 0.42, stZ);
  makeBox(0.05, 0.40, 0.05, matteBlack, stX, deckTopY + 0.20, stZ);
  const poolCup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.13, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 }));
  poolCup.position.set(stX, deckTopY + 0.505, stZ); state.scene.add(poolCup);
  registerInteractable(poolCup, '🧊 שתה מים קרים', () => {
    playSimpleTone(460, 660, 0.14, 0.07);
    showToast('🧊 מרענן! מושלם אחרי שחייה');
  }, 4.2);

  // --- מקלחת חוץ משודרגת (זרם מים רציף + טיפות + טבעות התזה + משטח ניקוז) ---
  const shX = 6.05, shZ = -6.18;
  for (let i = 0; i < 6; i++) {
    makeBox(0.11, 2.22, 0.04, darkWood, shX - 0.35 + i * 0.14, deckTopY + 1.11, shZ, false, true);
  }
  // משטח ניקוז מעץ מתחת למקלחת
  makeRoundedBox(0.86, 0.035, 0.86, 0.015, oak, shX, deckTopY + 0.018, shZ - 0.44);

  makeBox(0.03, 1.98, 0.03, chrome, shX, deckTopY + 1.05, shZ - 0.05, false, true);
  makeTube([[shX, deckTopY + 2.02, shZ - 0.05], [shX, deckTopY + 2.18, shZ - 0.18], [shX, deckTopY + 2.12, shZ - 0.42]], 0.014, chrome, { tubularSegments: 10, radialSegments: 7 });
  const shHead = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.035, 14), chrome);
  shHead.position.set(shX, deckTopY + 2.10, shZ - 0.42); state.scene.add(shHead);
  const shHandle = makeRoundedBox(0.14, 0.05, 0.06, 0.01, chrome, shX, deckTopY + 1.12, shZ - 0.08);
  addCollider(shX, deckTopY + 1.1, shZ, 0.85, 2.2, 0.2);

  const shStreamGrp = new THREE.Group();
  shStreamGrp.visible = false;
  state.scene.add(shStreamGrp);

  // קונוס מים רציף חצי-שקוף + 18 קווי זרימה מהירים + 2 טבעות התזה על הרצפה
  const sprayCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.24, 2.02, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
  );
  sprayCone.position.set(shX, deckTopY + 1.06, shZ - 0.42);
  sprayCone.userData.ignoreRaycast = true;
  shStreamGrp.add(sprayCone);

  const shDrops = [];
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72, depthWrite: false });
  for (let i = 0; i < 18; i++) {
    const ang = (i * Math.PI * 2) / 18;
    const rad = 0.03 + (i % 3) * 0.045;
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.28, 5), dropMat);
    d.userData.ignoreRaycast = true;
    d.userData.ang = ang;
    d.userData.rad = rad;
    d.userData.phase = Math.random();
    shStreamGrp.add(d);
    shDrops.push(d);
  }

  const splashRings = [];
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.14, 18),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(shX, deckTopY + 0.042, shZ - 0.42);
    ring.userData.ignoreRaycast = true;
    shStreamGrp.add(ring);
    splashRings.push(ring);
  }

  let outShowerOn = false;
  registerInteractable(shHandle, () => (outShowerOn ? '🚿 סגור מקלחת חוץ' : '🚿 פתח מקלחת חוץ'), () => {
    outShowerOn = !outShowerOn;
    shStreamGrp.visible = outShowerOn;
    playSimpleTone(outShowerOn ? 620 : 380, outShowerOn ? 480 : 280, 0.1, 0.06);
    showToast(outShowerOn ? '🚿 שטיפה מרעננת אחרי הבריכה!' : '🚿 מקלחת החוץ נסגרה');
  }, 4.2);

  addUpdater((dt, t) => {
    if (!outShowerOn) return;
    sprayCone.scale.set(1 + Math.sin(t * 18) * 0.04, 1, 1 + Math.cos(t * 16) * 0.04);
    shDrops.forEach((d) => {
      d.userData.phase = (d.userData.phase + dt * 2.2) % 1;
      const u = d.userData.phase;
      const spread = d.userData.rad * (0.85 + u * 1.35);
      d.position.set(
        shX + Math.cos(d.userData.ang) * spread,
        deckTopY + 2.04 - u * 1.96,
        shZ - 0.42 + Math.sin(d.userData.ang) * spread
      );
    });
    splashRings.forEach((r, i) => {
      const p = (t * 2.4 + i * 0.5) % 1;
      r.scale.setScalar(0.5 + p * 2.2);
      r.material.opacity = (1 - p) * 0.55;
    });
  });

  placeModel('./assets/models/bush (3).glb', -0.4, deckTopY, -6.55, { maxSize: 1.5, col: [1.4, 0.78, 0.55] });
  placeModel('./assets/models/bush (3).glb', 4.4, deckTopY, -6.55, { maxSize: 1.5, col: [1.4, 0.78, 0.55] });
}

// ==========================================
// 4. מטבח חוץ + מנגל פתוח + שולחן אוכל + גרילנדות
// ==========================================
function buildOutdoorKitchenAndDining(mats, paverMat, nightEmissives) {
  const { oak, darkWood, concrete, matteBlack, chrome } = mats;
  const deckTopY = 0.08;

  const kx = -4.4, kz = -14.1;
  makeWorldBox(3.76, 0.86, 0.70, paverMat, kx, deckTopY + 0.43, kz, 1.4, true, true);
  makeRoundedBox(3.86, 0.06, 0.78, 0.02, concrete, kx, deckTopY + 0.89, kz);
  for (const dx of [-1.25, -0.42, 0.42, 1.25]) {
    makeRoundedBox(0.74, 0.68, 0.03, 0.01, darkWood, kx + dx, deckTopY + 0.44, kz + 0.36);
    makeBox(0.025, 0.16, 0.03, chrome, kx + dx + 0.26, deckTopY + 0.46, kz + 0.38, false, false);
  }

  const gx = -5.25, gz = -14.08;
  const gTopY = deckTopY + 0.92;
  makeRoundedBox(1.12, 0.14, 0.56, 0.015, matteBlack, gx, gTopY + 0.05, gz);
  const coalsMat = new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.95, roughness: 0.85 });
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.05, 0.44), coalsMat);
  coals.position.set(gx, gTopY + 0.11, gz); state.scene.add(coals);

  for (let i = 0; i < 9; i++) {
    makeBox(0.012, 0.01, 0.46, chrome, gx - 0.44 + i * 0.11, gTopY + 0.155, gz, false, false);
  }

  const burgerMat = new THREE.MeshStandardMaterial({ color: 0x5c2c0e, roughness: 0.85 });
  const burgersGrp = new THREE.Group();
  state.scene.add(burgersGrp);
  [[-0.28, 0.06], [-0.04, -0.05], [0.22, 0.05]].forEach(([ox, oz]) => {
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.078, 0.03, 12), burgerMat);
    patty.position.set(gx + ox, gTopY + 0.175, gz + oz);
    burgersGrp.add(patty);
  });

  const bbqSmoke = [];
  const bbqSmokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.30, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bbqSmokeMat);
    s.userData.ignoreRaycast = true;
    state.scene.add(s);
    bbqSmoke.push(s);
  }

  let grillOn = true;
  registerInteractable(coals, () => (grillOn ? '🥩 כבה מנגל' : '🔥 הדלק מנגל'), () => {
    grillOn = !grillOn;
    coalsMat.emissiveIntensity = grillOn ? 0.95 : 0.0;
    bbqSmoke.forEach((s) => { s.visible = grillOn; });
    playSimpleTone(grillOn ? 320 : 220, grillOn ? 520 : 140, 0.12, 0.07);
    showToast(grillOn ? '🔥 המנגל דולק! ריח של על האש בכל החצר' : '🥩 המנגל כובה');
  }, 4.5);

  registerInteractable(burgersGrp, '🍔 טעם המבורגר מהאש', () => {
    if (!grillOn) { showToast('🥶 ההמבורגר עוד קר — הדלק קודם את המנגל!'); return; }
    playSimpleTone(340, 520, 0.14, 0.08);
    showToast('🍔 מדיום-וול מושלם ישר מהגחלים! תענוג');
  }, 4.2);

  addUpdater((dt, t) => {
    if (!grillOn) return;
    coalsMat.emissiveIntensity = 0.85 + Math.sin(t * 6.5) * 0.18;
    bbqSmoke.forEach((s, i) => {
      const p = (t * 0.42 + i * 0.2) % 1;
      s.position.set(gx + Math.sin(t * 2 + i * 1.4) * 0.16, gTopY + 0.24 + p * 0.92, gz + Math.cos(t * 1.5 + i) * 0.10);
      s.scale.setScalar(0.5 + p * 1.15);
    });
  });

  makeRoundedBox(0.52, 0.03, 0.34, 0.015, oak, -3.55, gTopY + 0.015, -14.08);
  const pitcher = new THREE.Group();
  pitcher.position.set(-2.95, gTopY, -14.06);
  state.scene.add(pitcher);
  const glassPitcherMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, transparent: true, opacity: 0.72, roughness: 0.12 });
  makeLathe([[0, 0], [0.068, 0], [0.075, 0.16], [0.058, 0.22], [0.064, 0.24]], glassPitcherMat, 0, 0, 0, { parent: pitcher, segments: 14 });
  registerInteractable(pitcher, '🍋 מזוג לימונדה קרה', () => {
    playSimpleTone(520, 760, 0.16, 0.07);
    showToast('🍋 לימונדה קרה עם נענע — בדיוק מה שצריך ליד המנגל!');
  }, 4.2);

  const tx = -4.3, tz = -10.9;
  makeRoundedBox(2.05, 0.07, 0.96, 0.025, oak, tx, deckTopY + 0.76, tz, { col: true });
  for (const lx of [-0.82, 0.82]) {
    makeBox(0.07, 0.74, 0.76, matteBlack, tx + lx, deckTopY + 0.37, tz, false, true);
  }
  const tblLanternMat = new THREE.MeshStandardMaterial({ color: 0xfff7e6, emissive: 0xffb347, emissiveIntensity: 0.0, roughness: 0.3 });
  nightEmissives.push(tblLanternMat);
  makeBox(0.14, 0.22, 0.14, matteBlack, tx, deckTopY + 0.905, tz, false, true);
  const tCore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10), tblLanternMat);
  tCore.position.set(tx, deckTopY + 0.905, tz); state.scene.add(tCore);

  [
    { bz: tz - 0.78, yaw: Math.PI },
    { bz: tz + 0.78, yaw: 0 }
  ].forEach(({ bz, yaw }) => {
    const benchTop = makeRoundedBox(1.88, 0.06, 0.38, 0.02, oak, tx, deckTopY + 0.45, bz, { col: true });
    for (const lx of [-0.74, 0.74]) {
      makeBox(0.06, 0.42, 0.32, matteBlack, tx + lx, deckTopY + 0.21, bz, false, true);
    }
    registerInteractable(benchTop, '🍽️ שב בשולחן הגינה', () => {
      sitPlayer({ seatPos: new THREE.Vector3(tx, deckTopY + 1.18, bz), yaw, pitch: -0.05, toast: '🍔 אחלה שולחן לארוחת ערב בחצר!' });
    }, 4.5);
  });

  const postH = 2.86;
  const postTopY = deckTopY + postH;
  const posts = [
    [-6.55, -14.55],
    [-2.05, -14.55],
    [-6.55, -8.85],
    [-2.05, -8.85]
  ];
  posts.forEach(([px, pz]) => {
    makeBox(0.08, postH, 0.08, matteBlack, px, deckTopY + postH / 2, pz, true, true);
  });

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc, emissive: 0xffc66d, emissiveIntensity: 0.0, roughness: 0.2
  });
  const bulbGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.8 });

  const addStringLine = (p1, p2, sag = 0.34, bulbs = 7) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const bx = p1[0] + (p2[0] - p1[0]) * u;
      const bz = p1[1] + (p2[1] - p1[1]) * u;
      const by = postTopY - Math.sin(u * Math.PI) * sag;
      pts.push([bx, by, bz]);
    }
    makeTube(pts, 0.008, wireMat, { tubularSegments: 14, radialSegments: 5, shadow: false });
    for (let i = 1; i <= bulbs; i++) {
      const u = i / (bulbs + 1);
      const bx = p1[0] + (p2[0] - p1[0]) * u;
      const bz = p1[1] + (p2[1] - p1[1]) * u;
      const by = postTopY - Math.sin(u * Math.PI) * sag - 0.045;
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(bx, by, bz);
      bulb.userData.ignoreRaycast = true;
      state.scene.add(bulb);
    }
  };

  addStringLine(posts[0], posts[3], 0.38, 8);
  addStringLine(posts[1], posts[2], 0.38, 8);
  addStringLine(posts[0], posts[1], 0.26, 6);
  addStringLine(posts[2], posts[3], 0.26, 6);

  const garlandLight = new THREE.PointLight(0xffcf7d, 0, 14, 1.35);
  garlandLight.position.set(-4.3, deckTopY + 2.55, -11.5);
  state.scene.add(garlandLight);

  let garlandOverride = null;
  const swGarland = makeRoundedBox(0.11, 0.16, 0.06, 0.01, matteBlack, -2.05, deckTopY + 1.25, -8.81);
  registerInteractable(swGarland, () => (garlandLight.intensity > 0.5 ? '✨ כבה גרילנדות' : '✨ הדלק גרילנדות'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל לגרילנדות'); return; }
    const isCurrentlyOn = garlandLight.intensity > 0.5;
    garlandOverride = !isCurrentlyOn;
    playSimpleTone(garlandOverride ? 880 : 520, garlandOverride ? 1100 : 380, 0.07, 0.05);
    showToast(garlandOverride ? '✨ הגרילנדות דולקות! אווירת אירוח' : '✨ הגרילנדות כובו');
  }, 4.5);

  let lastTimeMode = state.timeMode;
  addUpdater((dt) => {
    if (state.timeMode !== lastTimeMode) {
      lastTimeMode = state.timeMode;
      garlandOverride = null;
    }
    const autoOn = state.timeMode === 'night' || state.timeMode === 'sunset';
    const wantOn = state.powerOn && (garlandOverride !== null ? garlandOverride : autoOn);
    const target = wantOn ? (state.timeMode === 'sunset' && garlandOverride === null ? 0.72 : 1.0) : 0.0;
    const cur = bulbMat.emissiveIntensity;
    if (Math.abs(cur - target * 1.45) < 0.01) return;
    const next = cur + (target * 1.45 - cur) * Math.min(1, dt * 4);
    bulbMat.emissiveIntensity = next;
    garlandLight.intensity = (next / 1.45) * 14.0;
  });
}

// ==========================================
// 5. שדרוג מגרש הכדורסל (רשת אחורית, פרוז׳קטור לילה וספסל שחקנים)
// ==========================================
function buildBasketballUpgrades(mats) {
  const { oak, matteBlack } = mats;

  const netZ = 15.15, netH = 4.1;
  [7.4, 9.9, 12.5, 15.0].forEach((px) => {
    makeBox(0.08, netH, 0.08, matteBlack, px, netH / 2, netZ, false, true);
  });
  makeBox(7.68, 0.07, 0.07, matteBlack, 11.2, netH, netZ, false, false);

  const netMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, netH - 0.1, 22, 12),
    new THREE.MeshBasicMaterial({ color: 0x1e293b, wireframe: true, transparent: true, opacity: 0.45 })
  );
  netMesh.position.set(11.2, netH / 2, netZ);
  netMesh.userData.ignoreRaycast = true;
  state.scene.add(netMesh);
  addCollider(11.2, netH / 2, netZ, 7.6, netH, 0.16);

  const flX = 7.45, flZ = 14.2;
  makeBox(0.10, 4.6, 0.10, matteBlack, flX, 2.3, flZ, true, true);
  const headGrp = new THREE.Group();
  headGrp.position.set(flX + 0.18, 4.55, flZ - 0.18);
  headGrp.rotation.y = Math.PI * 0.25;
  headGrp.rotation.x = 0.42;
  state.scene.add(headGrp);

  const headHousing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.12), matteBlack);
  headGrp.add(headHousing);
  const floodPanelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.0, roughness: 0.2 });
  const floodPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.18), floodPanelMat);
  floodPanel.position.z = -0.065; floodPanel.rotation.y = Math.PI; headGrp.add(floodPanel);

  const floodLight = new THREE.PointLight(0xeef6ff, 0, 18, 1.25);
  floodLight.position.set(9.4, 4.3, 12.2);
  state.scene.add(floodLight);

  let floodOverride = null;
  const swFlood = makeRoundedBox(0.12, 0.18, 0.08, 0.01, matteBlack, flX + 0.07, 1.32, flZ);
  registerInteractable(swFlood, () => (floodLight.intensity > 0.5 ? '💡 כבה פרוז׳קטור מגרש' : '🏀 הדלק פרוז׳קטור מגרש'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל לפרוז׳קטור'); return; }
    floodOverride = !(floodLight.intensity > 0.5);
    playSimpleTone(floodOverride ? 720 : 420, floodOverride ? 980 : 300, 0.08, 0.06);
    showToast(floodOverride ? '🏀 המגרש מואר — אפשר לשחק גם בלילה!' : '💡 הפרוז׳קטור כובה');
  }, 4.5);

  let lastMode = state.timeMode;
  addUpdater((dt) => {
    if (state.timeMode !== lastMode) {
      lastMode = state.timeMode;
      floodOverride = null;
    }
    const wantOn = state.powerOn && (floodOverride !== null ? floodOverride : state.timeMode === 'night');
    const target = wantOn ? 1.0 : 0.0;
    const cur = floodPanelMat.emissiveIntensity;
    if (Math.abs(cur - target * 1.6) < 0.01) return;
    const next = cur + (target * 1.6 - cur) * Math.min(1, dt * 4);
    floodPanelMat.emissiveIntensity = next;
    floodLight.intensity = (next / 1.6) * 22.0;
  });

  const bx = 7.05, bz = 9.8;
  const benchSeat = makeRoundedBox(0.42, 0.06, 1.65, 0.02, oak, bx, 0.45, bz, { col: true });
  for (const lz of [-0.62, 0.62]) {
    makeBox(0.36, 0.42, 0.06, matteBlack, bx, 0.21, bz + lz, false, true);
  }
  registerInteractable(benchSeat, '🏀 שב על ספסל השחקנים', () => {
    sitPlayer({ seatPos: new THREE.Vector3(bx + 0.05, 1.16, bz), yaw: -Math.PI / 2, pitch: 0.05, toast: '🏀 פסק זמן קצר לפני השלשה הבאה' });
  }, 4.5);
}

// ==========================================
// 6. ערוגות מוגבהות, גינון, סלעים ופנסי גינה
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
  const { darkWood, matteBlack } = mats;

  state.refs.trampoline = null;

  // 1. גג
  buildRoof(mats);

  // 2. חומרי חוץ
  const grassMat = new THREE.MeshStandardMaterial({ map: createTex('grass', 1, 1), roughness: 0.95 });
  loadRepeatingTex(grassMat, './assets/tex/grass.jpg', 1, 1);

  const deckMat = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 1), roughness: 0.72 });
  loadRepeatingTex(deckMat, './assets/tex/deck_wood.jpg', 1, 1);

  const paverMat = new THREE.MeshStandardMaterial({ map: createTex('tile', 1, 1), color: 0xe6ddd0, roughness: 0.85 });
  loadRepeatingTex(paverMat, './assets/tex/stone_paver.jpg', 1, 1);

  const patioMat = new THREE.MeshStandardMaterial({ map: createTex('tile', 1, 1), color: 0xe6ddd0, roughness: 0.85 });
  loadRepeatingTex(patioMat, './assets/tex/stone_paver.jpg', 3.5, 3.5);

  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.98 });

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
  // דשא מפוצל נקי סביב הבית וסביב אגן הבריכה השקוע (כדי שלא יהיה דשא בתוך המים)
  addGrassRect(-17, 17, 6.0, 17);
  addGrassRect(-17, -7.0, -6.0, 6.0);
  addGrassRect(7.0, 17, -6.0, 6.0);
  addGrassRect(-17, 17, -17, -13.1);
  addGrassRect(-17, 17, -8.7, -6.0);
  addGrassRect(-17, -1.8, -13.1, -8.7);
  addGrassRect(5.4, 17, -13.1, -8.7);

  const nightEmissives = [];
  const nightLights = [];

  // 3. גדר סרגלי עץ + שער כניסה
  buildSlattedFenceAndGate(mats, nightEmissives);

  // 4. שביל כניסה קדמי
  for (let i = 0; i < 6; i++) {
    const pz = 7.0 + i * 1.48;
    makeWorldBox(2.15, 0.06, 1.08, paverMat, 2.0, 0.02, pz, 1.6, false, true);
  }

  // 5. אזור הבריכה, מטבח החוץ, שולחן האוכל והגרילנדות
  buildPoolZone(mats, deckMat, nightEmissives, nightLights);
  buildOutdoorKitchenAndDining(mats, paverMat, nightEmissives);

  // 6. שדרוג מגרש הכדורסל
  buildBasketballUpgrades(mats);

  // 7. רחבת המדורה במערב + אבני מדרך מחברות
  const firePatio = new THREE.Mesh(
    new THREE.CylinderGeometry(3.35, 3.45, 0.08, 16),
    patioMat
  );
  firePatio.position.set(-11.4, 0.02, 0.0);
  firePatio.receiveShadow = true;
  state.scene.add(firePatio);

  [[-7.8, -6.4], [-9.0, -5.3], [-10.0, -4.1]].forEach(([sx, sz], i) => {
    const st = makeWorldBox(0.95, 0.05, 0.72, paverMat, sx, 0.015, sz, 1.4, false, true);
    st.rotation.y = 0.55 + i * 0.1;
  });

  [[0.1, 8.2], [-1.5, 8.3], [-3.1, 8.3], [-4.7, 8.2], [-6.3, 7.9], [-7.8, 7.0], [-9.1, 5.7], [-10.2, 4.3]].forEach(([sx, sz], i) => {
    const st = makeWorldBox(0.95, 0.05, 0.72, paverMat, sx, 0.015, sz, 1.4, false, true);
    st.rotation.y = i >= 5 ? -0.65 : 0;
  });

  // 8. פינת המדורה, הערסל, תיבת הדואר וסככת האופניים
  buildYardWest(mats);

  // 9. ערוגות מוגבהות, עצים, שיחים וסלעים
  buildPlanterBed(-3.6, 6.75, 4.8, 1.1, darkWood, soilMat);
  placeModel('./assets/models/bush (1).glb', -5.2, 0.24, 6.75, { height: 0.92, rotY: 0.4 });
  placeModel('./assets/models/bush.glb', -3.6, 0.24, 6.75, { height: 0.98, rotY: 1.5, alphaTest: 0.45 });
  placeModel('./assets/models/bush (1).glb', -2.0, 0.24, 6.75, { height: 0.88, rotY: 2.3 });
  placeRock(1, -4.4, 0.24, 6.9, 0.46, 0.6);
  placeRock(2, -2.7, 0.24, 6.85, 0.55, 1.8);

  buildPlanterBed(-7.7, 0.0, 1.0, 5.4, darkWood, soilMat);
  placeModel('./assets/models/bush (1).glb', -7.7, 0.24, -1.7, { height: 0.9, rotY: 1.1 });
  placeModel('./assets/models/bush.glb', -7.7, 0.24, 0.0, { height: 0.95, rotY: 0.3, alphaTest: 0.45 });
  placeModel('./assets/models/bush (1).glb', -7.7, 0.24, 1.7, { height: 0.9, rotY: 2.6 });
  placeRock(2, -7.7, 0.24, -0.85, 0.52, 0.9);
  placeRock(1, -7.7, 0.24, 0.9, 0.42, 2.1);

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

  // 10. פנסי גינה נמוכים ותאורת לילה אוטומטית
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

  [
    [2.0, 2.4, 11.0, 12, 14],
    [2.0, 2.6, 15.2, 10, 11]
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
