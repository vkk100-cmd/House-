import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer, consumeHeldItem
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube, toggleRoomLight
} from './base.js';
import { playSimpleTone } from './basement_games.js';

function addStrut(parent, p1, p2, r1, r2, mat) {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, dir.length(), 8), mat);
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// ==========================================
// טקסטורות לאזורי המרתף (מקרר, כביסה, ארגזים, פוסטרים, לוח כלים)
// ==========================================

function createMiniFridgeTempTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 48;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#090d16'; ctx.fillRect(0, 0, 128, 48);
  ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('4°C ❄', 64, 25);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCardboardBoxTex(label) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 192;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#b98b5a'; ctx.fillRect(0, 0, 256, 192);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(90,55,20,0.08)' : 'rgba(255,235,200,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 192, 6, 2);
  }
  ctx.strokeStyle = '#8c6239'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 250, 186);
  ctx.fillStyle = '#d7ba8c'; ctx.fillRect(0, 18, 256, 22);
  ctx.fillStyle = '#f8f5ef'; ctx.fillRect(36, 68, 184, 72);
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3; ctx.strokeRect(36, 68, 184, 72);
  ctx.fillStyle = '#1e293b'; ctx.font = 'bold 24px sans-serif';
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 104);
  ctx.fillStyle = '#451a03'; ctx.font = 'bold 18px sans-serif';
  ctx.direction = 'ltr'; ctx.fillText('▲▲', 226, 168);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWasherPanelTex(isDryer = false) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#eef2f6'; ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#cbd5e1'; ctx.fillRect(0, 58, 256, 6);
  ctx.fillStyle = '#e2e8f0'; ctx.fillRect(10, 8, 66, 44);
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.strokeRect(10, 8, 66, 44);
  ctx.fillStyle = '#94a3b8'; ctx.fillRect(26, 26, 34, 6);
  ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(128, 30, 18, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(126, 15, 4, 12);
  ctx.fillStyle = '#090d16'; ctx.fillRect(164, 12, 78, 36);
  ctx.fillStyle = isDryer ? '#fb923c' : '#38bdf8';
  ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(isDryer ? 'DRY 45' : '40° 0:55', 203, 30);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWickerTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#c59b6d'; ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 12) {
    ctx.fillStyle = y % 24 === 0 ? '#b38654' : '#d6b084';
    ctx.fillRect(0, y, 128, 9);
    ctx.fillStyle = '#7c5832'; ctx.fillRect(0, y + 9, 128, 3);
  }
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = 'rgba(92,58,33,0.32)'; ctx.fillRect(x, 0, 3, 128);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPegboardTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#242b35'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0b0f16';
  for (let y = 10; y < 124; y += 14) {
    for (let x = 10; x < 252; x += 14) {
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 252, 124);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPosterTex(variant) {
  const cv = document.createElement('canvas');
  cv.width = 180; cv.height = 240;
  const ctx = cv.getContext('2d');
  if (variant === 0) {
    const g = ctx.createLinearGradient(0, 0, 0, 240);
    g.addColorStop(0, '#0f172a'); g.addColorStop(0.6, '#1e3a8a'); g.addColorStop(1, '#312e81');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 180, 240);
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(90, 96, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.moveTo(0, 200); ctx.lineTo(64, 128); ctx.lineTo(116, 170); ctx.lineTo(180, 118); ctx.lineTo(180, 240); ctx.lineTo(0, 240); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('BASEMENT CLUB', 90, 224);
  } else {
    ctx.fillStyle = '#14532d'; ctx.fillRect(0, 0, 180, 240);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5; ctx.strokeRect(10, 10, 160, 220);
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(90, 98, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(90, 98, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('8', 90, 100);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText('POOL & DARTS', 90, 188);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDetergentLabelTex(bg, title) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(14, 28, 100, 72);
  ctx.fillStyle = '#0f172a'; ctx.font = 'bold 20px sans-serif';
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==========================================
// 1. אופניים מפורטים
// ==========================================

function buildDetailedBike(x, y, z, matteBlack, chrome, goldMat) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  state.scene.add(grp);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0e7490, metalness: 0.55, roughness: 0.28 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.9 });

  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.44), matteBlack);
  standBase.position.set(0, 0.012, -0.58); grp.add(standBase);
  for (const sx of [-0.075, 0.075]) {
    const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), matteBlack);
    upright.position.set(sx, 0.22, -0.58); grp.add(upright);
  }

  for (const wz of [-0.58, 0.58]) {
    const wheel = new THREE.Group(); wheel.position.set(0, 0.36, wz); grp.add(wheel);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 10, 24), tireMat);
    tire.rotation.y = Math.PI / 2; tire.castShadow = true; wheel.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.013, 6, 24), rimMat);
    rim.rotation.y = Math.PI / 2; wheel.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.085, 10), chrome);
    hub.rotation.z = Math.PI / 2; wheel.add(hub);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.005, 14), chrome);
    rotor.rotation.z = Math.PI / 2; rotor.position.x = -0.035; wheel.add(rotor);
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.56, 0.003), chrome);
      spoke.rotation.x = (s * Math.PI) / 6; wheel.add(spoke);
    }
  }

  const bb = [0, 0.33, -0.08], seatCl = [0, 0.77, -0.22], headBot = [0, 0.67, 0.42], headTop = [0, 0.85, 0.36];
  addStrut(grp, bb, seatCl, 0.020, 0.020, frameMat);
  addStrut(grp, bb, headBot, 0.024, 0.022, frameMat);
  addStrut(grp, seatCl, [0, 0.81, 0.37], 0.019, 0.019, frameMat);
  addStrut(grp, headBot, headTop, 0.023, 0.023, frameMat);

  for (const sx of [-1, 1]) {
    addStrut(grp, [sx * 0.028, 0.33, -0.08], [sx * 0.044, 0.36, -0.58], 0.012, 0.010, frameMat);
    addStrut(grp, [sx * 0.022, 0.76, -0.22], [sx * 0.044, 0.36, -0.58], 0.011, 0.009, frameMat);
    addStrut(grp, [sx * 0.038, 0.67, 0.42], [sx * 0.046, 0.36, 0.58], 0.015, 0.013, matteBlack);
  }
  const forkCrown = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.025, 0.04), matteBlack);
  forkCrown.position.set(0, 0.67, 0.42); grp.add(forkCrown);

  addStrut(grp, seatCl, [0, 0.93, -0.27], 0.014, 0.014, matteBlack);
  makeRoundedBox(0.13, 0.045, 0.14, 0.02, gripMat, 0, 0.95, -0.32, { parent: grp });
  makeRoundedBox(0.065, 0.038, 0.16, 0.018, gripMat, 0, 0.95, -0.21, { parent: grp });

  addStrut(grp, headTop, [0, 0.95, 0.38], 0.015, 0.015, matteBlack);
  makeTube([
    [-0.29, 0.95, 0.33], [-0.14, 0.96, 0.38], [0, 0.96, 0.39], [0.14, 0.96, 0.38], [0.29, 0.95, 0.33]
  ], 0.013, matteBlack, { parent: grp, tubularSegments: 12, radialSegments: 7 });
  for (const sx of [-0.26, 0.26]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.11, 8), gripMat);
    grip.rotation.z = Math.PI / 2; grip.rotation.y = sx < 0 ? 0.3 : -0.3;
    grip.position.set(sx, 0.952, 0.34); grp.add(grip);
  }
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.045, 10), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
  headlight.rotation.x = Math.PI / 2; headlight.position.set(0, 0.95, 0.42); grp.add(headlight);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), goldMat);
  bell.position.set(0.14, 0.985, 0.38); grp.add(bell);

  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.008, 16), matteBlack);
  chainring.rotation.z = Math.PI / 2; chainring.position.set(0.045, 0.33, -0.08); grp.add(chainring);
  addStrut(grp, [0.055, 0.33, -0.08], [0.055, 0.45, 0.02], 0.009, 0.008, chrome);
  addStrut(grp, [-0.055, 0.33, -0.08], [-0.055, 0.21, -0.18], 0.009, 0.008, chrome);
  makeRoundedBox(0.085, 0.018, 0.068, 0.006, gripMat, 0.10, 0.45, 0.02, { parent: grp });
  makeRoundedBox(0.085, 0.018, 0.068, 0.006, gripMat, -0.10, 0.21, -0.18, { parent: grp });
  addStrut(grp, [0.045, 0.41, -0.08], [0.045, 0.39, -0.58], 0.004, 0.004, matteBlack);
  addStrut(grp, [0.045, 0.25, -0.08], [0.045, 0.33, -0.58], 0.004, 0.004, matteBlack);

  const btl = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }));
  btl.position.set(0, 0.56, 0.14); btl.rotation.x = 0.78; grp.add(btl);

  addCollider(x, y + 0.52, z, 0.58, 1.05, 1.85);
  registerInteractable(grp, '🚲 צלצל בפעמון האופניים', () => {
    playSimpleTone(1980, 1980, 0.28, 0.08, 'sine', 0);
    playSimpleTone(2320, 2320, 0.32, 0.07, 'sine', 0.14);
    showToast('🚲 דינג-דינג! האופניים משומנים ומוכנים לשטח');
  }, 4.2);
}

// ==========================================
// 2. מיני-מקרר משקאות חלול עם דלת נפתחת ופחיות לשתייה
// ==========================================

function buildMiniFridge(x, y, z, rotY, matteBlack, chrome, glass) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z); grp.rotation.y = rotY;
  state.scene.add(grp);

  const extMat = new THREE.MeshStandardMaterial({ color: 0x181c24, metalness: 0.45, roughness: 0.38 });
  const intMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
  const w = 0.58, h = 0.88, d = 0.54, t = 0.038, by = 0.06;

  const addPart = (pw, ph, pd, px, py, pz, mat = extMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; grp.add(m);
    return m;
  };

  addPart(w - 0.04, 0.06, d - 0.04, 0, 0.03, -0.01, matteBlack);
  addPart(w, h - by, t, 0, by + (h - by) / 2, -d / 2 + t / 2);
  addPart(w, t, d, 0, by + t / 2, 0);
  addPart(w, t, d, 0, h - t / 2, 0);
  addPart(t, h - by, d, -w / 2 + t / 2, by + (h - by) / 2, 0);
  addPart(t, h - by, d, w / 2 - t / 2, by + (h - by) / 2, 0);

  const innerBack = new THREE.Mesh(new THREE.PlaneGeometry(w - t * 2, h - by - t * 2), intMat);
  innerBack.position.set(0, by + (h - by) / 2, -d / 2 + t + 0.004); grp.add(innerBack);

  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.016, 0.04), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
  ledStrip.position.set(0, h - t - 0.01, 0.10); grp.add(ledStrip);
  const tempDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.045), new THREE.MeshBasicMaterial({ map: createMiniFridgeTempTex() }));
  tempDisp.position.set(0, h - 0.02, d / 2 + 0.004); grp.add(tempDisp);

  [0.34, 0.58].forEach(sy => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w - t * 2 - 0.01, 0.014, d - 0.10), glass);
    shelf.position.set(0, sy, -0.01); shelf.userData.blocksRaycast = true; grp.add(shelf);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w - t * 2 - 0.01, 0.018, 0.018), chrome);
    trim.position.set(0, sy, d / 2 - 0.06); grp.add(trim);
  });

  const canColors = [0xdc2626, 0x16a34a, 0x0284c7, 0xf59e0b];
  for (let c = 0; c < 4; c++) {
    const cx = -0.165 + c * 0.11;
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 12), new THREE.MeshStandardMaterial({ color: canColors[c], metalness: 0.4, roughness: 0.28 }));
    c1.position.set(cx, 0.16, -0.06); grp.add(c1);
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.007, 12), chrome);
    t1.position.set(cx, 0.222, -0.06); grp.add(t1);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 12), new THREE.MeshStandardMaterial({ color: canColors[(c + 2) % 4], metalness: 0.4, roughness: 0.28 }));
    c2.position.set(cx, 0.41, -0.08); grp.add(c2);
    const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.007, 12), chrome);
    t2.position.set(cx, 0.472, -0.08); grp.add(t2);
  }
  const btlMat = new THREE.MeshStandardMaterial({ color: 0x15803d, transparent: true, opacity: 0.85, roughness: 0.12 });
  [-0.12, 0.12].forEach(bx => {
    makeLathe([[0, 0], [0.03, 0], [0.03, 0.11], [0.013, 0.16], [0.013, 0.20]], btlMat, bx, 0.59, -0.06, { parent: grp, segments: 12 });
  });

  const makeColdDrinkCan = (colHex) => {
    const cg = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.125, 14), new THREE.MeshStandardMaterial({ color: colHex, metalness: 0.42, roughness: 0.26 }));
    b.position.y = 0.062; cg.add(b);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.008, 14), chrome);
    tp.position.y = 0.126; cg.add(tp);
    return cg;
  };
  const drink1 = makeColdDrinkCan(0x22c55e);
  drink1.position.set(x - 0.08, y + 0.35, z - 0.11); state.scene.add(drink1);
  registerPickable(drink1, 'פחית ג׳ינג׳ר-אייל', {
    radius: 0.06, useLabel: '🥤 שתה ג׳ינג׳ר-אייל קר',
    onUse: () => { consumeHeldItem(); playSimpleTone(640, 920, 0.14, 0.07); showToast('🥤 פסססט! ג׳ינג׳ר-אייל קפוא ומרענן'); }
  });

  const drink2 = makeColdDrinkCan(0x0ea5e9);
  drink2.position.set(x - 0.08, y + 0.35, z + 0.11); state.scene.add(drink2);
  registerPickable(drink2, 'משקה אנרגיה קפוא', {
    radius: 0.06, useLabel: '⚡ שתה משקה אנרגיה',
    onUse: () => { consumeHeldItem(); state.player.speedBoost = 15; playSimpleTone(520, 1040, 0.18, 0.08); showToast('⚡ משקה אנרגיה קר! בוסט מהירות קצר'); }
  });

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-w / 2 + 0.015, by + (h - by) / 2, d / 2 + 0.012);
  grp.add(doorPivot);

  const dw = w - 0.03, dh = h - by - 0.02, ft = 0.042;
  const addFrameBar = (bw, bh, bx, byOff) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.032), matteBlack);
    m.position.set(dw / 2 + bx, byOff, 0); m.castShadow = true; doorPivot.add(m);
    return m;
  };
  const fTop = addFrameBar(dw, ft, 0, dh / 2 - ft / 2);
  const fBot = addFrameBar(dw, ft, 0, -dh / 2 + ft / 2);
  const fLeft = addFrameBar(ft, dh, -dw / 2 + ft / 2, 0);
  const fRight = addFrameBar(ft, dh, dw / 2 - ft / 2, 0);

  const doorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(dw - ft * 2, dh - ft * 2),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22, roughness: 0.08, metalness: 0.15, side: THREE.DoubleSide })
  );
  doorGlass.position.set(dw / 2, 0, 0); doorGlass.userData.blocksRaycast = true; doorPivot.add(doorGlass);

  makeTube([
    [dw - 0.02, 0.22, 0.016], [dw - 0.02, 0.20, 0.056], [dw - 0.02, -0.20, 0.056], [dw - 0.02, -0.22, 0.016]
  ], 0.009, chrome, { parent: doorPivot, tubularSegments: 10, radialSegments: 6 });

  let open = false, ang = 0;
  const toggleDoor = () => { open = !open; playSimpleTone(open ? 320 : 240, open ? 440 : 180, 0.09, 0.05); };
  [fTop, fBot, fLeft, fRight, doorGlass].forEach(part => {
    registerInteractable(part, () => (open ? '🧊 סגור מיני-מקרר' : '🧊 פתח מיני-מקרר'), toggleDoor, 4.2);
  });
  addUpdater((dt) => {
    ang += ((open ? -Math.PI * 0.56 : 0) - ang) * Math.min(1, dt * 7.5);
    doorPivot.rotation.y = ang;
  });

  addCollider(x, y + h / 2, z, d, h, w);
}

// ==========================================
// בניית כל אזורי המרתף (ספה, אופניים, מקרר, כביסה, סדנה+כספת, מחסן, שק אגרוף, חשמל)
// ==========================================

export function buildBasementProps() {
  const { oak, darkWood, concrete, metal, matteBlack, chrome, glass } = getMats();
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 });
  const velvetRed = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.95 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x8c4a27, roughness: 0.52 });

  // פרטי תקרה ופוסטרים
  const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 13.4, 12), chrome);
  duct.rotation.z = Math.PI / 2; duct.position.set(0, -0.38, -4.6); state.scene.add(duct);
  for (const bz of [-2.2, 2.4]) makeBox(13.6, 0.16, 0.22, concrete, 0, -0.26, bz, false, false);

  const posterLoader = new THREE.TextureLoader();

  makeBox(0.035, 0.96, 0.72, matteBlack, -6.86, -1.75, 0.0, false, true);
  const p1Fallback = createPosterTex(0);
  const p1Mat = new THREE.MeshStandardMaterial({ map: p1Fallback, roughness: 0.65 });
  posterLoader.load('./assets/art/poster_1.jpg', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    p1Mat.map = tex;
    p1Mat.needsUpdate = true;
    p1Fallback.dispose();
  });
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.88), p1Mat);
  p1.position.set(-6.835, -1.75, 0.0); p1.rotation.y = Math.PI / 2; state.scene.add(p1);

  makeBox(0.72, 0.96, 0.035, matteBlack, 5.45, -1.75, 5.86, false, true);
  const p2Fallback = createPosterTex(1);
  const p2Mat = new THREE.MeshStandardMaterial({ map: p2Fallback, roughness: 0.65 });
  posterLoader.load('./assets/art/poster_2.jpg', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    p2Mat.map = tex;
    p2Mat.needsUpdate = true;
    p2Fallback.dispose();
  });
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.88), p2Mat);
  p2.position.set(5.45, -1.75, 5.835); p2.rotation.y = Math.PI; state.scene.add(p2);

  // ספת עור קוגניאק על שטיח
  const lRug = makeBox(2.4, 0.015, 1.7, new THREE.MeshStandardMaterial({ color: 0x3b2f2a, roughness: 0.96 }), 5.45, -3.492, 4.95, false, true);
  lRug.castShadow = false;
  const bSofa = new THREE.Group(); bSofa.position.set(5.45, -3.5, 5.38); state.scene.add(bSofa);
  const bSeat = makeRoundedBox(1.86, 0.36, 0.84, 0.06, leatherMat, 0, 0.28, 0, { parent: bSofa });
  makeRoundedBox(1.86, 0.50, 0.20, 0.07, leatherMat, 0, 0.64, 0.34, { parent: bSofa });
  for (const ax of [-0.84, 0.84]) makeRoundedBox(0.18, 0.42, 0.82, 0.05, leatherMat, ax, 0.48, 0, { parent: bSofa });
  for (const [lx, lz] of [[-0.82, -0.32], [0.82, -0.32], [-0.82, 0.32], [0.82, 0.32]]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.14, 8), matteBlack);
    lg.position.set(lx, 0.07, lz); bSofa.add(lg);
  }
  addCollider(5.45, -3.05, 5.38, 1.88, 0.9, 0.86);
  registerInteractable(bSeat, '🛋️ שב בספת העור', () => {
    sitPlayer({ seatPos: new THREE.Vector3(5.45, -2.36, 5.24), yaw: 0, pitch: 0.04, toast: '🛋️ אחלה זולה במרתף מול הביליארד' });
  }, 4.5);

  // מיני-מקרר משקאות + אופניים + תרמיל טיולים
  buildMiniFridge(6.52, -3.5, 2.52, -Math.PI / 2, matteBlack, chrome, glass);
  buildDetailedBike(-6.34, -3.5, -0.1, matteBlack, chrome, goldMat);

  const packMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
  makeRoundedBox(0.32, 0.64, 0.42, 0.06, packMat, -6.42, -3.18, 1.85, { col: true });
  makeRoundedBox(0.28, 0.14, 0.38, 0.04, matteBlack, -6.42, -2.84, 1.85);
  const campMat = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.54, 14), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.85 }));
  campMat.rotation.x = Math.PI / 2; campMat.position.set(-6.44, -2.72, 1.85); state.scene.add(campMat);

  // ארון חשמל ראשי
  const breaker = makeRoundedBox(0.60, 0.82, 0.14, 0.015, metal, -1.8, -1.95, -5.85);
  const brLed = makeBox(0.12, 0.12, 0.04, new THREE.MeshBasicMaterial({ color: 0x22c55e }), -1.8, -1.72, -5.77);
  for (let i = 0; i < 4; i++) makeBox(0.06, 0.09, 0.03, matteBlack, -1.98 + i * 0.12, -2.02, -5.77, false, false);
  registerInteractable(breaker, () => (state.powerOn ? '⚡ הורד פקק חשמל ראשי' : '⚡ הרם פקק חשמל ראשי'), () => {
    state.powerOn = !state.powerOn;
    brLed.material.color.setHex(state.powerOn ? 0x22c55e : 0xef4444);
    Object.keys(state.lights.rooms).forEach(k => toggleRoomLight(k, state.lights.rooms[k].on));
    playSimpleTone(state.powerOn ? 320 : 180, state.powerOn ? 580 : 90, 0.18, 0.1, 'square');
    showToast(state.powerOn ? '⚡ החשמל חזר בכל הבית!' : '🔌 הפקק קפץ! הבית והמעלית כבו.');
  });

  // פינת כביסה
  const washGrp = new THREE.Group(); washGrp.position.set(0.75, -3.5, -5.42); state.scene.add(washGrp);
  const wmBody = makeRoundedBox(0.70, 0.88, 0.64, 0.02, ceramic, 0, 0.44, 0, { parent: washGrp });
  addCollider(0.75, -3.06, -5.42, 0.70, 0.88, 0.64);
  const wmPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.16), new THREE.MeshBasicMaterial({ map: createWasherPanelTex(false) }));
  wmPanel.position.set(0, 0.77, 0.324); washGrp.add(wmPanel);
  const wmGasket = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 10, 22), matteBlack);
  wmGasket.position.set(0, 0.38, 0.318); washGrp.add(wmGasket);
  const wmRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 10, 22), chrome);
  wmRing.position.set(0, 0.38, 0.33); washGrp.add(wmRing);
  const wmDrum = new THREE.Group(); wmDrum.position.set(0, 0.38, 0.305); washGrp.add(wmDrum);
  wmDrum.add(new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 })));
  [0xef4444, 0x38bdf8, 0xfacc15, 0xf8fafc, 0x22c55e].forEach((col, i) => {
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }));
    const a = (i * Math.PI * 2) / 5; cloth.position.set(Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.01); wmDrum.add(cloth);
  });
  const wmGlass = new THREE.Mesh(new THREE.CircleGeometry(0.20, 18), glass);
  wmGlass.position.set(0, 0.38, 0.34); washGrp.add(wmGlass);
  const wmLed = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), new THREE.MeshBasicMaterial({ color: 0x475569 }));
  wmLed.position.set(0.27, 0.77, 0.328); washGrp.add(wmLed);

  const dryGrp = new THREE.Group(); dryGrp.position.set(1.52, -3.5, -5.42); state.scene.add(dryGrp);
  const drBody = makeRoundedBox(0.70, 0.88, 0.64, 0.02, ceramic, 0, 0.44, 0, { parent: dryGrp });
  addCollider(1.52, -3.06, -5.42, 0.70, 0.88, 0.64);
  const drPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.16), new THREE.MeshBasicMaterial({ map: createWasherPanelTex(true) }));
  drPanel.position.set(0, 0.77, 0.324); dryGrp.add(drPanel);
  const drRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.026, 10, 22), matteBlack);
  drRing.position.set(0, 0.38, 0.33); dryGrp.add(drRing);
  const drDrum = new THREE.Group(); drDrum.position.set(0, 0.38, 0.308); dryGrp.add(drDrum);
  drDrum.add(new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })));
  [0xe6dfd4, 0x6b7b59, 0xd4a03e].forEach((col, i) => {
    const towel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 }));
    const a = (i * Math.PI * 2) / 3; towel.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.01); drDrum.add(towel);
  });
  const drGlass = new THREE.Mesh(new THREE.CircleGeometry(0.20, 18), new THREE.MeshStandardMaterial({ color: 0x0f172a, transparent: true, opacity: 0.55, roughness: 0.15 }));
  drGlass.position.set(0, 0.38, 0.34); dryGrp.add(drGlass);
  const drLed = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), new THREE.MeshBasicMaterial({ color: 0x475569 }));
  drLed.position.set(0.27, 0.77, 0.328); dryGrp.add(drLed);

  makeRoundedBox(1.56, 0.045, 0.68, 0.015, oak, 1.135, -2.595, -5.42);
  [linenMat, oliveMat, ceramic].forEach((mat, i) => makeRoundedBox(0.36, 0.065, 0.28, 0.02, mat, 1.56, -2.54 + i * 0.068, -5.42));

  makeBox(1.54, 0.04, 0.28, oak, 1.135, -1.86, -5.72);
  for (const bx of [0.55, 1.72]) makeBox(0.03, 0.18, 0.22, matteBlack, bx, -1.96, -5.74, false, false);

  const detGel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.10), new THREE.MeshStandardMaterial({ map: createDetergentLabelTex('#0284c7', 'ג׳ל כביסה'), roughness: 0.35 }));
  detGel.position.set(0.76, -1.72, -5.70); state.scene.add(detGel);
  makeBox(0.05, 0.04, 0.05, ceramic, 0.76, -1.58, -5.70, false, false);
  const softener = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.09), new THREE.MeshStandardMaterial({ map: createDetergentLabelTex('#ec4899', 'מרכך'), roughness: 0.35 }));
  softener.position.set(1.02, -1.73, -5.70); state.scene.add(softener);
  makeBox(0.045, 0.04, 0.045, ceramic, 1.02, -1.60, -5.70, false, false);

  const wickerMat = new THREE.MeshStandardMaterial({ map: createWickerTex(), roughness: 0.88, side: THREE.DoubleSide });
  makeLathe([[0, 0], [0.18, 0], [0.24, 0.48], [0.22, 0.48], [0.17, 0.02], [0, 0.02]], wickerMat, 2.28, -3.5, -5.42, { segments: 16 });
  [[0, 0.04, 0x3b82f6], [-0.08, -0.05, 0xef4444], [0.09, -0.04, 0xfef08a]].forEach(([ox, oz, col]) => {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 }));
    mound.scale.set(1.1, 0.65, 1.0); mound.position.set(2.28 + ox, -3.02, -5.42 + oz); state.scene.add(mound);
  });

  let washOn = false, dryOn = false;
  registerInteractable(wmBody, () => (washOn ? '🧺 עצור מכונת כביסה' : '🧺 הפעל מכונת כביסה'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למכונת הכביסה'); return; }
    washOn = !washOn; wmLed.material.color.setHex(washOn ? 0x22c55e : 0x475569);
    playSimpleTone(washOn ? 440 : 280, washOn ? 660 : 180, 0.15, 0.07);
    showToast(washOn ? '🧺 תוכנית 40° הופעלה! הבגדים מתכבסים' : '🧺 מכונת הכביסה נעצרה');
  }, 4.2);

  registerInteractable(drBody, () => (dryOn ? '🌬️ עצור מייבש' : '🌬️ הפעל מייבש כביסה'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למייבש'); return; }
    dryOn = !dryOn; drLed.material.color.setHex(dryOn ? 0xf97316 : 0x475569);
    playSimpleTone(dryOn ? 360 : 240, dryOn ? 520 : 160, 0.15, 0.07);
    showToast(dryOn ? '🌬️ המייבש פועל! בקרוב מגבות חמות ונעימות' : '🌬️ המייבש כובה');
  }, 4.2);

  addUpdater((dt, t) => {
    if (washOn && state.powerOn) { wmDrum.rotation.z -= dt * 9.5; washGrp.position.x = 0.75 + Math.sin(t * 45) * 0.004; }
    else washGrp.position.x = 0.75;
    if (dryOn && state.powerOn) drDrum.rotation.z += dt * 4.2;
  });

  // שולחן עבודה, כלים וכספת
  const wbX = 4.55, wbZ = -5.42;
  makeRoundedBox(2.18, 0.07, 0.84, 0.015, oak, wbX, -2.62, wbZ, { col: true });
  makeBox(2.06, 0.035, 0.72, darkWood, wbX, -3.26, wbZ);
  for (const [lx, lz] of [[-1.0, -0.35], [1.0, -0.35], [-1.0, 0.35], [1.0, 0.35]]) makeBox(0.065, 0.86, 0.065, matteBlack, wbX + lx, -3.07, wbZ + lz);
  const pegMesh = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.84, 0.035), new THREE.MeshStandardMaterial({ map: createPegboardTex(), roughness: 0.7 }));
  pegMesh.position.set(wbX, -1.96, -5.85); state.scene.add(pegMesh);
  makeBox(1.55, 0.06, 0.14, matteBlack, wbX, -1.46, -5.68);
  makeBox(1.44, 0.018, 0.08, new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), wbX, -1.495, -5.68, false, false);

  makeBox(0.03, 0.24, 0.015, chrome, 3.82, -1.95, -5.82, false, false);
  const wrHead = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.012, 6, 12, Math.PI * 1.4), chrome);
  wrHead.position.set(3.82, -1.81, -5.82); state.scene.add(wrHead);
  makeBox(0.025, 0.09, 0.025, new THREE.MeshStandardMaterial({ color: 0xdc2626 }), 4.02, -1.86, -5.82, false, false);
  makeBox(0.008, 0.15, 0.008, chrome, 4.02, -1.98, -5.82, false, false);
  makeBox(0.04, 0.11, 0.022, new THREE.MeshStandardMaterial({ color: 0xd97706 }), 5.28, -1.85, -5.82, false, false);
  makeBox(0.075, 0.34, 0.006, chrome, 5.28, -2.06, -5.82, false, false);

  const hammerGrp = new THREE.Group();
  const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.28, 8), oak);
  hHandle.rotation.z = Math.PI / 2; hHandle.position.set(0, 0.022, 0); hammerGrp.add(hHandle);
  const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.11), metal);
  hHead.position.set(0.12, 0.024, 0); hammerGrp.add(hHead);
  hammerGrp.position.set(3.82, -2.58, -5.28); state.scene.add(hammerGrp);
  registerPickable(hammerGrp, 'פטיש עבודה', {
    radius: 0.08, useLabel: '🔨 דפוק בפטיש',
    onUse: () => { playSimpleTone(220, 90, 0.1, 0.1, 'square'); showToast('🔨 בום! כל בעיה נראית כמו מסמר כשיש פטיש ביד'); }
  });

  const safeX = 4.66, safeZ = -5.42;
  const safeGrp = new THREE.Group(); safeGrp.position.set(safeX, -2.585, safeZ); state.scene.add(safeGrp);
  const safeSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.30 });
  const safeTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.82, roughness: 0.28 });
  const sW = 0.64, sH = 0.52, sD = 0.50, st = 0.045, baseOff = 0.025;
  const addSafePart = (pw, ph, pd, px, py, pz, mat = safeSteel) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; safeGrp.add(m);
  };
  for (const [fx, fz] of [[-0.25, -0.18], [0.25, -0.18], [-0.25, 0.18], [0.25, 0.18]]) addSafePart(0.07, 0.025, 0.07, fx, 0.012, fz, matteBlack);
  addSafePart(sW, sH, st, 0, baseOff + sH / 2, -sD / 2 + st / 2);
  addSafePart(sW, st, sD, 0, baseOff + st / 2, 0);
  addSafePart(sW, st, sD, 0, baseOff + sH - st / 2, 0);
  addSafePart(st, sH, sD, -sW / 2 + st / 2, baseOff + sH / 2, 0);
  addSafePart(st, sH, sD, sW / 2 - st / 2, baseOff + sH / 2, 0);
  addSafePart(sW - st * 2, 0.018, sD - st * 2, 0, baseOff + st + 0.008, -0.01, velvetRed);

  for (const hy of [0.16, 0.40]) {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 10), chrome);
    hinge.position.set(-sW / 2 - 0.005, hy, sD / 2 - 0.01); safeGrp.add(hinge);
  }
  const safeDoorPivot = new THREE.Group(); safeDoorPivot.position.set(-sW / 2 + 0.02, baseOff + sH / 2, sD / 2); safeGrp.add(safeDoorPivot);
  const safeDoor = makeRoundedBox(sW - 0.04, sH - 0.04, 0.045, 0.015, safeSteel, (sW - 0.04) / 2, 0, 0, { parent: safeDoorPivot });
  const doorBezel = new THREE.Mesh(new THREE.BoxGeometry(sW - 0.14, sH - 0.14, 0.012), safeTrim);
  doorBezel.position.set((sW - 0.04) / 2, 0, 0.024); safeDoorPivot.add(doorBezel);

  const wheelGrp = new THREE.Group(); wheelGrp.position.set(sW * 0.34, 0, 0.045); safeDoorPivot.add(wheelGrp);
  wheelGrp.add(new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.012, 8, 18), chrome));
  const wHub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 12), chrome);
  wHub.rotation.x = Math.PI / 2; wheelGrp.add(wHub);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6), chrome);
    sp.rotation.z = (i * Math.PI) / 4; wheelGrp.add(sp);
  }
  const lockPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 16), goldMat);
  lockPlate.rotation.x = Math.PI / 2; lockPlate.position.set(sW * 0.72, 0, 0.032); safeDoorPivot.add(lockPlate);
  const keyhole = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.032, 0.024), matteBlack);
  keyhole.position.set(sW * 0.72, -0.004, 0.034); safeDoorPivot.add(keyhole);

  const crownGrp = new THREE.Group();
  const cBand = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.06, 16, 1, true), goldMat);
  cBand.position.y = 0.03; crownGrp.add(cBand);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 5), goldMat);
    spike.position.set(Math.cos(a) * 0.088, 0.085, Math.sin(a) * 0.088); crownGrp.add(spike);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x38bdf8 : 0xf43f5e, emissive: i % 2 ? 0x0284c7 : 0xbe123c, emissiveIntensity: 0.6 }));
    gem.position.set(Math.cos(a) * 0.098, 0.035, Math.sin(a) * 0.098); crownGrp.add(gem);
  }
  crownGrp.position.set(safeX, -2.50, safeZ - 0.01); state.scene.add(crownGrp);
  registerPickable(crownGrp, '👑 כתר המלך הסודי', {
    radius: 0.1, useLabel: '👑 הנף את הכתר',
    onUse: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playSimpleTone(f, f, 0.25, 0.08, 'triangle', i * 0.08));
      showToast('👑 כולם להשתחוות! מלך הבית נכנס לחדר!');
    }
  });

  let safeUnlocked = false, safeAng = 0, safeWheelRot = 0, safeQuipIdx = 0;
  const safeLockedQuips = ['🔒 הכספת נעולה הרמטית! יש כאן מנעול מוזהב...', '🔒 בלי המפתח הנכון הגלגל לא מסתובב', '🔒 המנעול הזהוב נראה יוקרתי מדי למפתחות הרגילים'];
  registerInteractable(
    safeDoor,
    () => {
      if (safeUnlocked) return '🔓 כספת פתוחה';
      const hasGoldKey = state.heldItem?.name === 'מפתח זהב' || state.heldItem?.tag === 'gold_key';
      return hasGoldKey ? '🔑 פתח כספת עם מפתח הזהב!' : '🔒 כספת נעולה';
    },
    () => {
      if (safeUnlocked) return;
      const hasGoldKey = state.heldItem?.name === 'מפתח זהב' || state.heldItem?.tag === 'gold_key';
      if (hasGoldKey) {
        safeUnlocked = true;
        [440, 554.37, 659.25, 880].forEach((f, i) => playSimpleTone(f, f, 0.22, 0.09, 'triangle', i * 0.08));
        showToast('🔓 קליק! מפתח הזהב פתח את הכספת — מצאת את כתר המלך! 👑');
      } else {
        playSimpleTone(160, 120, 0.12, 0.08, 'sawtooth');
        showToast(safeLockedQuips[safeQuipIdx % safeLockedQuips.length]); safeQuipIdx++;
      }
    },
    4.2
  );
  addUpdater((dt) => {
    safeWheelRot += ((safeUnlocked ? Math.PI * 1.5 : 0) - safeWheelRot) * Math.min(1, dt * 6);
    wheelGrp.rotation.z = safeWheelRot;
    safeAng += ((safeUnlocked ? -Math.PI * 0.62 : 0) - safeAng) * Math.min(1, dt * 5);
    safeDoorPivot.rotation.y = safeAng;
  });

  // מדף מחסן ברור ליד המדרגות
  const rackX = -6.42, rackZ = 4.15;
  addCollider(rackX, -2.5, rackZ, 0.64, 2.0, 1.85);
  for (const [rx, rz] of [[-0.27, -0.86], [0.27, -0.86], [-0.27, 0.86], [0.27, 0.86]]) makeBox(0.045, 2.02, 0.045, metal, rackX + rx, -2.49, rackZ + rz);
  [-3.30, -2.62, -1.94, -1.50].forEach(sy => makeBox(0.58, 0.035, 1.78, oak, rackX, sy, rackZ));

  const addLabeledBox = (label, w, h, d, yBase, zPos, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: createCardboardBoxTex(label), roughness: 0.88 }));
    m.position.set(rackX + 0.02, yBase + h / 2 + 0.018, zPos); m.rotation.y = rotY; m.castShadow = true; m.receiveShadow = true; state.scene.add(m);
  };
  addLabeledBox('ציוד טיולים', 0.44, 0.36, 0.56, -3.30, rackZ - 0.44, 0.04);
  addLabeledBox('קישוטי חג', 0.44, 0.34, 0.54, -3.30, rackZ + 0.36, -0.05);
  addLabeledBox('ספרים ישנים', 0.42, 0.32, 0.50, -2.62, rackZ - 0.42, -0.03);
  const tbRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.35, roughness: 0.4 });
  makeRoundedBox(0.28, 0.22, 0.48, 0.02, tbRed, rackX + 0.04, -2.49, rackZ + 0.34);
  makeBox(0.03, 0.06, 0.16, matteBlack, rackX + 0.04, -2.36, rackZ + 0.34, false, false);
  addLabeledBox('שביר!', 0.38, 0.28, 0.44, -1.94, rackZ + 0.38, 0.06);
  [[rackZ - 0.28, 0x38bdf8], [rackZ - 0.58, 0xfef08a]].forEach(([pz, col]) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 14), chrome);
    can.position.set(rackX + 0.03, -1.79, pz); can.castShadow = true; state.scene.add(can);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.10, 14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
    band.position.set(rackX + 0.03, -1.79, pz); state.scene.add(band);
  });

  // שק אגרוף תלוי
  const bagPivot = new THREE.Group(); bagPivot.position.set(-0.6, -0.24, 4.15); state.scene.add(bagPivot);
  const ceilMount = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.04, 12), matteBlack);
  ceilMount.position.y = -0.02; bagPivot.add(ceilMount);
  const bagChain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.78, 8), chrome);
  bagChain.position.y = -0.42; bagPivot.add(bagChain);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.012), matteBlack);
    strap.position.set(Math.cos(a) * 0.11, -0.96, Math.sin(a) * 0.11);
    strap.rotation.z = Math.cos(a) * 0.45; strap.rotation.x = -Math.sin(a) * 0.45; bagPivot.add(strap);
  }
  const bagMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.90, 10, 18), new THREE.MeshStandardMaterial({ color: 0x8b1d1d, roughness: 0.48 }));
  bagMesh.position.y = -1.66; bagMesh.castShadow = true; bagPivot.add(bagMesh);
  for (const sy of [-1.22, -1.52, -2.06]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.224, 0.224, 0.08, 18), matteBlack);
    band.position.y = sy; bagPivot.add(band);
  }

  let bagAngX = 0, bagAngZ = 0, bagVelX = 0, bagVelZ = 0, punchIdx = 0;
  const punchQuips = ['🥊 בום! אגרוף נקי למרכז השק', '🥊 איזו חבטה! השק מתנדנד חזק', '🥊 שמאל-ימין! פורקים אנרגיה במרתף', '🥊 וואו, מכה של אלופים!'];
  registerInteractable(bagMesh, '🥊 חבוט בשק האגרוף', () => {
    const p = state.player.pos, dx = -0.6 - p.x, dz = 4.15 - p.z, len = Math.hypot(dx, dz) || 1;
    bagVelZ += (dx / len) * 5.4; bagVelX -= (dz / len) * 5.4;
    playSimpleTone(115, 42, 0.14, 0.15, 'sine');
    showToast(punchQuips[punchIdx % punchQuips.length]); punchIdx++;
  }, 4.2);
  addUpdater((dt) => {
    const k = 18.0, damp = 2.6;
    bagVelX += (-k * bagAngX - damp * bagVelX) * dt; bagVelZ += (-k * bagAngZ - damp * bagVelZ) * dt;
    bagAngX += bagVelX * dt; bagAngZ += bagVelZ * dt;
    bagPivot.rotation.x = bagAngX; bagPivot.rotation.z = bagAngZ;
  });
}
