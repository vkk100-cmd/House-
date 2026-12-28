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
  // 3. כיור נירוסטה שקוע אמ
