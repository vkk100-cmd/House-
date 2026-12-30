import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildPottedPlant, toggleRoomLight, placeModel
} from './base.js';
import { playSimpleTone } from './basement_games.js';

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
    [36, 62, 86].forEach(r => { ctx.beginPath(); ctx.arc(96, 122, r, 0, Math.PI * 2); ctx.stroke(); });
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

// ==========================================
// 1. טלסקופ + דגם מערכת השמש + יומן תצפיות + אסימון עם הטלה באוויר
// ==========================================

function buildObservatory(Y, oak, matteBlack, chrome, brassMat, goldMat) {
  const scopeGrp = new THREE.Group();
  scopeGrp.position.set(4.5, Y, 3.8);
  state.scene.add(scopeGrp);

  const scopeFallback = new THREE.Group();
  scopeGrp.add(scopeFallback);

  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 1.42, 10), matteBlack);
    leg.position.set(Math.cos(ang) * 0.27, 0.66, Math.sin(ang) * 0.27);
    leg.rotation.z = Math.cos(ang) * 0.34;
    leg.rotation.x = -Math.sin(ang) * 0.34;
    leg.castShadow = true; scopeFallback.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.04, 8), brassMat);
    foot.position.set(Math.cos(ang) * 0.50, 0.02, Math.sin(ang) * 0.50); scopeFallback.add(foot);
  }
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.025, 6), matteBlack);
  tray.position.y = 0.72; scopeFallback.add(tray);

  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.16, 14), matteBlack);
  mount.position.y = 1.34; scopeFallback.add(mount);
  const cwRod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.34, 8), chrome);
  cwRod.position.set(0.12, 1.24, -0.06); cwRod.rotation.z = 0.58; scopeFallback.add(cwRod);
  const cwWeight = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 14), matteBlack);
  cwWeight.position.set(0.20, 1.13, -0.06); cwWeight.rotation.z = 0.58; scopeFallback.add(cwWeight);

  const otaGrp = new THREE.Group();
  otaGrp.position.set(0, 1.48, 0); otaGrp.rotation.x = -0.28; scopeFallback.add(otaGrp);
  const otaMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.42, roughness: 0.22 });
  const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.064, 1.18, 20), otaMat);
  mainTube.rotation.x = Math.PI / 2; mainTube.castShadow = true; otaGrp.add(mainTube);
  const dewShield = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.094, 0.18, 20), matteBlack);
  dewShield.rotation.x = Math.PI / 2; dewShield.position.z = 0.62; otaGrp.add(dewShield);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.011, 8, 20), brassMat);
  rim.position.z = 0.71; otaGrp.add(rim);
  for (const rz of [-0.18, 0.18]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.012, 8, 18), matteBlack);
    ring.position.z = rz; otaGrp.add(ring);
  }
  const finder = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.34, 12), matteBlack);
  finder.rotation.x = Math.PI / 2; finder.position.set(0.085, 0.085, -0.14); otaGrp.add(finder);
  const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.14, 12), matteBlack);
  eyepiece.position.set(0, 0.04, -0.62); eyepiece.rotation.x = -0.65; otaGrp.add(eyepiece);
  const focusKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.08, 12), brassMat);
  focusKnob.rotation.z = Math.PI / 2; focusKnob.position.set(0, -0.02, -0.56); otaGrp.add(focusKnob);

  // מודל טלסקופ תלת-ממדי + קופסת פגיעה בתוך scopeGrp לשימור האינטראקציה ב-systems.js
  const scopeHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.68, 1.15),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  scopeHit.position.y = 0.84;
  scopeGrp.add(scopeHit);

  placeModel('./assets/models/telescope.glb', 0, 0, 0, {
    parent: scopeGrp,
    height: 1.68,
    rotY: 0,
    fallback: scopeFallback
  });
  state.refs.telescope = scopeGrp;

  // שולחן אסטרונומיה + דגם מערכת השמש (Orrery)
  const ox = 5.92, oz = 2.05;
  const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.045, 22), oak);
  tblTop.position.set(ox, Y + 0.76, oz); tblTop.castShadow = true; tblTop.receiveShadow = true; state.scene.add(tblTop);
  const tblPed = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.74, 12), matteBlack);
  tblPed.position.set(ox, Y + 0.38, oz); state.scene.add(tblPed);
  const tblBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.035, 16), matteBlack);
  tblBase.position.set(ox, Y + 0.02, oz); state.scene.add(tblBase);
  addCollider(ox, Y + 0.40, oz, 0.92, 0.80, 0.92);

  const orrery = new THREE.Group();
  orrery.position.set(ox, Y + 0.785, oz); state.scene.add(orrery);
  makeLathe([[0, 0], [0.13, 0], [0.11, 0.035], [0.04, 0.06], [0.015, 0.08], [0.012, 0.24]], brassMat, 0, 0, 0, { parent: orrery, segments: 16 });
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.95, roughness: 0.3 })
  );
  sun.position.y = 0.28; orrery.add(sun);

  const orbits = [
    { r: 0.135, y: 0.23, size: 0.018, col: 0x94a3b8, spd: 1.55, ring: false, moon: false },
    { r: 0.205, y: 0.25, size: 0.026, col: 0x2563eb, spd: 0.95, ring: false, moon: true },
    { r: 0.275, y: 0.27, size: 0.021, col: 0xdc2626, spd: 0.65, ring: false, moon: false },
    { r: 0.355, y: 0.29, size: 0.036, col: 0xeab308, spd: 0.38, ring: true,  moon: false }
  ].map((pd, i) => {
    const piv = new THREE.Group(); piv.rotation.y = i * 1.7; orrery.add(piv);
    const armH = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, pd.r, 6), brassMat);
    armH.rotation.z = Math.PI / 2; armH.position.set(pd.r / 2, 0.10 + i * 0.03, 0); piv.add(armH);
    const stemH = pd.y - (0.10 + i * 0.03);
    const armV = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, stemH, 6), brassMat);
    armV.position.set(pd.r, 0.10 + i * 0.03 + stemH / 2, 0); piv.add(armV);
    const pMesh = new THREE.Mesh(new THREE.SphereGeometry(pd.size, 14, 12), new THREE.MeshStandardMaterial({ color: pd.col, roughness: 0.4 }));
    pMesh.position.set(pd.r, pd.y, 0); piv.add(pMesh);
    if (pd.ring) {
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(pd.size * 1.35, pd.size * 2.1, 20), new THREE.MeshStandardMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
      rMesh.rotation.x = Math.PI / 2 - 0.35; pMesh.add(rMesh);
    }
    let moonPiv = null;
    if (pd.moon) {
      moonPiv = new THREE.Group(); pMesh.add(moonPiv);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
      m.position.x = 0.044; moonPiv.add(m);
    }
    return { piv, moonPiv, spd: pd.spd };
  });

  const speedModes = [
    { mult: 1.0, label: 'רגיל', toast: '🪐 מערכת השמש בקצב רגוע' },
    { mult: 4.5, label: 'מהיר', toast: '🪐 הילוך טורבו! שנה שלמה בשתי שניות' },
    { mult: 0.0, label: 'עצירה', toast: '🪐 הקפאת את הכוכבים במקום' }
  ];
  let orreryMode = 0;
  registerInteractable(orrery, () => `🪐 מערכת השמש (${speedModes[orreryMode].label})`, () => {
    orreryMode = (orreryMode + 1) % speedModes.length;
    playSimpleTone(420 + orreryMode * 160, 560 + orreryMode * 160, 0.1, 0.06);
    showToast(speedModes[orreryMode].toast);
  }, 4.2);

  addUpdater((dt) => {
    const m = speedModes[orreryMode].mult;
    if (m <= 0) return;
    sun.rotation.y += dt * 0.4 * m;
    orbits.forEach(o => {
      o.piv.rotation.y += dt * o.spd * m;
      if (o.moonPiv) o.moonPiv.rotation.y += dt * 3.2 * m;
    });
  });

  // ==========================================
  // אסימון מוזהב עם אנימציית הטלה אמיתית באוויר
  // ==========================================
  const targets = state.refs.sceneryTargets || [];
  const headsQuips = [
    '🪙 עץ! המטבע אמר את דברו',
    '🪙 עץ! אם התלבטת — הנה התשובה',
    '🪙 עץ! סיבוב מושלם באוויר',
    '🪙 עץ! אי אפשר להתווכח עם המזל'
  ];
  const tailsQuips = [
    '🪙 פלי! חוקי הכבידה הכריעו',
    '🪙 פלי! תפיסה נקייה ישר ליד',
    '🪙 פלי! עוד סיבוב או שזה סופי?',
    '🪙 פלי! היקום בחר בשבילך'
  ];

  let tokenSpawned = false;
  let coinFlipState = null;

  const spawnArcadeToken = () => {
    if (tokenSpawned) return;
    tokenSpawned = true;

    const tokGrp = new THREE.Group();
    const coinAnimGrp = new THREE.Group();
    tokGrp.add(coinAnimGrp);

    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.011, 18), goldMat);
    coin.position.y = 0.008; coinAnimGrp.add(coin);
    const faceTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.015, 0), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    faceTop.scale.set(1, 0.35, 1); faceTop.position.y = 0.014; coinAnimGrp.add(faceTop);
    const faceBot = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 14), chrome);
    faceBot.rotation.x = Math.PI / 2; faceBot.position.y = 0.002; coinAnimGrp.add(faceBot);

    tokGrp.position.set(ox - 0.24, Y + 0.785, oz + 0.22);
    state.scene.add(tokGrp);

    let hIdx = 0, tIdx = 0;
    registerPickable(tokGrp, '🪙 אסימון מוזהב', {
      radius: 0.06,
      tag: 'arcade_token',
      useLabel: '🪙 הטל מטבע',
      onUse: () => {
        if (coinFlipState?.active) return;
        const isHeads = Math.random() < 0.5;
        const isEdge = Math.random() < 0.06;
        playSimpleTone(1480, 2240, 0.16, 0.07, 'sine');
        playSimpleTone(2240, 1760, 0.14, 0.05, 'triangle', 0.12);
        coinFlipState = {
          active: true, animGrp: coinAnimGrp, t: 0, dur: 0.78,
          isHeads, isEdge, spins: isHeads ? 6 : 7,
          onDone: () => {
            playSimpleTone(1950, 1450, 0.09, 0.06, 'sine');
            if (isEdge) showToast('🪙 רגע... זה כמעט נחת על הצד! טוב נו, עץ.');
            else if (isHeads) { showToast(headsQuips[hIdx % headsQuips.length]); hIdx++; }
            else { showToast(tailsQuips[tIdx % tailsQuips.length]); tIdx++; }
          }
        };
      }
    });
  };

  addUpdater((dt) => {
    if (!coinFlipState || !coinFlipState.active) return;
    coinFlipState.t += dt / coinFlipState.dur;
    const u = Math.min(1, coinFlipState.t);
    const arc = Math.sin(u * Math.PI);
    coinFlipState.animGrp.position.set(0, arc * 0.44, -arc * 0.07);
    coinFlipState.animGrp.rotation.x = u * Math.PI * coinFlipState.spins;
    coinFlipState.animGrp.rotation.z = Math.sin(u * Math.PI * 3) * 0.22;

    if (u >= 1) {
      coinFlipState.active = false;
      coinFlipState.animGrp.position.set(0, 0, 0);
      coinFlipState.animGrp.rotation.set(coinFlipState.isHeads ? 0 : Math.PI, 0, 0);
      coinFlipState.onDone();
    }
  });

  // ==========================================
  // יומן תצפיות
  // ==========================================
  const spottedSet = new Set();

  const scopeUi = document.getElementById('scope-ui');
  const scopeControls = document.querySelector('#scope-ui .scope-controls');

  let checklistEl = document.getElementById('scope-checklist');
  if (scopeUi && !checklistEl) {
    checklistEl = document.createElement('div');
    checklistEl.id = 'scope-checklist';
    checklistEl.style.cssText = [
      'position:fixed', 'top:max(14px, env(safe-area-inset-top))', 'right:14px',
      'background:rgba(15,23,42,0.84)', 'border:1.5px solid rgba(125,211,252,0.45)',
      'border-radius:14px', 'padding:10px 13px', 'color:#f8fafc', 'font-size:13px',
      'backdrop-filter:blur(6px)', 'pointer-events:none', 'min-width:158px', 'line-height:1.6'
    ].join(';');
    scopeUi.appendChild(checklistEl);
  }

  const renderChecklist = () => {
    if (!checklistEl) return;
    const rows = targets.map(t => {
      const done = spottedSet.has(t.id);
      return `<div style="display:flex;align-items:center;gap:6px;opacity:${done ? '0.65' : '1'};color:${done ? '#4ade80' : '#f8fafc'};text-decoration:${done ? 'line-through' : 'none'}">${done ? '✅' : '⬜'} ${t.icon} ${t.name}</div>`;
    }).join('');
    checklistEl.innerHTML = `<div style="font-weight:800;color:#7dd3fc;margin-bottom:4px;font-size:12.5px">🔭 יומן תצפיות (${spottedSet.size}/${targets.length})</div>${rows}`;
  };
  renderChecklist();

  let spotBtn = document.getElementById('scope-spot-btn');
  if (scopeControls && !spotBtn) {
    spotBtn = document.createElement('button');
    spotBtn.id = 'scope-spot-btn';
    spotBtn.className = 'pill-btn';
    scopeControls.insertBefore(spotBtn, scopeControls.firstChild);
  }

  const targetFocusQuips = {
    lighthouse: ['🗼 המגדלור בפוקוס! שומר הים בדיוק הכין קפה', '🗼 יופי של אלומת אור — קלאסיקה של חוף'],
    windmill:   ['🌬️ טחנת הרוח מסתובבת כאילו אין לה דאגות', '🌬️ דון קישוט היה מתעצבן לראות את זה'],
    balloon:    ['🎈 הכדור הפורח מרחף בנחת — מקווה שהם לא שכחו מצלמה', '🎈 אחלה צבעים באוויר! נראה כמו גלויה'],
    iss:        ['🛰️ תחנת החלל עפה שם ב-28,000 קמ״ש ונראית רגועה לגמרי', '🛰️ פוקוס חד על החלל! יש שם Wi-Fi?']
  };

  const ambientZones = [
    { id: 'bay',     pos: new THREE.Vector3(52, 1, 70),     maxAng: 18, quips: ['⛵ הסירה שטה במעגלים כבר שעה... נראה שמישהו שכח את ההגה', '🌊 אחלה מים כחולים — רק חבל שאין פה דולפינים'] },
    { id: 'village', pos: new THREE.Vector3(-26, 2, 48),    maxAng: 16, quips: ['🏘️ הצצה קטנה לשכנים בכפר... הכל רגוע שם', '🏘️ כפר פסטורלי עם גגות אדומים — שוק הנדל״ן פה רותח'] },
    { id: 'peaks',   pos: new THREE.Vector3(-15, 28, -110), maxAng: 26, quips: ['🏔️ שלג על הפסגות! אולי נעשה שם טיול בשבת?', '🏔️ הרים מרשימים — רק אל תחפש שם יטי'] },
    { id: 'road',    pos: new THREE.Vector3(2, 0, 58),      maxAng: 14, quips: ['🛣️ כביש ריק לגמרי — אפילו פקק אחד אין פה', '🛣️ סוף סוף כביש בלי רמזורים'] }
  ];
  const randomSkyQuips = [
    '☁️ הענן הזה נראה בול כמו כבשה... או טרקטור',
    '🔭 ציפור? מטוס? לא, סתם אבק על העדשה',
    '🔭 נוף יפה, אבל אין פה משהו מיוחד לתיעוד',
    '🔭 פוקוס חד על כלום ושום דבר — אמנות מודרנית',
    '🔭 אם תסתכל מספיק זמן בעננים, הם יתחילו להסתכל חזרה'
  ];
  const alreadySpottedQuips = [
    (n) => `📸 ${n} כבר ביומן! לא צריך אלבום חתונה`,
    (n) => `📸 צילמת את ${n} כבר — הוא מתחיל להסמיק`
  ];

  let randQuipIdx = 0, alreadyIdx = 0;
  let lastFocusId = null, focusHoldTime = 0, lastFocusToastTime = 0;
  let ambientHoldId = null, ambientHoldTime = 0;

  const findAimedTarget = () => {
    const camDir = new THREE.Vector3();
    state.camera.getWorldDirection(camDir);
    const camPos = state.camera.position;
    let best = null, bestAng = 99;
    for (const tgt of targets) {
      const wPos = new THREE.Vector3();
      tgt.mesh.getWorldPosition(wPos);
      const toTgt = wPos.sub(camPos).normalize();
      const angDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(camDir.dot(toTgt), -1, 1)));
      if (angDeg < bestAng) { bestAng = angDeg; best = tgt; }
    }
    return bestAng <= 8.0 ? best : null;
  };

  const findAmbientZone = () => {
    const camDir = new THREE.Vector3();
    state.camera.getWorldDirection(camDir);
    const camPos = state.camera.position;
    for (const z of ambientZones) {
      const toZ = z.pos.clone().sub(camPos).normalize();
      const angDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(camDir.dot(toZ), -1, 1)));
      if (angDeg <= z.maxAng) return z;
    }
    return null;
  };

  if (spotBtn) {
    spotBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const hit = findAimedTarget();
      if (!hit) {
        playSimpleTone(260, 190, 0.08, 0.05);
        const amb = findAmbientZone();
        if (amb) showToast(amb.quips[randQuipIdx % amb.quips.length]);
        else showToast(randomSkyQuips[randQuipIdx % randomSkyQuips.length]);
        randQuipIdx++;
        return;
      }

      playSimpleTone(980, 1420, 0.08, 0.07, 'triangle');
      playSimpleTone(1420, 1760, 0.12, 0.06, 'sine', 0.06);

      if (spottedSet.has(hit.id)) {
        showToast(alreadySpottedQuips[alreadyIdx % alreadySpottedQuips.length](hit.name));
        alreadyIdx++;
        return;
      }
      spottedSet.add(hit.id);
      renderChecklist();

      if (spottedSet.size >= targets.length) {
        spawnArcadeToken();
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playSimpleTone(f, f, 0.22, 0.08, 'triangle', i * 0.08));
        showToast('🏆 השלמת את יומן התצפיות! אסימון מוזהב הופיע על שולחן האסטרונומיה 🪙');
      } else {
        showToast(hit.msg);
      }
    });
  }

  addUpdater((dt, t) => {
    if (!scopeUi || scopeUi.classList.contains('hidden')) {
      lastFocusId = null; focusHoldTime = 0;
      ambientHoldId = null; ambientHoldTime = 0;
      return;
    }

    if (state.camera.fov > 36) {
      state.camera.fov = 36;
      state.camera.updateProjectionMatrix();
    }

    const locked = findAimedTarget();
    if (spotBtn) {
      if (locked) {
        const done = spottedSet.has(locked.id);
        spotBtn.textContent = done ? `✅ ${locked.name}` : `📸 תעד: ${locked.name}!`;
        spotBtn.style.background = done ? 'rgba(30,41,59,0.85)' : 'linear-gradient(135deg,#16a34a,#059669)';
        spotBtn.style.borderColor = done ? 'rgba(74,222,128,0.5)' : '#fff';
      } else {
        spotBtn.textContent = `📸 תעד (${spottedSet.size}/${targets.length})`;
        spotBtn.style.background = 'rgba(15,23,42,0.82)';
        spotBtn.style.borderColor = 'rgba(255,255,255,0.35)';
      }
    }

    if (locked) {
      ambientHoldId = null; ambientHoldTime = 0;
      if (locked.id === lastFocusId) focusHoldTime += dt;
      else { lastFocusId = locked.id; focusHoldTime = 0; }
      if (focusHoldTime > 0.55 && focusHoldTime < 1.2 && t - lastFocusToastTime > 5.0) {
        const pool = targetFocusQuips[locked.id];
        if (pool) showToast(pool[Math.floor(t) % pool.length]);
        lastFocusToastTime = t;
        focusHoldTime = 99;
      }
    } else {
      lastFocusId = null; focusHoldTime = 0;
      const amb = findAmbientZone();
      const ambKey = amb ? amb.id : 'sky';
      if (ambKey === ambientHoldId) ambientHoldTime += dt;
      else { ambientHoldId = ambKey; ambientHoldTime = 0; }
      if (ambientHoldTime > 1.8 && ambientHoldTime < 2.5 && state.camera.fov < 26 && t - lastFocusToastTime > 7.5) {
        if (amb) showToast(amb.quips[randQuipIdx % amb.quips.length]);
        else showToast(randomSkyQuips[randQuipIdx % randomSkyQuips.length]);
        randQuipIdx++;
        lastFocusToastTime = t;
        ambientHoldTime = 99;
      }
    }
  });
}

// ==========================================
// בניית קומה 3 המלאה
// ==========================================

export function buildFloor3() {
  const { oak, darkWood, matteBlack, chrome, glass } = getMats();
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, side: THREE.DoubleSide });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x9a4e32, roughness: 0.65 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd4a03e, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0xd9d0c3, roughness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a84f, metalness: 0.82, roughness: 0.25 });

  const Y = 7.0;

  buildObservatory(Y, oak, matteBlack, chrome, brassMat, goldMat);

  const rug = makeBox(3.7, 0.016, 2.8, new THREE.MeshStandardMaterial({ map: createLoftRugTex(), roughness: 0.96 }), 4.15, Y + 0.008, -3.9, false, true);
  rug.castShadow = false;

  const sofa = new THREE.Group();
  sofa.position.set(3.8, Y, -4.85); state.scene.add(sofa);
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

  // מנורת עמידה ליד לאונג׳ השקיעה (מודל floor_lamp.glb)
  placeModel('./assets/models/floor_lamp.glb', 2.22, Y, -5.1, {
    height: 1.72,
    col: [0.35, 1.72, 0.35]
  });
  const loftLampLight = new THREE.PointLight(0xffdfb0, 5.5, 6.5, 1.5);
  loftLampLight.position.set(2.22, Y + 1.55, -5.1);
  state.scene.add(loftLampLight);
  let loftLampOn = true;
  const loftLampHit = makeBox(0.42, 1.72, 0.42, new THREE.MeshBasicMaterial({ visible: false }), 2.22, Y + 0.86, -5.1, false, false);
  registerInteractable(loftLampHit, () => (loftLampOn ? '💡 כבה מנורת אווירה' : '💡 הדלק מנורת אווירה'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למנורה'); return; }
    loftLampOn = !loftLampOn;
    playSimpleTone(loftLampOn ? 960 : 620, loftLampOn ? 1120 : 480, 0.06, 0.05);
  }, 4.5);
  addUpdater(() => {
    loftLampLight.intensity = (loftLampOn && state.powerOn) ? 5.5 : 0;
  });

  // כורסת התצפית (מודל armchair.glb + גיבוי)
  const sideChair = new THREE.Group();
  sideChair.position.set(5.68, Y, -3.65); sideChair.rotation.y = -Math.PI * 0.62; state.scene.add(sideChair);
  for (const [lx, lz] of [[-0.28, -0.26], [0.28, -0.26], [-0.28, 0.26], [0.28, 0.26]]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.014, 0.20, 8), oak);
    lg.position.set(lx, 0.10, lz); sideChair.add(lg);
  }
  makeRoundedBox(0.70, 0.16, 0.68, 0.05, oliveMat, 0, 0.28, 0, { parent: sideChair });
  makeRoundedBox(0.68, 0.44, 0.16, 0.06, oliveMat, 0, 0.56, -0.26, { parent: sideChair, rotX: -0.15 });
  for (const ax of [-0.32, 0.32]) makeRoundedBox(0.08, 0.24, 0.60, 0.03, oak, ax, 0.44, -0.02, { parent: sideChair });
  addCollider(5.68, Y + 0.44, -3.65, 0.78, 0.88, 0.78);

  placeModel('./assets/models/armchair.glb', 5.68, Y, -3.65, {
    height: 0.92,
    rotY: -Math.PI * 0.62,
    fallback: sideChair
  });
  const scHit = makeBox(0.84, 0.88, 0.84, new THREE.MeshBasicMaterial({ visible: false }), 5.68, Y + 0.44, -3.65, false, false);
  registerInteractable(scHit, '🪑 שב בכורסת התצפית', () => {
    sitPlayer({ seatPos: new THREE.Vector3(5.62, Y + 1.16, -3.62), yaw: Math.PI * 0.72, pitch: 0.05, toast: '🍵 פינה שקטה מול האופק' });
  }, 4.2);

  // אדנית עץ ירוקה ליד מעקה התצפית הפנורמי
  placeModel('./assets/models/bush (3).glb', 1.4, Y, 5.42, {
    maxSize: 1.55,
    col: [1.5, 0.8, 0.62]
  });

  const tX = 3.8, tZ = -3.55;
  makeRoundedBox(1.42, 0.05, 0.72, 0.06, oak, tX, Y + 0.42, tZ, { col: true });
  for (const [lx, lz] of [[-0.58, -0.26], [0.58, -0.26], [-0.58, 0.26], [0.58, 0.26]]) {
    makeBox(0.035, 0.40, 0.035, matteBlack, tX + lx, Y + 0.20, tZ + lz);
  }

  const lantGrp = new THREE.Group();
  lantGrp.position.set(tX - 0.46, Y + 0.445, tZ - 0.10); state.scene.add(lantGrp);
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

  // עמדת התה
  const teaGrp = new THREE.Group();
  teaGrp.position.set(tX + 0.18, Y + 0.445, tZ + 0.02); state.scene.add(teaGrp);
  makeRoundedBox(0.56, 0.022, 0.38, 0.02, darkWood, 0, 0.011, 0, { parent: teaGrp });

  const potGrp = new THREE.Group(); teaGrp.add(potGrp);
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
    const cupGrp = new THREE.Group(); cupGrp.position.set(cx, 0.022, cz); teaGrp.add(cupGrp);
    makeLathe([[0, 0], [0.028, 0], [0.036, 0.062], [0.031, 0.062], [0.026, 0.01], [0, 0.008]], ceramic, 0, 0, 0, { parent: cupGrp, segments: 12 });
    const liqMat = new THREE.MeshBasicMaterial({ color: 0x65a30d, transparent: true, opacity: 0.0 });
    const liq = new THREE.Mesh(new THREE.CircleGeometry(0.030, 12), liqMat);
    liq.rotation.x = -Math.PI / 2; liq.position.y = 0.048; cupGrp.add(liq);

    const puffs = [];
    for (let k = 0; k < 2; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), steamMat);
      s.visible = false; s.userData.ignoreRaycast = true; cupGrp.add(s); puffs.push(s);
    }

    const cupObj = { full: false, liqMat, puffs };
    cups.push(cupObj);

    registerInteractable(
      cupGrp,
      () => (cupObj.full ? `🍵 שתה ${currentFlavor.name}` : '🍵 כוס תה'),
      () => {
        if (!cupObj.full) {
          playSimpleTone(320, 260, 0.06, 0.04);
          showToast(emptyCupQuips[emptyIdx % emptyCupQuips.length]); emptyIdx++; return;
        }
        cupObj.full = false; cupObj.liqMat.opacity = 0.0;
        cupObj.puffs.forEach(p => { p.visible = false; });
        playSimpleTone(480, 740, 0.16, 0.07, 'sine');
        showToast(sipQuips[sipIdx % sipQuips.length](currentFlavor.name)); sipIdx++;
      },
      4.5
    );
  });

  registerInteractable(potGrp, '🫖 מזוג תה', () => {
    if (cups.some(c => c.full)) {
      playSimpleTone(240, 190, 0.08, 0.05);
      showToast(fullQuips[fullQuipIdx % fullQuipIdx.length]); fullQuipIdx++; return;
    }
    currentFlavor = teaFlavors[teaIdx % teaFlavors.length]; teaIdx++;
    cups.forEach(c => {
      c.full = true; c.liqMat.color.setHex(currentFlavor.col); c.liqMat.opacity = 0.92;
      c.puffs.forEach(p => { p.visible = true; });
    });
    playSimpleTone(360, 620, 0.24, 0.07, 'sine');
    showToast(currentFlavor.pourMsg);
  }, 4.5);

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

  const sconceGlobeMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xffd27d, emissiveIntensity: 0.72, roughness: 0.35 });
  [2.15, 3.8, 5.45].forEach((sx) => {
    const scGrp = new THREE.Group(); scGrp.position.set(sx, Y + 2.18, -5.87); state.scene.add(scGrp);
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

  const galLoader = new THREE.TextureLoader();
  [-1.2, 0.3, 1.8].forEach((az, i) => {
    makeBox(0.04, 1.04, 0.80, oak, -6.85, Y + 1.72, az, false, true);
    const fallbackTex = createGalleryArtTex(i);
    const artMat = new THREE.MeshStandardMaterial({ map: fallbackTex, roughness: 0.65 });
    galLoader.load(`./assets/art/gallery_${i + 1}.jpg`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      artMat.map = tex;
      artMat.needsUpdate = true;
      fallbackTex.dispose();
    });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.94), artMat);
    art.position.set(-6.825, Y + 1.72, az); art.rotation.y = Math.PI / 2; state.scene.add(art);
    makeBox(0.10, 0.025, 0.42, matteBlack, -6.78, Y + 2.32, az, false, false);
    makeBox(0.04, 0.012, 0.36, new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), -6.76, Y + 2.305, az, false, false);
  });
  buildPottedPlant(-6.45, Y, -2.55, 0.96);
}
