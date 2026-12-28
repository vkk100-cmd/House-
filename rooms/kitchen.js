import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer, consumeHeldItem
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube, buildDrawer
} from './base.js';

function createFridgeDisplayTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0b111a';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 124, 60);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('3°C  -18°C', 64, 30);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px sans-serif';
  ctx.fillText('ICE • WATER', 64, 50);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBacksplashTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f6f3ee';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#dcd5ca';
  ctx.lineWidth = 2;
  for (let r = 0; r < 4; r++) {
    const y = r * 32;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    const off = (r % 2) * 32;
    for (let x = -32; x <= 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x + off, y); ctx.lineTo(x + off, y + 32); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLabelTex(bg, accent, title, sub = '') {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = accent; ctx.fillRect(0, 16, 128, 36);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(title, 64, 41);
  if (sub) {
    ctx.fillStyle = '#1e293b'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(sub, 64, 86);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPizzaBoxTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f8f4ea'; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 116, 116);
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(64, 68, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dc2626';
  for (const [px, py] of [[54, 58], [74, 62], [60, 78], [72, 78], [64, 66]]) {
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#15803d'; ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('PIZZA', 64, 26);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==========================================
// יצרני חפצים מפורטים למטבח
// ==========================================

function makeMugMesh(colorHex) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35 });
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.095, 14), mat);
  outer.position.y = 0.048; outer.castShadow = true; g.add(outer);
  const inside = new THREE.Mesh(
    new THREE.CylinderGeometry(0.037, 0.035, 0.01, 12),
    new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.8 })
  );
  inside.position.y = 0.092; g.add(inside);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 12, Math.PI), mat);
  handle.position.set(0.042, 0.052, 0);
  handle.rotation.z = -Math.PI / 2;
  g.add(handle);
  return g;
}

function makePlateMesh(colorHex = 0xf8f5ef) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.018, 16), mat);
  rim.position.y = 0.009; rim.castShadow = true; g.add(rim);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.004, 14), new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.4 }));
  inner.position.y = 0.018; g.add(inner);
  return g;
}

function makeWoodenSpoonMesh(woodMat) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.21, 8), woodMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.012, -0.02);
  g.add(handle);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), woodMat);
  bowl.scale.set(0.85, 0.32, 1.35);
  bowl.position.set(0, 0.012, 0.105);
  g.add(bowl);
  return g;
}

function makeSpatulaMesh(woodMat, metalMat) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.13, 8), woodMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.012, -0.06);
  g.add(handle);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, 0.06), metalMat);
  neck.position.set(0, 0.012, 0.03);
  g.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.004, 0.085), metalMat);
  head.position.set(0, 0.01, 0.095);
  g.add(head);
  return g;
}

function makeLemonMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), mat);
  body.scale.set(1.32, 0.9, 0.9);
  body.position.y = 0.038;
  g.add(body);
  for (const sx of [-0.054, 0.054]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.018, 8), mat);
    tip.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    tip.position.set(sx, 0.038, 0);
    g.add(tip);
  }
  return g;
}

function makeSaltShakerMesh(chromeMat, glassMat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.075, 10), glassMat);
  body.position.y = 0.038; g.add(body);
  const salt = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.023, 0.055, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));
  salt.position.y = 0.028; g.add(salt);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.018, 10), chromeMat);
  cap.position.y = 0.082; g.add(cap);
  return g;
}

function makeSpiceJarMesh(colorHex, glassMat) {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.082, 10), glassMat);
  jar.position.y = 0.041; g.add(jar);
  const spice = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.062, 10), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.9 }));
  spice.position.y = 0.032; g.add(spice);
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.020, 0.02, 10), new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.9 }));
  cork.position.y = 0.088; g.add(cork);
  return g;
}

function makePopsicleMesh() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.08), new THREE.MeshStandardMaterial({ color: 0xd6b084, roughness: 0.8 }));
  stick.position.set(0, 0.012, -0.055); g.add(stick);
  const ice = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.024, 0.095), new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 }));
  ice.position.set(0, 0.016, 0.025); g.add(ice);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.026, 0.028), new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.35 }));
  stripe.position.set(0, 0.016, 0.045); g.add(stripe);
  return g;
}

function makeIceCreamTubMesh() {
  const g = new THREE.Group();
  const tub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.058, 0.11, 14),
    new THREE.MeshStandardMaterial({ map: createLabelTex('#fef3c7', '#78350f', 'GELATO', 'CHOCO'), roughness: 0.45 })
  );
  tub.position.y = 0.055; g.add(tub);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.018, 14), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.4 }));
  lid.position.y = 0.115; g.add(lid);
  return g;
}

// ==========================================
// ארון עליון נפתח אמיתי על צירים
// ==========================================

function buildUpperCabinet(cx, yBot, zWall, w, h, d, cabMat, handleMat, doorCount, label) {
  const grp = new THREE.Group();
  grp.position.set(cx, yBot, zWall);
  state.scene.add(grp);

  const t = 0.024;
  // גב, תחתית, תקרה, דפנות ומדף אמצעי
  const addPart = (pw, ph, pd, px, py, pz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), cabMat);
    m.position.set(px, py, pz);
    m.castShadow = true; m.receiveShadow = true;
    grp.add(m);
    return m;
  };
  addPart(w, h, t, 0, h / 2, t / 2);                // גב
  addPart(w, t, d, 0, t / 2, d / 2);                // תחתית
  addPart(w, t, d, 0, h - t / 2, d / 2);            // תקרה
  addPart(t, h, d, -w / 2 + t / 2, h / 2, d / 2);   // צד שמאל
  addPart(t, h, d, w / 2 - t / 2, h / 2, d / 2);    // צד ימין
  addPart(w - t * 2, 0.02, d - 0.04, 0, h * 0.48, d / 2 - 0.01); // מדף פנימי

  const doors = [];
  if (doorCount === 2) {
    const dw = (w - 0.02) / 2;
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (w / 2 - 0.008), h / 2, d + 0.01);
      grp.add(pivot);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(dw - 0.012, h - 0.015, 0.022), cabMat);
      panel.position.x = -side * (dw / 2);
      panel.castShadow = true;
      pivot.add(panel);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.14, 0.024), handleMat);
      handle.position.set(-side * (dw - 0.07), -h * 0.28, 0.02);
      pivot.add(handle);
      doors.push({ pivot, panel, side });
    }
  } else {
    // דלת יחידה (ציר ימני נפתח החוצה למטבח)
    const pivot = new THREE.Group();
    pivot.position.set(w / 2 - 0.008, h / 2, d + 0.01);
    grp.add(pivot);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w - 0.018, h - 0.015, 0.022), cabMat);
    panel.position.x = -(w / 2 - 0.008);
    panel.castShadow = true;
    pivot.add(panel);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.14, 0.024), handleMat);
    handle.position.set(-(w - 0.08), -h * 0.28, 0.02);
    pivot.add(handle);
    doors.push({ pivot, panel, side: 1 });
  }

  let open = false, ang = 0;
  const toggle = () => { open = !open; };
  doors.forEach(dr => {
    registerInteractable(dr.panel, () => (open ? '🚪 סגור ' + label : '🚪 פתח ' + label), toggle, 4.5);
  });
  addUpdater((dt) => {
    ang += ((open ? Math.PI * 0.56 : 0) - ang) * Math.min(1, dt * 7);
    doors.forEach(dr => {
      dr.pivot.rotation.y = dr.side * ang;
    });
  });

  return {
    shelf1Y: yBot + t,
    shelf2Y: yBot + h * 0.48 + 0.01
  };
}

export function buildKitchen() {
  const { wood, oak, marble, metal, matteBlack, chrome, glass } = getMats();

  const cabCream = new THREE.MeshStandardMaterial({ color: 0xf0ebe1, roughness: 0.52 });
  const cabSage = new THREE.MeshStandardMaterial({ color: 0xd9dfd4, roughness: 0.58 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.24 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x7c8796, metalness: 0.82, roughness: 0.28 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ef, roughness: 0.4 });
  const backsplashMat = new THREE.MeshStandardMaterial({ map: createBacksplashTex(), roughness: 0.35 });

  // ==========================================
  // 1. חיפוי קיר + ארונות עליונים נפתחים מלאים בכלים
  // ==========================================
  makeBox(3.96, 0.96, 0.04, backsplashMat, 4.66, 1.4, -5.86, false, false);

  const cab1 = buildUpperCabinet(3.35, 1.89, -5.86, 1.24, 0.78, 0.38, cabCream, matteBlack, 2, 'ארון כוסות');
  const cab2 = buildUpperCabinet(4.61, 1.89, -5.86, 1.24, 0.78, 0.38, cabCream, matteBlack, 2, 'ארון כלים');
  const cab3 = buildUpperCabinet(6.48, 1.89, -5.86, 0.48, 0.78, 0.38, cabCream, matteBlack, 1, 'ארון תה ותבלינים');

  // פס תאורה חם מתחת לארונות העליונים (ללא PointLight)
  makeBox(2.44, 0.015, 0.04, new THREE.MeshBasicMaterial({ color: 0xfff1cc }), 3.98, 1.882, -5.68, false, false);

  // פריטים בתוך הארונות העליונים (נגישים רק כשפותחים את הדלתות!)
  const placeCabItem = (mesh, name, x, y, z, opts = {}) => {
    mesh.position.set(x, y, z);
    state.scene.add(mesh);
    return registerPickable(mesh, name, { radius: 0.075, ...opts });
  };

  // ארון 1: ספלים, צנצנת קפה, צלחות ובקבוק שמן זית
  placeCabItem(makeMugMesh(0x6b7b59), 'ספל זית', 2.98, cab1.shelf1Y, -5.66);
  placeCabItem(makeMugMesh(0xd4a03e), 'ספל חרדל', 3.24, cab1.shelf1Y, -5.66);
  placeCabItem(makeSpiceJarMesh(0x451a03, glass), 'צנצנת פולי קפה', 3.68, cab1.shelf1Y, -5.66);
  placeCabItem(makePlateMesh(0xf8f5ef), 'צלחת קרמיקה', 3.12, cab1.shelf2Y, -5.66);
  placeCabItem(makePlateMesh(0xeae3d6), 'צלחת הגשה', 3.12, cab1.shelf2Y + 0.022, -5.66);
  const oilBottle = new THREE.Group();
  const oBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0x4d7c0f, transparent: true, opacity: 0.85, roughness: 0.15 }));
  oBody.position.y = 0.09; oilBottle.add(oBody);
  const oNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.2 }));
  oNeck.position.y = 0.21; oilBottle.add(oNeck);
  placeCabItem(oilBottle, 'שמן זית', 3.68, cab1.shelf2Y, -5.66);

  // ארון 2: קערה, כוסות זכוכית, דגני בוקר וצנצנת דבש
  const bowl = makeLathe([[0.045, 0], [0.08, 0.025], [0.095, 0.075], [0.085, 0.078], [0.07, 0.028]], ceramicMat, 0, 0, 0, { segments: 14 });
  placeCabItem(bowl, 'קערת קרמיקה', 4.30, cab2.shelf1Y, -5.66);
  for (const [idx, gx] of [[1, 4.74], [2, 4.94]]) {
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.105, 12), glass);
    gl.position.y = 0.052;
    const gg = new THREE.Group(); gg.add(gl);
    placeCabItem(gg, `כוס זכוכית ${idx}`, gx, cab2.shelf1Y, -5.66);
  }
  const cereal = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.22, 0.065),
    new THREE.MeshStandardMaterial({ map: createLabelTex('#fef08a', '#ea580c', 'CRUNCH', 'OATS'), roughness: 0.6 })
  );
  cereal.position.y = 0.11;
  const cerealGrp = new THREE.Group(); cerealGrp.add(cereal);
  placeCabItem(cerealGrp, 'דגני בוקר', 4.34, cab2.shelf2Y, -5.66);
  placeCabItem(makeSpiceJarMesh(0xd97706, glass), 'צנצנת דבש', 4.86, cab2.shelf2Y, -5.66);

  // ארון 3: קופסת תה
  const teaBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.09, 0.08),
    new THREE.MeshStandardMaterial({ map: createLabelTex('#dcfce7', '#15803d', 'TEA', 'MINT'), roughness: 0.55 })
  );
  teaBox.position.y = 0.045;
  const teaGrp = new THREE.Group(); teaGrp.add(teaBox);
  placeCabItem(teaGrp, 'קופסת תה נענע', 6.48, cab3.shelf1Y, -5.66);

  // ==========================================
  // 2. ארון בסיס ושיש קררה מפוצלים סביב פתח הכיור השקוע
  // ==========================================
  makeBox(1.52, 0.87, 0.84, cabSage, 3.46, 0.435, -5.4, true, true);
  makeBox(0.66, 0.71, 0.84, cabSage, 4.55, 0.355, -5.4, true, true);
  makeBox(1.66, 0.87, 0.84, cabSage, 5.71, 0.435, -5.4, true, true);
  makeBox(3.84, 0.09, 0.04, matteBlack, 4.62, 0.045, -4.99, false, false);

  const topY = 0.895, topH = 0.05;
  makeBox(1.54, topH, 0.94, marble, 3.45, topY, -5.39, false, true);
  makeBox(1.68, topH, 0.94, marble, 5.72, topY, -5.39, false, true);
  makeBox(0.66, topH, 0.28, marble, 4.55, topY, -5.72, false, true);
  makeBox(0.66, topH, 0.22, marble, 4.55, topY, -5.03, false, true);

  // 3 מגירות מלאות בחפצים מפורטים (ניתנים להחזרה והעברה בין מגירות)
  const kCounter = new THREE.Group();
  kCounter.position.set(4.62, 0, -5.4);
  state.scene.add(kCounter);

  buildDrawer(kCounter, -1.35, 0.64, 0.18, 0.94, 0.22, 0.52, 'מגירת מטבח', [
    { name: 'לימון', make: () => makeLemonMesh() },
    { name: 'מלחייה', make: () => makeSaltShakerMesh(chrome, glass) }
  ]);
  buildDrawer(kCounter, -0.07, 0.44, 0.18, 0.94, 0.22, 0.52, 'מגירת סכו״ם', [
    { name: 'כף עץ', tag: 'spoon', make: () => makeWoodenSpoonMesh(oak) },
    { name: 'תרווד', make: () => makeSpatulaMesh(oak, chrome) }
  ]);
  buildDrawer(kCounter, 1.15, 0.64, 0.18, 0.94, 0.22, 0.52, 'מגירת תבלינים', [
    { name: 'ספל אדום', make: () => makeMugMesh(0xdc2626) },
    { name: 'צנצנת פפריקה', make: () => makeSpiceJarMesh(0xb91c1c, glass) }
  ]);

  // ==========================================
  // 3. כיור נירוסטה שקוע אמיתי (19 ס״מ) + ברז ברבור (TubeGeometry)
  // ==========================================
  const sinkX = 4.55, sinkZ = -5.36;
  const basinW = 0.66, basinD = 0.44, basinH = 0.19;
  const basinBotY = 0.92 - basinH;

  makeBox(basinW, 0.02, basinD, steelDark, sinkX, basinBotY, sinkZ, false, true);
  makeBox(basinW, basinH, 0.02, steelMat, sinkX, basinBotY + basinH / 2, sinkZ - basinD / 2 + 0.01, false, false);
  makeBox(basinW, basinH, 0.02, steelMat, sinkX, basinBotY + basinH / 2, sinkZ + basinD / 2 - 0.01, false, false);
  makeBox(0.02, basinH, basinD, steelMat, sinkX - basinW / 2 + 0.01, basinBotY + basinH / 2, sinkZ, false, false);
  makeBox(0.02, basinH, basinD, steelMat, sinkX + basinW / 2 - 0.01, basinBotY + basinH / 2, sinkZ, false, false);

  makeBox(basinW + 0.06, 0.014, 0.03, steelMat, sinkX, 0.925, sinkZ - basinD / 2 - 0.01, false, false);
  makeBox(basinW + 0.06, 0.014, 0.03, steelMat, sinkX, 0.925, sinkZ + basinD / 2 + 0.01, false, false);
  makeBox(0.03, 0.014, basinD + 0.06, steelMat, sinkX - basinW / 2 - 0.01, 0.925, sinkZ, false, false);
  makeBox(0.03, 0.014, basinD + 0.06, steelMat, sinkX + basinW / 2 + 0.01, 0.925, sinkZ, false, false);

  const drainHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.008, 14),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 })
  );
  drainHole.position.set(sinkX, basinBotY + 0.012, sinkZ);
  state.scene.add(drainHole);
  const strainer = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 6, 14), chrome);
  strainer.rotation.x = Math.PI / 2;
  strainer.position.set(sinkX, basinBotY + 0.017, sinkZ);
  state.scene.add(strainer);
  makeBox(0.08, 0.005, 0.008, chrome, sinkX, basinBotY + 0.017, sinkZ, false, false);
  makeBox(0.008, 0.005, 0.08, chrome, sinkX, basinBotY + 0.017, sinkZ, false, false);

  makeBox(0.46, 0.012, 0.46, steelMat, 3.96, 0.924, sinkZ, false, true);
  for (let i = 0; i < 6; i++) {
    makeBox(0.38, 0.006, 0.012, steelDark, 3.96, 0.932, sinkZ - 0.16 + i * 0.064, false, false);
  }

  const fGroup = new THREE.Group();
  fGroup.position.set(sinkX, 0.92, -5.66);
  state.scene.add(fGroup);

  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.07, 12), chrome);
  fBase.position.y = 0.035;
  fGroup.add(fBase);

  makeTube([
    [0, 0.05, 0],
    [0, 0.24, 0.01],
    [0, 0.34, 0.09],
    [0, 0.33, 0.20],
    [0, 0.24, 0.25]
  ], 0.013, chrome, { parent: fGroup, tubularSegments: 16, radialSegments: 8 });

  const mixerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), chrome);
  mixerHub.rotation.z = Math.PI / 2;
  mixerHub.position.set(0.032, 0.055, 0);
  fGroup.add(mixerHub);
  const mixerLever = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.085, 8), chrome);
  mixerLever.position.set(0.052, 0.085, 0.02);
  mixerLever.rotation.x = 0.45;
  fGroup.add(mixerLever);

  makeLathe([[0.032, 0], [0.038, 0.03], [0.036, 0.1], [0.018, 0.125], [0.016, 0.145]],
    new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.4 }), 4.98, 0.92, -5.65, { segments: 12 });
  makeBox(0.012, 0.025, 0.04, matteBlack, 4.98, 1.075, -5.63, false, false);
  makeBox(0.085, 0.024, 0.055, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.9 }), 4.98, 0.932, -5.50, false, false);
  makeBox(0.085, 0.008, 0.055, new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.95 }), 4.98, 0.948, -5.50, false, false);

  const waterGroup = new THREE.Group();
  waterGroup.visible = false;
  state.scene.add(waterGroup);

  const waterStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.013, 0.42, 8),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.75 })
  );
  waterStream.position.set(sinkX, 0.95, -5.41);
  waterGroup.add(waterStream);

  const splashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.02, 0.055, 14),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.position.set(sinkX, basinBotY + 0.018, -5.41);
  waterGroup.add(splashRing);

  const splashDrops = [];
  for (let i = 0; i < 6; i++) {
    const drop = new THREE.Mesh(
      new THREE.SphereGeometry(0.009, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.85 })
    );
    waterGroup.add(drop);
    splashDrops.push(drop);
  }

  registerInteractable(fGroup, () => (waterGroup.visible ? '🚰 סגור ברז מטבח' : '🚰 פתח ברז מטבח'), () => {
    waterGroup.visible = !waterGroup.visible;
  }, 4.5);

  addUpdater((dt, t) => {
    if (!waterGroup.visible) return;
    const pulse = 1 + Math.sin(t * 22) * 0.22;
    splashRing.scale.set(pulse, pulse, 1);
    splashDrops.forEach((d, i) => {
      const p = (t * 3.8 + i * 0.17) % 1;
      const ang = i * 1.05 + t * 2;
      d.position.set(
        sinkX + Math.cos(ang) * p * 0.075,
        basinBotY + 0.02 + Math.sin(p * Math.PI) * 0.07,
        -5.41 + Math.sin(ang) * p * 0.075
      );
    });
  });

  // ==========================================
  // 4. כיריים גז + קולט אדים + סיר (ניתן לערבוב עם כף העץ!) + מחבת
  // ==========================================
  const stoveX = 5.75, stoveZ = -5.36;
  const stoveBase = makeRoundedBox(0.78, 0.026, 0.56, 0.015, matteBlack, stoveX, 0.933, stoveZ);

  for (let i = 0; i < 4; i++) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.022, 10), chrome);
    knob.position.set(stoveX - 0.24 + i * 0.16, 0.952, stoveZ + 0.24);
    state.scene.add(knob);
  }

  for (const bx of [-0.18, 0.18]) {
    makeBox(0.32, 0.014, 0.016, matteBlack, stoveX + bx, 0.962, stoveZ - 0.12, false, false);
    makeBox(0.32, 0.014, 0.016, matteBlack, stoveX + bx, 0.962, stoveZ + 0.10, false, false);
    makeBox(0.016, 0.014, 0.44, matteBlack, stoveX + bx - 0.14, 0.962, stoveZ - 0.01, false, false);
    makeBox(0.016, 0.014, 0.44, matteBlack, stoveX + bx + 0.14, 0.962, stoveZ - 0.01, false, false);
  }

  const burnerCoords = [
    [-0.18, -0.12, 0.055],
    [0.18, -0.12, 0.048],
    [-0.18, 0.10, 0.062],
    [0.18, 0.10, 0.058]
  ];
  const flameRings = [];
  const gasFlameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
  burnerCoords.forEach(([bx, bz, r]) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, 0.016, 12), steelDark);
    cap.position.set(stoveX + bx, 0.952, stoveZ + bz);
    state.scene.add(cap);

    const flame = new THREE.Mesh(new THREE.TorusGeometry(r * 1.08, 0.01, 6, 16), gasFlameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(stoveX + bx, 0.956, stoveZ + bz);
    flame.visible = false;
    state.scene.add(flame);
    flameRings.push(flame);
  });

  // סיר נירוסטה עם מרק פנימי ומכסה זכוכית שמתרומם בערבוב
  const potX = stoveX - 0.18, potZ = stoveZ + 0.10;
  const potGrp = new THREE.Group();
  potGrp.position.set(potX, 0.968, potZ);
  state.scene.add(potGrp);

  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.13, 16), steelMat);
  potBody.position.y = 0.065; potBody.castShadow = true; potGrp.add(potBody);
  for (const sx of [-0.125, 0.125]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 10, Math.PI), matteBlack);
    h.position.set(sx, 0.10, 0);
    h.rotation.z = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    potGrp.add(h);
  }

  // מרק כתום עם עשבי תיבול בתוך הסיר
  const soupPivot = new THREE.Group();
  soupPivot.position.y = 0.115;
  potGrp.add(soupPivot);
  const soupDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.104, 0.104, 0.012, 16),
    new THREE.MeshStandardMaterial({ color: 0xea7a26, roughness: 0.25 })
  );
  soupPivot.add(soupDisc);
  for (let i = 0; i < 6; i++) {
    const herb = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.01), new THREE.MeshStandardMaterial({ color: 0x15803d }));
    const a = i * 1.05;
    herb.position.set(Math.cos(a) * 0.055, 0.007, Math.sin(a) * 0.055);
    soupPivot.add(herb);
  }

  const lidPivot = new THREE.Group();
  lidPivot.position.y = 0.135;
  potGrp.add(lidPivot);
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.014, 16), glass);
  lidPivot.add(potLid);
  const lidKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.022, 10), matteBlack);
  lidKnob.position.y = 0.016;
  lidPivot.add(lidKnob);

  // מחבת עם ביצת עין
  const panX = stoveX + 0.18, panZ = stoveZ + 0.10;
  const panGrp = new THREE.Group();
  panGrp.position.set(panX, 0.968, panZ);
  state.scene.add(panGrp);
  const panBody = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.038, 16), matteBlack);
  panBody.position.y = 0.019; panGrp.add(panBody);
  const panHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.18, 8), matteBlack);
  panHandle.rotation.x = Math.PI / 2 - 0.18;
  panHandle.position.set(0, 0.048, 0.18); panGrp.add(panHandle);
  const eggWhite = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.008, 12), ceramicMat);
  eggWhite.position.set(-0.01, 0.026, -0.01); panGrp.add(eggWhite);
  const eggYolk = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 }));
  eggYolk.scale.y = 0.55; eggYolk.position.set(-0.005, 0.032, -0.005); panGrp.add(eggYolk);

  const steamParticles = [];
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.36, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), steamMat);
    sp.visible = false;
    sp.userData.ignoreRaycast = true;
    state.scene.add(sp);
    steamParticles.push(sp);
  }

  let stoveOn = false;
  let stirTimer = 0;
  let stirCount = 0;
  const toggleStove = () => {
    stoveOn = !stoveOn;
    flameRings.forEach(f => { f.visible = stoveOn; });
    steamParticles.forEach(sp => { sp.visible = stoveOn; });
    showToast(stoveOn ? '🔥 כיריים הגז דולקות! אפשר לערבב עם כף עץ' : '🍳 כיריים הגז כובו');
  };

  registerInteractable(stoveBase, () => (stoveOn ? '🔥 כבה כיריים גז' : '🔥 הדלק כיריים גז'), toggleStove, 4.5);
  registerInteractable(panGrp, () => (stoveOn ? '🔥 כבה כיריים גז' : '🔥 הדלק כיריים גז'), toggleStove, 4.5);

  registerInteractable(
    potGrp,
    () => {
      if (state.heldItem?.tag === 'spoon') {
        return stoveOn ? '🥄 ערבב את התבשיל בסיר' : '🔥 הדלק קודם את הכיריים';
      }
      return stoveOn ? '🔥 כבה כיריים גז' : '🔥 הדלק כיריים גז';
    },
    () => {
      if (state.heldItem?.tag === 'spoon') {
        if (!stoveOn) {
          showToast('🔥 הדלק קודם את הכיריים כדי לבשל ולערבב!');
          return;
        }
        stirTimer = 2.0;
        stirCount++;
        showToast(stirCount === 1
          ? '🥄 מערבב את המרק כמו שף! הריח ממלא את הבית'
          : '👨‍🍳 התבשיל מבעבע במושלמות!');
      } else {
        toggleStove();
      }
    },
    4.5
  );

  addUpdater((dt, t) => {
    if (stirTimer > 0) {
      stirTimer = Math.max(0, stirTimer - dt);
      soupPivot.rotation.y += dt * 7.5;
      lidPivot.position.y += (0.24 - lidPivot.position.y) * Math.min(1, dt * 8);
      lidPivot.rotation.z += (0.35 - lidPivot.rotation.z) * Math.min(1, dt * 8);
    } else {
      lidPivot.position.y += (0.135 - lidPivot.position.y) * Math.min(1, dt * 8);
      lidPivot.rotation.z += (0 - lidPivot.rotation.z) * Math.min(1, dt * 8);
    }

    if (!stoveOn) return;
    flameRings.forEach((f, i) => {
      const s = 0.95 + Math.sin(t * 24 + i * 1.7) * 0.08;
      f.scale.set(s, s, 1);
    });
    const steamSpeed = stirTimer > 0 ? 0.72 : 0.42;
    steamParticles.forEach((sp, i) => {
      const p = (t * steamSpeed + i * 0.166) % 1;
      sp.position.set(
        potX + Math.sin(t * 2.5 + i * 1.5) * 0.05,
        1.14 + p * 0.56,
        potZ + Math.cos(t * 2.1 + i) * 0.04
      );
      sp.scale.setScalar((stirTimer > 0 ? 0.8 : 0.55) + p * 0.95);
    });
  });

  // קולט אדים בתוך הפתח בארון העליון
  makeBox(0.88, 0.14, 0.52, matteBlack, stoveX, 1.98, -5.60, false, true);
  makeBox(0.32, 1.38, 0.28, matteBlack, stoveX, 2.74, -5.72, false, true);
  makeBox(0.76, 0.015, 0.36, steelDark, stoveX, 1.908, -5.58, false, false);
  makeBox(0.68, 0.012, 0.07, new THREE.MeshBasicMaterial({ color: 0xffe8b6 }), stoveX, 1.906, -5.78, false, false);

  // ==========================================
  // 5. מכונת אספרסו — מזיגה לכוס והרמה/שתייה בנפרד!
  // ==========================================
  const espPos = new THREE.Vector3(3.16, 0.92, -5.42);
  const esp = new THREE.Group();
  esp.position.copy(espPos);
  state.scene.add(esp);

  const espBody = makeRoundedBox(0.34, 0.38, 0.3, 0.025, matteBlack, 0, 0.19, 0, { parent: esp });
  const espFront = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.03), chrome);
  espFront.position.set(0, 0.3, 0.15); esp.add(espFront);
  const espTank = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.09), glass);
  espTank.position.set(0, 0.19, -0.17); esp.add(espTank);
  const espWater = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.21, 0.06), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 }));
  espWater.position.set(0, 0.13, -0.17); esp.add(espWater);

  const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  gauge.rotation.x = Math.PI / 2; gauge.position.set(0, 0.3, 0.17); esp.add(gauge);
  [-0.095, -0.055, 0.095].forEach((lx, i) => {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), new THREE.MeshBasicMaterial({ color: i === 2 ? 0x22c55e : 0xf59e0b }));
    led.position.set(lx, 0.3, 0.17); esp.add(led);
  });

  const pf = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.055, 12), chrome);
  pf.position.set(0, 0.2, 0.17); esp.add(pf);
  const pfHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), oak);
  pfHandle.rotation.x = Math.PI / 2; pfHandle.position.set(0, 0.2, 0.255); esp.add(pfHandle);
  const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.15, 6), chrome);
  wand.position.set(0.12, 0.17, 0.16); wand.rotation.z = -0.2; esp.add(wand);

  const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 6), new THREE.MeshBasicMaterial({ color: 0x451a03 }));
  pour.position.set(0, 0.125, 0.17); pour.visible = false; esp.add(pour);

  // ספל אספרסו עצמאי שניתן להרים, למלא ולשתות ממנו בנפרד
  const cupTrayPos = new THREE.Vector3(espPos.x, espPos.y + 0.004, espPos.z + 0.17);
  const espCup = makeMugMesh(0xf8f5ef);
  espCup.scale.setScalar(0.82);
  espCup.position.copy(cupTrayPos);
  state.scene.add(espCup);

  const coffeeLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.035, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: 0x5c2c0e, roughness: 0.2 })
  );
  coffeeLiquid.position.y = 0.088;
  coffeeLiquid.visible = false;
  espCup.add(coffeeLiquid);

  let cupFilled = false;
  let brewing = false;

  const espCupItem = registerPickable(espCup, 'ספל אספרסו ריק', { radius: 0.06, tag: 'espresso_cup' });

  const drinkEspresso = () => {
    if (!cupFilled) return;
    cupFilled = false;
    coffeeLiquid.visible = false;
    espCupItem.name = 'ספל אספרסו ריק';
    espCupItem.onUse = null;
    espCupItem.useLabel = null;
    state.player.speedBoost = 30;
    showToast('☕ אחחח... אספרסו מעולה! בוסט קפאין ל-30 שניות ⚡');
  };

  registerInteractable(
    espBody,
    () => (brewing ? '☕ מוזג אספרסו...' : '☕ מזוג אספרסו לספל'),
    () => {
      if (brewing) return;
      if (espCupItem.held) {
        espCupItem.held = false;
        state.heldItem = null;
        document.getElementById('hold-bar').classList.add('hidden');
      }
      if (espCupItem.parentDrawer) {
        state.scene.add(espCup);
        espCupItem.parentDrawer = null;
      }
      espCupItem.dynamic = false;
      espCupItem.vel.set(0, 0, 0);
      espCup.position.copy(cupTrayPos);
      espCup.visible = true;

      brewing = true;
      pour.visible = true;
      showToast('☕ מוזג אספרסו טרי...');
      setTimeout(() => {
        pour.visible = false;
        brewing = false;
        cupFilled = true;
        coffeeLiquid.visible = true;
        espCupItem.name = 'ספל אספרסו חם';
        espCupItem.useLabel = '☕ שתה אספרסו (בוסט!)';
        espCupItem.onUse = drinkEspresso;
        showToast('☕ האספרסו מוכן! הרם את הספל ושתה');
      }, 1500);
    },
    4.5
  );

  // ==========================================
  // 6. מקרר French Door + מקפיא חלול מלא בפריטים
  // ==========================================
  const frX = 6.44, frZ = -4.05;
  const fridge = new THREE.Group();
  fridge.position.set(frX, 0, frZ);
  fridge.rotation.y = -Math.PI / 2;
  state.scene.add(fridge);

  const fExtMat = new THREE.MeshStandardMaterial({ color: 0xd5dce3, metalness: 0.62, roughness: 0.26 });
  const fIntMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const binMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.48, roughness: 0.15 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.72), matteBlack);
  plinth.position.set(0, 0.04, -0.02); fridge.add(plinth);
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.015), steelDark);
    slat.position.set(-0.35 + i * 0.14, 0.04, 0.345); fridge.add(slat);
  }

  const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.0, 0.08), fExtMat);
  fBack.position.set(0, 1.08, -0.35); fBack.castShadow = true; fridge.add(fBack);
  const fInnerBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.32, 0.02), fIntMat);
  fInnerBack.position.set(0, 1.38, -0.30); fridge.add(fInnerBack);
  const fTop = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.78), fExtMat);
  fTop.position.set(0, 2.05, 0); fridge.add(fTop);
  const fMidDiv = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.72), fIntMat);
  fMidDiv.position.set(0, 0.70, -0.02); fridge.add(fMidDiv);

  for (const sx of [-0.46, 0.46]) {
    const sideExt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 0.78), fExtMat);
    sideExt.position.set(sx, 1.08, 0); sideExt.castShadow = true; fridge.add(sideExt);
    const sideInt = new THREE.Mesh(new THREE.BoxGeometry(0.015, 1.30, 0.68), fIntMat);
    sideInt.position.set(sx * 0.92, 1.38, -0.01); fridge.add(sideInt);
  }

  for (const sy of [1.02, 1.36, 1.70]) {
    const shelfG = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.022, 0.56), glass);
    shelfG.position.set(0, sy, -0.02); fridge.add(shelfG);
    const shelfTrim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.026, 0.022), fIntMat);
    shelfTrim.position.set(0, sy, 0.26); fridge.add(shelfTrim);
  }

  const crisper = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.20, 0.52), binMat);
  crisper.position.set(0, 0.83, -0.02); fridge.add(crisper);
  [0x22c55e, 0xef4444, 0xf97316, 0x84cc16].forEach((col, i) => {
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }));
    v.position.set(-0.24 + i * 0.16, 0.80, 0.04); fridge.add(v);
  });

  const ledBarMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.06), ledBarMat);
  ledBar.position.set(0, 2.00, 0.08); fridge.add(ledBar);

  const innerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 1.24),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.0, depthWrite: false })
  );
  innerGlow.position.set(0, 1.38, -0.285);
  innerGlow.userData.ignoreRaycast = true;
  fridge.add(innerGlow);

  addCollider(frX, 1.04, frZ, 0.82, 2.08, 0.98);

  const makeDoorPivot = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.48, 1.38, 0.36);
    fridge.add(pivot);

    const doorPanel = makeRoundedBox(0.47, 1.30, 0.06, 0.015, fExtMat, -side * 0.24, 0, 0, { parent: pivot });
    const hx = -side * 0.42;
    makeTube([
      [hx, 0.34, 0.03],
      [hx, 0.32, 0.075],
      [hx, -0.32, 0.075],
      [hx, -0.34, 0.03]
    ], 0.012, chrome, { parent: pivot, tubularSegments: 12, radialSegments: 7 });

    for (const by of [-0.36, 0.08]) {
      const bin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.11), binMat);
      bin.position.set(-side * 0.24, by, -0.085);
      pivot.add(bin);
    }
    return { pivot, doorPanel };
  };

  const leftDoor = makeDoorPivot(-1);
  const rightDoor = makeDoorPivot(1);

  const kiosk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.025), matteBlack);
  kiosk.position.set(0.24, 0.08, 0.028); leftDoor.pivot.add(kiosk);
  const dispMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.09),
    new THREE.MeshBasicMaterial({ map: createFridgeDisplayTex() })
  );
  dispMesh.position.set(0.24, 0.18, 0.044); leftDoor.pivot.add(dispMesh);
  const icePaddle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.015), steelMat);
  icePaddle.position.set(0.24, -0.01, 0.042); leftDoor.pivot.add(icePaddle);

  let fOpen = false, fAng = 0;
  const toggleFridge = () => {
    fOpen = !fOpen;
    ledBarMat.color.setHex(fOpen ? 0xf8fafc : 0x334155);
    innerGlow.material.opacity = fOpen ? 0.22 : 0.0;
  };
  registerInteractable(leftDoor.doorPanel, () => (fOpen ? '🧊 סגור מקרר' : '🧊 פתח מקרר French Door'), toggleFridge, 4.5);
  registerInteractable(rightDoor.doorPanel, () => (fOpen ? '🧊 סגור מקרר' : '🧊 פתח מקרר French Door'), toggleFridge, 4.5);

  // מגירת מקפיא תחתונה חלולה עם פריטים קפואים (ותומכת בהחזרת חפצים!)
  const freezerGrp = new THREE.Group();
  freezerGrp.position.set(0, 0.38, 0.35);
  fridge.add(freezerGrp);

  let frzOpen = false, frzZ = 0.35;
  const freezerRef = { isOpen: () => frzOpen, w: 0.82, h: 0.34, d: 0.50, floorLocalY: -0.205 };

  const freezerFront = makeRoundedBox(0.95, 0.58, 0.06, 0.015, fExtMat, 0, 0, 0, { parent: freezerGrp });
  makeTube([
    [-0.28, 0.20, 0.03],
    [-0.26, 0.20, 0.075],
    [0.26, 0.20, 0.075],
    [0.28, 0.20, 0.03]
  ], 0.012, chrome, { parent: freezerGrp, tubularSegments: 12, radialSegments: 7 });

  const frzBot = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.025, 0.50), fIntMat);
  frzBot.position.set(0, -0.22, -0.28);
  frzBot.userData.drawerContainer = freezerGrp;
  frzBot.userData.drawerRef = freezerRef;
  freezerGrp.add(frzBot);
  const frzBack = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 0.02), fIntMat);
  frzBack.position.set(0, -0.08, -0.52); freezerGrp.add(frzBack);
  for (const sx of [-0.40, 0.40]) {
    const frzSide = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.28, 0.50), fIntMat);
    frzSide.position.set(sx, -0.08, -0.28); freezerGrp.add(frzSide);
  }

  // פריטים בתוך המקפיא (זזים יחד עם המגירה)
  const addFreezerItem = (mesh, name, lx, lz, opts = {}) => {
    mesh.position.set(lx, -0.205, lz);
    freezerGrp.add(mesh);
    registerPickable(mesh, name, { radius: 0.08, parentDrawer: freezerGrp, ...opts });
  };

  addFreezerItem(makeIceCreamTubMesh(), 'גלידת שוקולד', -0.24, -0.25, {
    useLabel: '🍨 אכול כף גלידה',
    onUse: () => { consumeHeldItem(); showToast('🍨 יאמי! גלידה קפואה ומתוקה'); }
  });
  addFreezerItem(makePopsicleMesh(), 'ארטיק תות', 0.0, -0.18, {
    useLabel: '🍦 אכול ארטיק תות',
    onUse: () => { consumeHeldItem(); showToast('🍦 מרענן! אכלת ארטיק תות'); }
  });
  const pizzaBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.036, 0.28),
    new THREE.MeshStandardMaterial({ map: createPizzaBoxTex(), roughness: 0.65 })
  );
  pizzaBox.position.y = 0.018;
  const pizzaGrp = new THREE.Group(); pizzaGrp.add(pizzaBox);
  addFreezerItem(pizzaGrp, 'פיצה קפואה', 0.20, -0.32);

  const iceTrayGrp = new THREE.Group();
  const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.025, 0.11), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 }));
  trayBase.position.y = 0.013; iceTrayGrp.add(trayBase);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.026, 0.034), binMat);
      cube.position.set(-0.068 + c * 0.045, 0.026, -0.024 + r * 0.048);
      iceTrayGrp.add(cube);
    }
  }
  addFreezerItem(iceTrayGrp, 'מגש קרח', -0.04, -0.40);

  registerInteractable(freezerFront, () => (frzOpen ? '❄️ סגור מקפיא' : '❄️ פתח מגירת מקפיא'), () => {
    frzOpen = !frzOpen;
  }, 4.5);

  addUpdater((dt) => {
    fAng += ((fOpen ? Math.PI * 0.54 : 0) - fAng) * Math.min(1, dt * 7);
    leftDoor.pivot.rotation.y = -fAng;
    rightDoor.pivot.rotation.y = fAng;
    frzZ += ((frzOpen ? 0.78 : 0.35) - frzZ) * Math.min(1, dt * 7);
    freezerGrp.position.z = frzZ;
  });

  // 6 פריטי אוכל משודרגים על מדפי המקרר
  const makeMilkCarton = () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.18, 0.085),
      new THREE.MeshStandardMaterial({ map: createLabelTex('#f8fafc', '#0284c7', 'MILK', '3%'), roughness: 0.4 })
    );
    b.position.y = 0.09; g.add(b);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.05, 4), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
    roof.rotation.y = Math.PI / 4; roof.position.y = 0.205; g.add(roof);
    return g;
  };
  const makeJuiceCarton = () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.20, 0.085),
      new THREE.MeshStandardMaterial({ map: createLabelTex('#ffedd5', '#ea580c', 'ORANGE', '100%'), roughness: 0.45 })
    );
    b.position.y = 0.10; g.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8), ceramicMat);
    cap.position.set(0, 0.21, 0.015); g.add(cap);
    return g;
  };
  const makeApple = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.38 }));
    body.scale.y = 0.92; body.position.y = 0.048; g.add(body);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.026, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
    stem.position.y = 0.102; g.add(stem);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), new THREE.MeshStandardMaterial({ color: 0x15803d }));
    leaf.scale.set(1.4, 0.3, 0.7); leaf.position.set(0.016, 0.104, 0); g.add(leaf);
    return g;
  };
  const makeSodaCan = () => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.125, 14),
      new THREE.MeshStandardMaterial({ map: createLabelTex('#dc2626', '#991b1b', 'COLA', 'ICE'), metalness: 0.35, roughness: 0.3 })
    );
    c.position.y = 0.062; g.add(c);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.008, 14), chrome);
    top.position.y = 0.126; g.add(top);
    return g;
  };
  const makeCheeseWedge = () => {
    const g = new THREE.Group();
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.052, 3), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 }));
    wedge.position.y = 0.026; g.add(wedge);
    return g;
  };
  const makeYogurt = () => {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.034, 0.085, 12), new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.4 }));
    cup.position.y = 0.043; g.add(cup);
    const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.006, 12), new THREE.MeshStandardMaterial({ color: 0xec4899, metalness: 0.5, roughness: 0.3 }));
    foil.position.y = 0.088; g.add(foil);
    return g;
  };

  const fridgeItems = [
    ['קרטון חלב', frX - 0.02, 1.38, frZ - 0.22, makeMilkCarton, {}],
    ['מיץ תפוזים', frX - 0.02, 1.38, frZ + 0.20, makeJuiceCarton, {}],
    ['יוגורט תות', frX - 0.02, 1.38, frZ, makeYogurt, {
      useLabel: '🥄 אכול יוגורט',
      onUse: () => { consumeHeldItem(); showToast('🍓 יוגורט תות טעים ובריא!'); }
    }],
    ['פחית קולה', frX - 0.02, 1.04, frZ - 0.24, makeSodaCan, {
      useLabel: '🥤 שתה קולה קרה',
      onUse: () => { consumeHeldItem(); showToast('🥤 פסססט! קולה קרה ומרעננת'); }
    }],
    ['תפוח ירוק', frX - 0.02, 1.04, frZ, makeApple, {
      useLabel: '🍏 נגוס בתפוח',
      onUse: () => { consumeHeldItem(); showToast('🍏 קראנץ׳! תפוח ירוק עסיסי'); }
    }],
    ['גבינה צהובה', frX - 0.02, 1.04, frZ + 0.22, makeCheeseWedge, {}]
  ];
  fridgeItems.forEach(([name, ix, iy, iz, make, opts]) => {
    const m = make();
    m.position.set(ix, iy, iz);
    state.scene.add(m);
    registerPickable(m, name, { radius: 0.08, ...opts });
  });

  // ==========================================
  // 7. חצי-אי / דלפק אלון צר + 2 כיסאות בר
  // ==========================================
  const penZ = -2.30;
  makeBox(2.44, 0.88, 0.34, cabCream, 5.64, 0.44, penZ - 0.08, true, true);
  makeRoundedBox(2.50, 0.055, 0.56, 0.02, oak, 5.61, 0.91, penZ, { col: true });
  makeRoundedBox(0.055, 0.91, 0.56, 0.015, oak, 4.38, 0.455, penZ, { col: true });

  makeLathe([[0.07, 0], [0.13, 0.03], [0.15, 0.09], [0.135, 0.092], [0.11, 0.035]], ceramicMat, 6.22, 0.94, penZ, { segments: 16 });
  const fruit1 = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }));
  fruit1.position.set(6.18, 0.99, penZ - 0.03); state.scene.add(fruit1);
  const fruit2 = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.5 }));
  fruit2.position.set(6.27, 0.99, penZ + 0.03); state.scene.add(fruit2);

  const buildBarStool = (sx, sz, idx) => {
    const stool = new THREE.Group();
    stool.position.set(sx, 0, sz);
    state.scene.add(stool);

    for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.66, 8), matteBlack);
      leg.position.set(lx, 0.33, lz);
      leg.rotation.z = lx > 0 ? 0.08 : -0.08;
      leg.rotation.x = lz > 0 ? -0.08 : 0.08;
      leg.castShadow = true;
      stool.add(leg);
    }
    const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 6, 16), matteBlack);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.y = 0.24;
    stool.add(footRing);

    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.045, 16), oak);
    seat.position.y = 0.67;
    seat.castShadow = true;
    stool.add(seat);
    makeRoundedBox(0.32, 0.14, 0.04, 0.02, oak, 0, 0.79, 0.15, { parent: stool });

    addCollider(sx, 0.38, sz, 0.38, 0.76, 0.38);
    registerInteractable(seat, `🪑 שב בכיסא בר ${idx}`, () => {
      sitPlayer({
        seatPos: new THREE.Vector3(sx, 1.38, sz),
        yaw: 0,
        pitch: 0,
        toast: '☕ יושב על הבר במטבח'
      });
    }, 4.0);
  };

  buildBarStool(4.85, -1.68, 1);
  buildBarStool(5.65, -1.68, 2);
}
