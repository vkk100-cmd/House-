import {
  THREE, state, createTex, addCollider, registerInteractable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, buildPottedPlant
} from './base.js';
import { playSimpleTone } from './basement_games.js';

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

export function buildUpperAndYard() {
  const { oak, darkWood, concrete, tile, metal, matteBlack, chrome } = getMats();
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 });

  // ==========================================
  // 1. קומה 3 (y = 7.0): מרפסת תצפית + טלסקופ
  // ==========================================
  const scopeGrp = new THREE.Group(); scopeGrp.position.set(4.5, 7.0, 3.8); state.scene.add(scopeGrp);
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 1.38, 8), matteBlack);
    leg.position.set(Math.cos(ang) * 0.25, 0.65, Math.sin(ang) * 0.25);
    leg.rotation.z = Math.cos(ang) * 0.34; leg.rotation.x = -Math.sin(ang) * 0.34; scopeGrp.add(leg);
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.058, 1.15, 18), new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.2 }));
  tube.position.set(0, 1.44, 0); tube.rotation.x = Math.PI / 2 - 0.28; scopeGrp.add(tube);
  const scopeRim = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.01, 8, 18), goldMat);
  scopeRim.position.set(0, 1.60, 0.54); scopeRim.rotation.x = -0.28; scopeGrp.add(scopeRim);
  state.refs.telescope = scopeGrp;

  const obsSofa = makeRoundedBox(2.2, 0.34, 0.84, 0.06, linenMat, 3.8, 7.26, -4.65, { col: true });
  makeRoundedBox(2.2, 0.46, 0.18, 0.06, linenMat, 3.8, 7.58, -5.00);
  makeRoundedBox(1.1, 0.05, 0.62, 0.04, oak, 3.8, 7.42, -3.55, { col: true });
  for (const [lx, lz] of [[-0.45, -0.22], [0.45, -0.22], [-0.45, 0.22], [0.45, 0.22]]) makeBox(0.035, 0.40, 0.035, matteBlack, 3.8 + lx, 7.20, -3.55 + lz);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.85 }));
  lantern.position.set(3.8, 7.53, -3.55); state.scene.add(lantern);

  registerInteractable(obsSofa, '🔭 שב במרפסת התצפית', () => {
    sitPlayer({ seatPos: new THREE.Vector3(3.8, 8.15, -4.55), yaw: Math.PI, pitch: 0.12, toast: '🌌 נוף פנורמי מדהים מקומה 3' });
  }, 4.5);

  const bulbGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
  for (let i = 0; i < 9; i++) {
    const bx = 0.2 + i * 0.78, by = 9.75 - Math.sin((i / 8) * Math.PI) * 0.28;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bulbGlowMat);
    b.position.set(bx, by, -5.82); state.scene.add(b);
  }
  buildPottedPlant(6.1, 7.0, -4.8, 1.15);
  buildPottedPlant(1.2, 7.0, -4.8, 1.05);

  // ==========================================
  // 2. גג (y = 10.5): ג׳קוזי ספא + פרגולה + מיטות שיזוף
  // ==========================================
  makeRoundedBox(2.96, 0.88, 2.96, 0.04, darkWood, 3.6, 10.94, -1.8, { col: true });
  makeRoundedBox(1.24, 0.34, 0.50, 0.02, oak, 1.98, 10.67, -1.8, { col: true });
  for (const [px, pz, rot] of [[3.6, -3.14, 0], [3.6, -0.46, 0], [4.94, -1.8, Math.PI / 2]]) {
    const headP = makeRoundedBox(0.46, 0.09, 0.16, 0.04, matteBlack, px, 11.41, pz); headP.rotation.y = rot;
  }
  for (const [px, pz] of [[1.95, -3.45], [5.25, -3.45], [1.95, -0.15], [5.25, -0.15]]) makeBox(0.14, 2.55, 0.14, darkWood, px, 11.77, pz, true);
  for (let i = 0; i < 8; i++) makeBox(3.5, 0.08, 0.12, oak, 3.6, 13.06, -3.35 + i * 0.44);

  const jWater = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.1, 2.44), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, transparent: true, opacity: 0.84 }));
  jWater.position.set(3.6, 11.32, -1.8); state.scene.add(jWater);

  const bubMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), bubMat);
    b.position.set(3.6 + (Math.random() - 0.5) * 1.95, 11.36, -1.8 + (Math.random() - 0.5) * 1.95);
    state.scene.add(b); state.refs.jacuzziBubbles.push(b);
  }
  state.refs.jacuzziOn = true;
  registerInteractable(jWater, () => (state.refs.jacuzziOn ? '♨️ כבה בועות ג׳קוזי' : '♨️ הפעל ג׳קוזי'), () => { state.refs.jacuzziOn = !state.refs.jacuzziOn; });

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
  registerInteractable(drinkGrp, '🍹 לגום שייק טרופי', () => { playSimpleTone(420, 620, 0.16, 0.07); showToast('🍹 מנגו-פסיפלורה קר על הגג! החיים הטובים'); }, 4.2);

  // ==========================================
  // 3. חצר מגודרת, בריכה, מנגל וטרמפולינה
  // ==========================================
  const grassMat = new THREE.MeshStandardMaterial({ map: createTex('grass', 1, 1), roughness: 0.95 });
  const addGrassRect = (x1, x2, z1, z2) => {
    const w = x2 - x1, d = z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const geo = new THREE.PlaneGeometry(w, d);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (cx + pos.getX(i)) / 3.4, (cz - pos.getY(i)) / 3.4);
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, grassMat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(cx, -0.02, cz); mesh.receiveShadow = true; state.scene.add(mesh);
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
  const poolW = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.4), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.8, roughness: 0.14 }));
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
    playSimpleTone(320, 480, 0.14, 0.08); showToast('🍔 מממ... עשוי מדיום-וול על הגחלים! תענוג');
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
