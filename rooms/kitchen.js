import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer, consumeHeldItem
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube, buildDrawer
} from './base.js';

// ==========================================
// טקסטורות פרוצדורליות למטבח ולחפצים
// ==========================================

function createFridgeDisplayTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, 124, 60);
  ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center';
  ctx.fillText('3°C  -18°C', 64, 30);
  ctx.fillStyle = '#94a3b8'; ctx.font = '12px sans-serif';
  ctx.fillText('ICE • WATER', 64, 50);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBacksplashTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f6f3ee'; ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#dcd5ca'; ctx.lineWidth = 2;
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

function createPackageTex(bg, band, title, sub, iconType = 'none') {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = band; ctx.fillRect(0, 14, 128, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(0, 48, 128, 4);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(title, 64, 38);

  if (iconType === 'milk') {
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath(); ctx.arc(64, 82, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0284c7'; ctx.font = 'bold 16px sans-serif';
    ctx.fillText(sub, 64, 88);
  } else if (iconType === 'orange') {
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(64, 82, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffedd5'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(64, 82); ctx.lineTo(64 + Math.cos(a) * 20, 82 + Math.sin(a) * 20); ctx.stroke();
    }
  } else if (iconType === 'cola') {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 86); ctx.bezierCurveTo(42, 62, 86, 108, 128, 78); ctx.stroke();
  } else {
    ctx.fillStyle = '#1e293b'; ctx.font = 'bold 15px sans-serif';
    ctx.fillText(sub, 64, 86);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 124, 124);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheeseTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 128, 128);
  const holes = [[28, 34, 10], [74, 26, 7], [96, 62, 12], [46, 82, 11], [82, 100, 8], [22, 104, 6]];
  holes.forEach(([x, y, r]) => {
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a16207';
    ctx.beginPath(); ctx.arc(x + 2, y + 2, r * 0.6, 0, Math.PI * 2); ctx.fill();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClothTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f5f0e6'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#6b7b59';
  for (let i = 0; i < 128; i += 16) {
    ctx.fillRect(i, 0, 4, 128);
    ctx.fillRect(0, i, 128, 4);
  }
  ctx.fillStyle = 'rgba(212, 160, 62, 0.35)';
  ctx.fillRect(0, 104, 128, 12);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpillTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const blobs = [[64, 64, 42], [42, 54, 24], [86, 74, 22], [58, 88, 18], [94, 48, 10]];
  blobs.forEach(([x, y, r]) => {
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(62, 28, 8, 0.92)');
    g.addColorStop(0.8, 'rgba(78, 36, 12, 0.84)');
    g.addColorStop(1, 'rgba(78, 36, 12, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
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
  ctx.beginPath(); ctx.arc(64, 70, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(64, 70, 28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dc2626';
  for (const [px, py] of [[54, 60], [74, 64], [60, 80], [72, 80], [64, 68]]) {
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#15803d'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('FROZEN PIZZA', 64, 26);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==========================================
// יצרני חפצים מפורטים (Lathe / Tube / Extrude)
// ==========================================

function createInteractiveMug(colorHex, baseName) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, side: THREE.DoubleSide });

  const pts = [
    [0, 0], [0.036, 0], [0.043, 0.015], [0.045, 0.088],
    [0.042, 0.095], [0.038, 0.092], [0.037, 0.014], [0, 0.012]
  ];
  makeLathe(pts, mat, 0, 0, 0, { parent: g, segments: 18 });

  makeTube([
    [0.042, 0.076, 0],
    [0.066, 0.072, 0],
    [0.068, 0.048, 0],
    [0.060, 0.026, 0],
    [0.041, 0.024, 0]
  ], 0.006, mat, { parent: g, tubularSegments: 12, radialSegments: 7 });

  // נוזל קפה חם
  const coffeeLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.037, 0.035, 0.008, 14),
    new THREE.MeshStandardMaterial({ color: 0x6f3b18, roughness: 0.2 })
  );
  coffeeLiquid.position.y = 0.078;
  coffeeLiquid.visible = false;
  g.add(coffeeLiquid);

  // שכבת לכלוך ברורה ובולטת (טבעת שפה + נזילות חומות בחוץ + שאריות בפנים)
  const stainGroup = new THREE.Group();
  stainGroup.visible = false;
  g.add(stainGroup);

  const stainMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85, side: THREE.DoubleSide });
  const rimStain = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0045, 6, 18), stainMat);
  rimStain.rotation.x = Math.PI / 2;
  rimStain.position.y = 0.093;
  stainGroup.add(rimStain);

  const innerStain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.037, 0.036, 0.045, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x5c2c0e, roughness: 0.9, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
  );
  innerStain.position.y = 0.042;
  stainGroup.add(innerStain);

  const bottomSludge = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 14), stainMat);
  bottomSludge.position.y = 0.017;
  stainGroup.add(bottomSludge);

  // 3 נזילות קפה על הדופן החיצונית כדי שיראו בבירור גם מהצד
  [[0.8, 0.038], [2.4, 0.028], [4.1, 0.044]].forEach(([ang, len]) => {
    const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, len, 4, 6), stainMat);
    drip.position.set(Math.cos(ang) * 0.0455, 0.09 - len / 2 - 0.004, Math.sin(ang) * 0.0455);
    stainGroup.add(drip);
  });

  let filled = false;
  let dirty = false;
  let itemRef = null;

  const mugApi = {
    baseName,
    colorHex,
    isFilled: () => filled,
    isDirty: () => dirty,
    fill: () => {
      filled = true;
      dirty = false;
      coffeeLiquid.visible = true;
      stainGroup.visible = false;
      if (itemRef) {
        itemRef.name = `${baseName} (אספרסו)`;
        itemRef.useLabel = '☕ שתה אספרסו';
        itemRef.onUse = () => mugApi.drink();
      }
    },
    drink: () => {
      if (!filled) return;
      filled = false;
      dirty = true;
      coffeeLiquid.visible = false;
      stainGroup.visible = true;
      if (itemRef) {
        itemRef.name = `${baseName} (מלוכלך)`;
        itemRef.useLabel = null;
        itemRef.onUse = null;
      }
      state.player.speedBoost = 30;
      showToast('☕ אספרסו חד! בוסט קפאין ⚡');
    },
    wash: () => {
      dirty = false;
      filled = false;
      coffeeLiquid.visible = false;
      stainGroup.visible = false;
      if (itemRef) {
        itemRef.name = baseName;
        itemRef.useLabel = null;
        itemRef.onUse = null;
      }
      showToast('✨ הספל נקי ומבריק');
    }
  };

  return {
    mesh: g,
    mugApi,
    bindItem: (it) => { itemRef = it; it.mugApi = mugApi; }
  };
}

function makePlateMesh(colorHex = 0xf8f5ef) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, side: THREE.DoubleSide });
  makeLathe([
    [0, 0], [0.068, 0], [0.082, 0.008], [0.115, 0.02], [0.112, 0.023], [0.078, 0.011], [0, 0.008]
  ], mat, 0, 0, 0, { parent: g, segments: 18 });
  return g;
}

function makeWoodenSpoonMesh(woodMat) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.21, 8), woodMat);
  handle.rotation.x = Math.PI / 2; handle.position.set(0, 0.012, -0.02); g.add(handle);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.029, 12, 10), woodMat);
  bowl.scale.set(0.85, 0.34, 1.38); bowl.position.set(0, 0.012, 0.105); g.add(bowl);
  const dip = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xb08354, roughness: 0.85 })
  );
  dip.scale.set(0.8, 0.22, 1.2); dip.position.set(0, 0.018, 0.105); g.add(dip);
  return g;
}

function makeSpatulaMesh(woodMat, chromeMat) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.13, 10), woodMat);
  handle.rotation.x = Math.PI / 2; handle.position.set(0, 0.014, -0.06); g.add(handle);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.065), chromeMat);
  neck.position.set(0, 0.014, 0.032); g.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.004, 0.088), chromeMat);
  head.position.set(0, 0.01, 0.095); g.add(head);
  for (const sx of [-0.016, 0, 0.016]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.056), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    slot.position.set(sx, 0.01, 0.095); g.add(slot);
  }
  return g;
}

function makeKitchenClothMesh() {
  const g = new THREE.Group();
  const clothMat = new THREE.MeshStandardMaterial({ map: createClothTex(), roughness: 0.94 });
  makeRoundedBox(0.22, 0.018, 0.17, 0.014, clothMat, 0, 0.009, 0, { parent: g });
  makeRoundedBox(0.20, 0.014, 0.15, 0.012, clothMat, 0.008, 0.022, -0.004, { parent: g, rotY: 0.08 });
  return g;
}

function makeLemonMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.52 });
  makeLathe([
    [0, 0], [0.014, 0.008], [0.036, 0.032], [0.040, 0.056],
    [0.036, 0.080], [0.014, 0.104], [0, 0.112]
  ], mat, 0, 0.04, -0.056, { parent: g, rotX: Math.PI / 2, segments: 14 });
  return g;
}

function makeAppleMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.32 });
  makeLathe([
    [0, 0.008], [0.025, 0], [0.046, 0.022], [0.050, 0.055],
    [0.044, 0.084], [0.022, 0.094], [0, 0.084]
  ], mat, 0, 0, 0, { parent: g, segments: 16 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.026, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
  stem.position.y = 0.096; g.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 }));
  leaf.scale.set(1.4, 0.25, 0.7); leaf.position.set(0.018, 0.102, 0); leaf.rotation.z = 0.35; g.add(leaf);
  return g;
}

function makeCheeseWedgeMesh() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.065, -0.045);
  shape.lineTo(0.075, -0.045);
  shape.lineTo(-0.065, 0.055);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.052, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  const cheeseMat = new THREE.MeshStandardMaterial({ map: createCheeseTex(), roughness: 0.55 });
  const m = new THREE.Mesh(geo, cheeseMat);
  m.position.y = 0.03; m.castShadow = true;
  g.add(m);
  return g;
}

function makeSaltShakerMesh(chromeMat, glassMat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.027, 0.076, 8), glassMat);
  body.position.y = 0.038; g.add(body);
  const salt = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.023, 0.056, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));
  salt.position.y = 0.028; g.add(salt);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.02, 12), chromeMat);
  cap.position.y = 0.084; g.add(cap);
  return g;
}

function makeSpiceJarMesh(colorHex, glassMat, labelTitle = '') {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.085, 12), glassMat);
  jar.position.y = 0.042; g.add(jar);
  const spice = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.065, 12), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 }));
  spice.position.y = 0.033; g.add(spice);
  if (labelTitle) {
    const lbl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.029, 0.029, 0.032, 12, 1, true, -0.9, 1.8),
      new THREE.MeshStandardMaterial({ map: createPackageTex('#fbf8f3', '#334155', labelTitle, ''), roughness: 0.6 })
    );
    lbl.position.y = 0.044; g.add(lbl);
  }
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.020, 0.022, 10), new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.9 }));
  cork.position.y = 0.092; g.add(cork);
  return g;
}

function makeOliveOilMesh(chromeMat) {
  const g = new THREE.Group();
  const glassGreen = new THREE.MeshStandardMaterial({ color: 0x3f6212, transparent: true, opacity: 0.86, roughness: 0.14 });
  makeLathe([
    [0, 0], [0.034, 0], [0.036, 0.14], [0.026, 0.175], [0.013, 0.21], [0.014, 0.245], [0.011, 0.245]
  ], glassGreen, 0, 0, 0, { parent: g, segments: 14 });
  const lbl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.037, 0.037, 0.07, 14, 1, true, -0.9, 1.8),
    new THREE.MeshStandardMaterial({ map: createPackageTex('#fefce8', '#4d7c0f', 'OLIVE', 'EXTRA VIRGIN'), roughness: 0.5 })
  );
  lbl.position.y = 0.085; g.add(lbl);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.013, 0.026, 8), chromeMat);
  spout.position.y = 0.258; g.add(spout);
  return g;
}

function makePopsicleMesh() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.085), new THREE.MeshStandardMaterial({ color: 0xd6b084, roughness: 0.8 }));
  stick.position.set(0, 0.014, -0.055); g.add(stick);
  makeRoundedBox(0.054, 0.024, 0.098, 0.018, new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.3 }), 0, 0.016, 0.025, { parent: g });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.026, 0.025), new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 }));
  stripe.position.set(0, 0.016, 0.044); g.add(stripe);
  return g;
}

function makeIceCreamTubMesh() {
  const g = new THREE.Group();
  const tub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.056, 0.11, 16),
    new THREE.MeshStandardMaterial({ map: createPackageTex('#fef3c7', '#78350f', 'GELATO', 'CHOCOLATE'), roughness: 0.4 })
  );
  tub.position.y = 0.055; g.add(tub);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.018, 16), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.35 }));
  lid.position.y = 0.115; g.add(lid);
  return g;
}

// ==========================================
// ארון עליון נפתח על צירים
// ==========================================

function buildUpperCabinet(cx, yBot, zWall, w, h, d, cabMat, handleMat, doorCount, label) {
  const grp = new THREE.Group();
  grp.position.set(cx, yBot, zWall);
  state.scene.add(grp);

  const t = 0.024;
  const addPart = (pw, ph, pd, px, py, pz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), cabMat);
    m.position.set(px, py, pz);
    m.castShadow = true; m.receiveShadow = true;
    grp.add(m);
    return m;
  };
  addPart(w, h, t, 0, h / 2, t / 2);
  addPart(w, t, d, 0, t / 2, d / 2);
  addPart(w, t, d, 0, h - t / 2, d / 2);
  addPart(t, h, d, -w / 2 + t / 2, h / 2, d / 2);
  addPart(t, h, d, w / 2 - t / 2, h / 2, d / 2);
  addPart(w - t * 2, 0.02, d - 0.04, 0, h * 0.48, d / 2 - 0.01);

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
    doors.forEach(dr => { dr.pivot.rotation.y = dr.side * ang; });
  });

  return { shelf1Y: yBot + t, shelf2Y: yBot + h * 0.48 + 0.01 };
}

export function buildKitchen() {
  const { oak, marble, matteBlack, chrome, glass } = getMats();

  const cabCream = new THREE.MeshStandardMaterial({ color: 0xf0ebe1, roughness: 0.52 });
  const cabSage = new THREE.MeshStandardMaterial({ color: 0xd9dfd4, roughness: 0.58 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.24 });
  const steelDouble = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.24, side: THREE.DoubleSide });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x7c8796, metalness: 0.82, roughness: 0.28 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ef, roughness: 0.35, side: THREE.DoubleSide });
  const backsplashMat = new THREE.MeshStandardMaterial({ map: createBacksplashTex(), roughness: 0.35 });

  // ==========================================
  // 1. חיפוי קיר + ארונות עליונים נפתחים
  // ==========================================
  makeBox(3.96, 0.96, 0.04, backsplashMat, 4.66, 1.4, -5.86, false, false);

  const cab1 = buildUpperCabinet(3.35, 1.89, -5.86, 1.24, 0.78, 0.38, cabCream, matteBlack, 2, 'ארון כוסות');
  const cab2 = buildUpperCabinet(4.61, 1.89, -5.86, 1.24, 0.78, 0.38, cabCream, matteBlack, 2, 'ארון כלים');
  const cab3 = buildUpperCabinet(6.48, 1.89, -5.86, 0.48, 0.78, 0.38, cabCream, matteBlack, 1, 'ארון תבלינים');

  makeBox(2.44, 0.015, 0.04, new THREE.MeshBasicMaterial({ color: 0xfff1cc }), 3.98, 1.882, -5.68, false, false);

  const placeCabItem = (mesh, name, x, y, z, opts = {}) => {
    mesh.position.set(x, y, z);
    state.scene.add(mesh);
    return registerPickable(mesh, name, { radius: 0.075, ...opts });
  };

  // ארון 1: ספלים, קפה, צלחות ושמן זית
  const whiteMug = createInteractiveMug(0xf8f5ef, 'ספל לבן');
  whiteMug.bindItem(placeCabItem(whiteMug.mesh, 'ספל לבן', 2.94, cab1.shelf1Y, -5.66, { tag: 'mug' }));

  const oliveMug = createInteractiveMug(0x6b7b59, 'ספל זית');
  oliveMug.bindItem(placeCabItem(oliveMug.mesh, 'ספל זית', 3.20, cab1.shelf1Y, -5.66, { tag: 'mug' }));

  const mustardMug = createInteractiveMug(0xd4a03e, 'ספל חרדל');
  mustardMug.bindItem(placeCabItem(mustardMug.mesh, 'ספל חרדל', 3.46, cab1.shelf1Y, -5.66, { tag: 'mug' }));

  placeCabItem(makeSpiceJarMesh(0x451a03, glass, 'COFFEE'), 'צנצנת פולי קפה', 3.74, cab1.shelf1Y, -5.66);
  placeCabItem(makePlateMesh(0xf8f5ef), 'צלחת קרמיקה', 3.12, cab1.shelf2Y, -5.66);
  placeCabItem(makePlateMesh(0xeae3d6), 'צלחת הגשה', 3.12, cab1.shelf2Y + 0.025, -5.66);
  placeCabItem(makeOliveOilMesh(chrome), 'שמן זית', 3.68, cab1.shelf2Y, -5.66);

  // ארון 2: קערה, כוסות זכוכית, דגני בוקר ודבש
  const bowl = makeLathe([[0, 0], [0.045, 0], [0.082, 0.028], [0.096, 0.076], [0.088, 0.078], [0.072, 0.028], [0, 0.012]], ceramicMat, 0, 0, 0, { segments: 16 });
  placeCabItem(bowl, 'קערת קרמיקה', 4.30, cab2.shelf1Y, -5.66);
  for (const [idx, gx] of [[1, 4.74], [2, 4.94]]) {
    const gl = makeLathe([[0, 0], [0.028, 0], [0.034, 0.105], [0.031, 0.105], [0.025, 0.01], [0, 0.008]], glass, 0, 0, 0, { segments: 14 });
    placeCabItem(gl, `כוס זכוכית ${idx}`, gx, cab2.shelf1Y, -5.66);
  }
  const cereal = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.22, 0.065),
    new THREE.MeshStandardMaterial({ map: createPackageTex('#fef08a', '#ea580c', 'CRUNCH', 'HONEY OATS'), roughness: 0.55 })
  );
  cereal.position.y = 0.11;
  const cerealGrp = new THREE.Group(); cerealGrp.add(cereal);
  placeCabItem(cerealGrp, 'דגני בוקר', 4.34, cab2.shelf2Y, -5.66, {
    useLabel: '🥣 נשנש דגני בוקר',
    onUse: () => { consumeHeldItem(); showToast('🥣 קראנץ׳! דגני בוקר מתוקים'); }
  });
  placeCabItem(makeSpiceJarMesh(0xd97706, glass, 'HONEY'), 'צנצנת דבש', 4.86, cab2.shelf2Y, -5.66);

  // ארון 3: תה
  const teaBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.09, 0.08),
    new THREE.MeshStandardMaterial({ map: createPackageTex('#dcfce7', '#15803d', 'MINT TEA', '20 BAGS'), roughness: 0.55 })
  );
  teaBox.position.y = 0.045;
  const teaGrp = new THREE.Group(); teaGrp.add(teaBox);
  placeCabItem(teaGrp, 'קופסת תה נענע', 6.48, cab3.shelf1Y, -5.66);

  // ==========================================
  // 2. ארון בסיס ושיש קררה מפוצלים סביב הכיור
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

  const kCounter = new THREE.Group();
  kCounter.position.set(4.62, 0, -5.4);
  state.scene.add(kCounter);

  buildDrawer(kCounter, -1.35, 0.64, 0.18, 0.94, 0.22, 0.52, 'מגירת מטבח', [
    {
      name: 'לימון', tag: 'lemon', make: () => makeLemonMesh(),
      useLabel: '🍋 נגוס בלימון',
      onUse: () => { consumeHeldItem(); showToast('🍋 חמוץץץ! כל הפרצוף התכווץ!'); }
    },
    { name: 'מלחייה', tag: 'salt', make: () => makeSaltShakerMesh(chrome, glass) }
  ]);
  buildDrawer(kCounter, -0.07, 0.44, 0.18, 0.94, 0.22, 0.52, 'מגירת סכו״ם', [
    { name: 'כף עץ', tag: 'spoon', make: () => makeWoodenSpoonMesh(oak) },
    { name: 'תרווד', tag: 'spatula', make: () => makeSpatulaMesh(oak, chrome) }
  ]);

  const redMug = createInteractiveMug(0xdc2626, 'ספל אדום');
  buildDrawer(kCounter, 1.15, 0.64, 0.18, 0.94, 0.22, 0.52, 'מגירת תבלינים', [
    { name: 'ספל אדום', tag: 'mug', make: () => redMug.mesh },
    { name: 'צנצנת פפריקה', tag: 'paprika', make: () => makeSpiceJarMesh(0xb91c1c, glass, 'PAPRIKA') }
  ]);
  const redMugItem = state.pickables.find(p => p.mesh === redMug.mesh);
  if (redMugItem) redMug.bindItem(redMugItem);

  const clothMesh = makeKitchenClothMesh();
  clothMesh.position.set(3.82, 0.924, -5.12);
  state.scene.add(clothMesh);
  registerPickable(clothMesh, 'מטלית מטבח', { radius: 0.08, tag: 'cloth' });

  // ==========================================
  // 3. כיור שקוע + ברז ברבור + אנימציית שטיפת ספל עם בועות סבון
  // ==========================================
  const sinkX = 4.55, sinkZ = -5.36;
  const basinW = 0.66, basinD = 0.44, basinH = 0.19;
  const basinBotY = 0.92 - basinH;

  const basinFloor = makeBox(basinW, 0.02, basinD, steelDark, sinkX, basinBotY, sinkZ, false, true);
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
  fBase.position.y = 0.035; fGroup.add(fBase);

  makeTube([
    [0, 0.05, 0], [0, 0.24, 0.01], [0, 0.34, 0.09], [0, 0.33, 0.20], [0, 0.24, 0.25]
  ], 0.013, chrome, { parent: fGroup, tubularSegments: 16, radialSegments: 8 });

  const mixerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), chrome);
  mixerHub.rotation.z = Math.PI / 2; mixerHub.position.set(0.032, 0.055, 0); fGroup.add(mixerHub);
  const mixerLever = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.085, 8), chrome);
  mixerLever.position.set(0.052, 0.085, 0.02); mixerLever.rotation.x = 0.45; fGroup.add(mixerLever);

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
    drop.userData.ignoreRaycast = true;
    waterGroup.add(drop);
    splashDrops.push(drop);
  }

  // קבוצת אנימציית שטיפת ספל מתחת לברז + בועות סבון
  const washAnimGrp = new THREE.Group();
  washAnimGrp.position.set(sinkX, 0.88, -5.41);
  washAnimGrp.visible = false;
  state.scene.add(washAnimGrp);

  const washMugMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ef, roughness: 0.28, side: THREE.DoubleSide });
  const washMugPivot = new THREE.Group();
  washAnimGrp.add(washMugPivot);
  makeLathe([[0, 0], [0.036, 0], [0.043, 0.015], [0.045, 0.088], [0.042, 0.095], [0.038, 0.092], [0.037, 0.014], [0, 0.012]],
    washMugMat, 0, -0.045, 0, { parent: washMugPivot, segments: 14 });

  const washBubbles = [];
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.88 });
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 7, 7), foamMat);
    b.userData.ignoreRaycast = true;
    washAnimGrp.add(b);
    washBubbles.push(b);
  }

  let washTimer = 0;
  let washingItem = null;

  registerInteractable(fGroup, () => (waterGroup.visible ? '🚰 סגור ברז' : '🚰 פתח ברז'), () => {
    waterGroup.visible = !waterGroup.visible;
  }, 4.5);

  const handleSinkInteract = () => {
    if (washTimer > 0) return;
    const mugApi = state.heldItem?.mugApi;
    if (mugApi && mugApi.isDirty()) {
      if (!waterGroup.visible) {
        showToast('🚰 הברז סגור...');
        return;
      }
      washingItem = state.heldItem;
      washingItem.mesh.visible = false;
      washMugMat.color.setHex(mugApi.colorHex);
      washAnimGrp.visible = true;
      washTimer = 1.6;
      showToast('🧼 שוטף את הספל...');
    } else if (mugApi && !mugApi.isDirty()) {
      showToast('✨ הספל כבר נקי');
    } else {
      waterGroup.visible = !waterGroup.visible;
    }
  };

  const sinkLabel = () => {
    if (washTimer > 0) return '🧼 שוטף...';
    const mugApi = state.heldItem?.mugApi;
    if (mugApi && mugApi.isDirty()) return '🧼 שטוף ספל';
    return waterGroup.visible ? '🚰 סגור ברז' : '🚰 פתח ברז';
  };

  registerInteractable(basinFloor, sinkLabel, handleSinkInteract, 4.5);
  registerInteractable(waterStream, sinkLabel, handleSinkInteract, 4.5);

  addUpdater((dt, t) => {
    if (washTimer > 0) {
      washTimer = Math.max(0, washTimer - dt);
      washMugPivot.rotation.y += dt * 7.5;
      washMugPivot.rotation.z = Math.sin(t * 14) * 0.42;
      washMugPivot.rotation.x = Math.cos(t * 11) * 0.25;
      washMugPivot.position.y = Math.sin(t * 10) * 0.025;
      washBubbles.forEach((b, i) => {
        const p = (t * 2.6 + i * 0.1) % 1;
        const ang = i * 0.63 + t * 4;
        b.position.set(
          Math.cos(ang) * (0.04 + p * 0.08),
          -0.02 + p * 0.16,
          Math.sin(ang) * (0.04 + p * 0.08)
        );
        b.scale.setScalar(1.1 - p * 0.6);
      });
      if (washTimer === 0) {
        washAnimGrp.visible = false;
        if (washingItem) {
          washingItem.mugApi?.wash();
          washingItem.mesh.visible = true;
          washingItem = null;
        }
      }
    }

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
  // 4. כיריים גז + סיר מרק + אנימציית ערבוב ותיבול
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
    [-0.18, -0.12, 0.055], [0.18, -0.12, 0.048],
    [-0.18, 0.10, 0.062], [0.18, 0.10, 0.058]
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

  const potX = stoveX - 0.18, potZ = stoveZ + 0.10;
  const potGrp = new THREE.Group();
  potGrp.position.set(potX, 0.968, potZ);
  state.scene.add(potGrp);

  const potWall = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.106, 0.132, 18, 1, true), steelDouble);
  potWall.position.y = 0.066; potWall.castShadow = true; potGrp.add(potWall);
  const potBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.106, 0.012, 18), steelDark);
  potBottom.position.y = 0.006; potGrp.add(potBottom);
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.005, 6, 18), chrome);
  potRim.rotation.x = Math.PI / 2; potRim.position.y = 0.132; potGrp.add(potRim);

  for (const sx of [-0.128, 0.128]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 10, Math.PI), matteBlack);
    h.position.set(sx, 0.10, 0);
    h.rotation.z = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    potGrp.add(h);
  }

  const soupPivot = new THREE.Group();
  soupPivot.position.y = 0.098;
  potGrp.add(soupPivot);
  const soupMat = new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.22 });
  const soupDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.110, 0.106, 0.014, 18), soupMat);
  soupPivot.add(soupDisc);

  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const potatoMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 });
  const herbMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25;
    const carrot = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 10), carrotMat);
    carrot.position.set(Math.cos(a) * 0.055, 0.009, Math.sin(a) * 0.055);
    soupPivot.add(carrot);
    const potat = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.018), potatoMat);
    potat.position.set(Math.cos(a + 0.6) * 0.036, 0.008, Math.sin(a + 0.6) * 0.036);
    potat.rotation.y = a; soupPivot.add(potat);
    const herb = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.005, 0.009), herbMat);
    herb.position.set(Math.cos(a + 1.1) * 0.075, 0.009, Math.sin(a + 1.1) * 0.075);
    herb.rotation.y = a * 2; soupPivot.add(herb);
  }

  const soupBubbles = [];
  const bubMat = new THREE.MeshStandardMaterial({ color: 0xfba95b, roughness: 0.25 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), bubMat);
    b.position.set(Math.cos(i * 1.6) * 0.04, 0.008, Math.sin(i * 1.6) * 0.04);
    b.visible = false;
    soupPivot.add(b);
    soupBubbles.push(b);
  }

  // אנימציית כף עץ בערבוב
  const stirSpoonPivot = new THREE.Group();
  stirSpoonPivot.position.y = 0.105;
  stirSpoonPivot.visible = false;
  potGrp.add(stirSpoonPivot);
  const stirSpoon = makeWoodenSpoonMesh(oak);
  stirSpoon.rotation.x = Math.PI * 0.34;
  stirSpoon.position.set(0.04, 0.08, -0.02);
  stirSpoonPivot.add(stirSpoon);

  // אנימציית פיזור תבלינים מעל הסיר (מלח / פפריקה / לימון)
  const seasonAnimGrp = new THREE.Group();
  seasonAnimGrp.position.set(0, 0.28, 0);
  seasonAnimGrp.visible = false;
  potGrp.add(seasonAnimGrp);

  const seasonProps = {
    salt: makeSaltShakerMesh(chrome, glass),
    paprika: makeSpiceJarMesh(0xb91c1c, glass, 'PAPRIKA'),
    lemon: makeLemonMesh()
  };
  Object.values(seasonProps).forEach(m => {
    m.visible = false;
    m.rotation.z = Math.PI * 0.78;
    seasonAnimGrp.add(m);
  });

  const spiceGrainMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const spiceGrains = [];
  for (let i = 0; i < 12; i++) {
    const gr = new THREE.Mesh(new THREE.SphereGeometry(0.006, 5, 5), spiceGrainMat);
    gr.userData.ignoreRaycast = true;
    seasonAnimGrp.add(gr);
    spiceGrains.push(gr);
  }

  const lidPivot = new THREE.Group();
  lidPivot.position.y = 0.136;
  potGrp.add(lidPivot);
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.118, 0.01, 18), glass);
  lidPivot.add(potLid);
  const lidEdge = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.004, 6, 18), chrome);
  lidEdge.rotation.x = Math.PI / 2; lidPivot.add(lidEdge);
  const lidKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.022, 10), matteBlack);
  lidKnob.position.y = 0.016; lidPivot.add(lidKnob);

  // מחבת עם ביצת עין
  const panX = stoveX + 0.18, panZ = stoveZ + 0.10;
  const panGrp = new THREE.Group();
  panGrp.position.set(panX, 0.968, panZ);
  state.scene.add(panGrp);
  makeLathe([[0, 0], [0.095, 0], [0.118, 0.036], [0.114, 0.038], [0.092, 0.006], [0, 0.006]],
    matteBlack, 0, 0, 0, { parent: panGrp, segments: 18 });
  const panHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.013, 0.18, 8), matteBlack);
  panHandle.rotation.x = Math.PI / 2 - 0.18; panHandle.position.set(0, 0.048, 0.18); panGrp.add(panHandle);
  const eggWhite = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.056, 0.007, 14), ceramicMat);
  eggWhite.position.set(-0.01, 0.011, -0.01); panGrp.add(eggWhite);
  const eggYolk = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 8), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25 }));
  eggYolk.scale.y = 0.55; eggYolk.position.set(-0.005, 0.018, -0.005); panGrp.add(eggYolk);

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
  let seasonTimer = 0;
  let stirCount = 0;
  let hiddenHeldForPot = null;
  let activeSeasonProp = null;

  const toggleStove = () => {
    stoveOn = !stoveOn;
    flameRings.forEach(f => { f.visible = stoveOn; });
    steamParticles.forEach(sp => { sp.visible = stoveOn; });
    soupBubbles.forEach(b => { b.visible = stoveOn; });
    showToast(stoveOn ? '🔥 הכיריים דולקות' : '🍳 הכיריים כובו');
  };

  registerInteractable(stoveBase, () => (stoveOn ? '🔥 כבה כיריים' : '🔥 הדלק כיריים'), toggleStove, 4.5);
  registerInteractable(panGrp, () => (stoveOn ? '🔥 כבה כיריים' : '🔥 הדלק כיריים'), toggleStove, 4.5);

  const startSeasoning = (type, colorHex, msg) => {
    if (stirTimer > 0 || seasonTimer > 0) return;
    seasonTimer = 1.65;
    spiceGrainMat.color.setHex(colorHex);
    Object.values(seasonProps).forEach(m => { m.visible = false; });
    activeSeasonProp = seasonProps[type];
    activeSeasonProp.visible = true;
    seasonAnimGrp.visible = true;
    hiddenHeldForPot = state.heldItem;
    hiddenHeldForPot.mesh.visible = false;
    if (type === 'paprika') soupMat.color.setHex(0xc2410c);
    showToast(msg);
  };

  registerInteractable(
    potGrp,
    () => {
      const tag = state.heldItem?.tag;
      if (tag === 'spoon') return '🥄 ערבב את המרק';
      if (tag === 'salt') return '🧂 הוסף מלח';
      if (tag === 'paprika') return '🌶️ הוסף פפריקה';
      if (tag === 'lemon') return '🍋 סחוט לימון';
      return stoveOn ? '🔥 כבה כיריים' : '🔥 הדלק כיריים';
    },
    () => {
      const tag = state.heldItem?.tag;
      if (tag === 'spoon') {
        if (!stoveOn) {
          showToast('🔥 המרק עוד קר...');
          return;
        }
        if (stirTimer > 0 || seasonTimer > 0) return;
        stirTimer = 2.4;
        stirCount++;
        stirSpoonPivot.visible = true;
        hiddenHeldForPot = state.heldItem;
        hiddenHeldForPot.mesh.visible = false;
        showToast(stirCount === 1
          ? '🥄 מערבב כמו שף! הריח ממלא את הבית'
          : '👨‍🍳 המרק מבעבע במושלמות!');
      } else if (tag === 'salt') {
        startSeasoning('salt', 0xffffff, '🧂 קורט מלח — בול במידה');
      } else if (tag === 'paprika') {
        startSeasoning('paprika', 0xdc2626, '🌶️ נגיעת פפריקה! המרק התחמם');
      } else if (tag === 'lemon') {
        startSeasoning('lemon', 0xfef08a, '🍋 כמה טיפות לימון — שדרוג של שפים');
      } else {
        toggleStove();
      }
    },
    4.5
  );

  addUpdater((dt, t) => {
    const potOpen = stirTimer > 0 || seasonTimer > 0;
    if (potOpen) {
      lidPivot.position.y += (0.25 - lidPivot.position.y) * Math.min(1, dt * 8);
      lidPivot.position.x += (-0.12 - lidPivot.position.x) * Math.min(1, dt * 8);
      lidPivot.rotation.z += (0.42 - lidPivot.rotation.z) * Math.min(1, dt * 8);
    } else {
      lidPivot.position.y += (0.136 - lidPivot.position.y) * Math.min(1, dt * 8);
      lidPivot.position.x += (0 - lidPivot.position.x) * Math.min(1, dt * 8);
      lidPivot.rotation.z += (0 - lidPivot.rotation.z) * Math.min(1, dt * 8);
    }

    if (stirTimer > 0) {
      stirTimer = Math.max(0, stirTimer - dt);
      soupPivot.rotation.y += dt * 7.5;
      stirSpoonPivot.rotation.y += dt * 7.5;
      stirSpoon.position.y = 0.08 + Math.sin(t * 14) * 0.012;
      if (stirTimer === 0) {
        stirSpoonPivot.visible = false;
        if (hiddenHeldForPot) {
          hiddenHeldForPot.mesh.visible = true;
          hiddenHeldForPot = null;
        }
      }
    }

    if (seasonTimer > 0) {
      seasonTimer = Math.max(0, seasonTimer - dt);
      if (activeSeasonProp) {
        activeSeasonProp.position.set(0.03, Math.sin(t * 26) * 0.024, 0);
      }
      spiceGrains.forEach((gr, i) => {
        const p = (t * 2.8 + i * 0.083) % 1;
        const spread = (i % 5 - 2) * 0.014;
        gr.position.set(
          spread * p + Math.sin(i * 3) * 0.01,
          -0.02 - p * 0.17,
          Math.cos(i * 2.3) * 0.025 * p
        );
      });
      if (seasonTimer === 0) {
        seasonAnimGrp.visible = false;
        if (hiddenHeldForPot) {
          hiddenHeldForPot.mesh.visible = true;
          hiddenHeldForPot = null;
        }
      }
    }

    if (!stoveOn) return;
    flameRings.forEach((f, i) => {
      const s = 0.95 + Math.sin(t * 24 + i * 1.7) * 0.08;
      f.scale.set(s, s, 1);
    });
    soupBubbles.forEach((b, i) => {
      const p = (t * 2.2 + i * 0.25) % 1;
      b.scale.setScalar(0.4 + Math.sin(p * Math.PI) * 0.9);
      b.position.y = 0.006 + p * 0.008;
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

  // קולט אדים
  makeBox(0.88, 0.14, 0.52, matteBlack, stoveX, 1.98, -5.60, false, true);
  makeBox(0.32, 1.38, 0.28, matteBlack, stoveX, 2.74, -5.72, false, true);
  makeBox(0.76, 0.015, 0.36, steelDark, stoveX, 1.908, -5.58, false, false);
  makeBox(0.68, 0.012, 0.07, new THREE.MeshBasicMaterial({ color: 0xffe8b6 }), stoveX, 1.906, -5.78, false, false);

  // ==========================================
  // 5. מכונת אספרסו ושלולית קפה (גילוי טבעי בלי ספוילרים)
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

  const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.17, 6), new THREE.MeshBasicMaterial({ color: 0x451a03 }));
  pour.position.set(0, 0.115, 0.17); pour.visible = false; esp.add(pour);

  const spillMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.38),
    new THREE.MeshBasicMaterial({ map: createSpillTex(), transparent: true, depthWrite: false })
  );
  spillMesh.rotation.x = -Math.PI / 2;
  spillMesh.position.set(espPos.x, 0.924, espPos.z + 0.24);
  spillMesh.visible = false;
  state.scene.add(spillMesh);

  registerInteractable(
    spillMesh,
    () => (state.heldItem?.tag === 'cloth' ? '🧽 נגב שלולית' : '☕ שלולית קפה'),
    () => {
      if (state.heldItem?.tag === 'cloth') {
        spillMesh.visible = false;
        showToast('✨ השיש נקי ומבריק');
      } else {
        showToast('דביק... צריך משהו לנגב איתו');
      }
    },
    4.2
  );

  const cupTrayPos = new THREE.Vector3(espPos.x, espPos.y + 0.004, espPos.z + 0.17);
  let brewing = false;
  const dirtyQuips = [
    '🤢 יש כאן שאריות מהקפה הקודם... לא תודה',
    '🤨 למזוג אספרסו טרי לספל כזה? הבריסטה מתפטר',
    '🧼 הספל הזה ראה ימים נקיים יותר...'
  ];
  let quipIdx = 0;

  registerInteractable(
    espBody,
    () => {
      if (brewing) return '☕ מוזג...';
      if (state.heldItem?.tag === 'mug') return '☕ מזוג אספרסו';
      return '☕ הפעל מכונת אספרסו';
    },
    () => {
      if (brewing) return;
      const held = state.heldItem;

      if (!held || held.tag !== 'mug') {
        brewing = true;
        pour.visible = true;
        showToast('😱 אופס! בלי ספל?!');
        setTimeout(() => {
          pour.visible = false;
          brewing = false;
          spillMesh.visible = true;
          showToast('☕ הכל נשפך על השיש...');
        }, 1400);
        return;
      }

      const api = held.mugApi;
      if (api.isDirty()) {
        showToast(dirtyQuips[quipIdx % dirtyQuips.length]);
        quipIdx++;
        return;
      }
      if (api.isFilled()) {
        showToast('☕ הספל כבר מלא');
        return;
      }

      held.held = false;
      held.dynamic = false;
      held.vel.set(0, 0, 0);
      state.heldItem = null;
      document.getElementById('hold-bar').classList.add('hidden');
      state.scene.add(held.mesh);
      held.parentDrawer = null;
      held.mesh.position.copy(cupTrayPos);

      brewing = true;
      pour.visible = true;
      setTimeout(() => {
        pour.visible = false;
        brewing = false;
        api.fill();
        showToast('☕ האספרסו מוכן');
      }, 1500);
    },
    4.5
  );

  // ==========================================
  // 6. מקרר French Door + מקפיא (עם אפקט Brain Freeze!)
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
    shelfG.position.set(0, sy, -0.02);
    shelfG.userData.blocksRaycast = true;
    fridge.add(shelfG);
    const shelfTrim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.026, 0.022), fIntMat);
    shelfTrim.position.set(0, sy, 0.26); fridge.add(shelfTrim);
  }

  const crisper = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.20, 0.52), binMat);
  crisper.position.set(0, 0.83, -0.02);
  crisper.userData.blocksRaycast = true;
  fridge.add(crisper);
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
      [hx, 0.34, 0.03], [hx, 0.32, 0.075], [hx, -0.32, 0.075], [hx, -0.34, 0.03]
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
  registerInteractable(leftDoor.doorPanel, () => (fOpen ? '🧊 סגור מקרר' : '🧊 פתח מקרר'), toggleFridge, 4.5);
  registerInteractable(rightDoor.doorPanel, () => (fOpen ? '🧊 סגור מקרר' : '🧊 פתח מקרר'), toggleFridge, 4.5);

  const freezerGrp = new THREE.Group();
  freezerGrp.position.set(0, 0.38, 0.35);
  fridge.add(freezerGrp);

  let frzOpen = false, frzZ = 0.35;
  const freezerRef = { isOpen: () => frzOpen, w: 0.82, h: 0.34, d: 0.50, floorLocalY: -0.205 };

  const freezerFront = makeRoundedBox(0.95, 0.58, 0.06, 0.015, fExtMat, 0, 0, 0, { parent: freezerGrp });
  makeTube([
    [-0.28, 0.20, 0.03], [-0.26, 0.20, 0.075], [0.26, 0.20, 0.075], [0.28, 0.20, 0.03]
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

  const addFreezerItem = (mesh, name, lx, lz, opts = {}) => {
    mesh.position.set(lx, -0.205, lz);
    freezerGrp.add(mesh);
    registerPickable(mesh, name, { radius: 0.08, parentDrawer: freezerGrp, ...opts });
  };

  addFreezerItem(makeIceCreamTubMesh(), 'גלידת שוקולד', -0.24, -0.25, {
    useLabel: '🍨 אכול גלידה',
    onUse: () => {
      consumeHeldItem();
      state.player.brainFreeze = 4.5;
      showToast('🥶 בריין פריז!! אכלת מהר מדי!');
    }
  });
  addFreezerItem(makePopsicleMesh(), 'ארטיק תות', 0.0, -0.18, {
    useLabel: '🍦 אכול ארטיק',
    onUse: () => {
      consumeHeldItem();
      state.player.brainFreeze = 3.8;
      showToast('🥶 קררר! בריין פריז מהארטיק!');
    }
  });
  const pizzaBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.036, 0.28),
    new THREE.MeshStandardMaterial({ map: createPizzaBoxTex(), roughness: 0.65 })
  );
  pizzaBox.position.y = 0.018;
  const pizzaGrp = new THREE.Group(); pizzaGrp.add(pizzaBox);
  addFreezerItem(pizzaGrp, 'פיצה קפואה', 0.20, -0.32, {
    useLabel: '🍕 אכול פיצה',
    onUse: () => { showToast('🥶 אווץ׳! השיניים! זה קפוא כמו אבן!'); }
  });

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

  registerInteractable(freezerFront, () => (frzOpen ? '❄️ סגור מקפיא' : '❄️ פתח מקפיא'), () => {
    frzOpen = !frzOpen;
  }, 4.5);

  addUpdater((dt) => {
    fAng += ((fOpen ? Math.PI * 0.54 : 0) - fAng) * Math.min(1, dt * 7);
    leftDoor.pivot.rotation.y = -fAng;
    rightDoor.pivot.rotation.y = fAng;
    frzZ += ((frzOpen ? 0.78 : 0.35) - frzZ) * Math.min(1, dt * 7);
    freezerGrp.position.z = frzZ;
  });

  // 6 פריטי אוכל על מדפי המקרר
  const makeMilkCarton = () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.18, 0.085),
      new THREE.MeshStandardMaterial({ map: createPackageTex('#f8fafc', '#0284c7', 'MILK', '3%', 'milk'), roughness: 0.38 })
    );
    b.position.y = 0.09; g.add(b);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.052, 4), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }));
    roof.rotation.y = Math.PI / 4; roof.position.y = 0.205; g.add(roof);
    return g;
  };
  const makeJuiceCarton = () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.20, 0.085),
      new THREE.MeshStandardMaterial({ map: createPackageTex('#ffedd5', '#ea580c', 'ORANGE', '100%', 'orange'), roughness: 0.42 })
    );
    b.position.y = 0.10; g.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 10), ceramicMat);
    cap.position.set(0, 0.21, 0.015); g.add(cap);
    return g;
  };
  const makeSodaCan = () => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.125, 16),
      new THREE.MeshStandardMaterial({ map: createPackageTex('#dc2626', '#991b1b', 'COLA', 'ICE', 'cola'), metalness: 0.38, roughness: 0.26 })
    );
    c.position.y = 0.062; g.add(c);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.008, 16), chrome);
    top.position.y = 0.126; g.add(top);
    return g;
  };
  const makeYogurt = () => {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.034, 0.085, 14), new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.38 }));
    cup.position.y = 0.043; g.add(cup);
    const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.006, 14), new THREE.MeshStandardMaterial({ color: 0xec4899, metalness: 0.5, roughness: 0.3 }));
    foil.position.y = 0.088; g.add(foil);
    return g;
  };

  const fridgeItems = [
    ['קרטון חלב', frX - 0.02, 1.38, frZ - 0.22, makeMilkCarton, {
      useLabel: '🥛 שתה חלב',
      onUse: () => { consumeHeldItem(); showToast('🥛 חלב קר וטרי! טוב לעצמות'); }
    }],
    ['מיץ תפוזים', frX - 0.02, 1.38, frZ + 0.20, makeJuiceCarton, {
      useLabel: '🍊 שתה מיץ תפוזים',
      onUse: () => { consumeHeldItem(); showToast('🍊 מיץ תפוזים סחוט! טעון בוויטמין C'); }
    }],
    ['יוגורט תות', frX - 0.02, 1.38, frZ, makeYogurt, {
      useLabel: '🥄 אכול יוגורט',
      onUse: () => { consumeHeldItem(); showToast('🍓 יוגורט תות טעים ובריא!'); }
    }],
    ['פחית קולה', frX - 0.02, 1.04, frZ - 0.24, makeSodaCan, {
      useLabel: '🥤 שתה קולה',
      onUse: () => { consumeHeldItem(); showToast('🥤 פסססט! קולה קרה ומרעננת'); }
    }],
    ['תפוח ירוק', frX - 0.02, 1.04, frZ, makeAppleMesh, {
      useLabel: '🍏 נגוס בתפוח',
      onUse: () => { consumeHeldItem(); showToast('🍏 קראנץ׳! תפוח ירוק עסיסי'); }
    }],
    ['גבינה צהובה', frX - 0.02, 1.04, frZ + 0.22, makeCheeseWedgeMesh, {
      useLabel: '🧀 אכול גבינה',
      onUse: () => { consumeHeldItem(); showToast('🧀 מממ... גבינה שווייצרית איכותית!'); }
    }]
  ];
  fridgeItems.forEach(([name, ix, iy, iz, make, opts]) => {
    const m = make();
    m.position.set(ix, iy, iz);
    state.scene.add(m);
    registerPickable(m, name, { radius: 0.08, ...opts });
  });

  // ==========================================
  // 7. חצי-אי / דלפק אלון + 2 כיסאות בר
  // ==========================================
  const penZ = -2.30;
  makeBox(2.44, 0.88, 0.34, cabCream, 5.64, 0.44, penZ - 0.08, true, true);
  makeRoundedBox(2.50, 0.055, 0.56, 0.02, oak, 5.61, 0.91, penZ, { col: true });
  makeRoundedBox(0.055, 0.91, 0.56, 0.015, oak, 4.38, 0.455, penZ, { col: true });

  makeLathe([[0, 0], [0.07, 0], [0.13, 0.03], [0.15, 0.09], [0.138, 0.092], [0.11, 0.035], [0, 0.015]], ceramicMat, 6.22, 0.94, penZ, { segments: 16 });
  const fruit1 = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }));
  fruit1.position.set(6.18, 0.99, penZ - 0.03); state.scene.add(fruit1);
  const fruit2 = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.5 }));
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
    footRing.rotation.x = Math.PI / 2; footRing.position.y = 0.24; stool.add(footRing);

    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.045, 16), oak);
    seat.position.y = 0.67; seat.castShadow = true; stool.add(seat);
    makeRoundedBox(0.32, 0.14, 0.04, 0.02, oak, 0, 0.79, 0.15, { parent: stool });

    addCollider(sx, 0.38, sz, 0.38, 0.76, 0.38);
    registerInteractable(seat, `🪑 שב בכיסא בר ${idx}`, () => {
      sitPlayer({
        seatPos: new THREE.Vector3(sx, 1.38, sz),
        yaw: 0,
        pitch: 0,
        toast: '☕ יושב על הבר'
      });
    }, 4.0);
  };

  buildBarStool(4.85, -1.68, 1);
  buildBarStool(5.65, -1.68, 2);
}
