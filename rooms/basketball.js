import {
  THREE, state, GRAVITY, addCollider, registerInteractable,
  registerPickable, addUpdater, showToast, sitPlayer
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

export function initBasketball() {
  const { oak, matteBlack } = getMats();

  const minX = 7.4, maxX = 15.0;
  const minZ = 6.2, maxZ = 14.8;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const cW = maxX - minX;
  const cD = maxZ - minZ;

  const hoopX = cx;
  const hoopZ = 14.35;
  const rimY = 3.05;
  const rimZ = hoopZ - 0.65;
  const rimR = 0.28;

  // --- 1. משטח המגרש עם הסימונים ---
  const court = new THREE.Mesh(
    new THREE.BoxGeometry(cW, 0.05, cD),
    new THREE.MeshStandardMaterial({ map: createCourtTexture(), roughness: 0.84 })
  );
  court.position.set(cx, 0.01, cz);
  court.receiveShadow = true;
  state.scene.add(court);

  // --- 2. כלוב רשת עם 2 פתחים: כניסה ממערב + יציאה לצפון (להקפת החצר) ---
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

  // דרום ומזרח סגורים
  addFenceWallZ(minX, maxX, maxZ);
  addFenceWallX(minZ, maxZ, maxX);

  // צפון עם פתח יציאה (x = 10.0..12.4) לצד המזרחי של הבית והבריכה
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

  // --- 4. לוח תוצאות + כפתור אתגר 60 שניות ---
  const sbCv = document.createElement('canvas');
  sbCv.width = 256; sbCv.height = 128;
  const sctx = sbCv.getContext('2d');
  const sbTex = new THREE.CanvasTexture(sbCv);
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.88), new THREE.MeshBasicMaterial({ map: sbTex }));
  sb.position.set(hoopX, rimY + 1.48, hoopZ - 0.22); sb.rotation.y = Math.PI; state.scene.add(sb);

  let score = 0, streak = 0;
  let best = Number(localStorage.getItem('hs_bb_best') || 0);
  let challengeActive = false, challengeTime = 0, challengeScore = 0;
  let challengeBest = Number(localStorage.getItem('hs_bb_60s') || 0);

  const drawScore = () => {
    sctx.fillStyle = '#090d16'; sctx.fillRect(0, 0, 256, 128);
    sctx.strokeStyle = challengeActive ? '#ef4444' : (streak >= 3 ? '#f97316' : '#38bdf8');
    sctx.lineWidth = 6; sctx.strokeRect(4, 4, 248, 120);
    sctx.textAlign = 'center';

    if (challengeActive) {
      sctx.fillStyle = '#ef4444'; sctx.font = 'bold 26px monospace';
      sctx.fillText(`⏱ ${Math.ceil(challengeTime)}s`, 128, 38);
      sctx.fillStyle = '#facc15'; sctx.font = 'bold 42px monospace';
      sctx.fillText(`PTS: ${challengeScore}`, 128, 84);
      sctx.fillStyle = '#94a3b8'; sctx.font = 'bold 16px monospace';
      sctx.fillText(`60s BEST: ${challengeBest}`, 128, 112);
    } else {
      sctx.fillStyle = '#facc15'; sctx.font = 'bold 42px monospace';
      sctx.fillText(`PTS: ${score}`, 128, 52);
      sctx.fillStyle = streak >= 3 ? '#fb923c' : '#38bdf8'; sctx.font = 'bold 21px monospace';
      sctx.fillText(streak >= 3 ? `🔥 ON FIRE x${streak}` : `STREAK ${streak} | BEST ${best}`, 128, 100);
    }
    sbTex.needsUpdate = true;
  };
  drawScore();

  const chalBtn = makeRoundedBox(0.28, 0.28, 0.12, 0.02, new THREE.MeshStandardMaterial({
    color: 0xea580c, emissive: 0xc2410c, emissiveIntensity: 0.45
  }), hoopX, 1.38, hoopZ - 0.04);
  registerInteractable(chalBtn, () => (challengeActive ? '⏹️ עצור אתגר 60 שניות' : '⏱️ התחל אתגר 60 שניות'), () => {
    if (challengeActive) {
      challengeActive = false;
      drawScore();
      showToast('⏱️ אתגר 60 השניות הופסק');
      return;
    }
    challengeActive = true;
    challengeTime = 60;
    challengeScore = 0;
    streak = 0;
    drawScore();
    playSimpleTone(660, 880, 0.18, 0.09);
    showToast('⏱️ אתגר 60 שניות התחיל! קח כדור וזרוק!');
  }, 4.5);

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
    sitPlayer({ seatPos: new THREE.Vector3(bx + 0.05, 1.16, bz), yaw: -Math.PI / 2, pitch: 0.05, standLabel: '🧍 קום מהספסל', toast: '🏀 פסק זמן קצר לפני השלשה הבאה' });
  }, 4.5);

  // --- 6. כדורי כדורסל ---
  const bCv = document.createElement('canvas');
  bCv.width = 128; bCv.height = 128;
  const bctx = bCv.getContext('2d');
  bctx.fillStyle = '#ea580c'; bctx.fillRect(0, 0, 128, 128);
  bctx.strokeStyle = '#1c1917'; bctx.lineWidth = 4;
  bctx.beginPath(); bctx.moveTo(0, 64); bctx.lineTo(128, 64); bctx.moveTo(64, 0); bctx.lineTo(64, 128); bctx.stroke();
  const ballTex = new THREE.CanvasTexture(bCv);

  const balls = [];
  const spawnPos = [new THREE.Vector3(hoopX, 0.18, 10.2), new THREE.Vector3(hoopX - 1.3, 0.18, 9.4)];
  spawnPos.forEach((pos, idx) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 16), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.6 }));
    mesh.position.copy(pos); mesh.castShadow = true; state.scene.add(mesh);
    const item = registerPickable(mesh, `🏀 כדורסל ${idx + 1}`, { radius: 0.145, isBasketball: true });
    item.prevY = pos.y; item.throwDist = 0; item.scoredLock = 0;
    balls.push(item);
  });

  // --- 7. מד תזמון זריקה מאוזן ---
  const chargeWrap = document.getElementById('charge-wrap');
  const sweetZoneEl = document.createElement('div');
  sweetZoneEl.id = 'bb-sweet-zone';
  sweetZoneEl.style.cssText = 'position:absolute;top:0;bottom:0;pointer-events:none;display:none;background:rgba(34,197,94,0.68);border-left:2px solid #bbf7d0;border-right:2px solid #bbf7d0;z-index:2;';
  if (chargeWrap) {
    chargeWrap.style.position = 'fixed';
    chargeWrap.appendChild(sweetZoneEl);
  }

  const getShotContext = () => {
    const p = state.player.pos;
    const inCourt = p.x > minX - 0.5 && p.x < maxX + 0.5 && p.z > minZ - 0.5 && p.z < maxZ + 0.5 && p.y < 1.5;
    if (!inCourt) return null;

    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(state.camera.quaternion);
    lookDir.y = 0;
    if (lookDir.lengthSq() < 0.0001) return null;
    lookDir.normalize();

    const toHoop = new THREE.Vector3(hoopX - p.x, 0, rimZ - p.z);
    const dist = toHoop.length();
    if (dist < 0.8 || dist > 9.5) return null;
    toHoop.normalize();

    const dot = lookDir.dot(toHoop);
    if (dot < 0.62) return null;

    const crossY = toHoop.x * lookDir.z - toHoop.z * lookDir.x;
    const aimAngle = Math.atan2(crossY, dot);

    // אזור ירוק נוח יותר מקרוב ומאתגר יותר משלוש
    const sweetCenter = THREE.MathUtils.clamp(0.46 + (dist - 1.5) * 0.072, 0.52, 0.82);
    const sweetHalf = dist < 3.2 ? 0.115 : (dist < 4.5 ? 0.088 : 0.068);
    return { dist, sweetCenter, sweetHalf, aimAngle };
  };

  state.onChargeUpdate = (isCharging, _val, item) => {
    if (!isCharging || !item?.isBasketball) {
      sweetZoneEl.style.display = 'none';
      return;
    }
    const ctx = getShotContext();
    if (!ctx) {
      sweetZoneEl.style.display = 'none';
      return;
    }
    const leftPct = Math.max(0, (ctx.sweetCenter - ctx.sweetHalf) * 100);
    const widthPct = Math.min(100 - leftPct, ctx.sweetHalf * 2 * 100);
    sweetZoneEl.style.left = leftPct + '%';
    sweetZoneEl.style.width = widthPct + '%';
    sweetZoneEl.style.display = 'block';
  };

  state.onThrowCallback = (item, power = 0.5) => {
    sweetZoneEl.style.display = 'none';
    if (!item.isBasketball) return;
    const ctx = getShotContext();
    const p0 = item.mesh.position;
    item.throwDist = Math.hypot(p0.x - hoopX, p0.z - rimZ);
    if (!ctx) return;

    const err = power - ctx.sweetCenter;
    const absErr = Math.abs(err);

    // סלחנות כיוון של ~10 מעלות, מעבר לזה הכדור סוטה הצידה
    const deadzone = 0.18;
    const excessAim = Math.abs(ctx.aimAngle) > deadzone
      ? Math.sign(ctx.aimAngle) * (Math.abs(ctx.aimAngle) - deadzone)
      : 0;
    const aimOffsetX = -Math.sin(excessAim) * ctx.dist * 0.48;

    let tx = hoopX + aimOffsetX;
    let ty = rimY + 0.08;
    let tz = rimZ;

    if (absErr <= ctx.sweetHalf && Math.abs(aimOffsetX) < 0.20) {
      tz = rimZ;
      ty = rimY + 0.06;
    } else if (absErr <= ctx.sweetHalf + 0.12) {
      const lucky = Math.random() < 0.42 && Math.abs(aimOffsetX) < 0.25;
      tx += (Math.random() - 0.5) * (lucky ? 0.12 : 0.34);
      tz = rimZ + (err > 0 ? 0.24 : -0.24);
      ty = rimY + 0.13;
      playSimpleTone(180, 115, 0.09, 0.05);
      showToast(err > 0 ? '😬 קצת חזק מדי!' : '😬 קצת חלש מדי!');
    } else {
      tx += (Math.random() - 0.5) * 0.6;
      tz = rimZ + (err > 0 ? 0.65 : -0.88);
      ty = rimY + (err > 0 ? 0.42 : -0.35);
      streak = 0;
      drawScore();
      showToast(err > 0 ? '💨 חזק מדי!' : '💨 קצר מדי!');
    }

    const T = THREE.MathUtils.clamp(0.64 + ctx.dist * 0.072, 0.68, 1.24);
    item.vel.set(
      (tx - p0.x) / T,
      (ty - p0.y - 0.5 * GRAVITY * T * T) / T,
      (tz - p0.z) / T
    );
  };

  // --- 8. לולאת עדכון ---
  let netBounce = 0;
  let lastMode = state.timeMode;
  let lastChalSec = 60;

  addUpdater((dt) => {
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

    if (challengeActive) {
      challengeTime = Math.max(0, challengeTime - dt);
      const secNow = Math.ceil(challengeTime);
      if (secNow !== lastChalSec) {
        lastChalSec = secNow;
        drawScore();
        if (secNow <= 5 && secNow > 0) playSimpleTone(520, 520, 0.08, 0.07);
      }
      if (challengeTime <= 0) {
        challengeActive = false;
        playSimpleTone(180, 140, 0.55, 0.12, 'sawtooth');
        if (challengeScore > challengeBest) {
          challengeBest = challengeScore;
          localStorage.setItem('hs_bb_60s', String(challengeBest));
          showToast(`🏆 בזזזר! שיא חדש ב-60 שניות: ${challengeScore} נקודות!`);
        } else {
          showToast(`⏱️ הזמן נגמר! סיימת עם ${challengeScore} נקודות (שיא: ${challengeBest})`);
        }
        drawScore();
      }
    }

    if (netBounce > 0) {
      netBounce = Math.max(0, netBounce - dt * 3);
      net.scale.set(1 + Math.sin(netBounce * 12) * 0.18, 1, 1 + Math.sin(netBounce * 12) * 0.18);
    }

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.scoredLock > 0) b.scoredLock -= dt;
      const p = b.mesh.position;

      if (!b.held && (p.x < minX - 0.35 || p.x > maxX + 0.35 || p.z < minZ - 0.35 || p.z > maxZ + 0.35 || p.y < -0.5)) {
        b.dynamic = false;
        b.vel.set(0, 0, 0);
        b.mesh.position.copy(spawnPos[i]);
        showToast('🏀 הכדור חזר אוטומטית למגרש');
      }

      if (b.dynamic && b.vel.y < 0 && b.prevY >= rimY - 0.04 && p.y < rimY - 0.04 && b.scoredLock <= 0) {
        const dist = Math.hypot(p.x - hoopX, p.z - rimZ);
        if (dist < rimR + 0.16) {
          const pts = b.throwDist >= 4.45 ? 3 : 2;
          streak += 1;
          if (challengeActive) {
            challengeScore += pts;
          } else {
            score += pts;
            if (score > best) { best = score; localStorage.setItem('hs_bb_best', String(best)); }
          }
          b.scoredLock = 1.4;
          netBounce = 1.0;
          drawScore();
          playSimpleTone(640, 960, 0.14, 0.08);
          playSimpleTone(960, 1280, 0.16, 0.07, 'triangle', 0.07);
          showToast(pts === 3 ? `🔥 שלשה נקייה!! +3 (רצף ${streak})` : `🏀 סוויש! +2 (רצף ${streak})`);
        }
      }
      b.prevY = p.y;
    }
  });
}
