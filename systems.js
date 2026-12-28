import {
  THREE, state, createTex, addCollider, registerInteractable,
  registerPickable, addUpdater, showToast, teleportPlayer, setTimeMode
} from './engine.js';
import { FLOORS, toggleRoomLight } from './house.js';

const FLOOR_NAMES = ['B', '1', '2', '3', 'R'];

// ==========================================
// 1. מעלית זכוכית פנורמית
// ==========================================
function initElevator() {
  const cx = -5.6, cz = -4.6;
  const cab = new THREE.Group();
  cab.position.set(cx, 0, cz);
  state.scene.add(cab);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.25 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createTex('marble', 1, 1), roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28 });

  const cFloor = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 1.94), floorMat);
  cFloor.position.y = -0.07; cab.add(cFloor);
  const cCeil = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 1.94), frameMat);
  cCeil.position.y = 2.65; cab.add(cCeil);

  const backW = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.6, 0.06), glassMat);
  backW.position.set(0, 1.3, -0.94); cab.add(backW);
  for (const s of [-0.94, 0.94]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 1.9), glassMat);
    sw.position.set(s, 1.3, 0); cab.add(sw);
  }

  const doorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.25, transparent: true, opacity: 0.75 });
  const dLeft = new THREE.Mesh(new THREE.BoxGeometry(0.94, 2.45, 0.06), doorMat);
  dLeft.position.set(-0.47, 1.25, 0.94); cab.add(dLeft);
  const dRight = new THREE.Mesh(new THREE.BoxGeometry(0.94, 2.45, 0.06), doorMat);
  dRight.position.set(0.47, 1.25, 0.94); cab.add(dRight);

  const dispCv = document.createElement('canvas');
  dispCv.width = 128; dispCv.height = 64;
  const dctx = dispCv.getContext('2d');
  const dispTex = new THREE.CanvasTexture(dispCv);
  const dispMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.24), new THREE.MeshBasicMaterial({ map: dispTex }));
  dispMesh.position.set(0, 2.42, 0.88);
  dispMesh.rotation.y = Math.PI;
  cab.add(dispMesh);

  const drawDisp = (text) => {
    dctx.fillStyle = '#020617'; dctx.fillRect(0, 0, 128, 64);
    dctx.fillStyle = '#38bdf8'; dctx.font = 'bold 38px monospace';
    dctx.textAlign = 'center'; dctx.textBaseline = 'middle';
    dctx.fillText(text, 64, 34);
    dispTex.needsUpdate = true;
  };
  drawDisp('1');

  const cabFloorCol = addCollider(cx, -0.07, cz, 1.96, 0.16, 1.96, 'elev_floor');

  let curFloorIdx = 1, targetY = FLOORS[1], curY = FLOORS[1], doorOpen = 1, moving = false;

  const goToFloor = (idx) => {
    if (!state.powerOn) { showToast('🔌 אין חשמל! הרם את הפקק במרתף'); return; }
    curFloorIdx = idx;
    targetY = FLOORS[idx];
    moving = true;
    showToast(`🛗 המעלית בדרך לקומה ${FLOOR_NAMES[idx]}`);
  };

  const panelBg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.36), frameMat);
  panelBg.position.set(0.89, 1.32, 0.52); cab.add(panelBg);

  FLOOR_NAMES.forEach((name, idx) => {
    const bCv = document.createElement('canvas');
    bCv.width = 64; bCv.height = 64;
    const bx = bCv.getContext('2d');
    bx.fillStyle = '#0f172a'; bx.fillRect(0, 0, 64, 64);
    bx.strokeStyle = '#38bdf8'; bx.lineWidth = 6; bx.strokeRect(4, 4, 56, 56);
    bx.fillStyle = '#ffffff'; bx.font = 'bold 34px sans-serif';
    bx.textAlign = 'center'; bx.textBaseline = 'middle';
    bx.fillText(name, 32, 34);
    const btn = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.13, 0.13),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bCv) })
    );
    btn.position.set(0.85, 0.98 + idx * 0.17, 0.52);
    cab.add(btn);
    registerInteractable(btn, `🛗 סע לקומה ${name}`, () => goToFloor(idx), 4.0);
  });

  FLOORS.forEach((fy, idx) => {
    const callBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.6 })
    );
    callBtn.position.set(-4.35, fy + 1.25, -3.55);
    state.scene.add(callBtn);
    registerInteractable(callBtn, `🔔 הזמן מעלית לקומה ${FLOOR_NAMES[idx]}`, () => goToFloor(idx), 4.5);
  });

  addUpdater((dt) => {
    const prevY = curY;
    if (moving) {
      if (doorOpen > 0.02) {
        doorOpen = Math.max(0, doorOpen - dt * 2.5);
      } else {
        const diff = targetY - curY;
        const speed = 2.8;
        if (Math.abs(diff) <= speed * dt) {
          curY = targetY; moving = false; drawDisp(FLOOR_NAMES[curFloorIdx]);
        } else {
          curY += Math.sign(diff) * speed * dt;
          drawDisp((diff > 0 ? '▲' : '▼') + FLOOR_NAMES[curFloorIdx]);
        }
      }
    } else if (doorOpen < 1) {
      doorOpen = Math.min(1, doorOpen + dt * 2.2);
    }

    cab.position.y = curY;
    dLeft.position.x = -0.47 - doorOpen * 0.44;
    dRight.position.x = 0.47 + doorOpen * 0.44;
    cabFloorCol.minY = curY - 0.16;
    cabFloorCol.maxY = curY;

    const p = state.player.pos;
    const inside = p.x > cx - 1.0 && p.x < cx + 1.0 && p.z > cz - 1.0 && p.z < cz + 1.0;
    if (inside && Math.abs(p.y - prevY) < 0.6) p.y += (curY - prevY);
  });
}

// ==========================================
// 2. מגרש כדורסל בתוך החצר המגודרת
// ==========================================
function initBasketball() {
  const hoopX = 11.2, hoopZ = 13.6;
  const rimY = 3.05, rimZ = hoopZ - 0.62, rimR = 0.28;

  const court = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.05, 8.2),
    new THREE.MeshStandardMaterial({ map: createTex('court', 2, 2), roughness: 0.8 })
  );
  court.position.set(hoopX, 0.01, hoopZ - 3.6);
  court.receiveShadow = true;
  state.scene.add(court);

  const arcLine = new THREE.Mesh(
    new THREE.RingGeometry(4.1, 4.22, 32, 1, Math.PI, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })
  );
  arcLine.rotation.x = -Math.PI / 2;
  arcLine.position.set(hoopX, 0.045, rimZ);
  state.scene.add(arcLine);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 12), poleMat);
  pole.position.set(hoopX, 1.8, hoopZ + 0.15); state.scene.add(pole);
  addCollider(hoopX, 1.8, hoopZ + 0.15, 0.25, 3.6, 0.25);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.1, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 })
  );
  board.position.set(hoopX, rimY + 0.35, hoopZ - 0.25); state.scene.add(board);
  addCollider(hoopX, rimY + 0.35, hoopZ - 0.25, 1.8, 1.1, 0.12);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(rimR, 0.026, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.6 })
  );
  rim.rotation.x = Math.PI / 2; rim.position.set(hoopX, rimY, rimZ); state.scene.add(rim);

  const net = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR, rimR * 0.6, 0.45, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })
  );
  net.position.set(hoopX, rimY - 0.24, rimZ); state.scene.add(net);

  const sbCv = document.createElement('canvas');
  sbCv.width = 256; sbCv.height = 128;
  const sctx = sbCv.getContext('2d');
  const sbTex = new THREE.CanvasTexture(sbCv);
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: sbTex }));
  sb.position.set(hoopX, rimY + 1.45, hoopZ - 0.2); sb.rotation.y = Math.PI; state.scene.add(sb);

  let score = 0, streak = 0, best = Number(localStorage.getItem('hs_bb_best') || 0);
  const drawScore = () => {
    sctx.fillStyle = '#090d16'; sctx.fillRect(0, 0, 256, 128);
    sctx.strokeStyle = streak >= 3 ? '#f97316' : '#38bdf8'; sctx.lineWidth = 6; sctx.strokeRect(4, 4, 248, 120);
    sctx.fillStyle = '#facc15'; sctx.font = 'bold 42px monospace'; sctx.textAlign = 'center';
    sctx.fillText(`PTS: ${score}`, 128, 52);
    sctx.fillStyle = streak >= 3 ? '#fb923c' : '#38bdf8'; sctx.font = 'bold 22px monospace';
    sctx.fillText(streak >= 3 ? `🔥 ON FIRE x${streak}` : `STREAK ${streak} | BEST ${best}`, 128, 100);
    sbTex.needsUpdate = true;
  };
  drawScore();

  const bCv = document.createElement('canvas');
  bCv.width = 128; bCv.height = 128;
  const bctx = bCv.getContext('2d');
  bctx.fillStyle = '#ea580c'; bctx.fillRect(0, 0, 128, 128);
  bctx.strokeStyle = '#1c1917'; bctx.lineWidth = 4;
  bctx.beginPath(); bctx.moveTo(0, 64); bctx.lineTo(128, 64); bctx.moveTo(64, 0); bctx.lineTo(64, 128); bctx.stroke();
  const ballTex = new THREE.CanvasTexture(bCv);

  const balls = [];
  const spawnPos = [new THREE.Vector3(hoopX, 0.16, hoopZ - 3.4), new THREE.Vector3(hoopX - 1.4, 0.16, hoopZ - 2.6)];
  spawnPos.forEach((pos, idx) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 16), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.6 }));
    mesh.position.copy(pos); mesh.castShadow = true; state.scene.add(mesh);
    const item = registerPickable(mesh, `🏀 כדורסל ${idx + 1}`, { radius: 0.145, isBasketball: true });
    item.prevY = pos.y; item.throwDist = 0; item.scoredLock = 0;
    balls.push(item);
  });

  const retBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.28, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.5 })
  );
  retBtn.position.set(hoopX, 1.35, hoopZ - 0.02); state.scene.add(retBtn);
  registerInteractable(retBtn, '🏀 החזר כדורים לקו', () => {
    balls.forEach((b, i) => {
      b.held = false; b.dynamic = false; b.vel.set(0, 0, 0);
      b.mesh.position.copy(spawnPos[i]);
    });
    if (state.heldItem?.isBasketball) {
      state.heldItem = null;
      document.getElementById('hold-bar').classList.add('hidden');
    }
    showToast('🏀 הכדורים הוחזרו למגרש!');
  });

  state.onThrowCallback = (item) => {
    if (!item.isBasketball) return;
    const p = item.mesh.position;
    item.throwDist = Math.hypot(p.x - hoopX, p.z - rimZ);
    const toRim = new THREE.Vector3(hoopX - p.x, 0, rimZ - p.z).normalize();
    const velH = new THREE.Vector3(item.vel.x, 0, item.vel.z);
    if (velH.length() > 2 && toRim.dot(velH.clone().normalize()) > 0.78) {
      const spd = velH.length();
      item.vel.x = THREE.MathUtils.lerp(item.vel.x, toRim.x * spd, 0.35);
      item.vel.z = THREE.MathUtils.lerp(item.vel.z, toRim.z * spd, 0.35);
    }
  };

  let netBounce = 0;
  addUpdater((dt) => {
    if (netBounce > 0) {
      netBounce = Math.max(0, netBounce - dt * 3);
      net.scale.set(1 + Math.sin(netBounce * 12) * 0.15, 1, 1 + Math.sin(netBounce * 12) * 0.15);
    }
    for (const b of balls) {
      if (b.scoredLock > 0) b.scoredLock -= dt;
      const p = b.mesh.position;
      if (b.dynamic && b.vel.y < 0 && b.prevY >= rimY - 0.04 && p.y < rimY - 0.04 && b.scoredLock <= 0) {
        const dist = Math.hypot(p.x - hoopX, p.z - rimZ);
        if (dist < rimR + 0.14) {
          const pts = b.throwDist >= 4.15 ? 3 : 2;
          score += pts; streak += 1;
          if (score > best) { best = score; localStorage.setItem('hs_bb_best', best); }
          b.scoredLock = 1.5; netBounce = 1.0; drawScore();
          showToast(pts === 3 ? `🔥 שלשה מטורפת! +3 (רצף ${streak})` : `🏀 סל! +2 (רצף ${streak})`);
        }
      }
      b.prevY = p.y;
    }
  });
}

// ==========================================
// 3. טלסקופ + שמיים חיים (ירח, שבתאי, עב״ם!)
// ==========================================
function initTelescopeAndSky() {
  const mCv = document.createElement('canvas');
  mCv.width = 256; mCv.height = 128;
  const mctx = mCv.getContext('2d');
  mctx.fillStyle = '#e2e8f0'; mctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 28; i++) {
    mctx.fillStyle = 'rgba(100,116,139,0.45)';
    mctx.beginPath(); mctx.arc(Math.random() * 256, Math.random() * 128, 4 + Math.random() * 14, 0, Math.PI * 2); mctx.fill();
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mCv) }));
  moon.position.set(42, 34, 82); state.scene.add(moon);

  const saturn = new THREE.Group(); saturn.position.set(16, 26, 95);
  saturn.add(new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfde68a })));
  const sRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 6.6, 32), new THREE.MeshBasicMaterial({ color: 0xd97706, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  sRing.rotation.x = Math.PI * 0.42; sRing.rotation.y = 0.25; saturn.add(sRing);
  state.scene.add(saturn);

  const ufo = new THREE.Group();
  ufo.add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 0.6, 16), new THREE.MeshBasicMaterial({ color: 0x94a3b8 })));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 14), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  dome.position.y = 0.3; ufo.add(dome);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.14, 8, 16), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  glow.rotation.x = Math.PI / 2; ufo.add(glow);
  ufo.position.set(28, 22, 72); state.scene.add(ufo);

  for (let i = 0; i < 16; i++) {
    const bh = 8 + (i % 5) * 4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(4, bh, 4), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    b.position.set(-40 + i * 7, bh / 2 - 1, 95); state.scene.add(b);
  }

  let savedYaw = 0, savedPitch = 0, fov = 18;
  const scopeUI = document.getElementById('scope-ui');

  const exitScope = () => {
    state.inTelescope = false;
    state.refs.telescope.visible = true;
    state.camera.fov = 68; state.camera.updateProjectionMatrix();
    state.player.yaw = savedYaw; state.player.pitch = savedPitch;
    scopeUI.classList.add('hidden');
  };

  registerInteractable(state.refs.telescope, '🔭 הבט בטלסקופ', () => {
    savedYaw = state.player.yaw; savedPitch = state.player.pitch;
    state.inTelescope = true; state.refs.telescope.visible = false;
    state.player.yaw = Math.PI - 0.25; state.player.pitch = 0.22;
    fov = 18; state.camera.fov = fov; state.camera.updateProjectionMatrix();
    scopeUI.classList.remove('hidden');
    showToast('🔭 גרור להזיז מבט — חפש את הירח, שבתאי והעב״ם!');
  });

  document.getElementById('scope-in').addEventListener('click', () => {
    fov = Math.max(6, fov - 5); state.camera.fov = fov; state.camera.updateProjectionMatrix();
  });
  document.getElementById('scope-out').addEventListener('click', () => {
    fov = Math.min(40, fov + 5); state.camera.fov = fov; state.camera.updateProjectionMatrix();
  });
  document.getElementById('scope-exit').addEventListener('click', exitScope);

  addUpdater((dt, t) => {
    moon.rotation.y += dt * 0.05;
    saturn.rotation.y += dt * 0.12;
    ufo.position.x = 22 + Math.sin(t * 0.35) * 24;
    ufo.position.y = 21 + Math.cos(t * 0.9) * 2.5;
    ufo.rotation.y += dt * 2.2;

    if (state.inTelescope) {
      state.camera.position.set(4.5, 8.5, 4.4);
      state.camera.rotation.order = 'YXZ';
      state.camera.rotation.y = state.player.yaw;
      state.camera.rotation.x = state.player.pitch;
    }
  });
}

// ==========================================
// 4. מחשב HouseOS 2.0
// ==========================================
function initHouseOS() {
  const modal = document.getElementById('os-modal');
  const body = document.getElementById('os-body');
  let snakeTimer = null;

  const stopSnake = () => { if (snakeTimer) { clearInterval(snakeTimer); snakeTimer = null; } };
  const closeOS = () => { stopSnake(); state.inComputer = false; modal.classList.add('hidden'); };

  document.getElementById('os-close').addEventListener('click', closeOS);

  const renderTab = (tab) => {
    stopSnake();
    document.querySelectorAll('.os-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));

    if (tab === 'smart') {
      body.innerHTML = `
        <div class="os-grid">
          <button class="os-btn" id="os-l1">💡 אור קומה 1</button>
          <button class="os-btn" id="os-l2">💡 אור קומה 2</button>
          <button class="os-btn" id="os-lb">💡 אור מרתף</button>
          <button class="os-btn" id="os-fan">🌀 מאוורר סלון</button>
          <button class="os-btn" id="os-day">☀️ יום</button>
          <button class="os-btn" id="os-night">🌙 לילה</button>
        </div>`;
      body.querySelector('#os-l1').onclick = () => toggleRoomLight('floor1');
      body.querySelector('#os-l2').onclick = () => toggleRoomLight('floor2');
      body.querySelector('#os-lb').onclick = () => toggleRoomLight('basement');
      body.querySelector('#os-fan').onclick = () => { state.refs.fan.on = !state.refs.fan.on; };
      body.querySelector('#os-day').onclick = () => setTimeMode('day');
      body.querySelector('#os-night').onclick = () => setTimeMode('night');
    } else if (tab === 'notes') {
      const saved = JSON.parse(localStorage.getItem('hs_notes') || '["לחפש את הספר האדום במרתף 📕","לנסות שלשה במגרש 🏀"]');
      const drawNotes = () => {
        body.innerHTML = `
          <div style="display:flex;gap:6px;margin-bottom:10px;">
            <input id="note-in" placeholder="כתוב פתק חדש..." style="flex:1;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;" />
            <button id="note-add" class="os-btn on" style="padding:8px 14px;">➕</button>
          </div>
          <div id="note-list" style="display:flex;flex-direction:column;gap:6px;"></div>`;
        const list = body.querySelector('#note-list');
        saved.forEach((txt, i) => {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;background:#1e293b;padding:8px 10px;border-radius:8px;';
          row.innerHTML = `<span>${txt}</span><button style="background:#ef4444;color:#fff;border:none;border-radius:6px;padding:4px 8px;">🗑️</button>`;
          row.querySelector('button').onclick = () => {
            saved.splice(i, 1); localStorage.setItem('hs_notes', JSON.stringify(saved)); drawNotes();
          };
          list.appendChild(row);
        });
        body.querySelector('#note-add').onclick = () => {
          const v = body.querySelector('#note-in').value.trim();
          if (!v) return;
          saved.unshift(v); localStorage.setItem('hs_notes', JSON.stringify(saved)); drawNotes();
        };
      };
      drawNotes();
    } else if (tab === 'tp') {
      const spots = [
        ['🛋️ סלון (1)', 0, 0.1, 4.5],
        ['🕳️ מרתף (B)', 0, -3.4, 2.5],
        ['🛏️ קומה 2', 0, 3.6, 2.0],
        ['🔭 טלסקופ (3)', 2.5, 7.1, 3.2],
        ['♨️ ג׳קוזי בגג', 1.2, 10.6, -1.8],
        ['🏀 מגרש כדורסל', 11.2, 0.1, 9.2]
      ];
      body.innerHTML = '<div class="os-grid"></div>';
      const grid = body.querySelector('.os-grid');
      spots.forEach(([label, x, y, z]) => {
        const b = document.createElement('button');
        b.className = 'os-btn'; b.textContent = label;
        b.onclick = () => { teleportPlayer(x, y, z); closeOS(); showToast(`⚡ טלפורט אל ${label}`); };
        grid.appendChild(b);
      });
    } else if (tab === 'snake') {
      body.innerHTML = `
        <div style="text-align:center;">
          <div id="sn-score" style="margin-bottom:6px;font-weight:700;">ניקוד: 0</div>
          <canvas id="sn-cv" width="240" height="240" style="background:#020617;border:2px solid #334155;border-radius:10px;"></canvas>
          <div style="display:grid;grid-template-columns:repeat(3,54px);gap:6px;justify-content:center;margin-top:8px;">
            <div></div><button class="os-btn" data-d="0,-1">⬆️</button><div></div>
            <button class="os-btn" data-d="-1,0">⬅️</button><button class="os-btn" data-d="0,1">⬇️</button><button class="os-btn" data-d="1,0">➡️</button>
          </div>
        </div>`;
      const cv = body.querySelector('#sn-cv'), ctx = cv.getContext('2d');
      let snake = [{ x: 6, y: 6 }], dir = { x: 1, y: 0 }, food = { x: 10, y: 6 }, sc = 0;
      body.querySelectorAll('[data-d]').forEach(b => {
        b.onclick = () => {
          const [dx, dy] = b.dataset.d.split(',').map(Number);
          if (dx !== -dir.x || dy !== -dir.y) dir = { x: dx, y: dy };
        };
      });
      snakeTimer = setInterval(() => {
        const head = { x: (snake[0].x + dir.x + 15) % 15, y: (snake[0].y + dir.y + 15) % 15 };
        if (snake.some(s => s.x === head.x && s.y === head.y)) { snake = [{ x: 6, y: 6 }]; sc = 0; }
        snake.unshift(head);
        if (head.x === food.x && head.y === food.y) {
          sc += 10; food = { x: Math.floor(Math.random() * 15), y: Math.floor(Math.random() * 15) };
        } else snake.pop();
        body.querySelector('#sn-score').textContent = `ניקוד: ${sc}`;
        ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, 240, 240);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(food.x * 16 + 2, food.y * 16 + 2, 12, 12);
        ctx.fillStyle = '#22c55e'; snake.forEach(s => ctx.fillRect(s.x * 16 + 1, s.y * 16 + 1, 14, 14));
      }, 150);
    }
  };

  document.querySelectorAll('.os-tab').forEach(b => b.addEventListener('click', () => renderTab(b.dataset.tab)));

  registerInteractable(state.refs.pcScreen, '💻 פתח מחשב HouseOS', () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למחשב!'); return; }
    state.inComputer = true;
    modal.classList.remove('hidden');
    renderTab('smart');
  });
}

// ==========================================
// 5. טלוויזיה חכמה (דורשת שלט! 5 ערוצים + מצב קונסולה), רומבה ואנימציות
// ==========================================
function initAmbientSystems() {
  const tvCv = document.createElement('canvas');
  tvCv.width = 384; tvCv.height = 216;
  const tctx = tvCv.getContext('2d');
  const tvTex = new THREE.CanvasTexture(tvCv);
  tvTex.colorSpace = THREE.SRGBColorSpace;
  state.refs.tvMat.map = tvTex;
  state.refs.tvMat.color.setHex(0xffffff);

  const CH_NAMES = [
    'כבוי',
    'CH 1 · חדשות הבית',
    'CH 2 · אקווריום 4K',
    'CH 3 · ספורט חי',
    'CH 4 · SYNTHWAVE',
    'CH 5 · מזג אוויר',
    'HDMI · קונסולה'
  ];

  let ch = 1; // 0 = כבוי, 1..5 = ערוצי טלוויזיה, 6 = קונסולה
  let osdTimer = 0;
  let noRemoteIdx = 0;
  const noRemoteQuips = [
    '📺 הכפתורים בצד הטלוויזיה תקועים — איפה השלט?',
    '📺 בלי שלט אי אפשר להעביר ערוץ... אולי הוא במזנון?',
    '📺 ניסית ללחוץ על המסך. זה לא טאץ׳.'
  ];

  // מצב מיני-משחק קונסולה (ערוץ 6)
  let gameScore = 0;
  let gameBest = Number(localStorage.getItem('hs_tv_game') || 0);
  let laserFlash = 0;
  let targetX = 280, targetY = 108;

  const tvCtrl = {
    nextChannel: () => {
      if (!state.powerOn) { showToast('🔌 אין חשמל לטלוויזיה'); return; }
      ch = (ch + 1) % 6; // 0..5 בשלט הטלוויזיה
      osdTimer = 2.4;
      showToast(ch === 0 ? '📺 הטלוויזיה כובתה' : `📺 ${CH_NAMES[ch]}`);
    },
    gameAction: () => {
      if (!state.powerOn) { showToast('🔌 אין חשמל לקונסולה'); return; }
      if (ch !== 6) {
        ch = 6;
        osdTimer = 2.4;
        showToast('🎮 מצב קונסולה! לחץ שוב כדי לירות על המטרות');
        return;
      }
      laserFlash = 0.25;
      gameScore += 100;
      if (gameScore > gameBest) { gameBest = gameScore; localStorage.setItem('hs_tv_game', gameBest); }
      targetX = 160 + Math.random() * 180;
      targetY = 54 + Math.random() * 110;
      if (gameScore % 500 === 0) showToast(`👾 פגיעה מושלמת! ניקוד: ${gameScore}`);
    },
    getChannel: () => ch
  };
  state.refs.tvCtrl = tvCtrl;

  registerInteractable(
    state.refs.tvScreen,
    () => {
      if (state.heldItem?.tag === 'tv_remote') {
        return ch === 0 ? '📺 הדלק טלוויזיה בשלט' : `📺 החלף ערוץ (${CH_NAMES[ch]})`;
      }
      if (state.heldItem?.tag === 'gamepad') {
        return ch === 6 ? '🎮 ירה בלייזר!' : '🎮 הפעל קונסולה על הטלוויזיה';
      }
      return '📺 טלוויזיה';
    },
    () => {
      if (state.heldItem?.tag === 'tv_remote') {
        tvCtrl.nextChannel();
      } else if (state.heldItem?.tag === 'gamepad') {
        tvCtrl.gameAction();
      } else {
        showToast(noRemoteQuips[noRemoteIdx % noRemoteQuips.length]);
        noRemoteIdx++;
      }
    },
    6.5
  );

  // שואב אבק רובוטי (רומבה) בקומה 1
  const roomba = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.09, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 })
  );
  roomba.position.set(1.2, 0.05, 1.5);
  state.scene.add(roomba);
  let rDir = new THREE.Vector2(0.8, 0.6).normalize(), roombaOn = true;
  registerInteractable(roomba, () => (roombaOn ? '🤖 עצור רומבה' : '🤖 הפעל רומבה'), () => { roombaOn = !roombaOn; });

  let tvAccum = 0;

  const drawTV = (t) => {
    const W = 384, H = 216;
    if (!state.powerOn || ch === 0) {
      tctx.fillStyle = '#070a10'; tctx.fillRect(0, 0, W, H);
      // נורית המתנה אדומה זעירה בפינה
      if (state.powerOn) {
        tctx.fillStyle = '#ef4444';
        tctx.beginPath(); tctx.arc(W - 14, H - 12, 3, 0, Math.PI * 2); tctx.fill();
      }
      tvTex.needsUpdate = true;
      return;
    }

    if (ch === 1) {
      // CH 1: חדשות הבית
      const bg = tctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#1e3a8a');
      tctx.fillStyle = bg; tctx.fillRect(0, 0, W, H);
      // גלובוס חדשות מסתובב ברקע
      tctx.strokeStyle = 'rgba(56,189,248,0.35)'; tctx.lineWidth = 2;
      tctx.beginPath(); tctx.arc(110, 92, 46, 0, Math.PI * 2); tctx.stroke();
      for (let i = -2; i <= 2; i++) {
        tctx.beginPath(); tctx.ellipse(110, 92, Math.abs(Math.sin(t + i * 0.6)) * 46, 46, 0, 0, Math.PI * 2); tctx.stroke();
      }
      // שדרן חדשות מינימליסטי
      tctx.fillStyle = '#334155'; tctx.fillRect(210, 118, 120, 48);
      tctx.fillStyle = '#f1c27d'; tctx.beginPath(); tctx.arc(270, 82, 22, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#1e293b'; tctx.fillRect(244, 104, 52, 40);
      tctx.fillStyle = '#dc2626'; tctx.fillRect(267, 108, 6, 26);
      // תגית LIVE
      tctx.fillStyle = '#dc2626'; tctx.fillRect(16, 14, 62, 24);
      tctx.fillStyle = '#fff'; tctx.font = 'bold 14px sans-serif'; tctx.fillText('● LIVE', 24, 31);
      // פס מבזקים רץ
      tctx.fillStyle = '#b91c1c'; tctx.fillRect(0, H - 38, W, 38);
      tctx.fillStyle = '#fef08a'; tctx.font = 'bold 16px sans-serif';
      const ticker = 'BREAKING: ROOMBA HITS TABLE LEG AGAIN  •  BRAIN FREEZE ALERT IN KITCHEN FREEZER  •  UFO SPOTTED FROM FLOOR 3  •  ';
      const xOff = W - ((t * 58) % 920);
      tctx.fillText(ticker, xOff, H - 14);
    } else if (ch === 2) {
      // CH 2: אקווריום 4K חי
      const g = tctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0284c7'); g.addColorStop(1, '#082f49');
      tctx.fillStyle = g; tctx.fillRect(0, 0, W, H);
      // אצות מתנדנדות
      tctx.strokeStyle = '#15803d'; tctx.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        const sx = 35 + i * 64;
        tctx.beginPath(); tctx.moveTo(sx, H);
        tctx.quadraticCurveTo(sx + Math.sin(t * 2 + i) * 18, H - 45, sx + Math.cos(t * 1.5 + i) * 14, H - 85);
        tctx.stroke();
      }
      // 4 דגים צבעוניים שוחים
      const fishColors = ['#f97316', '#facc15', '#f43f5e', '#38bdf8'];
      fishColors.forEach((col, i) => {
        const fx = ((t * (38 + i * 11) + i * 110) % (W + 60)) - 30;
        const fy = 45 + i * 36 + Math.sin(t * 3 + i) * 10;
        tctx.fillStyle = col;
        tctx.beginPath(); tctx.ellipse(fx, fy, 18, 9, 0, 0, Math.PI * 2); tctx.fill();
        tctx.beginPath(); tctx.moveTo(fx - 16, fy); tctx.lineTo(fx - 28, fy - 9); tctx.lineTo(fx - 28, fy + 9); tctx.fill();
        tctx.fillStyle = '#0f172a'; tctx.beginPath(); tctx.arc(fx + 9, fy - 2, 2.5, 0, Math.PI * 2); tctx.fill();
      });
      // בועות עולות
      tctx.strokeStyle = 'rgba(224,242,254,0.7)'; tctx.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) {
        const bx = 40 + i * 44 + Math.sin(t * 2 + i) * 6;
        const by = H - ((t * 32 + i * 29) % H);
        tctx.beginPath(); tctx.arc(bx, by, 3 + (i % 3), 0, Math.PI * 2); tctx.stroke();
      }
    } else if (ch === 3) {
      // CH 3: ערוץ ספורט חי
      tctx.fillStyle = '#15803d'; tctx.fillRect(0, 0, W, H);
      tctx.strokeStyle = 'rgba(255,255,255,0.65)'; tctx.lineWidth = 3;
      tctx.strokeRect(18, 34, W - 36, H - 52);
      tctx.beginPath(); tctx.moveTo(W / 2, 34); tctx.lineTo(W / 2, H - 18); tctx.stroke();
      tctx.beginPath(); tctx.arc(W / 2, H / 2 + 8, 28, 0, Math.PI * 2); tctx.stroke();
      // שחקנים נעים וכדור
      const bx = W / 2 + Math.sin(t * 2.4) * 125;
      const by = H / 2 + 8 + Math.cos(t * 3.1) * 58;
      tctx.fillStyle = '#ef4444'; tctx.beginPath(); tctx.arc(bx - 22, by + 6, 8, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#3b82f6'; tctx.beginPath(); tctx.arc(bx + 26, by - 8, 8, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#ffffff'; tctx.beginPath(); tctx.arc(bx, by, 6, 0, Math.PI * 2); tctx.fill();
      // לוח תוצאה עליון
      tctx.fillStyle = '#0f172a'; tctx.fillRect(110, 6, 164, 24);
      tctx.fillStyle = '#facc15'; tctx.font = 'bold 14px monospace'; tctx.textAlign = 'center';
      tctx.fillText('HOME 3  -  2 GUEST', W / 2, 23);
      tctx.textAlign = 'left';
    } else if (ch === 4) {
      // CH 4: SYNTHWAVE 84
      const g = tctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0f0728'); g.addColorStop(0.55, '#581c87'); g.addColorStop(1, '#1e1b4b');
      tctx.fillStyle = g; tctx.fillRect(0, 0, W, H);
      // שמש ניאון עם פסים
      const sg = tctx.createLinearGradient(0, 38, 0, 126);
      sg.addColorStop(0, '#fde047'); sg.addColorStop(1, '#ec4899');
      tctx.fillStyle = sg; tctx.beginPath(); tctx.arc(W / 2, 92, 44, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#4c1d95';
      for (let sy = 96; sy < 136; sy += 9) tctx.fillRect(W / 2 - 48, sy, 96, 3);
      // רשת פרספקטיבה נעה
      tctx.strokeStyle = '#38bdf8'; tctx.lineWidth = 1.5;
      const horizon = 132;
      for (let i = -6; i <= 6; i++) {
        tctx.beginPath(); tctx.moveTo(W / 2 + i * 24, horizon); tctx.lineTo(W / 2 + i * 78, H); tctx.stroke();
      }
      for (let j = 0; j < 6; j++) {
        const y = horizon + (((t * 32 + j * 16) % 84));
        tctx.beginPath(); tctx.moveTo(0, y); tctx.lineTo(W, y); tctx.stroke();
      }
    } else if (ch === 5) {
      // CH 5: תחזית מזג אוויר מסונכרנת לשעת היום
      const isNight = state.timeMode === 'night';
      const isSunset = state.timeMode === 'sunset';
      tctx.fillStyle = isNight ? '#0f172a' : (isSunset ? '#9a3412' : '#0284c7');
      tctx.fillRect(0, 0, W, H);
      tctx.fillStyle = isNight ? '#e2e8f0' : '#facc15';
      tctx.beginPath(); tctx.arc(92, 95, 36 + Math.sin(t * 2) * 3, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#ffffff'; tctx.font = 'bold 34px sans-serif';
      tctx.fillText(isNight ? '19°C' : (isSunset ? '23°C' : '26°C'), 175, 92);
      tctx.font = 'bold 17px sans-serif'; tctx.fillStyle = '#e0f2fe';
      tctx.fillText(isNight ? 'CLEAR NIGHT • GREAT FOR TELESCOPE' : (isSunset ? 'GOLDEN SUNSET • COZY FIREPLACE' : 'SUNNY DAY • POOL READY'), 24, 172);
    } else if (ch === 6) {
      // CH 6: מיני-משחק חלל רטרו (קונסולה!)
      tctx.fillStyle = '#020617'; tctx.fillRect(0, 0, W, H);
      // כוכבים נעים
      tctx.fillStyle = '#94a3b8';
      for (let i = 0; i < 20; i++) {
        const sx = (W - ((t * (50 + i * 7) + i * 41) % W));
        tctx.fillRect(sx, (i * 19) % H, 2, 2);
      }
      // חללית בצד שמאל
      const shipY = 108 + Math.sin(t * 2.6) * 42;
      tctx.fillStyle = '#38bdf8';
      tctx.beginPath(); tctx.moveTo(64, shipY); tctx.lineTo(36, shipY - 14); tctx.lineTo(42, shipY); tctx.lineTo(36, shipY + 14); tctx.closePath(); tctx.fill();
      // מטרה מרחפת
      const ty = targetY + Math.sin(t * 4) * 16;
      tctx.fillStyle = '#22c55e';
      tctx.beginPath(); tctx.arc(targetX, ty, 16, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#ef4444';
      tctx.beginPath(); tctx.arc(targetX, ty, 7, 0, Math.PI * 2); tctx.fill();
      // קרן לייזר בלחיצה
      if (laserFlash > 0) {
        tctx.strokeStyle = '#facc15'; tctx.lineWidth = 4;
        tctx.beginPath(); tctx.moveTo(64, shipY); tctx.lineTo(targetX, ty); tctx.stroke();
      }
      tctx.fillStyle = '#facc15'; tctx.font = 'bold 16px monospace';
      tctx.fillText(`SCORE: ${gameScore}   BEST: ${gameBest}`, 16, 26);
    }

    // תגית ערוץ זמנית בפינה בעת החלפת ערוץ
    if (osdTimer > 0) {
      tctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      tctx.fillRect(W - 196, 12, 184, 30);
      tctx.fillStyle = '#38bdf8'; tctx.font = 'bold 14px sans-serif';
      tctx.fillText(CH_NAMES[ch], W - 186, 32);
    }
    tvTex.needsUpdate = true;
  };

  addUpdater((dt, t) => {
    if (state.refs.fan?.on && state.powerOn) state.refs.fan.pivot.rotation.y += dt * 5.2;

    if (state.refs.fireplace?.on) {
      state.refs.fireplace.flames.forEach((f, i) => {
        f.scale.y = 0.8 + Math.sin(t * 14 + i * 2) * 0.35;
      });
    }

    if (state.refs.disco) state.refs.disco.rotation.y += dt * 1.4;

    if (state.refs.jacuzziOn) {
      state.refs.jacuzziBubbles.forEach((b, i) => {
        b.position.y = 11.3 + ((t * 0.6 + i * 0.13) % 0.18);
      });
    }

    const tr = state.refs.trampoline;
    const p = state.player.pos;
    if (tr && Math.hypot(p.x - tr.x, p.z - tr.z) < tr.r && p.y < 0.9 && state.player.vel.y <= 0.1) {
      state.player.vel.y = 11.8;
      state.player.onGround = false;
      showToast('🤸‍♂️ בואינג!!');
    }

    const pool = state.refs.pool;
    if (pool && p.x > pool.minX && p.x < pool.maxX && p.z > pool.minZ && p.z < pool.maxZ && p.y < 0.5) {
      if (state.player.vel.y < -1.2) state.player.vel.y *= 0.7;
    }

    if (roombaOn) {
      roomba.position.x += rDir.x * dt * 0.75;
      roomba.position.z += rDir.y * dt * 0.75;
      if (roomba.position.x < -0.6 || roomba.position.x > 2.2) rDir.x *= -1;
      if (roomba.position.z < -2.0 || roomba.position.z > 4.6) rDir.y *= -1;
    }

    if (osdTimer > 0) osdTimer = Math.max(0, osdTimer - dt);
    if (laserFlash > 0) laserFlash = Math.max(0, laserFlash - dt);

    // עדכון קנבס הטלוויזיה ב-~20fps לשמירה על ביצועי מובייל מצוינים
    tvAccum += dt;
    if (tvAccum >= 0.05) {
      tvAccum = 0;
      drawTV(t);
    }
  });
}

export function initSystems() {
  initElevator();
  initBasketball();
  initTelescopeAndSky();
  initHouseOS();
  initAmbientSystems();
}
