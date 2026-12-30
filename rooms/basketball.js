import {
  THREE, state, addCollider, registerInteractable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import { getMats, makeBox, makeRoundedBox } from './base.js';
import { playSimpleTone } from './basement_games.js';

function createCourtTexture() {
  const W = 512, H = 512;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, W - 26, H - 26);

  const padX = 36, padY = 30;
  const cw = W - padX * 2, ch = H - padY * 2;
  const cx = W / 2;
  const hoopY = H - padY - 46;

  const keyW = 144, keyH = 196;
  ctx.fillStyle = '#9a4a2e';
  ctx.fillRect(cx - keyW / 2, H - padY - keyH, keyW, keyH);

  ctx.beginPath();
  ctx.arc(cx, H - padY - keyH, keyW / 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(154, 74, 46, 0.45)';
  ctx.fill();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.strokeRect(padX, padY, cw, ch);

  ctx.beginPath();
  ctx.arc(cx, padY, 56, 0, Math.PI);
  ctx.stroke();

  ctx.strokeRect(cx - keyW / 2, H - padY - keyH, keyW, keyH);
  ctx.beginPath();
  ctx.arc(cx, H - padY - keyH, keyW / 2, Math.PI, 0);
  ctx.stroke();
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.arc(cx, H - padY - keyH, keyW / 2, 0, Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);

  const arcR = 204;
  const cornerX = 62;
  const cornerJoinY = hoopY - Math.sqrt(Math.max(1, arcR * arcR - (cx - cornerX) * (cx - cornerX)));
  ctx.beginPath();
  ctx.moveTo(cornerX, H - padY);
  ctx.lineTo(cornerX, cornerJoinY);
  const startAng = Math.atan2(cornerJoinY - hoopY, cornerX - cx);
  const endAng = Math.atan2(cornerJoinY - hoopY, (W - cornerX) - cx);
  ctx.arc(cx, hoopY, arcR, startAng, endAng, false);
  ctx.lineTo(W - cornerX, H - padY);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, hoopY, 34, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VILLA 26', cx, H - padY - keyH / 2);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBackboardTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = 'rgba(241, 245, 249, 0.35)';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 152);
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 6;
  ctx.strokeRect(92, 68, 72, 56);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBasketballHUD() {
  const wrap = document.createElement('div');
  wrap.id = 'bb-hud';
  wrap.className = 'hidden';
  wrap.style.cssText = [
    'position:fixed',
    'left:50%',
    'bottom:max(22px, env(safe-area-inset-bottom))',
    'transform:translateX(-50%)',
    'z-index:55',
    'width:min(360px, 92vw)',
    'background:rgba(15, 23, 42, 0.88)',
    'border:1.5px solid rgba(56, 189, 248, 0.45)',
    'border-radius:18px',
    'padding:12px 14px',
    'backdrop-filter:blur(8px)',
    'box-shadow:0 12px 32px rgba(0,0,0,0.55)',
    'display:flex',
    'flex-direction:column',
    'gap:10px',
    'color:#f8fafc',
    'touch-action:manipulation'
  ].join(';');

  const topRow = document.createElement('div');
  topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:800;';
  const streakEl = document.createElement('div');
  const levelEl = document.createElement('div');
  levelEl.style.cssText = 'font-size:12px;color:#38bdf8;';
  topRow.appendChild(streakEl);
  topRow.appendChild(levelEl);

  // מד התזמון
  const bar = document.createElement('div');
  bar.style.cssText = 'position:relative;width:100%;height:26px;background:#1e293b;border-radius:999px;overflow:hidden;border:2px solid #475569;cursor:pointer;';

  const yellowZone = document.createElement('div');
  yellowZone.style.cssText = 'position:absolute;top:0;bottom:0;background:rgba(250,204,21,0.55);pointer-events:none;';
  bar.appendChild(yellowZone);

  const greenZone = document.createElement('div');
  greenZone.style.cssText = 'position:absolute;top:0;bottom:0;background:rgba(34,197,94,0.88);border-left:2px solid #dcfce7;border-right:2px solid #dcfce7;pointer-events:none;';
  bar.appendChild(greenZone);

  const cursor = document.createElement('div');
  cursor.style.cssText = 'position:absolute;top:-2px;bottom:-2px;width:6px;margin-left:-3px;background:#ffffff;border-radius:4px;box-shadow:0 0 10px #ffffff;pointer-events:none;';
  bar.appendChild(cursor);

  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:10px;';

  const shootBtn = document.createElement('button');
  shootBtn.textContent = '🏀 זרוק!';
  shootBtn.style.cssText = 'flex:2;padding:12px;border:none;border-radius:12px;background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;font-size:17px;font-weight:900;cursor:pointer;box-shadow:0 4px 14px rgba(234,88,12,0.5);';

  const exitBtn = document.createElement('button');
  exitBtn.textContent = '✖ צא';
  exitBtn.style.cssText = 'flex:1;padding:12px;border:none;border-radius:12px;background:#334155;color:#f8fafc;font-size:15px;font-weight:800;cursor:pointer;';

  btnRow.appendChild(shootBtn);
  btnRow.appendChild(exitBtn);

  wrap.appendChild(topRow);
  wrap.appendChild(bar);
  wrap.appendChild(btnRow);
  document.body.appendChild(wrap);

  return { wrap, streakEl, levelEl, bar, yellowZone, greenZone, cursor, shootBtn, exitBtn };
}

export function initBasketball() {
  const { oak, matteBlack } = getMats();

  const minX = 7.4, maxX = 15.0;
  const minZ = 6.2, maxZ = 14.8;
  const cx = (minX + maxX) / 2; // 11.2
  const cz = (minZ + maxZ) / 2; // 10.5
  const cW = maxX - minX;
  const cD = maxZ - minZ;

  const hoopX = cx;
  const hoopZ = 14.35;
  const rimY = 3.05;
  const rimZ = hoopZ - 0.65; // 13.70
  const rimR = 0.28;

  // --- 1. משטח המגרש ---
  const court = new THREE.Mesh(
    new THREE.BoxGeometry(cW, 0.05, cD),
    new THREE.MeshStandardMaterial({ map: createCourtTexture(), roughness: 0.84 })
  );
  court.position.set(cx, 0.01, cz);
  court.receiveShadow = true;
  state.scene.add(court);

  // --- 2. כלוב רשת עם 2 פתחים (מערב וצפון להקפת החצר) ---
  const cageH = 4.0;
  const netMat = new THREE.MeshBasicMaterial({
    color: 0x1e293b, wireframe: true, transparent: true, opacity: 0.36
  });

  const addFenceWallZ = (x1, x2, z) => {
    const len = x2 - x1, midX = (x1 + x2) / 2;
    const steps = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= steps; i++) {
      makeBox(0.075, cageH, 0.075, matteBlack, x1 + (len * i) / steps, cageH / 2, z, false, true);
    }
    makeBox(len, 0.06, 0.06, matteBlack, midX, cageH, z, false, false);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, cageH - 0.1, Math.round(len * 2.5), 10), netMat);
    mesh.position.set(midX, cageH / 2, z);
    mesh.userData.ignoreRaycast = true;
    state.scene.add(mesh);
    addCollider(midX, cageH / 2, z, len, cageH, 0.16);
  };

  const addFenceWallX = (z1, z2, x) => {
    const len = z2 - z1, midZ = (z1 + z2) / 2;
    const steps = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= steps; i++) {
      makeBox(0.075, cageH, 0.075, matteBlack, x, cageH / 2, z1 + (len * i) / steps, false, true);
    }
    makeBox(0.06, 0.06, len, matteBlack, x, cageH, midZ, false, false);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, cageH - 0.1, Math.round(len * 2.5), 10), netMat);
    mesh.rotation.y = Math.PI / 2;
    mesh.position.set(x, cageH / 2, midZ);
    mesh.userData.ignoreRaycast = true;
    state.scene.add(mesh);
    addCollider(x, cageH / 2, midZ, 0.16, cageH, len);
  };

  addFenceWallZ(minX, maxX, maxZ);
  addFenceWallX(minZ, maxZ, maxX);

  // צפון עם פתח יציאה (x = 10.0..12.4)
  addFenceWallZ(minX, 10.0, minZ);
  addFenceWallZ(12.4, maxX, minZ);
  makeBox(2.45, 0.08, 0.08, matteBlack, 11.2, 2.45, minZ, false, true);
  makeBox(2.45, 0.06, 0.06, matteBlack, 11.2, cageH, minZ, false, false);
  const topNorthNet = new THREE.Mesh(new THREE.PlaneGeometry(2.4, cageH - 2.45, 6, 4), netMat);
  topNorthNet.position.set(11.2, 2.45 + (cageH - 2.45) / 2, minZ);
  topNorthNet.userData.ignoreRaycast = true;
  state.scene.add(topNorthNet);

  // מערב עם פתח כניסה (z = 7.6..9.8)
  addFenceWallX(minZ, 7.6, minX);
  addFenceWallX(9.8, maxZ, minX);
  makeBox(0.08, 0.08, 2.25, matteBlack, minX, 2.45, 8.7, false, true);
  makeBox(0.06, 0.06, 2.25, matteBlack, minX, cageH, 8.7, false, false);
  const topGateNet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, cageH - 2.45, 6, 4), netMat);
  topGateNet.rotation.y = Math.PI / 2;
  topGateNet.position.set(minX, 2.45 + (cageH - 2.45) / 2, 8.7);
  topGateNet.userData.ignoreRaycast = true;
  state.scene.add(topGateNet);

  // --- 3. עמוד סל, לוח זכוכית, טבעת ורשת ---
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 3.65, 12), poleMat);
  pole.position.set(hoopX, 1.825, hoopZ + 0.12); pole.castShadow = true; state.scene.add(pole);
  addCollider(hoopX, 1.825, hoopZ + 0.12, 0.28, 3.65, 0.28);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.45), poleMat);
  arm.position.set(hoopX, rimY + 0.35, hoopZ - 0.06); state.scene.add(arm);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.82, 1.12, 0.06),
    new THREE.MeshStandardMaterial({ map: createBackboardTex(), transparent: true, opacity: 0.78, roughness: 0.15 })
  );
  board.position.set(hoopX, rimY + 0.35, hoopZ - 0.26); state.scene.add(board);
  addCollider(hoopX, rimY + 0.35, hoopZ - 0.26, 1.82, 1.12, 0.12);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(rimR, 0.026, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.65, roughness: 0.3 })
  );
  rim.rotation.x = Math.PI / 2; rim.position.set(hoopX, rimY, rimZ); state.scene.add(rim);

  const net = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR, rimR * 0.56, 0.46, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })
  );
  net.position.set(hoopX, rimY - 0.24, rimZ); state.scene.add(net);

  // --- 4. לוח תוצאות (רצף נוכחי + שיא רצף) ---
  const sbCv = document.createElement('canvas');
  sbCv.width = 256; sbCv.height = 128;
  const sctx = sbCv.getContext('2d');
  const sbTex = new THREE.CanvasTexture(sbCv);
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.88), new THREE.MeshBasicMaterial({ map: sbTex }));
  sb.position.set(hoopX, rimY + 1.48, hoopZ - 0.22); sb.rotation.y = Math.PI; state.scene.add(sb);

  let streak = 0;
  let bestStreak = Number(localStorage.getItem('hs_bb_best_streak') || 0);

  const drawScore = () => {
    sctx.fillStyle = '#090d16'; sctx.fillRect(0, 0, 256, 128);
    sctx.strokeStyle = streak >= 3 ? '#f97316' : '#38bdf8';
    sctx.lineWidth = 6; sctx.strokeRect(4, 4, 248, 120);
    sctx.textAlign = 'center';
    sctx.fillStyle = '#facc15'; sctx.font = 'bold 40px monospace';
    sctx.fillText(`STREAK: ${streak}`, 128, 54);
    sctx.fillStyle = streak >= 3 ? '#fb923c' : '#38bdf8'; sctx.font = 'bold 22px monospace';
    sctx.fillText(streak >= 3 ? `🔥 ON FIRE! BEST ${bestStreak}` : `BEST STREAK: ${bestStreak}`, 128, 100);
    sbTex.needsUpdate = true;
  };
  drawScore();

  // --- 5. פרוז׳קטור לילה + ספסל שחקנים ---
  const flX = minX + 0.15, flZ = maxZ - 0.15;
  makeBox(0.10, 4.6, 0.10, matteBlack, flX, 2.3, flZ, true, true);
  const headGrp = new THREE.Group();
  headGrp.position.set(flX + 0.18, 4.55, flZ - 0.18);
  headGrp.rotation.y = Math.PI * 0.25; headGrp.rotation.x = 0.42;
  state.scene.add(headGrp);

  headGrp.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.12), matteBlack));
  const floodPanelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.0, roughness: 0.2 });
  const floodPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.18), floodPanelMat);
  floodPanel.position.z = -0.065; floodPanel.rotation.y = Math.PI; headGrp.add(floodPanel);

  const floodLight = new THREE.PointLight(0xeef6ff, 0, 18, 1.25);
  floodLight.position.set(10.2, 4.3, 11.4);
  state.scene.add(floodLight);

  let floodOverride = null;
  const swFlood = makeRoundedBox(0.12, 0.18, 0.08, 0.01, matteBlack, flX + 0.07, 1.32, flZ);
  registerInteractable(swFlood, () => (floodLight.intensity > 0.5 ? '💡 כבה פרוז׳קטור מגרש' : '🏀 הדלק פרוז׳קטור מגרש'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל לפרוז׳קטור'); return; }
    floodOverride = !(floodLight.intensity > 0.5);
    playSimpleTone(floodOverride ? 720 : 420, floodOverride ? 980 : 300, 0.08, 0.06);
    showToast(floodOverride ? '🏀 המגרש מואר — אפשר לשחק גם בלילה!' : '💡 הפרוז׳קטור כובה');
  }, 4.5);

  const bx = minX + 0.42, bz = 11.8;
  const benchSeat = makeRoundedBox(0.42, 0.06, 1.65, 0.02, oak, bx, 0.45, bz, { col: true });
  for (const lz of [-0.62, 0.62]) makeBox(0.36, 0.42, 0.06, matteBlack, bx, 0.21, bz + lz, false, true);
  registerInteractable(benchSeat, '🏀 שב על ספסל השחקנים', () => {
    sitPlayer({ seatPos: new THREE.Vector3(bx + 0.05, 1.16, bz), yaw: -Math.PI / 2, pitch: 0.05, standLabel: '🧍 קום מהספסל', toast: '🏀 פסק זמן קצר' });
  }, 4.5);

  // --- 6. כדורסל על קו העונשין + מצב משחק זריקות רצף ---
  const ftX = hoopX;
  const ftZ = 10.65; // קו העונשין (~3 מ׳ מהטבעת)

  const bCv = document.createElement('canvas');
  bCv.width = 128; bCv.height = 128;
  const bctx = bCv.getContext('2d');
  bctx.fillStyle = '#ea580c'; bctx.fillRect(0, 0, 128, 128);
  bctx.strokeStyle = '#1c1917'; bctx.lineWidth = 4;
  bctx.beginPath(); bctx.moveTo(0, 64); bctx.lineTo(128, 64); bctx.moveTo(64, 0); bctx.lineTo(64, 128); bctx.stroke();
  const ballTex = new THREE.CanvasTexture(bCv);

  const ballHome = new THREE.Vector3(ftX, 0.18, ftZ);
  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 18, 18),
    new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.55 })
  );
  ballMesh.position.copy(ballHome);
  ballMesh.castShadow = true;
  state.scene.add(ballMesh);

  // טבעת סימון עדינה על קו העונשין סביב הכדור
  const spotRing = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.30, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  spotRing.rotation.x = -Math.PI / 2;
  spotRing.position.set(ftX, 0.042, ftZ);
  spotRing.userData.ignoreRaycast = true;
  state.scene.add(spotRing);

  const hud = createBasketballHUD();

  let inGame = false;
  let phase = 'aim'; // 'aim' | 'flight' | 'resolve'
  let cursorPos = 0.15;
  let cursorDir = 1;
  let cursorSpeed = 0.85;
  let sweetCenter = 0.5;
  let sweetHalf = 0.14;
  let yellowHalf = 0.22;

  let shotAnim = null;
  let resolveTimer = 0;
  let netBounce = 0;

  const camTargetPos = new THREE.Vector3(ftX, 1.72, ftZ - 0.55);
  const camLookAt = new THREE.Vector3(hoopX, 2.65, rimZ);

  const setupNextShot = () => {
    phase = 'aim';
    ballMesh.position.set(ftX, 1.48, ftZ - 0.05);
    ballMesh.rotation.set(0, 0, 0);

    // עקומת קושי הדרגתית: זריקה ראשונה קלה מאוד, כל קליעה מצמצמת את הירוק ומאיצה את הסמן
    sweetHalf = Math.max(0.042, 0.14 - streak * 0.014);
    yellowHalf = sweetHalf + Math.max(0.04, 0.08 - streak * 0.005);
    cursorSpeed = Math.min(2.35, 0.82 + streak * 0.15);
    sweetCenter = streak < 2 ? 0.5 : (0.26 + Math.random() * 0.48);

    cursorPos = Math.random() < 0.5 ? 0.05 : 0.95;
    cursorDir = cursorPos < 0.5 ? 1 : -1;

    const gLeft = Math.max(0, (sweetCenter - sweetHalf) * 100);
    const gWidth = Math.min(100 - gLeft, sweetHalf * 2 * 100);
    hud.greenZone.style.left = gLeft + '%';
    hud.greenZone.style.width = gWidth + '%';

    const yLeft = Math.max(0, (sweetCenter - yellowHalf) * 100);
    const yWidth = Math.min(100 - yLeft, yellowHalf * 2 * 100);
    hud.yellowZone.style.left = yLeft + '%';
    hud.yellowZone.style.width = yWidth + '%';

    hud.streakEl.textContent = streak >= 3 ? `🔥 רצף: ${streak} | שיא: ${bestStreak}` : `🏀 רצף: ${streak} | שיא: ${bestStreak}`;
    const lvl = streak === 0 ? 'חימום' : streak < 3 ? 'מתחמם' : streak < 6 ? 'חד!' : streak < 10 ? 'כוכב!' : 'אגדת NBA';
    hud.levelEl.textContent = `רמה ${streak + 1} · ${lvl}`;
    hud.shootBtn.disabled = false;
    hud.shootBtn.style.opacity = '1';
  };

  const exitGame = () => {
    if (!inGame) return;
    inGame = false;
    state.inComputer = false;
    hud.wrap.classList.add('hidden');
    ballMesh.position.copy(ballHome);
    shotAnim = null;
    showToast('🏀 יצאת ממשחק הזריקות');
  };

  const startGame = () => {
    if (inGame) return;
    inGame = true;
    state.inComputer = true;
    hud.wrap.classList.remove('hidden');
    setupNextShot();
    showToast('🏀 עצור את הסמן בירוק וצור רצף!');
  };

  const fireShot = () => {
    if (!inGame || phase !== 'aim') return;
    phase = 'flight';
    hud.shootBtn.disabled = true;
    hud.shootBtn.style.opacity = '0.55';

    const err = Math.abs(cursorPos - sweetCenter);
    let outcome = 'miss'; // 'swish' | 'lucky' | 'rim_miss' | 'miss'
    if (err <= sweetHalf) {
      outcome = 'swish';
    } else if (err <= yellowHalf) {
      outcome = Math.random() < 0.42 ? 'lucky' : 'rim_miss';
    } else {
      outcome = 'miss';
    }

    const p0 = new THREE.Vector3(ftX, 1.48, ftZ - 0.05);
    const side = cursorPos < sweetCenter ? -1 : 1;
    const target = (outcome === 'swish' || outcome === 'lucky')
      ? new THREE.Vector3(hoopX, rimY, rimZ)
      : new THREE.Vector3(hoopX + side * (outcome === 'rim_miss' ? 0.30 : 0.55), rimY + 0.08, rimZ + (outcome === 'rim_miss' ? -0.15 : 0.25));

    shotAnim = {
      t: 0,
      dur: 0.72,
      p0,
      target,
      peakY: rimY + (outcome === 'swish' ? 1.15 : 1.05),
      outcome,
      side,
      stage: 'arc'
    };
    playSimpleTone(320, 460, 0.08, 0.05);
  };

  registerInteractable(ballMesh, '🏀 התחל משחק זריקות (קו עונשין)', startGame, 4.5);

  hud.shootBtn.addEventListener('click', (e) => { e.stopPropagation(); fireShot(); });
  hud.bar.addEventListener('pointerdown', (e) => { e.stopPropagation(); fireShot(); });
  hud.exitBtn.addEventListener('click', (e) => { e.stopPropagation(); exitGame(); });

  // יציאה בטוחה גם עם Escape או כפתור חילוץ
  window.addEventListener('keydown', (e) => {
    if (!inGame) return;
    if (e.code === 'Escape') exitGame();
    if (e.code === 'Space') { e.preventDefault(); fireShot(); }
  });
  const rescueBtn = document.getElementById('btn-rescue');
  if (rescueBtn) rescueBtn.addEventListener('click', exitGame);

  // --- 7. לולאת עדכון ---
  let lastMode = state.timeMode;
  addUpdater((dt, t) => {
    if (state.timeMode !== lastMode) {
      lastMode = state.timeMode;
      floodOverride = null;
    }
    const wantFlood = state.powerOn && (floodOverride !== null ? floodOverride : state.timeMode === 'night');
    const targetF = wantFlood ? 1.0 : 0.0;
    const curF = floodPanelMat.emissiveIntensity;
    if (Math.abs(curF - targetF * 1.6) >= 0.01) {
      const nextF = curF + (targetF * 1.6 - curF) * Math.min(1, dt * 4);
      floodPanelMat.emissiveIntensity = nextF;
      floodLight.intensity = (nextF / 1.6) * 22.0;
    }

    if (netBounce > 0) {
      netBounce = Math.max(0, netBounce - dt * 3);
      net.scale.set(1 + Math.sin(netBounce * 12) * 0.2, 1, 1 + Math.sin(netBounce * 12) * 0.2);
    }

    if (!inGame) {
      spotRing.material.opacity = 0.55 + Math.sin(t * 3) * 0.2;
      return;
    }

    // נעילת מצלמה חלקה מול הסל
    state.camera.position.lerp(camTargetPos, Math.min(1, dt * 8));
    state.camera.lookAt(camLookAt);

    if (phase === 'aim') {
      cursorPos += cursorDir * dt * cursorSpeed;
      if (cursorPos >= 1) { cursorPos = 1; cursorDir = -1; }
      else if (cursorPos <= 0) { cursorPos = 0; cursorDir = 1; }
      hud.cursor.style.left = (cursorPos * 100) + '%';
      ballMesh.position.y = 1.48 + Math.sin(t * 3.5) * 0.025;
    } else if (phase === 'flight' && shotAnim) {
      shotAnim.t += dt;
      ballMesh.rotation.x -= dt * 11;

      if (shotAnim.stage === 'arc') {
        const u = Math.min(1, shotAnim.t / shotAnim.dur);
        const x = THREE.MathUtils.lerp(shotAnim.p0.x, shotAnim.target.x, u);
        const z = THREE.MathUtils.lerp(shotAnim.p0.z, shotAnim.target.z, u);
        // קשת פרבולית נקייה שמגיעה בדיוק ל-target ב-u = 1
        const baseLinY = THREE.MathUtils.lerp(shotAnim.p0.y, shotAnim.target.y, u);
        const arcBoost = 4 * u * (1 - u) * (shotAnim.peakY - (shotAnim.p0.y + shotAnim.target.y) * 0.5);
        ballMesh.position.set(x, baseLinY + arcBoost, z);

        if (u >= 1) {
          shotAnim.stage = 'after';
          shotAnim.t = 0;
          if (shotAnim.outcome === 'swish' || shotAnim.outcome === 'lucky') {
            streak += 1;
            if (streak > bestStreak) {
              bestStreak = streak;
              localStorage.setItem('hs_bb_best_streak', String(bestStreak));
            }
            netBounce = 1.0;
            drawScore();
            playSimpleTone(640, 960, 0.14, 0.08);
            playSimpleTone(960, 1280, 0.16, 0.07, 'triangle', 0.07);
            showToast(shotAnim.outcome === 'lucky'
              ? `😮 פגע בטבעת ונכנס!! רצף ${streak}`
              : (streak >= 3 ? `🔥 סוויש!! ON FIRE x${streak}` : `🏀 סוויש נקי! רצף ${streak}`));
          } else {
            const oldStreak = streak;
            streak = 0;
            drawScore();
            playSimpleTone(180, 110, 0.14, 0.08, 'sawtooth');
            showToast(oldStreak > 0 ? `😬 החטאה! הרצף נעצר על ${oldStreak}` : '😬 החטאה! נסה לעצור בירוק');
          }
        }
      } else {
        // נפילה אחרי הטבעת (דרך הרשת או קפיצה החוצה)
        const dtAfter = shotAnim.t;
        if (shotAnim.outcome === 'swish' || shotAnim.outcome === 'lucky') {
          ballMesh.position.y = Math.max(0.18, rimY - dtAfter * 4.2);
        } else {
          ballMesh.position.x = shotAnim.target.x + shotAnim.side * dtAfter * 1.4;
          ballMesh.position.z = shotAnim.target.z - dtAfter * 1.8;
          ballMesh.position.y = Math.max(0.18, shotAnim.target.y + dtAfter * 1.2 - 0.5 * 12 * dtAfter * dtAfter);
        }

        if (dtAfter >= 0.72) {
          phase = 'resolve';
          resolveTimer = 0.25;
        }
      }
    } else if (phase === 'resolve') {
      resolveTimer -= dt;
      if (resolveTimer <= 0) setupNextShot();
    }
  });
}
