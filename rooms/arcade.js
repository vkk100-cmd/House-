import {
  THREE, state, addCollider, registerInteractable,
  addUpdater, showToast, consumeHeldItem
} from '../engine.js';
import { makeTube } from './base.js';
import { getSyAudio, playSimpleTone } from './basement_games.js';

function rRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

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
  ctx.fillText('★ ARCADE CLUB ★', 128, 41);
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

// אפקטי ארקייד קצרים ב-Web Audio
const sfx = {
  token: () => {
    [987.77, 1318.5, 1567.98].forEach((f, i) => playSimpleTone(f, f, 0.11, 0.08, 'square', i * 0.065));
  },
  select: () => playSimpleTone(580, 740, 0.07, 0.08, 'square'),
  start: () => [392, 523.25, 659.25].forEach((f, i) => playSimpleTone(f, f, 0.11, 0.08, 'square', i * 0.06)),
  shoot: () => playSimpleTone(980, 260, 0.11, 0.07, 'sawtooth'),
  jump: () => playSimpleTone(240, 560, 0.14, 0.08, 'square'),
  coin: () => {
    playSimpleTone(987.77, 987.77, 0.07, 0.07, 'square', 0);
    playSimpleTone(1318.5, 1318.5, 0.14, 0.07, 'square', 0.07);
  },
  bounce: () => playSimpleTone(420, 520, 0.055, 0.07, 'triangle'),
  brick: (combo = 0) => playSimpleTone(480 + Math.min(combo, 8) * 55, 620 + Math.min(combo, 8) * 55, 0.075, 0.08, 'square'),
  hit: () => playSimpleTone(160, 48, 0.24, 0.13, 'sawtooth'),
  over: () => [392, 349.23, 311.13, 261.63].forEach((f, i) => playSimpleTone(f, f * 0.94, 0.18, 0.09, 'sawtooth', i * 0.13))
};

// ==========================================
// מכונת ארקייד מלאה במרתף (3 משחקים + תשלום אסימון חד-פעמי לכל איפוס)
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

  // מסך CRT ברזולוציית 480x270 להרצת 3 המשחקים בחדות מלאה
  const W = 480, H = 270;
  addPanel(innerW, 0.54, 0.04, 0, 1.24, 0.12, matteBlack, -0.24);
  const arcCv = document.createElement('canvas'); arcCv.width = W; arcCv.height = H;
  const arcCtx = arcCv.getContext('2d');
  const arcTex = new THREE.CanvasTexture(arcCv); arcTex.colorSpace = THREE.SRGBColorSpace;
  const arcScr = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.32), new THREE.MeshBasicMaterial({ map: arcTex }));
  arcScr.position.set(0, 1.24, 0.148); arcScr.rotation.x = -0.24; grp.add(arcScr);

  addPanel(innerW, 0.06, 0.24, 0, 1.51, 0.20, matteBlack, 0.22);
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(innerW, 0.19), new THREE.MeshBasicMaterial({ map: createArcadeMarqueeTex() }));
  marquee.position.set(0, 1.64, 0.332); marquee.rotation.x = -0.10; grp.add(marquee);

  addCollider(x, y + 0.88, z, 0.72, 1.76, 0.72);

  // ==========================================
  // מנוע 3 המשחקים (הועברו מהטלוויזיה + תשלום אסימון חד-פעמי לכל איפוס)
  // ==========================================
  let unlocked = false;
  let active = false;
  let mode = 'menu'; // 'menu' | 'space' | 'runner' | 'bricks'
  let menuIdx = 0;
  let savedHiddenItem = null;

  const GAMES = [
    { id: 'space', title: 'מגן הגלקסיה', desc: 'ירה בלייזר והדוף גלי חייזרים', icon: '🚀', color: '#38bdf8', key: 'hs_g_space' },
    { id: 'runner', title: 'מרוץ הרומבה', desc: 'קפוץ מעל מכשולים ואסוף מטבעות', icon: '🤖', color: '#22c55e', key: 'hs_g_runner' },
    { id: 'bricks', title: 'שובר הלבנים', desc: 'נפץ את כל הלבנים בלי להפיל את הכדור', icon: '🧱', color: '#f59e0b', key: 'hs_g_bricks' }
  ];

  const getBest = (key) => Number(localStorage.getItem(key) || 0);
  const saveBest = (key, val) => {
    if (val > getBest(key)) localStorage.setItem(key, String(Math.floor(val)));
  };

  const inp = { up: false, down: false, left: false, right: false, action: false };
  let actionJustPressed = false;
  let navCooldown = 0;

  // --- משחק 1: מגן הגלקסיה ---
  const sp = {
    y: 135, lives: 3, score: 0, wave: 1, over: false, invuln: 0,
    fireCd: 0, spawnCd: 0.8, bullets: [], enemies: [], eBullets: [], booms: []
  };
  const resetSpace = () => {
    sp.y = 135; sp.lives = 3; sp.score = 0; sp.wave = 1; sp.over = false; sp.invuln = 0;
    sp.fireCd = 0; sp.spawnCd = 0.7; sp.bullets = []; sp.enemies = []; sp.eBullets = []; sp.booms = [];
  };

  // --- משחק 2: מרוץ הרומבה ---
  const rn = {
    y: 0, vy: 0, jumps: 0, speed: 200, score: 0, dist: 0, bonus: 0, over: false,
    obsCd: 1.1, coinCd: 0.8, obstacles: [], coins: []
  };
  const resetRunner = () => {
    rn.y = 0; rn.vy = 0; rn.jumps = 0; rn.speed = 200; rn.score = 0; rn.dist = 0; rn.bonus = 0; rn.over = false;
    rn.obsCd = 1.1; rn.coinCd = 0.7; rn.obstacles = []; rn.coins = [];
  };

  // --- משחק 3: שובר הלבנים ---
  const br = {
    px: 240, pw: 84, bx: 240, by: 224, vx: 170, vy: -195, launched: false,
    lives: 3, score: 0, level: 1, combo: 0, over: false, bricks: []
  };
  const buildBricks = () => {
    br.bricks = [];
    const cols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8'];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 8; c++) {
        br.bricks.push({ x: 30 + c * 53, y: 46 + r * 20, w: 48, h: 14, col: cols[r], alive: true });
      }
    }
  };
  const resetBricks = () => {
    br.px = 240; br.pw = 84; br.bx = 240; br.by = 224; br.vx = 165; br.vy = -195;
    br.launched = false; br.lives = 3; br.score = 0; br.level = 1; br.combo = 0; br.over = false;
    buildBricks();
  };

  // --- ממשק השלט הווירטואלי למובייל ---
  const overlay = document.createElement('div');
  overlay.id = 'arcade-pad';
  overlay.className = 'hidden';
  overlay.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:55', 'pointer-events:none',
    'display:flex', 'flex-direction:column', 'justify-content:space-between',
    'padding:max(12px, env(safe-area-inset-top)) 14px max(16px, env(safe-area-inset-bottom)) 14px'
  ].join(';');

  const topRow = document.createElement('div');
  topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;pointer-events:auto;';
  const btnMenu = document.createElement('button');
  btnMenu.className = 'pill-btn'; btnMenu.textContent = '🕹️ תפריט משחקים';
  btnMenu.style.background = 'rgba(15,23,42,0.88)';
  const btnExit = document.createElement('button');
  btnExit.className = 'pill-btn danger'; btnExit.textContent = '✖ צא מהארקייד';
  topRow.appendChild(btnMenu); topRow.appendChild(btnExit);

  const botRow = document.createElement('div');
  botRow.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-end;direction:ltr;pointer-events:auto;';

  const dpad = document.createElement('div');
  dpad.style.cssText = 'display:grid;grid-template-columns:repeat(3,54px);grid-template-rows:repeat(3,54px);gap:6px;';
  const makePadBtn = (label) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'background:rgba(15,23,42,0.82);color:#fff;border:2px solid rgba(255,255,255,0.32);border-radius:14px;font-size:20px;font-weight:800;backdrop-filter:blur(6px);touch-action:none;';
    return b;
  };
  const bUp = makePadBtn('⬆️'), bDown = makePadBtn('⬇️'), bLeft = makePadBtn('⬅️'), bRight = makePadBtn('➡️');
  dpad.appendChild(document.createElement('div')); dpad.appendChild(bUp); dpad.appendChild(document.createElement('div'));
  dpad.appendChild(bLeft); dpad.appendChild(document.createElement('div')); dpad.appendChild(bRight);
  dpad.appendChild(document.createElement('div')); dpad.appendChild(bDown); dpad.appendChild(document.createElement('div'));

  const bAct = document.createElement('button');
  bAct.textContent = '▶ שחק';
  bAct.style.cssText = 'width:96px;height:96px;border-radius:50%;background:linear-gradient(135deg,#16a34a,#059669);color:#fff;border:3px solid rgba(255,255,255,0.6);font-size:17px;font-weight:800;box-shadow:0 8px 24px rgba(37,99,235,0.55);touch-action:none;';

  botRow.appendChild(dpad); botRow.appendChild(bAct);
  overlay.appendChild(topRow); overlay.appendChild(botRow);
  document.body.appendChild(overlay);

  const updatePadLabels = () => {
    if (mode === 'menu') { bAct.textContent = '▶ שחק'; bAct.style.background = 'linear-gradient(135deg,#16a34a,#059669)'; }
    else if (mode === 'space') { bAct.textContent = '🔥 ירה'; bAct.style.background = 'linear-gradient(135deg,#dc2626,#ea580c)'; }
    else if (mode === 'runner') { bAct.textContent = '⬆️ קפוץ'; bAct.style.background = 'linear-gradient(135deg,#0284c7,#2563eb)'; }
    else { bAct.textContent = '⚪ שגר'; bAct.style.background = 'linear-gradient(135deg,#d97706,#ea580c)'; }
  };

  const startGame = (id) => {
    mode = id; sfx.start();
    if (id === 'space') resetSpace();
    else if (id === 'runner') resetRunner();
    else if (id === 'bricks') resetBricks();
    updatePadLabels();
  };

  const bindHold = (el, key, isAct = false) => {
    const down = (e) => { e.preventDefault(); e.stopPropagation(); inp[key] = true; if (isAct) actionJustPressed = true; el.style.transform = 'scale(0.92)'; };
    const up = (e) => { e.preventDefault(); e.stopPropagation(); inp[key] = false; el.style.transform = 'scale(1)'; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up); el.addEventListener('pointercancel', up);
  };
  bindHold(bUp, 'up'); bindHold(bDown, 'down'); bindHold(bLeft, 'left'); bindHold(bRight, 'right'); bindHold(bAct, 'action', true);

  btnMenu.addEventListener('click', (e) => { e.stopPropagation(); mode = 'menu'; sfx.select(); updatePadLabels(); });

  const openArcade = () => {
    active = true; mode = 'menu'; state.inComputer = true;
    getSyAudio();
    if (state.heldItem) { savedHiddenItem = state.heldItem; savedHiddenItem.mesh.visible = false; }
    document.getElementById('joy-zone')?.classList.add('hidden');
    document.getElementById('right-controls')?.classList.add('hidden');
    document.getElementById('top-bar')?.classList.add('hidden');
    overlay.classList.remove('hidden');
    updatePadLabels();
  };

  const closeArcade = () => {
    if (!active) return;
    active = false; state.inComputer = false;
    inp.up = inp.down = inp.left = inp.right = inp.action = false;
    overlay.classList.add('hidden');
    document.getElementById('joy-zone')?.classList.remove('hidden');
    document.getElementById('right-controls')?.classList.remove('hidden');
    document.getElementById('top-bar')?.classList.remove('hidden');
    if (savedHiddenItem) { savedHiddenItem.mesh.visible = true; savedHiddenItem = null; }
    state.camera.rotation.order = 'YXZ';
  };
  btnExit.addEventListener('click', (e) => { e.stopPropagation(); closeArcade(); });

  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') inp.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') inp.down = true;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') inp.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') inp.right = true;
    if (e.code === 'Space' || e.code === 'Enter') { inp.action = true; actionJustPressed = true; }
    if (e.code === 'Escape') closeArcade();
  });
  window.addEventListener('keyup', (e) => {
    if (!active) return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') inp.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') inp.down = false;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') inp.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') inp.right = false;
    if (e.code === 'Space' || e.code === 'Enter') inp.action = false;
  });

  // אינטראקציה עם מכונת הארקייד (אסימון חד-פעמי לכל איפוס!)
  const getLabel = () => {
    if (unlocked) return '🕹️ שחק בארקייד';
    if (state.heldItem?.tag === 'arcade_token') return '🪙 הכנס אסימון לארקייד';
    return '🕹️ מכונת ארקייד';
  };
  const onArcadeInteract = () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למכונת הארקייד'); return; }
    if (!unlocked) {
      if (state.heldItem?.tag === 'arcade_token') {
        consumeHeldItem();
        unlocked = true;
        sfx.token();
        showToast('🪙 האסימון התקבל! הארקייד פתוח למשחק חופשי');
        openArcade();
      } else {
        playSimpleTone(220, 160, 0.09, 0.06, 'square');
        showToast('🪙 המכונה דורשת אסימון מוזהב כדי להתחיל לשחק');
      }
      return;
    }
    openArcade();
  };
  [deck, kickPanel, arcScr].forEach(p => registerInteractable(p, getLabel, onArcadeInteract, 4.2));

  // --- ציור מסך המשחקים ---
  const drawGameOver = (ctx, score, best) => {
    ctx.fillStyle = 'rgba(2,6,23,0.82)'; rRect(ctx, 110, 82, W - 220, 112, 14); ctx.fill();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; rRect(ctx, 110, 82, W - 220, 112, 14); ctx.stroke();
    ctx.fillStyle = '#f87171'; ctx.font = 'bold 26px sans-serif'; ctx.direction = 'ltr'; ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', W / 2, 116);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 15px monospace';
    ctx.fillText(`SCORE ${score}  |  BEST ${best}`, W / 2, 144);
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 13px sans-serif'; ctx.direction = 'rtl';
    ctx.fillText('לחץ על כפתור הפעולה לשחק שוב', W / 2, 174);
  };

  const drawActiveGame = (ctx, t) => {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#090d1a'); bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    if (mode === 'menu') {
      ctx.strokeStyle = 'rgba(56,189,248,0.12)'; ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 28) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy < H; gy += 28) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      ctx.fillStyle = '#facc15'; ctx.font = 'bold 23px sans-serif'; ctx.direction = 'ltr'; ctx.textAlign = 'center';
      ctx.fillText('ARCADE CLUB · FREE PLAY', W / 2, 34);
      ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 12px sans-serif'; ctx.direction = 'rtl';
      ctx.fillText('בחר משחק עם החצים ולחץ ▶ שחק', W / 2, 54);

      GAMES.forEach((g, idx) => {
        const gy = 72 + idx * 60, sel = idx === menuIdx;
        ctx.fillStyle = sel ? 'rgba(30,58,138,0.82)' : 'rgba(30,41,59,0.65)';
        rRect(ctx, 30, gy, W - 60, 50, 10); ctx.fill();
        ctx.strokeStyle = sel ? g.color : 'rgba(148,163,184,0.25)'; ctx.lineWidth = sel ? 3 : 1.5;
        rRect(ctx, 30, gy, W - 60, 50, 10); ctx.stroke();

        ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(g.icon, W - 58, gy + 33);
        ctx.direction = 'rtl'; ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px sans-serif'; ctx.fillText(g.title, W - 84, gy + 23);
        ctx.fillStyle = '#cbd5e1'; ctx.font = '12px sans-serif'; ctx.fillText(g.desc, W - 84, gy + 41);
        ctx.direction = 'ltr'; ctx.textAlign = 'left';
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 13px monospace'; ctx.fillText(`BEST ${getBest(g.key)}`, 44, gy + 30);
      });
      return;
    }

    if (mode === 'space') {
      ctx.fillStyle = '#94a3b8';
      for (let i = 0; i < 28; i++) ctx.fillRect(W - ((t * (70 + (i % 4) * 35) + i * 53) % W), 34 + (i * 19) % (H - 40), 2 + (i % 2) * 2, 2);
      if (sp.invuln <= 0 || Math.floor(t * 16) % 2 === 0) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.moveTo(34, sp.y - 5); ctx.lineTo(20 - Math.sin(t * 40) * 6, sp.y); ctx.lineTo(34, sp.y + 5); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.moveTo(74, sp.y); ctx.lineTo(38, sp.y - 14); ctx.lineTo(44, sp.y); ctx.lineTo(38, sp.y + 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.fillRect(46, sp.y - 3, 12, 6);
      }
      ctx.fillStyle = '#4ade80'; sp.bullets.forEach(b => { rRect(ctx, b.x - 10, b.y - 2.5, 20, 5, 2); ctx.fill(); });
      ctx.fillStyle = '#f43f5e'; sp.eBullets.forEach(b => { ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill(); });
      sp.enemies.forEach(en => {
        if (en.isUfo) {
          ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.ellipse(en.x, en.y, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ec4899'; ctx.beginPath(); ctx.arc(en.x, en.y - 3, 8, Math.PI, 0); ctx.fill();
        } else {
          ctx.fillStyle = '#78716c'; ctx.beginPath(); ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#57534e'; ctx.beginPath(); ctx.arc(en.x - 4, en.y - 3, 4, 0, Math.PI * 2); ctx.fill();
        }
      });
      sp.booms.forEach(b => {
        const p = b.age / 0.42;
        ctx.fillStyle = `rgba(251,146,60,${1 - p})`; ctx.beginPath(); ctx.arc(b.x, b.y, 8 + p * 22, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(0, 0, W, 28);
      ctx.direction = 'ltr'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = '#facc15'; ctx.fillText(`SCORE ${sp.score}  BEST ${getBest(GAMES[0].key)}`, 14, 19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ef4444'; ctx.fillText('❤️'.repeat(Math.max(0, sp.lives)), W - 14, 19);
      if (sp.over) drawGameOver(ctx, sp.score, getBest(GAMES[0].key));
    } else if (mode === 'runner') {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, W, 214);
      ctx.fillStyle = '#c49868'; ctx.fillRect(0, 214, W, H - 214);
      ctx.fillStyle = '#9c7448';
      for (let i = 0; i < 12; i++) ctx.fillRect(W - ((t * rn.speed + i * 48) % (W + 48)), 214, 2, H - 214);
      rn.coins.forEach(c => {
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(c.x, 212 - c.y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 2; ctx.stroke();
      });
      rn.obstacles.forEach(o => {
        if (o.type === 'leg') {
          ctx.fillStyle = '#78350f'; ctx.fillRect(o.x - 9, 214 - o.h, 18, o.h);
          ctx.fillStyle = '#b45309'; ctx.fillRect(o.x - 13, 214 - o.h, 26, 7);
        } else if (o.type === 'plant') {
          ctx.fillStyle = '#b45309'; ctx.fillRect(o.x - 9, 214 - 16, 18, 16);
          ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(o.x, 214 - 22, 12, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#ea580c'; ctx.beginPath(); ctx.arc(o.x, 214 - 11, 11, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 1.5; ctx.stroke();
        }
      });
      const ry = 214 - rn.y;
      ctx.fillStyle = '#0f172a'; rRect(ctx, 68, ry - 16, 36, 16, 6); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(80, ry - 14, 14, 4);
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(96, ry - 8, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(0, 0, W, 28);
      ctx.direction = 'ltr'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = '#4ade80'; ctx.fillText(`SCORE ${rn.score}  BEST ${getBest(GAMES[1].key)}`, 14, 19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#94a3b8'; ctx.fillText('DOUBLE JUMP OK', W - 14, 19);
      if (rn.over) drawGameOver(ctx, rn.score, getBest(GAMES[1].key));
    } else if (mode === 'bricks') {
      br.bricks.forEach(b => {
        if (!b.alive) return;
        ctx.fillStyle = b.col; rRect(ctx, b.x, b.y, b.w, b.h, 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 3);
      });
      ctx.fillStyle = '#38bdf8'; rRect(ctx, br.px - br.pw / 2, 236, br.pw, 12, 6); ctx.fill();
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(br.px - br.pw / 2 + 10, 238, br.pw - 20, 3);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(br.bx, br.by, 6.5, 0, Math.PI * 2); ctx.fill();
      if (!br.launched && !br.over) {
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 14px sans-serif'; ctx.direction = 'rtl'; ctx.textAlign = 'center';
        ctx.fillText('לחץ ⚪ שגר כדי להתחיל!', W / 2, 185);
      }
      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(0, 0, W, 28);
      ctx.direction = 'ltr'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = '#facc15'; ctx.fillText(`LVL ${br.level}  SCORE ${br.score}  BEST ${getBest(GAMES[2].key)}`, 14, 19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ef4444'; ctx.fillText('❤️'.repeat(Math.max(0, br.lives)), W - 14, 19);
      if (br.over) drawGameOver(ctx, br.score, getBest(GAMES[2].key));
    }
  };

  const drawAttract = (ctx, t) => {
    ctx.fillStyle = '#030712'; ctx.fillRect(0, 0, W, H);
    if (!state.powerOn) return;
    ctx.fillStyle = '#64748b';
    for (let i = 0; i < 24; i++) ctx.fillRect((i * 53) % W, (t * 48 + i * 31) % H, 2, 2);

    const ox = Math.sin(t * 2.2) * 44;
    const rowCols = ['#ec4899', '#38bdf8', '#22c55e'];
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = rowCols[r];
      for (let c = 0; c < 6; c++) {
        const ax = 90 + c * 56 + ox, ay = 46 + r * 32;
        ctx.fillRect(ax - 12, ay - 7, 24, 14);
        ctx.fillRect(ax - 17, ay, 6, 7); ctx.fillRect(ax + 11, ay, 6, 7);
      }
    }
    const sx = W / 2 + Math.cos(t * 2.6) * 120;
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.moveTo(sx, 212); ctx.lineTo(sx - 18, 236); ctx.lineTo(sx + 18, 236); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4ade80'; ctx.fillRect(sx - 3, 212 - ((t * 220) % 160), 6, 16);

    ctx.fillStyle = '#facc15'; ctx.font = 'bold 16px monospace'; ctx.direction = 'ltr'; ctx.textAlign = 'left';
    ctx.fillText(`HI-SCORE ${Math.max(getBest(GAMES[0].key), getBest(GAMES[1].key), getBest(GAMES[2].key), 500)}`, 18, 24);
    if (Math.floor(t * 2.5) % 2 === 0) {
      ctx.fillStyle = unlocked ? '#4ade80' : '#38bdf8';
      ctx.font = 'bold 24px monospace'; ctx.textAlign = 'center';
      ctx.fillText(unlocked ? 'FREE PLAY · PRESS START' : 'INSERT TOKEN', W / 2, 174);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    for (let py = 0; py < H; py += 5) ctx.fillRect(0, py, W, 1);
  };

  let attractAccum = 0;
  const scrPos = new THREE.Vector3();
  const scrQuat = new THREE.Quaternion();
  const scrNorm = new THREE.Vector3();

  addUpdater((dt, t) => {
    if (!state.powerOn && active) {
      closeArcade();
      showToast('🔌 החשמל נפל באמצע המשחק!');
    }

    if (!active) {
      attractAccum += dt;
      if (attractAccum >= 0.09) {
        attractAccum = 0;
        drawAttract(arcCtx, t);
        arcTex.needsUpdate = true;
      }
      return;
    }

    // מיקום מצלמה מדויק מול מסך ה-CRT של מכונת הארקייד (מותאם לפורטרט ולמחשב)
    arcScr.getWorldPosition(scrPos);
    arcScr.getWorldQuaternion(scrQuat);
    scrNorm.set(0, 0, 1).applyQuaternion(scrQuat);
    const aspect = state.camera.aspect || 1;
    const tanV = Math.tan((state.camera.fov * Math.PI) / 360);
    const distH = 0.30 / (tanV * aspect);
    const dist = Math.max(0.54, Math.min(1.08, Math.max(distH, 0.56)));
    const camTarget = scrPos.clone().addScaledVector(scrNorm, dist);
    state.camera.position.lerp(camTarget, Math.min(1, dt * 10));
    state.camera.lookAt(scrPos.x, aspect < 1 ? scrPos.y - 0.045 : scrPos.y, scrPos.z);

    if (navCooldown > 0) navCooldown -= dt;

    if (mode === 'menu') {
      if ((inp.up || inp.left) && navCooldown <= 0) { menuIdx = (menuIdx + GAMES.length - 1) % GAMES.length; navCooldown = 0.22; sfx.select(); }
      else if ((inp.down || inp.right) && navCooldown <= 0) { menuIdx = (menuIdx + 1) % GAMES.length; navCooldown = 0.22; sfx.select(); }
      if (actionJustPressed) startGame(GAMES[menuIdx].id);
    } else if (mode === 'space') {
      if (sp.over) {
        if (actionJustPressed) startGame('space');
      } else {
        const spd = 195;
        if (inp.up) sp.y -= spd * dt;
        if (inp.down) sp.y += spd * dt;
        sp.y = Math.max(36, Math.min(H - 26, sp.y));
        if (sp.invuln > 0) sp.invuln -= dt;
        if (sp.fireCd > 0) sp.fireCd -= dt;
        if ((inp.action || actionJustPressed) && sp.fireCd <= 0) { sp.bullets.push({ x: 78, y: sp.y }); sp.fireCd = 0.21; sfx.shoot(); }
        sp.spawnCd -= dt;
        if (sp.spawnCd <= 0) {
          sp.wave = 1 + Math.floor(sp.score / 500);
          sp.spawnCd = Math.max(0.45, 1.15 - sp.wave * 0.08);
          const isUfo = Math.random() < 0.6;
          sp.enemies.push({ x: W + 22, y: 42 + Math.random() * (H - 76), vx: -(85 + sp.wave * 14 + Math.random() * 45), r: isUfo ? 15 : 13, isUfo, phase: Math.random() * 6, shootCd: 1.4 + Math.random() * 1.4 });
        }
        for (let i = sp.bullets.length - 1; i >= 0; i--) { sp.bullets[i].x += 390 * dt; if (sp.bullets[i].x > W + 15) sp.bullets.splice(i, 1); }
        for (let i = sp.enemies.length - 1; i >= 0; i--) {
          const en = sp.enemies[i]; en.x += en.vx * dt;
          if (en.isUfo) {
            en.y += Math.sin(en.phase + en.x * 0.03) * 52 * dt; en.shootCd -= dt;
            if (en.shootCd <= 0 && en.x < W - 40 && en.x > 130) { sp.eBullets.push({ x: en.x - 12, y: en.y }); en.shootCd = 2.0; }
          }
          let killed = false;
          for (let j = sp.bullets.length - 1; j >= 0; j--) {
            if (Math.hypot(sp.bullets[j].x - en.x, sp.bullets[j].y - en.y) < en.r + 10) {
              sp.bullets.splice(j, 1); sp.booms.push({ x: en.x, y: en.y, age: 0 });
              sp.score += en.isUfo ? 100 : 50; saveBest(GAMES[0].key, sp.score); sfx.hit(); killed = true; break;
            }
          }
          if (killed) { sp.enemies.splice(i, 1); continue; }
          if (sp.invuln <= 0 && Math.hypot(54 - en.x, sp.y - en.y) < en.r + 14) {
            sp.enemies.splice(i, 1); sp.booms.push({ x: 54, y: sp.y, age: 0 });
            sp.lives--; sp.invuln = 1.4; sfx.hit();
            if (sp.lives <= 0) { sp.over = true; sfx.over(); }
            continue;
          }
          if (en.x < -28) sp.enemies.splice(i, 1);
        }
        for (let i = sp.eBullets.length - 1; i >= 0; i--) {
          const b = sp.eBullets[i]; b.x -= 210 * dt;
          if (sp.invuln <= 0 && Math.hypot(54 - b.x, sp.y - b.y) < 15) {
            sp.eBullets.splice(i, 1); sp.lives--; sp.invuln = 1.4; sfx.hit();
            if (sp.lives <= 0) { sp.over = true; sfx.over(); }
            continue;
          }
          if (b.x < -12) sp.eBullets.splice(i, 1);
        }
        for (let i = sp.booms.length - 1; i >= 0; i--) { sp.booms[i].age += dt; if (sp.booms[i].age > 0.42) sp.booms.splice(i, 1); }
      }
    } else if (mode === 'runner') {
      if (rn.over) {
        if (actionJustPressed || inp.up) startGame('runner');
      } else {
        rn.speed = Math.min(370, rn.speed + dt * 7);
        rn.dist += rn.speed * dt * 0.06;
        rn.score = Math.floor(rn.dist) + rn.bonus;
        if (actionJustPressed || (inp.up && rn.jumps === 0)) {
          if (rn.jumps < 2) { rn.vy = 340; rn.jumps++; sfx.jump(); }
        }
        rn.vy -= 1040 * dt; rn.y += rn.vy * dt;
        if (rn.y <= 0) { rn.y = 0; rn.vy = 0; rn.jumps = 0; }
        rn.obsCd -= dt;
        if (rn.obsCd <= 0) {
          rn.obsCd = Math.max(0.72, 1.55 - (rn.speed - 200) * 0.003) + Math.random() * 0.55;
          const type = ['leg', 'plant', 'ball'][Math.floor(Math.random() * 3)];
          rn.obstacles.push({ x: W + 30, type, w: type === 'plant' ? 24 : 20, h: type === 'leg' ? 36 : (type === 'plant' ? 30 : 22) });
        }
        rn.coinCd -= dt;
        if (rn.coinCd <= 0) { rn.coinCd = 1.05 + Math.random() * 0.9; rn.coins.push({ x: W + 25, y: 26 + Math.random() * 68 }); }
        const px = 86, py = 212 - rn.y;
        for (let i = rn.obstacles.length - 1; i >= 0; i--) {
          const o = rn.obstacles[i]; o.x -= rn.speed * dt;
          if (Math.abs(px - o.x) < o.w * 0.55 + 14 && (212 - py) < o.h - 4) { rn.over = true; saveBest(GAMES[1].key, rn.score); sfx.over(); }
          if (o.x < -30) rn.obstacles.splice(i, 1);
        }
        for (let i = rn.coins.length - 1; i >= 0; i--) {
          const c = rn.coins[i]; c.x -= rn.speed * dt;
          if (Math.hypot(px - c.x, (py - 10) - (212 - c.y)) < 24) { rn.bonus += 25; rn.score = Math.floor(rn.dist) + rn.bonus; saveBest(GAMES[1].key, rn.score); sfx.coin(); rn.coins.splice(i, 1); continue; }
          if (c.x < -20) rn.coins.splice(i, 1);
        }
        saveBest(GAMES[1].key, rn.score);
      }
    } else if (mode === 'bricks') {
      if (br.over) {
        if (actionJustPressed) startGame('bricks');
      } else {
        if (inp.left) br.px -= 290 * dt;
        if (inp.right) br.px += 290 * dt;
        br.px = Math.max(br.pw / 2 + 8, Math.min(W - br.pw / 2 - 8, br.px));
        if (!br.launched) {
          br.bx = br.px; br.by = 228;
          if (actionJustPressed || inp.up) { br.launched = true; br.vx = (Math.random() < 0.5 ? -1 : 1) * (145 + br.level * 15); br.vy = -(195 + br.level * 15); sfx.bounce(); }
        } else {
          br.bx += br.vx * dt; br.by += br.vy * dt;
          if (br.bx < 10) { br.bx = 10; br.vx = Math.abs(br.vx); sfx.bounce(); }
          if (br.bx > W - 10) { br.bx = W - 10; br.vx = -Math.abs(br.vx); sfx.bounce(); }
          if (br.by < 34) { br.by = 34; br.vy = Math.abs(br.vy); sfx.bounce(); }
          if (br.vy > 0 && br.by >= 232 && br.by <= 246 && Math.abs(br.bx - br.px) <= br.pw / 2 + 7) {
            const offset = (br.bx - br.px) / (br.pw / 2), spd = Math.hypot(br.vx, br.vy);
            br.vx = offset * spd * 0.85; br.vy = -Math.sqrt(Math.max(12000, spd * spd - br.vx * br.vx));
            br.by = 231; br.combo = 0; sfx.bounce();
          }
          let remaining = 0;
          for (const b of br.bricks) {
            if (!b.alive) continue;
            remaining++;
            if (br.bx + 6 > b.x && br.bx - 6 < b.x + b.w && br.by + 6 > b.y && br.by - 6 < b.y + b.h) {
              b.alive = false; remaining--; br.vy *= -1; br.combo++; br.score += 20 + br.combo * 5;
              saveBest(GAMES[2].key, br.score); sfx.brick(br.combo); break;
            }
          }
          if (remaining === 0) { br.level++; br.launched = false; buildBricks(); sfx.start(); }
          if (br.by > H + 12) { br.lives--; br.launched = false; br.combo = 0; sfx.hit(); if (br.lives <= 0) { br.over = true; sfx.over(); } }
        }
      }
    }

    actionJustPressed = false;
    drawActiveGame(arcCtx, t);
    arcTex.needsUpdate = true;
  });
}
