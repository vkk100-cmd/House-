import {
  THREE, state, addCollider, registerInteractable,
  addUpdater, showToast
} from '../engine.js';
import {
  makeBox, makeRoundedBox, makeLathe, makeTube
} from './base.js';

// ==========================================
// סאונד Web Audio משותף למרתף, לחצר ולמיני-גיימס
// ==========================================

let syAudioCtx = null;
export function getSyAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!syAudioCtx) syAudioCtx = new AC();
    if (syAudioCtx.state === 'suspended') syAudioCtx.resume();
    return syAudioCtx;
  } catch (_) {
    return null;
  }
}

export function playSimpleTone(f1, f2, dur, vol = 0.08, type = 'triangle', delay = 0) {
  const ctx = getSyAudio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.03);
  } catch (_) {}
}

// ==========================================
// טקסטורות לארקייד ולקליעה למטרה
// ==========================================

function createArcadeMarqueeTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 80;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 80);
  g.addColorStop(0, '#312e81'); g.addColorStop(0.5, '#7e22ce'); g.addColorStop(1, '#be185d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 80);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 248, 72);
  ctx.fillStyle = '#fef08a'; ctx.shadowColor = '#f97316'; ctx.shadowBlur = 10;
  ctx.font = 'bold 23px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ GALAXY BLASTER ★', 128, 41);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoinDoorTex() {
  const cv = document.createElement('canvas');
  cv.width = 160; cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, 160, 160);
  ctx.strokeStyle = '#52525b'; ctx.lineWidth = 5; ctx.strokeRect(6, 6, 148, 148);
  [36, 92].forEach(x => {
    ctx.fillStyle = '#dc2626'; ctx.fillRect(x, 26, 32, 42);
    ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 2; ctx.strokeRect(x, 26, 32, 42);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    ctx.fillText('TOKEN', x + 16, 46);
    ctx.fillStyle = '#09090b'; ctx.fillRect(x + 13, 52, 6, 12);
    ctx.fillStyle = '#09090b'; ctx.fillRect(x + 4, 96, 24, 28);
    ctx.strokeStyle = '#3f3f46'; ctx.strokeRect(x + 4, 96, 24, 28);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const DART_NUMS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

function createDartboardTex() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const ctx = cv.getContext('2d');
  const cx = 256, cy = 256, R = 256;

  ctx.fillStyle = '#0b0f17'; ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, R - 3, 0, Math.PI * 2); ctx.stroke();

  const rDoubleOut = R * 0.80, rDoubleIn = R * 0.72;
  const rTripleOut = R * 0.49, rTripleIn = R * 0.41;
  const rOuterBull = R * 0.13, rBull = R * 0.065;

  for (let i = 0; i < 20; i++) {
    const centerAng = -Math.PI / 2 + i * (Math.PI / 10);
    const a1 = centerAng - Math.PI / 20, a2 = centerAng + Math.PI / 20;

    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, rDoubleOut, a1, a2); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#111827' : '#f5efe2'; ctx.fill();

    ctx.beginPath(); ctx.arc(cx, cy, rDoubleOut, a1, a2); ctx.arc(cx, cy, rDoubleIn, a2, a1, true); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#16a34a'; ctx.fill();

    ctx.beginPath(); ctx.arc(cx, cy, rTripleOut, a1, a2); ctx.arc(cx, cy, rTripleIn, a2, a1, true); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#16a34a'; ctx.fill();

    ctx.strokeStyle = 'rgba(203,213,225,0.65)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a1) * rOuterBull, cy + Math.sin(a1) * rOuterBull);
    ctx.lineTo(cx + Math.cos(a1) * rDoubleOut, cy + Math.sin(a1) * rDoubleOut); ctx.stroke();

    const nr = R * 0.90;
    ctx.fillStyle = i === 0 ? '#facc15' : '#f8fafc';
    ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(DART_NUMS[i]), cx + Math.cos(centerAng) * nr, cy + Math.sin(centerAng) * nr);
  }

  ctx.strokeStyle = 'rgba(226,232,240,0.7)'; ctx.lineWidth = 1.8;
  [rDoubleOut, rDoubleIn, rTripleOut, rTripleIn].forEach(rad => {
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
  });

  ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(cx, cy, rOuterBull, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(cx, cy, rBull, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==========================================
// 1. מכונת ארקייד רטרו (דורשת אסימון)
// ==========================================

export function buildArcadeCabinet(x, y, z, rotY, matteBlack, chrome) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  state.scene.add(grp);

  const cabW = 0.68;
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x17153b, roughness: 0.42 });
  const trimNeon = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const profile = new THREE.Shape();
  profile.moveTo(-0.34, 0.0);
  profile.lineTo(0.24, 0.0);
  profile.lineTo(0.24, 0.80);
  profile.lineTo(0.38, 0.88);
  profile.lineTo(0.38, 0.96);
  profile.lineTo(0.20, 1.00);
  profile.lineTo(0.08, 1.48);
  profile.lineTo(0.32, 1.54);
  profile.lineTo(0.34, 1.74);
  profile.lineTo(0.18, 1.78);
  profile.lineTo(-0.34, 1.72);
  profile.closePath();

  const sideGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.038, bevelEnabled: false });
  sideGeo.rotateY(-Math.PI / 2);

  for (const sx of [-cabW / 2 + 0.038, cabW / 2]) {
    const side = new THREE.Mesh(sideGeo, sideMat);
    side.position.x = sx; side.castShadow = true; side.receiveShadow = true; grp.add(side);
  }

  const trimPts = [[0.24, 0.02], [0.24, 0.80], [0.38, 0.88], [0.38, 0.96], [0.20, 1.00], [0.08, 1.48], [0.32, 1.54], [0.34, 1.74]];
  for (const sx of [-cabW / 2 + 0.018, cabW / 2 - 0.018]) {
    const pts3 = trimPts.map(([pz, py]) => [sx, py, pz + 0.004]);
    makeTube(pts3, 0.008, trimNeon, { parent: grp, tubularSegments: 24, radialSegments: 5, shadow: false });
  }

  const innerW = cabW - 0.076;
  const addPanel = (pw, ph, pd, px, py, pz, mat = matteBlack, rotX = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz); m.rotation.x = rotX; m.castShadow = true; m.receiveShadow = true; grp.add(m);
    return m;
  };

  addPanel(innerW, 1.72, 0.04, 0, 0.86, -0.32, sideMat);
  addPanel(innerW, 0.04, 0.56, 0, 1.74, -0.06, sideMat, 0.11);
  const kickPanel = addPanel(innerW, 0.82, 0.04, 0, 0.41, 0.22, matteBlack);

  const coinDoor = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.34), new THREE.MeshBasicMaterial({ map: createCoinDoorTex() }));
  coinDoor.position.set(0, 0.46, 0.244); grp.add(coinDoor);

  const deck = addPanel(innerW, 0.06, 0.26, 0, 0.94, 0.26, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }), 0.18);
  addPanel(innerW, 0.10, 0.03, 0, 0.90, 0.37, new THREE.MeshStandardMaterial({ color: 0xbe185d, roughness: 0.45 }));

  [[-0.17, 0xef4444], [0.06, 0x38bdf8]].forEach(([jx, col]) => {
    const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 12), matteBlack);
    washer.position.set(jx, 0.975, 0.27); washer.rotation.x = 0.18; grp.add(washer);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.065, 8), chrome);
    shaft.position.set(jx, 1.005, 0.275); shaft.rotation.x = 0.18; grp.add(shaft);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.2 }));
    ball.position.set(jx, 1.04, 0.282); grp.add(ball);
  });
  [0xfacc15, 0x22c55e, 0xef4444, 0x38bdf8, 0xf472b6, 0xf97316].forEach((col, i) => {
    const bx = i < 3 ? (-0.09 + i * 0.042) : (0.14 + (i - 3) * 0.042);
    const bz = i % 2 === 0 ? 0.26 : 0.30;
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.016, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.25 }));
    btn.position.set(bx, 0.976, bz); btn.rotation.x = 0.18; grp.add(btn);
  });

  addPanel(innerW, 0.54, 0.04, 0, 1.24, 0.12, matteBlack, -0.24);
  const arcCv = document.createElement('canvas'); arcCv.width = 256; arcCv.height = 192;
  const arcCtx = arcCv.getContext('2d');
  const arcTex = new THREE.CanvasTexture(arcCv); arcTex.colorSpace = THREE.SRGBColorSpace;
  const arcScr = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.38), new THREE.MeshBasicMaterial({ map: arcTex }));
  arcScr.position.set(0, 1.24, 0.148); arcScr.rotation.x = -0.24; grp.add(arcScr);

  addPanel(innerW, 0.06, 0.24, 0, 1.51, 0.20, matteBlack, 0.22);
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(innerW, 0.19), new THREE.MeshBasicMaterial({ map: createArcadeMarqueeTex() }));
  marquee.position.set(0, 1.64, 0.332); marquee.rotation.x = -0.10; grp.add(marquee);

  addCollider(x, y + 0.88, z, 0.72, 1.76, 0.72);

  const onArcadeInteract = () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למכונת הארקייד'); return; }
    playSimpleTone(220, 160, 0.09, 0.06, 'square');
    showToast('🪙 המכונה דורשת אסימון כדי להתחיל לשחק');
  };
  [deck, kickPanel, arcScr].forEach(p => registerInteractable(p, '🕹️ מכונת ארקייד', onArcadeInteract, 4.2));

  const drawArcadeScreen = (t) => {
    arcCtx.fillStyle = '#030712'; arcCtx.fillRect(0, 0, 256, 192);
    if (!state.powerOn) { arcTex.needsUpdate = true; return; }

    arcCtx.fillStyle = '#64748b';
    for (let i = 0; i < 18; i++) arcCtx.fillRect((i * 37) % 256, (t * 40 + i * 23) % 192, 2, 2);

    const ox = Math.sin(t * 2.2) * 26;
    const rowCols = ['#ec4899', '#38bdf8', '#22c55e'];
    for (let r = 0; r < 3; r++) {
      arcCtx.fillStyle = rowCols[r];
      for (let c = 0; c < 6; c++) {
        const ax = 46 + c * 30 + ox, ay = 36 + r * 24;
        arcCtx.fillRect(ax - 7, ay - 5, 14, 10);
        arcCtx.fillRect(ax - 10, ay, 4, 5); arcCtx.fillRect(ax + 6, ay, 4, 5);
      }
    }
    const sx = 128 + Math.cos(t * 2.6) * 68;
    arcCtx.fillStyle = '#facc15';
    arcCtx.beginPath(); arcCtx.moveTo(sx, 150); arcCtx.lineTo(sx - 12, 166); arcCtx.lineTo(sx + 12, 166); arcCtx.closePath(); arcCtx.fill();
    arcCtx.fillStyle = '#4ade80';
    arcCtx.fillRect(sx - 2, 150 - ((t * 160) % 110), 4, 12);

    arcCtx.fillStyle = '#facc15'; arcCtx.font = 'bold 14px monospace'; arcCtx.textAlign = 'left';
    arcCtx.fillText('HI-SCORE 99900', 12, 18);
    if (Math.floor(t * 2.5) % 2 === 0) {
      arcCtx.fillStyle = '#38bdf8'; arcCtx.font = 'bold 16px monospace'; arcCtx.textAlign = 'center';
      arcCtx.fillText('INSERT TOKEN', 128, 126);
    }
    arcCtx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let py = 0; py < 192; py += 4) arcCtx.fillRect(0, py, 256, 1);
    arcTex.needsUpdate = true;
  };
  drawArcadeScreen(0);

  let arcAccum = 0;
  addUpdater((dt, t) => {
    // חוסך העלאות טקסטורה ל-GPU כשהשחקן מחוץ למרתף
    if (state.player.pos.y > -0.5) return;
    arcAccum += dt;
    if (arcAccum < 0.09) return;
    arcAccum = 0;
    drawArcadeScreen(t);
  });
}

// ==========================================
// 2. מיני-גיים ביליארד מלא (כולל הסתרת מנורה במשחק + אנימציית מקל!)
// ==========================================

export function buildPoolTable(cx, cz, darkWood, oak, matteBlack, chrome) {
  const yBase = -3.5;
  const tableW = 2.36, tableD = 1.32, topY = yBase + 0.84;
  const playW = 2.02, playD = 1.00;
  const halfW = playW / 2, halfD = playD / 2;

  const poolRug = makeBox(3.5, 0.015, 2.5, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.96 }), cx, yBase + 0.008, cz, false, true);
  poolRug.castShadow = false;

  addCollider(cx, yBase + 0.44, cz, tableW, 0.88, tableD);
  for (const [lx, lz] of [[-0.98, -0.48], [0.98, -0.48], [-0.98, 0.48], [0.98, 0.48]]) {
    makeRoundedBox(0.14, 0.72, 0.14, 0.02, darkWood, cx + lx, yBase + 0.36, cz + lz);
  }
  makeBox(tableW - 0.14, 0.22, tableD - 0.14, darkWood, cx, yBase + 0.72, cz);

  const felt = makeBox(playW, 0.03, playD, new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.92 }), cx, topY - 0.015, cz, false, true);

  const railH = 0.075, railW = 0.17;
  makeRoundedBox(tableW, railH, railW, 0.02, darkWood, cx, topY + 0.02, cz - halfD - railW / 2);
  makeRoundedBox(tableW, railH, railW, 0.02, darkWood, cx, topY + 0.02, cz + halfD + railW / 2);
  makeRoundedBox(railW, railH, playD, 0.02, darkWood, cx - halfW - railW / 2, topY + 0.02, cz);
  makeRoundedBox(railW, railH, playD, 0.02, darkWood, cx + halfW + railW / 2, topY + 0.02, cz);

  const pockets = [
    [-halfW + 0.02, -halfD + 0.02], [0, -halfD + 0.01], [halfW - 0.02, -halfD + 0.02],
    [-halfW + 0.02, halfD - 0.02],  [0, halfD - 0.01],  [halfW - 0.02, halfD - 0.02]
  ];
  const pocketMat = new THREE.MeshBasicMaterial({ color: 0x05070a });
  pockets.forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 14), pocketMat);
    p.position.set(cx + px, topY - 0.008, cz + pz); state.scene.add(p);
  });

  const poolLampGrp = new THREE.Group();
  state.scene.add(poolLampGrp);

  const lampBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.035, 0.035), matteBlack);
  lampBar.position.set(cx, yBase + 2.58, cz);
  poolLampGrp.add(lampBar);
  for (const sx of [-0.55, 0.55]) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.68, 0.02), chrome);
    rod.position.set(cx + sx, yBase + 2.92, cz);
    poolLampGrp.add(rod);
  }
  const shadeGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, side: THREE.DoubleSide });
  const bulbEmissive = new THREE.MeshBasicMaterial({ color: 0xfff4cc });
  [-0.56, 0, 0.56].forEach(ox => {
    makeLathe([[0.04, 0.16], [0.16, 0]], shadeGreen, cx + ox, yBase + 2.42, cz, { parent: poolLampGrp, segments: 16, shadow: false });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), bulbEmissive);
    b.position.set(cx + ox, yBase + 2.48, cz);
    poolLampGrp.add(b);
  });

  const restingCue = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.015, 1.28, 10), oak);
  restingCue.rotation.z = Math.PI / 2; restingCue.rotation.y = 0.05;
  restingCue.position.set(cx - 0.30, topY + 0.070, cz + halfD + 0.075);
  state.scene.add(restingCue);

  const ballR = 0.032, ballY = topY + ballR;
  const cuePivot = new THREE.Group(); cuePivot.visible = false; state.scene.add(cuePivot);
  const cueTiltGrp = new THREE.Group(); cueTiltGrp.rotation.z = -0.10; cuePivot.add(cueTiltGrp);
  const cueSlideGrp = new THREE.Group(); cueTiltGrp.add(cueSlideGrp);

  const cueLen = 1.22;
  const cueShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.015, cueLen, 12), oak);
  cueShaft.rotation.z = -Math.PI / 2; cueShaft.position.x = -ballR - 0.022 - cueLen / 2; cueShaft.castShadow = true; cueSlideGrp.add(cueShaft);
  const cueWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0155, 0.38, 12), matteBlack);
  cueWrap.rotation.z = -Math.PI / 2; cueWrap.position.x = -ballR - 0.022 - cueLen + 0.21; cueSlideGrp.add(cueWrap);
  const cueTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.016, 10), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 }));
  cueTip.rotation.z = -Math.PI / 2; cueTip.position.x = -ballR - 0.014; cueSlideGrp.add(cueTip);

  const aimLine = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.008), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, depthWrite: false }));
  aimLine.rotation.x = -Math.PI / 2; aimLine.visible = false; aimLine.userData.ignoreRaycast = true; state.scene.add(aimLine);

  const ghostRing = new THREE.Mesh(new THREE.RingGeometry(ballR * 0.85, ballR * 1.12, 20), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  ghostRing.rotation.x = -Math.PI / 2; ghostRing.visible = false; ghostRing.userData.ignoreRaycast = true; state.scene.add(ghostRing);

  const targetLine = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.008), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.82, depthWrite: false }));
  targetLine.rotation.x = -Math.PI / 2; targetLine.visible = false; targetLine.userData.ignoreRaycast = true; state.scene.add(targetLine);

  const balls = [
    { col: 0xf8fafc, isCue: true,  hx: -0.56, hz: 0 },
    { col: 0xfacc15, isCue: false, hx: 0.36,  hz: 0 },
    { col: 0x2563eb, isCue: false, hx: 0.425, hz: -0.038 },
    { col: 0xdc2626, isCue: false, hx: 0.425, hz: 0.038 },
    { col: 0x7c3aed, isCue: false, hx: 0.49,  hz: -0.076 },
    { col: 0x111827, isCue: false, hx: 0.49,  hz: 0 },
    { col: 0xf97316, isCue: false, hx: 0.49,  hz: 0.076 }
  ].map(def => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(ballR, 14, 12), new THREE.MeshStandardMaterial({ color: def.col, roughness: 0.16, metalness: 0.12 }));
    mesh.castShadow = true; state.scene.add(mesh);
    return { ...def, mesh, x: def.hx, z: def.hz, vx: 0, vz: 0, potted: false };
  });

  const rackBalls = () => {
    balls.forEach(b => {
      b.x = b.hx; b.z = b.hz; b.vx = 0; b.vz = 0; b.potted = false;
      b.mesh.visible = true; b.mesh.position.set(cx + b.x, ballY, cz + b.z);
    });
  };
  rackBalls();

  const ui = document.createElement('div');
  ui.id = 'pool-ui'; ui.className = 'hidden';
  ui.style.cssText = 'position:fixed;inset:0;z-index:56;pointer-events:auto;touch-action:none;display:flex;flex-direction:column;justify-content:space-between;padding:max(12px, env(safe-area-inset-top)) 14px max(18px, env(safe-area-inset-bottom)) 14px;';

  const topRow = document.createElement('div');
  topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;';
  const hudBadge = document.createElement('div');
  hudBadge.style.cssText = 'background:rgba(15,23,42,0.88);border:1.5px solid rgba(34,197,94,0.55);border-radius:14px;padding:8px 13px;font-size:13.5px;font-weight:700;color:#fff;backdrop-filter:blur(6px);';
  const topRight = document.createElement('div');
  topRight.style.cssText = 'display:flex;gap:6px;';
  const btnRack = document.createElement('button'); btnRack.className = 'pill-btn'; btnRack.textContent = '🔄 סדר מחדש';
  const btnExit = document.createElement('button'); btnExit.className = 'pill-btn danger'; btnExit.textContent = '✖ יציאה';
  topRight.appendChild(btnRack); topRight.appendChild(btnExit);
  topRow.appendChild(hudBadge); topRow.appendChild(topRight);

  const botArea = document.createElement('div');
  botArea.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:10px;';

  const pwrWrap = document.createElement('div');
  pwrWrap.style.cssText = 'width:190px;height:14px;background:rgba(15,23,42,0.85);border:1.5px solid rgba(255,255,255,0.45);border-radius:999px;overflow:hidden;opacity:0;transition:opacity 0.15s;';
  const pwrFill = document.createElement('div');
  pwrFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg, #22c55e, #facc15, #ef4444);';
  pwrWrap.appendChild(pwrFill);

  const ctrlRow = document.createElement('div');
  ctrlRow.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;direction:ltr;';

  const aimBtns = document.createElement('div');
  aimBtns.style.cssText = 'display:flex;gap:8px;';
  const makeAimBtn = (txt) => {
    const b = document.createElement('button');
    b.textContent = txt;
    b.style.cssText = 'width:58px;height:58px;border-radius:16px;background:rgba(15,23,42,0.86);color:#fff;border:2px solid rgba(255,255,255,0.35);font-size:22px;font-weight:800;backdrop-filter:blur(6px);touch-action:none;';
    return b;
  };
  const bAimL = makeAimBtn('⬅️');
  const bAimR = makeAimBtn('➡️');
  aimBtns.appendChild(bAimL); aimBtns.appendChild(bAimR);

  const bShoot = document.createElement('button');
  bShoot.textContent = '🎱 משוך והכה';
  bShoot.style.cssText = 'min-width:162px;padding:16px 20px;border-radius:999px;background:linear-gradient(135deg, #16a34a, #059669);color:#fff;border:2.5px solid rgba(255,255,255,0.65);font-size:16px;font-weight:800;box-shadow:0 8px 22px rgba(22,163,74,0.48);touch-action:none;';

  ctrlRow.appendChild(aimBtns); ctrlRow.appendChild(bShoot);
  botArea.appendChild(pwrWrap); botArea.appendChild(ctrlRow);
  ui.appendChild(topRow); ui.appendChild(botArea);
  document.body.appendChild(ui);

  let active = false, phase = 'aim', aimAngle = 0;
  let holdL = false, holdR = false, charging = false, power = 0.25, powerDir = 1;
  let strikeT = 0, strikeStartPull = 0, strikePower = 0, shots = 0;
  let savedHiddenItem = null, dragId = null, lastDragX = 0;

  const updateHud = () => {
    const rem = balls.filter(b => !b.isCue && !b.potted).length;
    hudBadge.textContent = rem === 0
      ? `🏆 ניקית את השולחן ב-${shots} מכות!`
      : `🎱 נותרו ${rem} כדורים  •  מכות: ${shots}`;
  };

  const respawnCueBall = () => {
    const cue = balls[0];
    cue.potted = false; cue.vx = 0; cue.vz = 0;
    let sx = -0.56, sz = 0;
    for (let tries = 0; tries < 6; tries++) {
      const clash = balls.some(b => !b.isCue && !b.potted && Math.hypot(b.x - sx, b.z - sz) < ballR * 2.4);
      if (!clash) break;
      sz = (tries % 2 ? 1 : -1) * (0.09 * Math.ceil((tries + 1) / 2));
    }
    cue.x = sx; cue.z = sz;
    cue.mesh.visible = true; cue.mesh.position.set(cx + cue.x, ballY, cz + cue.z);
  };

  const pointAtNearestBall = () => {
    const cue = balls[0];
    const rem = balls.filter(b => !b.isCue && !b.potted);
    if (rem.length === 0) return;
    let nearest = rem[0], bestD = 99;
    rem.forEach(b => { const d = Math.hypot(b.x - cue.x, b.z - cue.z); if (d < bestD) { bestD = d; nearest = b; } });
    aimAngle = Math.atan2(nearest.z - cue.z, nearest.x - cue.x);
  };

  const openPool = () => {
    active = true; state.inComputer = true;
    if (state.heldItem) { savedHiddenItem = state.heldItem; savedHiddenItem.mesh.visible = false; }
    restingCue.visible = false;
    poolLampGrp.visible = false;
    document.getElementById('joy-zone')?.classList.add('hidden');
    document.getElementById('right-controls')?.classList.add('hidden');
    document.getElementById('top-bar')?.classList.add('hidden');
    ui.classList.remove('hidden');
    if (balls[0].potted) respawnCueBall();
    if (balls.filter(b => !b.isCue && !b.potted).length === 0) { rackBalls(); shots = 0; }
    pointAtNearestBall();
    phase = 'aim'; charging = false;
    updateHud();
    showToast('🎱 גרור על המסך לכיוון • לחץ והחזק להכאת המקל');
  };

  const closePool = () => {
    if (!active) return;
    active = false; state.inComputer = false;
    charging = false; holdL = false; holdR = false; dragId = null;
    cuePivot.visible = false; aimLine.visible = false; ghostRing.visible = false; targetLine.visible = false;
    restingCue.visible = true;
    poolLampGrp.visible = true;
    pwrWrap.style.opacity = '0';
    ui.classList.add('hidden');
    document.getElementById('joy-zone')?.classList.remove('hidden');
    document.getElementById('right-controls')?.classList.remove('hidden');
    document.getElementById('top-bar')?.classList.remove('hidden');
    if (savedHiddenItem) { savedHiddenItem.mesh.visible = true; savedHiddenItem = null; }
    state.camera.rotation.order = 'YXZ';
  };

  const startCharge = () => {
    if (!active || phase !== 'aim') return;
    charging = true; power = 0.18; powerDir = 1;
    pwrWrap.style.opacity = '1';
    bShoot.textContent = '🚀 שחרר להכות!';
    bShoot.style.background = 'linear-gradient(135deg, #ea580c, #dc2626)';
  };

  const releaseShot = () => {
    if (!charging) return;
    charging = false;
    pwrWrap.style.opacity = '0';
    bShoot.textContent = '🎱 משוך והכה';
    bShoot.style.background = 'linear-gradient(135deg, #16a34a, #059669)';
    if (!active || phase !== 'aim') return;
    phase = 'strike'; strikeT = 0; strikeStartPull = power * 0.44; strikePower = power;
    aimLine.visible = false; ghostRing.visible = false; targetLine.visible = false;
  };

  ui.addEventListener('pointerdown', (e) => {
    if (e.target !== ui) return;
    dragId = e.pointerId; lastDragX = e.clientX;
  });
  ui.addEventListener('pointermove', (e) => {
    if (!active || e.pointerId !== dragId || phase !== 'aim') return;
    const dx = e.clientX - lastDragX; lastDragX = e.clientX;
    aimAngle += dx * 0.0055;
  });
  const endDrag = (e) => { if (e.pointerId === dragId) dragId = null; };
  ui.addEventListener('pointerup', endDrag);
  ui.addEventListener('pointercancel', endDrag);

  const bindBtn = (el, onDown, onUp) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onDown(); });
    el.addEventListener('pointerup', (e) => { e.preventDefault(); e.stopPropagation(); onUp(); });
    el.addEventListener('pointerleave', () => onUp());
    el.addEventListener('pointercancel', () => onUp());
  };
  bindBtn(bAimL, () => { holdL = true; }, () => { holdL = false; });
  bindBtn(bAimR, () => { holdR = true; }, () => { holdR = false; });
  bindBtn(bShoot, startCharge, releaseShot);

  btnRack.addEventListener('click', (e) => {
    e.stopPropagation();
    rackBalls(); shots = 0; phase = 'aim'; charging = false;
    pointAtNearestBall(); updateHud();
    playSimpleTone(440, 660, 0.14, 0.07);
    showToast('🎱 המשולש סודר מחדש');
  });
  btnExit.addEventListener('click', (e) => { e.stopPropagation(); closePool(); });

  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') holdL = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') holdR = true;
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); startCharge(); }
    if (e.code === 'Escape') closePool();
  });
  window.addEventListener('keyup', (e) => {
    if (!active) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') holdL = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') holdR = false;
    if (e.code === 'Space') { e.preventDefault(); releaseShot(); }
  });

  registerInteractable(felt, '🎱 שחק ביליארד', openPool, 4.5);

  const updateAimGuides = () => {
    const cue = balls[0];
    const dx = Math.cos(aimAngle), dz = Math.sin(aimAngle);
    const limX = halfW - ballR - 0.01, limZ = halfD - ballR - 0.01;
    const tx = dx > 0.0001 ? (limX - cue.x) / dx : (dx < -0.0001 ? (-limX - cue.x) / dx : 99);
    const tz = dz > 0.0001 ? (limZ - cue.z) / dz : (dz < -0.0001 ? (-limZ - cue.z) / dz : 99);
    let minT = Math.max(0.02, Math.min(tx, tz));
    let hitBall = null;

    const r2 = (ballR * 2) * (ballR * 2);
    for (const b of balls) {
      if (b.isCue || b.potted) continue;
      const ocx = b.x - cue.x, ocz = b.z - cue.z;
      const proj = ocx * dx + ocz * dz;
      if (proj <= 0) continue;
      const perpSq = (ocx * ocx + ocz * ocz) - proj * proj;
      if (perpSq < r2) {
        const tHit = proj - Math.sqrt(r2 - perpSq);
        if (tHit > 0 && tHit < minT) { minT = tHit; hitBall = b; }
      }
    }

    const gx = cue.x + dx * minT, gz = cue.z + dz * minT;
    aimLine.visible = true;
    aimLine.scale.set(minT, 1, 1);
    aimLine.position.set(cx + (cue.x + gx) / 2, topY + 0.006, cz + (cue.z + gz) / 2);
    aimLine.rotation.z = -aimAngle;

    ghostRing.visible = true;
    ghostRing.position.set(cx + gx, topY + 0.007, cz + gz);

    if (hitBall) {
      const tdx = hitBall.x - gx, tdz = hitBall.z - gz;
      const tAng = Math.atan2(tdz, tdx);
      const tLen = 0.34;
      targetLine.visible = true;
      targetLine.scale.set(tLen, 1, 1);
      targetLine.position.set(cx + hitBall.x + Math.cos(tAng) * (tLen / 2), topY + 0.006, cz + hitBall.z + Math.sin(tAng) * (tLen / 2));
      targetLine.rotation.z = -tAng;
    } else {
      targetLine.visible = false;
    }
  };

  addUpdater((dt) => {
    if (active) {
      const aspect = state.camera.aspect || 1;
      const camTarget = aspect < 1
        ? new THREE.Vector3(cx - 1.12, topY + 2.28, cz)
        : new THREE.Vector3(cx, topY + 2.02, cz + 1.15);
      state.camera.position.lerp(camTarget, Math.min(1, dt * 8));
      state.camera.lookAt(cx + (aspect < 1 ? 0.06 : 0), topY - 0.05, cz);

      if (phase === 'aim') {
        const rotSpd = 1.15;
        if (holdL) aimAngle -= rotSpd * dt;
        if (holdR) aimAngle += rotSpd * dt;

        if (charging) {
          power += powerDir * dt * 1.05;
          if (power >= 1.0) { power = 1.0; powerDir = -1; }
          if (power <= 0.14) { power = 0.14; powerDir = 1; }
          pwrFill.style.width = `${Math.round(power * 100)}%`;
        }

        const cue = balls[0];
        cuePivot.visible = true;
        cuePivot.position.set(cx + cue.x, ballY, cz + cue.z);
        cuePivot.rotation.y = -aimAngle;
        const targetPull = charging ? power * 0.44 : 0.02;
        cueSlideGrp.position.x += (-targetPull - cueSlideGrp.position.x) * Math.min(1, dt * 16);
        updateAimGuides();
      } else if (phase === 'strike') {
        strikeT += dt / 0.10;
        const u = Math.min(1, strikeT);
        const pullNow = THREE.MathUtils.lerp(-strikeStartPull, 0.035, u * u);
        cueSlideGrp.position.x = pullNow;

        if (u >= 1) {
          const cue = balls[0];
          const spd = 0.75 + strikePower * 2.85;
          cue.vx = Math.cos(aimAngle) * spd;
          cue.vz = Math.sin(aimAngle) * spd;
          shots++;
          updateHud();
          playSimpleTone(640 + strikePower * 220, 220, 0.075, 0.13, 'triangle');
          phase = 'rolling';
          setTimeout(() => { if (phase === 'rolling') cuePivot.visible = false; }, 160);
        }
      }
    }

    if (phase !== 'rolling') return;
    const steps = 4, sdt = dt / steps;
    let anyMoving = false;

    for (let s = 0; s < steps; s++) {
      for (const b of balls) {
        if (b.potted) continue;
        b.x += b.vx * sdt; b.z += b.vz * sdt;
        const drag = Math.pow(0.32, sdt);
        b.vx *= drag; b.vz *= drag;
        if (Math.hypot(b.vx, b.vz) < 0.024) { b.vx = 0; b.vz = 0; }
        else anyMoving = true;

        const limX = halfW - ballR - 0.01, limZ = halfD - ballR - 0.01;
        if (b.x > limX) { b.x = limX; b.vx = -Math.abs(b.vx) * 0.84; playSimpleTone(280, 160, 0.04, 0.04); }
        if (b.x < -limX) { b.x = -limX; b.vx = Math.abs(b.vx) * 0.84; playSimpleTone(280, 160, 0.04, 0.04); }
        if (b.z > limZ) { b.z = limZ; b.vz = -Math.abs(b.vz) * 0.84; playSimpleTone(280, 160, 0.04, 0.04); }
        if (b.z < -limZ) { b.z = -limZ; b.vz = Math.abs(b.vz) * 0.84; playSimpleTone(280, 160, 0.04, 0.04); }

        for (const [px, pz] of pockets) {
          if (Math.hypot(b.x - px, b.z - pz) < 0.082) {
            b.potted = true; b.vx = 0; b.vz = 0; b.mesh.visible = false;
            playSimpleTone(240, 110, 0.14, 0.1, 'sine');
            if (b.isCue) showToast('😅 הכדור הלבן נפל לכיס! (פאול)');
            else {
              const rem = balls.filter(x => !x.isCue && !x.potted).length;
              showToast(rem === 0 ? `🏆 ניקית את כל השולחן ב-${shots} מכות!` : `🎱 כדור נכנס לכיס! נותרו ${rem}`);
            }
            updateHud();
            break;
          }
        }
      }

      for (let i = 0; i < balls.length; i++) {
        const a = balls[i]; if (a.potted) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j]; if (b.potted) continue;
          const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz), minD = ballR * 2;
          if (dist > 0.0001 && dist < minD) {
            const nx = dx / dist, nz = dz / dist, ov = (minD - dist) * 0.5;
            a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov;
            const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
            if (vn > 0) {
              const imp = vn * 0.94;
              a.vx -= imp * nx; a.vz -= imp * nz; b.vx += imp * nx; b.vz += imp * nz;
              if (vn > 0.30) playSimpleTone(980, 740, 0.04, Math.min(0.09, vn * 0.04), 'triangle');
            }
          }
        }
      }
    }

    balls.forEach(b => { if (!b.potted) b.mesh.position.set(cx + b.x, ballY, cz + b.z); });

    if (!anyMoving) {
      if (balls[0].potted) respawnCueBall();
      const rem = balls.filter(b => !b.isCue && !b.potted).length;
      if (rem === 0) {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playSimpleTone(f, f, 0.22, 0.08, 'triangle', i * 0.08));
      } else if (active) {
        pointAtNearestBall();
      }
      phase = 'aim';
      updateHud();
    }
  });
}

// ==========================================
// 3. מיני-גיים קליעה למטרה (2-Step Timing)
// ==========================================

export function buildDartsMiniGame(dbX, dbY, dbZ, chromeMat, matteBlackMat) {
  const R = 0.36;
  const backing = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.015, R + 0.015, 0.04, 32), matteBlackMat);
  backing.rotation.x = Math.PI / 2; backing.position.set(dbX, dbY, dbZ); state.scene.add(backing);

  const boardFace = new THREE.Mesh(new THREE.CircleGeometry(R, 32), new THREE.MeshStandardMaterial({ map: createDartboardTex(), roughness: 0.65 }));
  boardFace.position.set(dbX, dbY, dbZ - 0.022); boardFace.rotation.y = Math.PI; state.scene.add(boardFace);

  const dsbCv = document.createElement('canvas'); dsbCv.width = 256; dsbCv.height = 176;
  const dsbCtx = dsbCv.getContext('2d');
  const dsbTex = new THREE.CanvasTexture(dsbCv); dsbTex.colorSpace = THREE.SRGBColorSpace;
  const dsbMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.50), new THREE.MeshBasicMaterial({ map: dsbTex }));
  dsbMesh.position.set(dbX + 0.88, dbY + 0.03, dbZ - 0.02); dsbMesh.rotation.y = Math.PI; state.scene.add(dsbMesh);

  let dartBest = Number(localStorage.getItem('hs_dart_best') || 0);
  let roundScores = [], roundLabels = [];

  const drawDartScore = () => {
    dsbCtx.fillStyle = '#090d16'; dsbCtx.fillRect(0, 0, 256, 176);
    dsbCtx.strokeStyle = '#38bdf8'; dsbCtx.lineWidth = 5; dsbCtx.strokeRect(4, 4, 248, 168);
    dsbCtx.fillStyle = '#38bdf8'; dsbCtx.font = 'bold 20px monospace'; dsbCtx.textAlign = 'center';
    dsbCtx.fillText('DARTS CLUB', 128, 30);
    const total = roundScores.reduce((a, b) => a + b, 0);
    dsbCtx.fillStyle = '#facc15'; dsbCtx.font = 'bold 38px monospace'; dsbCtx.fillText(`TOTAL: ${total}`, 128, 78);
    dsbCtx.fillStyle = '#e2e8f0'; dsbCtx.font = 'bold 17px monospace';
    dsbCtx.fillText([0, 1, 2].map(i => (roundLabels[i] !== undefined ? roundLabels[i] : '---')).join(' | '), 128, 118);
    dsbCtx.fillStyle = '#4ade80'; dsbCtx.font = 'bold 17px monospace'; dsbCtx.fillText(`BEST ROUND: ${dartBest}`, 128, 152);
    dsbTex.needsUpdate = true;
  };
  drawDartScore();

  const dartPins = [0xef4444, 0x38bdf8, 0xfacc15].map(col => {
    const g = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.035, 6), chromeMat);
    tip.rotation.x = Math.PI / 2; tip.position.z = 0.068; g.add(tip);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 0.08, 8), chromeMat);
    barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.015; g.add(barrel);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.06, 6), new THREE.MeshStandardMaterial({ color: col }));
    shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.05; g.add(shaft);
    const fin1 = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.003, 0.042), new THREE.MeshStandardMaterial({ color: col }));
    fin1.position.z = -0.075; g.add(fin1);
    const fin2 = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.038, 0.042), new THREE.MeshStandardMaterial({ color: col }));
    fin2.position.z = -0.075; g.add(fin2);
    g.visible = false; state.scene.add(g); return g;
  });

  const aimGroup = new THREE.Group();
  aimGroup.position.set(dbX, dbY, dbZ - 0.028); aimGroup.visible = false; state.scene.add(aimGroup);
  const lineX = new THREE.Mesh(new THREE.PlaneGeometry(0.012, R * 1.92), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }));
  lineX.rotation.y = Math.PI; aimGroup.add(lineX);
  const lineY = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.92, 0.012), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }));
  lineY.rotation.y = Math.PI; lineY.visible = false; aimGroup.add(lineY);
  const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.032, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  aimRing.rotation.y = Math.PI; aimRing.visible = false; aimGroup.add(aimRing);

  const calcDartHit = (dx, dy) => {
    const rNorm = Math.hypot(dx, dy) / R;
    if (rNorm > 0.80) return { pts: 0, label: 'MISS', msg: '😅 פספסת את הלוח! (0 נק׳)', special: false };
    if (rNorm <= 0.065) return { pts: 50, label: 'BULL', msg: '🎯 בולסאיי!! 50 נקודות מושלמות!', special: true };
    if (rNorm <= 0.13) return { pts: 25, label: '25', msg: '🎯 קרוב מאוד למרכז! 25 נקודות', special: true };
    const ang = (Math.atan2(dx, dy) + Math.PI * 2) % (Math.PI * 2);
    const sectorIdx = Math.floor(((ang + Math.PI / 20) % (Math.PI * 2)) / (Math.PI / 10));
    const base = DART_NUMS[sectorIdx];
    if (rNorm >= 0.72) return { pts: base * 2, label: `D${base}`, msg: `🎯 דאבל ${base}! +${base * 2} נקודות`, special: base >= 15 };
    if (rNorm >= 0.41 && rNorm <= 0.49) return { pts: base * 3, label: `T${base}`, msg: `🔥 טריפל ${base}!! +${base * 3} נקודות!`, special: true };
    return { pts: base, label: String(base), msg: `🎯 פגעת ב-${base}! (+${base} נק׳)`, special: false };
  };

  const ui = document.createElement('div');
  ui.id = 'darts-ui'; ui.className = 'hidden';
  ui.style.cssText = 'position:fixed;inset:0;z-index:56;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:max(14px, env(safe-area-inset-top)) 14px max(22px, env(safe-area-inset-bottom)) 14px;';
  const topBar = document.createElement('div'); topBar.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;pointer-events:auto;';
  const hudInfo = document.createElement('div'); hudInfo.style.cssText = 'background:rgba(15,23,42,0.88);border:1.5px solid rgba(56,189,248,0.5);border-radius:14px;padding:8px 14px;font-size:14px;font-weight:700;color:#fff;backdrop-filter:blur(6px);';
  const btnExit = document.createElement('button'); btnExit.className = 'pill-btn danger'; btnExit.textContent = '✖ יציאה';
  topBar.appendChild(hudInfo); topBar.appendChild(btnExit);

  const botWrap = document.createElement('div'); botWrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:auto;';
  const hintEl = document.createElement('div'); hintEl.style.cssText = 'background:rgba(15,23,42,0.82);padding:5px 14px;border-radius:999px;font-size:13px;font-weight:700;color:#e0f2fe;';
  const btnAction = document.createElement('button'); btnAction.style.cssText = 'min-width:190px;padding:16px 26px;border-radius:999px;background:linear-gradient(135deg, #0284c7, #2563eb);color:#fff;border:2.5px solid rgba(255,255,255,0.65);font-size:18px;font-weight:800;box-shadow:0 8px 24px rgba(37,99,235,0.5);cursor:pointer;touch-action:none;';
  botWrap.appendChild(hintEl); botWrap.appendChild(btnAction);
  ui.appendChild(topBar); ui.appendChild(botWrap); document.body.appendChild(ui);

  let active = false, phase = 'aimX', dartIdx = 0, sweepT = 0, curAimX = 0, curAimY = 0, flight = null, savedHiddenItem = null;

  const updateHud = () => {
    const sum = roundScores.reduce((a, b) => a + b, 0);
    hudInfo.textContent = `🎯 חץ ${Math.min(3, dartIdx + 1)}/3  •  ניקוד: ${sum}  •  שיא: ${dartBest}`;
    if (phase === 'aimX') { hintEl.textContent = 'שלב 1: תזמן את הקו האנכי'; btnAction.textContent = '🎯 נעל רוחב'; btnAction.style.background = 'linear-gradient(135deg, #0284c7, #2563eb)'; }
    else if (phase === 'aimY') { hintEl.textContent = 'שלב 2: תזמן את הגובה ושחרר!'; btnAction.textContent = '🚀 זרוק חץ!'; btnAction.style.background = 'linear-gradient(135deg, #ea580c, #dc2626)'; }
    else if (phase === 'flight') { hintEl.textContent = 'החץ באוויר...'; btnAction.textContent = '🎯 ...'; }
    else { hintEl.textContent = `סיבוב הסתיים! סה״כ ${sum} נקודות`; btnAction.textContent = '🔄 סיבוב חדש'; btnAction.style.background = 'linear-gradient(135deg, #16a34a, #059669)'; }
  };

  const startRound = () => {
    roundScores = []; roundLabels = []; dartIdx = 0; dartPins.forEach(p => { p.visible = false; });
    phase = 'aimX'; sweepT = 0; aimGroup.visible = true; lineX.visible = true; lineY.visible = false; aimRing.visible = false;
    drawDartScore(); updateHud();
  };

  const openGame = () => {
    active = true; state.inComputer = true;
    if (state.heldItem) { savedHiddenItem = state.heldItem; savedHiddenItem.mesh.visible = false; }
    document.getElementById('joy-zone')?.classList.add('hidden');
    document.getElementById('right-controls')?.classList.add('hidden');
    document.getElementById('top-bar')?.classList.add('hidden');
    ui.classList.remove('hidden'); startRound();
  };

  const closeGame = () => {
    if (!active) return;
    active = false; state.inComputer = false; flight = null; aimGroup.visible = false;
    ui.classList.add('hidden');
    document.getElementById('joy-zone')?.classList.remove('hidden');
    document.getElementById('right-controls')?.classList.remove('hidden');
    document.getElementById('top-bar')?.classList.remove('hidden');
    if (savedHiddenItem) { savedHiddenItem.mesh.visible = true; savedHiddenItem = null; }
    state.camera.rotation.order = 'YXZ';
  };

  const handleAction = () => {
    if (!active) return;
    if (phase === 'aimX') { phase = 'aimY'; sweepT = 0; lineY.visible = true; aimRing.visible = true; playSimpleTone(740, 880, 0.06, 0.07, 'square'); updateHud(); }
    else if (phase === 'aimY') {
      phase = 'flight'; aimGroup.visible = false;
      const pin = dartPins[dartIdx];
      const startPos = state.camera.position.clone().add(new THREE.Vector3(0.06, -0.14, 0.28));
      const targetPos = new THREE.Vector3(dbX - curAimX, dbY + curAimY, dbZ - 0.07);
      pin.position.copy(startPos); pin.rotation.set(0, 0, 0); pin.visible = true;
      flight = { pin, startPos, targetPos, dx: curAimX, dy: curAimY, t: 0, dur: 0.26 };
      playSimpleTone(520, 260, 0.12, 0.06, 'sine'); updateHud();
    } else if (phase === 'done') { playSimpleTone(440, 660, 0.12, 0.07); startRound(); }
  };

  btnAction.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); handleAction(); });
  btnExit.addEventListener('click', (e) => { e.stopPropagation(); closeGame(); });
  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); handleAction(); }
    if (e.code === 'Escape') closeGame();
  });

  registerInteractable(boardFace, '🎯 שחק קליעה למטרה', openGame, 5.5);

  addUpdater((dt) => {
    if (!active) return;
    const aspect = state.camera.aspect || 1;
    const tanV = Math.tan((state.camera.fov * Math.PI) / 360);
    const dist = Math.max(1.12, Math.min(1.95, Math.max(0.48 / (tanV * aspect), 1.15)));
    state.camera.position.lerp(new THREE.Vector3(dbX, dbY + 0.02, dbZ - dist), Math.min(1, dt * 10));
    state.camera.lookAt(dbX, aspect < 1 ? dbY - 0.07 : dbY, dbZ);

    const spd = 2.05 + dartIdx * 0.34;
    if (phase === 'aimX') { sweepT += dt * spd; curAimX = Math.sin(sweepT) * (R * 0.84); lineX.position.set(-curAimX, 0, 0); }
    else if (phase === 'aimY') { sweepT += dt * spd; curAimY = Math.sin(sweepT) * (R * 0.84); lineY.position.set(0, curAimY, 0); aimRing.position.set(-curAimX, curAimY, -0.002); }
    else if (phase === 'flight' && flight) {
      flight.t += dt / flight.dur;
      const u = Math.min(1, flight.t);
      flight.pin.position.lerpVectors(flight.startPos, flight.targetPos, u);
      flight.pin.position.y += Math.sin(u * Math.PI) * 0.14;
      flight.pin.rotation.x = (0.5 - u) * 0.35;
      if (u >= 1) {
        flight.pin.position.copy(flight.targetPos); flight.pin.rotation.x = 0;
        const res = calcDartHit(flight.dx, flight.dy);
        roundScores.push(res.pts); roundLabels.push(res.label);
        const total = roundScores.reduce((a, b) => a + b, 0);
        const isNewBest = total > dartBest;
        if (isNewBest) { dartBest = total; localStorage.setItem('hs_dart_best', String(dartBest)); }
        drawDartScore();
        if (res.special) { playSimpleTone(784, 1046.5, 0.18, 0.09); playSimpleTone(1046.5, 1318.5, 0.22, 0.08, 'triangle', 0.09); }
        else playSimpleTone(190, 95, 0.1, 0.1);
        showToast(res.msg);
        flight = null; dartIdx++;
        if (dartIdx >= 3) { phase = 'done'; if (isNewBest) showToast(`🏆 שיא חדש בקליעה למטרה: ${total} נקודות!`); }
        else { phase = 'aimX'; sweepT = 0; aimGroup.visible = true; lineX.visible = true; lineY.visible = false; aimRing.visible = false; }
        updateHud();
      }
    }
  });
}
