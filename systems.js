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
// 5. מנוע סאונד, 5 ערוצי טלוויזיה + קונסולת HouseStation (3 משחקים מלאים!)
// ==========================================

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

function createTvAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let noiseBuf = null;
  let ambFilter = null;
  let ambGain = null;
  let ambStarted = false;
  let crowdBoost = 0;

  const ensure = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0;
        masterGain.connect(ctx.destination);

        const len = Math.floor(ctx.sampleRate * 1.6);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

        ambFilter = ctx.createBiquadFilter();
        ambFilter.type = 'lowpass';
        ambFilter.frequency.value = 400;
        ambGain = ctx.createGain();
        ambGain.gain.value = 0;
        ambFilter.connect(ambGain);
        ambGain.connect(masterGain);
      }
      if (ctx.state === 'suspended') ctx.resume();
      if (!ambStarted) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        src.connect(ambFilter);
        src.start();
        ambStarted = true;
      }
      return true;
    } catch (_) {
      return false;
    }
  };

  const tone = (freqStart, freqEnd, dur, vol, type = 'sine', delay = 0, direct = false) => {
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(direct ? ctx.destination : masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    } catch (_) {}
  };

  const noiseBurst = (dur, freq, q, vol, type = 'bandpass', direct = false) => {
    if (!ctx || !noiseBuf) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.frequency.setValueAtTime(freq, now);
      flt.Q.setValueAtTime(q, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(direct ? ctx.destination : masterGain);
      src.start(now, Math.random() * 0.8, dur + 0.02);
    } catch (_) {}
  };

  return {
    unlock: ensure,
    setChannel: (ch) => {
      if (!ensure()) return;
      if (ch === 0) {
        tone(680, 120, 0.22, 0.06, 'sine', 0, true);
        noiseBurst(0.06, 1800, 1.5, 0.04, 'bandpass', true);
        ambGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        return;
      }
      if (ch === 6) {
        // צליל עליית קונסולה (HouseStation Chime)
        ambGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
          tone(f, f, 0.42, 0.08, 'triangle', i * 0.075, true);
        });
        return;
      }
      noiseBurst(0.11, 2100, 0.9, 0.26, 'bandpass');

      if (ch === 1) {
        ambGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.08);
        [523.25, 659.25, 783.99, 659.25, 1046.5].forEach((f, i) => {
          tone(f, f, i === 4 ? 0.36 : 0.14, 0.22, 'triangle', 0.08 + i * 0.095);
          if (i === 4) tone(f / 2, f / 2, 0.4, 0.14, 'sawtooth', 0.08 + i * 0.095);
        });
      } else if (ch === 2) {
        ambFilter.type = 'bandpass';
        ambFilter.frequency.setTargetAtTime(860, ctx.currentTime, 0.15);
        ambFilter.Q.setTargetAtTime(0.65, ctx.currentTime, 0.1);
        ambGain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.2);
        tone(2450, 2680, 0.14, 0.12, 'sine', 0.12);
        tone(2680, 2400, 0.12, 0.12, 'sine', 0.27);
      } else if (ch === 3) {
        ambFilter.type = 'lowpass';
        ambFilter.frequency.setTargetAtTime(320, ctx.currentTime, 0.2);
        ambFilter.Q.setTargetAtTime(0.7, ctx.currentTime, 0.1);
        ambGain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.35);
      } else if (ch === 4) {
        ambFilter.type = 'highpass';
        ambFilter.frequency.setTargetAtTime(3400, ctx.currentTime, 0.15);
        ambFilter.Q.setTargetAtTime(0.8, ctx.currentTime, 0.1);
        ambGain.gain.setTargetAtTime(0.11, ctx.currentTime, 0.2);
        [392, 493.88, 587.33, 783.99].forEach((f, i) => {
          tone(f, f, 0.16, 0.16, 'triangle', 0.06 + i * 0.08);
        });
      } else if (ch === 5) {
        ambFilter.type = 'lowpass';
        ambFilter.frequency.setTargetAtTime(190, ctx.currentTime, 0.2);
        ambFilter.Q.setTargetAtTime(1.5, ctx.currentTime, 0.1);
        ambGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.25);
        tone(110, 220, 0.45, 0.18, 'sawtooth', 0.08);
        tone(330, 440, 0.4, 0.12, 'triangle', 0.18);
      }
    },
    updateVolume: (ch, active, dt) => {
      if (!ctx || !masterGain) return;
      const p = state.player.pos;
      const dist = Math.hypot(p.x - 6.74, p.z - 3.1);
      const dy = Math.abs(p.y - 0);
      const floorAtten = dy < 1.8 ? 1.0 : Math.max(0, 1 - (dy - 1.8) * 0.5);
      const distAtten = dist <= 4.0 ? 1.0 : Math.max(0, 1 - (dist - 4.0) / 8.5);
      const target = active && ch > 0 && ch < 6 ? 0.30 * floorAtten * distAtten : 0;
      masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);

      if (crowdBoost > 0) {
        crowdBoost = Math.max(0, crowdBoost - dt);
        if (ch === 2) {
          ambGain.gain.setTargetAtTime(0.16 + Math.min(1, crowdBoost) * 0.42, ctx.currentTime, 0.12);
        }
      }
    },
    // אפקטי ארקייד לקונסולה (direct = true כדי שישמעו חד ונקי במצב משחק)
    sfxSelect: () => { if (ensure()) tone(580, 740, 0.07, 0.09, 'square', 0, true); },
    sfxStart: () => {
      if (!ensure()) return;
      [392, 523.25, 659.25].forEach((f, i) => tone(f, f, 0.11, 0.09, 'square', i * 0.06, true));
    },
    sfxShoot: () => { if (ensure()) tone(980, 260, 0.11, 0.08, 'sawtooth', 0, true); },
    sfxJump: () => { if (ensure()) tone(240, 560, 0.14, 0.09, 'square', 0, true); },
    sfxCoin: () => {
      if (!ensure()) return;
      tone(987.77, 987.77, 0.07, 0.08, 'square', 0, true);
      tone(1318.5, 1318.5, 0.14, 0.08, 'square', 0.07, true);
    },
    sfxBounce: () => { if (ensure()) tone(420, 520, 0.055, 0.08, 'triangle', 0, true); },
    sfxBrick: (combo = 0) => { if (ensure()) tone(480 + Math.min(combo, 8) * 55, 620 + Math.min(combo, 8) * 55, 0.075, 0.09, 'square', 0, true); },
    sfxHit: () => {
      if (!ensure()) return;
      tone(160, 48, 0.24, 0.14, 'sawtooth', 0, true);
      noiseBurst(0.18, 420, 1.0, 0.12, 'lowpass', true);
    },
    sfxGameOver: () => {
      if (!ensure()) return;
      [392, 349.23, 311.13, 261.63].forEach((f, i) => tone(f, f * 0.94, 0.18, 0.1, 'sawtooth', i * 0.13, true));
    },
    // אפקטי ערוצי הטלוויזיה
    playAnchorSyllable: () => {
      const f = 185 + Math.random() * 145;
      tone(f, f * (0.88 + Math.random() * 0.28), 0.075, 0.16, 'triangle');
      tone(f * 2, f * 1.9, 0.05, 0.05, 'sine');
    },
    playStudioTick: () => noiseBurst(0.02, 4200, 3.0, 0.06, 'bandpass'),
    playKick: () => tone(155, 52, 0.11, 0.24, 'sine'),
    playWhistle: () => {
      tone(2550, 2720, 0.11, 0.14, 'sine', 0);
      tone(2700, 2480, 0.18, 0.14, 'sine', 0.12);
    },
    playGoal: () => {
      crowdBoost = 2.6;
      tone(220, 220, 0.65, 0.24, 'sawtooth', 0);
      tone(277.18, 277.18, 0.65, 0.2, 'sawtooth', 0);
      tone(329.63, 329.63, 0.65, 0.2, 'sawtooth', 0);
      tone(440, 440, 0.72, 0.16, 'triangle', 0.12);
      tone(2600, 2400, 0.28, 0.1, 'sine', 0.02);
    },
    playBubble: () => {
      const f = 260 + Math.random() * 180;
      tone(f, f * 2.15, 0.09, 0.12, 'sine');
    },
    playAquaNote: (freq) => {
      tone(freq, freq, 0.75, 0.11, 'sine');
      tone(freq * 2, freq * 2, 0.3, 0.035, 'triangle');
    },
    playSonar: () => {
      tone(1320, 1320, 0.48, 0.13, 'sine');
      tone(1320, 1320, 0.25, 0.04, 'sine', 0.22);
    },
    playWhaleSong: () => {
      tone(230, 142, 1.35, 0.15, 'sine', 0);
      tone(142, 196, 1.15, 0.12, 'sine', 1.3);
      tone(196, 130, 1.0, 0.10, 'sine', 2.4);
    },
    playChop: () => {
      tone(260, 110, 0.045, 0.18, 'triangle');
      noiseBurst(0.035, 1900, 1.8, 0.14, 'bandpass');
    },
    playPanFlip: () => {
      tone(240, 560, 0.18, 0.14, 'sine');
      noiseBurst(0.14, 3800, 1.2, 0.16, 'highpass');
    },
    playChefNote: (freq, bassFreq) => {
      tone(freq, freq, 0.26, 0.10, 'triangle');
      if (bassFreq) tone(bassFreq, bassFreq, 0.24, 0.09, 'sine');
    },
    playLaser: () => {
      tone(1150, 240, 0.16, 0.16, 'sawtooth');
      tone(1600, 420, 0.12, 0.08, 'square');
    },
    playExplosion: () => {
      tone(120, 32, 0.36, 0.26, 'sawtooth');
      noiseBurst(0.32, 320, 0.9, 0.28, 'lowpass');
    },
    playSciFiPulse: (bassFreq, arpFreq) => {
      tone(bassFreq, bassFreq, 0.20, 0.13, 'sawtooth');
      if (arpFreq) tone(arpFreq, arpFreq, 0.16, 0.07, 'triangle');
    }
  };
}

// ==========================================
// מנוע קונסולת המשחקים (HouseStation: 3 משחקים + שלט וירטואלי למגע)
// ==========================================
function createGameConsole(W, H, tvAudio, onExitCallback) {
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
    const prev = getBest(key);
    if (val > prev) { localStorage.setItem(key, String(Math.floor(val))); return true; }
    return false;
  };

  // מצב קלט (מגע + מקלדת)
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
    sp.fireCd = 0; sp.spawnCd = 0.7;
    sp.bullets = []; sp.enemies = []; sp.eBullets = []; sp.booms = [];
  };

  // --- משחק 2: מרוץ הרומבה ---
  const rn = {
    y: 0, vy: 0, jumps: 0, speed: 195, score: 0, dist: 0, over: false,
    obsCd: 1.1, coinCd: 0.8, obstacles: [], coins: []
  };
  const resetRunner = () => {
    rn.y = 0; rn.vy = 0; rn.jumps = 0; rn.speed = 200; rn.score = 0; rn.dist = 0; rn.over = false;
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

  const startGame = (id) => {
    mode = id;
    tvAudio.sfxStart();
    if (id === 'space') resetSpace();
    else if (id === 'runner') resetRunner();
    else if (id === 'bricks') resetBricks();
    updatePadLabels();
  };

  // --- שכבת השלט הווירטואלי למובייל ---
  const overlay = document.createElement('div');
  overlay.id = 'console-pad';
  overlay.className = 'hidden';
  overlay.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:55', 'pointer-events:none',
    'display:flex', 'flex-direction:column', 'justify-content:space-between',
    'padding:max(12px, env(safe-area-inset-top)) 14px max(16px, env(safe-area-inset-bottom)) 14px'
  ].join(';');

  const topRow = document.createElement('div');
  topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;pointer-events:auto;';

  const btnMenu = document.createElement('button');
  btnMenu.className = 'pill-btn';
  btnMenu.textContent = '🎮 תפריט משחקים';
  btnMenu.style.background = 'rgba(15,23,42,0.88)';

  const btnExit = document.createElement('button');
  btnExit.className = 'pill-btn danger';
  btnExit.textContent = '✖ צא מהקונסולה';

  topRow.appendChild(btnMenu);
  topRow.appendChild(btnExit);

  const botRow = document.createElement('div');
  botRow.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-end;direction:ltr;pointer-events:auto;';

  // D-Pad (צד שמאל)
  const dpad = document.createElement('div');
  dpad.style.cssText = 'display:grid;grid-template-columns:repeat(3,54px);grid-template-rows:repeat(3,54px);gap:6px;';
  const makePadBtn = (label, bg = 'rgba(15,23,42,0.82)') => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `background:${bg};color:#fff;border:2px solid rgba(255,255,255,0.32);border-radius:14px;font-size:20px;font-weight:800;backdrop-filter:blur(6px);touch-action:none;`;
    return b;
  };
  const bUp = makePadBtn('⬆️');
  const bDown = makePadBtn('⬇️');
  const bLeft = makePadBtn('⬅️');
  const bRight = makePadBtn('➡️');
  dpad.appendChild(document.createElement('div'));
  dpad.appendChild(bUp);
  dpad.appendChild(document.createElement('div'));
  dpad.appendChild(bLeft);
  dpad.appendChild(document.createElement('div'));
  dpad.appendChild(bRight);
  dpad.appendChild(document.createElement('div'));
  dpad.appendChild(bDown);
  dpad.appendChild(document.createElement('div'));

  // כפתור פעולה עגול גדול (צד ימין)
  const bAct = document.createElement('button');
  bAct.textContent = '▶ בחר';
  bAct.style.cssText = [
    'width:96px', 'height:96px', 'border-radius:50%',
    'background:linear-gradient(135deg, #0284c7, #2563eb)',
    'color:#fff', 'border:3px solid rgba(255,255,255,0.6)',
    'font-size:17px', 'font-weight:800', 'box-shadow:0 8px 24px rgba(37,99,235,0.55)',
    'touch-action:none'
  ].join(';');

  botRow.appendChild(dpad);
  botRow.appendChild(bAct);
  overlay.appendChild(topRow);
  overlay.appendChild(botRow);
  document.body.appendChild(overlay);

  const updatePadLabels = () => {
    if (mode === 'menu') {
      bAct.textContent = '▶ שחק';
      bAct.style.background = 'linear-gradient(135deg, #16a34a, #059669)';
    } else if (mode === 'space') {
      bAct.textContent = '🔥 ירה';
      bAct.style.background = 'linear-gradient(135deg, #dc2626, #ea580c)';
    } else if (mode === 'runner') {
      bAct.textContent = '⬆️ קפוץ';
      bAct.style.background = 'linear-gradient(135deg, #0284c7, #2563eb)';
    } else {
      bAct.textContent = '⚪ שגר';
      bAct.style.background = 'linear-gradient(135deg, #d97706, #ea580c)';
    }
  };

  const bindHold = (el, key, isAct = false) => {
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      inp[key] = true;
      if (isAct) actionJustPressed = true;
      el.style.transform = 'scale(0.92)';
    };
    const up = (e) => {
      e.preventDefault(); e.stopPropagation();
      inp[key] = false;
      el.style.transform = 'scale(1)';
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  };
  bindHold(bUp, 'up');
  bindHold(bDown, 'down');
  bindHold(bLeft, 'left');
  bindHold(bRight, 'right');
  bindHold(bAct, 'action', true);

  btnMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    mode = 'menu';
    tvAudio.sfxSelect();
    updatePadLabels();
  });

  const close = () => {
    if (!active) return;
    active = false;
    state.inComputer = false;
    inp.up = inp.down = inp.left = inp.right = inp.action = false;
    overlay.classList.add('hidden');
    document.getElementById('joy-zone')?.classList.remove('hidden');
    document.getElementById('right-controls')?.classList.remove('hidden');
    document.getElementById('top-bar')?.classList.remove('hidden');
    if (savedHiddenItem) {
      savedHiddenItem.mesh.visible = true;
      savedHiddenItem = null;
    }
    state.camera.rotation.order = 'YXZ';
    if (onExitCallback) onExitCallback();
  };
  btnExit.addEventListener('click', (e) => { e.stopPropagation(); close(); });

  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') inp.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') inp.down = true;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') inp.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') inp.right = true;
    if (e.code === 'Space' || e.code === 'Enter') { inp.action = true; actionJustPressed = true; }
    if (e.code === 'Escape') close();
  });
  window.addEventListener('keyup', (e) => {
    if (!active) return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') inp.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') inp.down = false;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') inp.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') inp.right = false;
    if (e.code === 'Space' || e.code === 'Enter') inp.action = false;
  });

  const open = () => {
    active = true;
    mode = 'menu';
    state.inComputer = true;
    tvAudio.unlock();
    if (state.heldItem) {
      savedHiddenItem = state.heldItem;
      savedHiddenItem.mesh.visible = false;
    }
    document.getElementById('joy-zone')?.classList.add('hidden');
    document.getElementById('right-controls')?.classList.add('hidden');
    document.getElementById('top-bar')?.classList.add('hidden');
    overlay.classList.remove('hidden');
    updatePadLabels();
  };

  // --- עדכון לוגיקת המשחקים ---
  const update = (dt) => {
    if (!active) return;

    // מיקום המצלמה בצורה מדויקת ונוחה מול הטלוויזיה (מותאם לפורטרט וללנדסקייפ!)
    const aspect = state.camera.aspect || 1;
    const tanV = Math.tan((state.camera.fov * Math.PI) / 360);
    const distH = 1.08 / (tanV * aspect);
    const dist = Math.max(1.42, Math.min(2.85, Math.max(distH, 1.38)));
    const targetCam = new THREE.Vector3(6.735 - dist, 1.56, 3.1);
    state.camera.position.lerp(targetCam, Math.min(1, dt * 10));
    state.camera.lookAt(6.735, aspect < 1 ? 1.44 : 1.54, 3.1);

    if (navCooldown > 0) navCooldown -= dt;

    if (mode === 'menu') {
      if ((inp.up || inp.left) && navCooldown <= 0) {
        menuIdx = (menuIdx + GAMES.length - 1) % GAMES.length;
        navCooldown = 0.22;
        tvAudio.sfxSelect();
      } else if ((inp.down || inp.right) && navCooldown <= 0) {
        menuIdx = (menuIdx + 1) % GAMES.length;
        navCooldown = 0.22;
        tvAudio.sfxSelect();
      }
      if (actionJustPressed) startGame(GAMES[menuIdx].id);
      actionJustPressed = false;
      return;
    }

    if (mode === 'space') {
      if (sp.over) {
        if (actionJustPressed) startGame('space');
        actionJustPressed = false;
        return;
      }
      const spd = 195;
      if (inp.up) sp.y -= spd * dt;
      if (inp.down) sp.y += spd * dt;
      sp.y = Math.max(36, Math.min(H - 26, sp.y));
      if (sp.invuln > 0) sp.invuln -= dt;

      if (sp.fireCd > 0) sp.fireCd -= dt;
      if ((inp.action || actionJustPressed) && sp.fireCd <= 0) {
        sp.bullets.push({ x: 78, y: sp.y });
        sp.fireCd = 0.21;
        tvAudio.sfxShoot();
      }

      sp.spawnCd -= dt;
      if (sp.spawnCd <= 0) {
        sp.wave = 1 + Math.floor(sp.score / 500);
        sp.spawnCd = Math.max(0.45, 1.15 - sp.wave * 0.08);
        const isUfo = Math.random() < 0.6;
        sp.enemies.push({
          x: W + 22, y: 42 + Math.random() * (H - 76),
          vx: -(85 + sp.wave * 14 + Math.random() * 45),
          r: isUfo ? 15 : 13, isUfo, phase: Math.random() * 6, shootCd: 1.4 + Math.random() * 1.4
        });
      }

      for (let i = sp.bullets.length - 1; i >= 0; i--) {
        sp.bullets[i].x += 390 * dt;
        if (sp.bullets[i].x > W + 15) sp.bullets.splice(i, 1);
      }

      for (let i = sp.enemies.length - 1; i >= 0; i--) {
        const en = sp.enemies[i];
        en.x += en.vx * dt;
        if (en.isUfo) {
          en.y += Math.sin(en.phase + en.x * 0.03) * 52 * dt;
          en.shootCd -= dt;
          if (en.shootCd <= 0 && en.x < W - 40 && en.x > 130) {
            sp.eBullets.push({ x: en.x - 12, y: en.y });
            en.shootCd = 2.0;
          }
        }
        // פגיעת לייזר באויב
        let killed = false;
        for (let j = sp.bullets.length - 1; j >= 0; j--) {
          if (Math.hypot(sp.bullets[j].x - en.x, sp.bullets[j].y - en.y) < en.r + 10) {
            sp.bullets.splice(j, 1);
            sp.booms.push({ x: en.x, y: en.y, age: 0 });
            sp.score += en.isUfo ? 100 : 50;
            saveBest(GAMES[0].key, sp.score);
            tvAudio.sfxHit();
            killed = true;
            break;
          }
        }
        if (killed) { sp.enemies.splice(i, 1); continue; }
        // התנגשות בחללית
        if (sp.invuln <= 0 && Math.hypot(54 - en.x, sp.y - en.y) < en.r + 14) {
          sp.enemies.splice(i, 1);
          sp.booms.push({ x: 54, y: sp.y, age: 0 });
          sp.lives--; sp.invuln = 1.4;
          tvAudio.sfxHit();
          if (sp.lives <= 0) { sp.over = true; tvAudio.sfxGameOver(); }
          continue;
        }
        if (en.x < -28) sp.enemies.splice(i, 1);
      }

      for (let i = sp.eBullets.length - 1; i >= 0; i--) {
        const b = sp.eBullets[i];
        b.x -= 210 * dt;
        if (sp.invuln <= 0 && Math.hypot(54 - b.x, sp.y - b.y) < 15) {
          sp.eBullets.splice(i, 1);
          sp.lives--; sp.invuln = 1.4;
          tvAudio.sfxHit();
          if (sp.lives <= 0) { sp.over = true; tvAudio.sfxGameOver(); }
          continue;
        }
        if (b.x < -12) sp.eBullets.splice(i, 1);
      }

      for (let i = sp.booms.length - 1; i >= 0; i--) {
        sp.booms[i].age += dt;
        if (sp.booms[i].age > 0.42) sp.booms.splice(i, 1);
      }
    } else if (mode === 'runner') {
      if (rn.over) {
        if (actionJustPressed || inp.up) startGame('runner');
        actionJustPressed = false;
        return;
      }
      rn.speed = Math.min(370, rn.speed + dt * 7);
      rn.dist += rn.speed * dt * 0.06;
      rn.score = Math.floor(rn.dist) + rn.score - Math.floor(rn.dist - rn.speed * dt * 0.06);
      // שמירה פשוטה: ניקוד = מרחק + בונוס מטבעות
      if (actionJustPressed || (inp.up && rn.jumps === 0)) {
        if (rn.jumps < 2) {
          rn.vy = 340;
          rn.jumps++;
          tvAudio.sfxJump();
        }
      }
      rn.vy -= 1040 * dt;
      rn.y += rn.vy * dt;
      if (rn.y <= 0) { rn.y = 0; rn.vy = 0; rn.jumps = 0; }

      rn.obsCd -= dt;
      if (rn.obsCd <= 0) {
        rn.obsCd = Math.max(0.72, 1.55 - (rn.speed - 200) * 0.003) + Math.random() * 0.55;
        const types = ['leg', 'plant', 'ball'];
        const type = types[Math.floor(Math.random() * types.length)];
        rn.obstacles.push({
          x: W + 30, type,
          w: type === 'plant' ? 24 : 20,
          h: type === 'leg' ? 36 : (type === 'plant' ? 30 : 22)
        });
      }
      rn.coinCd -= dt;
      if (rn.coinCd <= 0) {
        rn.coinCd = 1.05 + Math.random() * 0.9;
        rn.coins.push({ x: W + 25, y: 26 + Math.random() * 68 });
      }

      const px = 86, py = 212 - rn.y;
      for (let i = rn.obstacles.length - 1; i >= 0; i--) {
        const o = rn.obstacles[i];
        o.x -= rn.speed * dt;
        if (Math.abs(px - o.x) < o.w * 0.55 + 14 && (212 - py) < o.h - 4) {
          rn.over = true;
          saveBest(GAMES[1].key, rn.score);
          tvAudio.sfxGameOver();
        }
        if (o.x < -30) rn.obstacles.splice(i, 1);
      }
      for (let i = rn.coins.length - 1; i >= 0; i--) {
        const c = rn.coins[i];
        c.x -= rn.speed * dt;
        if (Math.hypot(px - c.x, (py - 10) - (212 - c.y)) < 24) {
          rn.score += 25;
          saveBest(GAMES[1].key, rn.score);
          tvAudio.sfxCoin();
          rn.coins.splice(i, 1);
          continue;
        }
        if (c.x < -20) rn.coins.splice(i, 1);
      }
      saveBest(GAMES[1].key, rn.score);
    } else if (mode === 'bricks') {
      if (br.over) {
        if (actionJustPressed) startGame('bricks');
        actionJustPressed = false;
        return;
      }
      const pSpd = 290;
      if (inp.left) br.px -= pSpd * dt;
      if (inp.right) br.px += pSpd * dt;
      br.px = Math.max(br.pw / 2 + 8, Math.min(W - br.pw / 2 - 8, br.px));

      if (!br.launched) {
        br.bx = br.px;
        br.by = 228;
        if (actionJustPressed || inp.up) {
          br.launched = true;
          br.vx = (Math.random() < 0.5 ? -1 : 1) * (145 + br.level * 15);
          br.vy = -(195 + br.level * 15);
          tvAudio.sfxBounce();
        }
      } else {
        br.bx += br.vx * dt;
        br.by += br.vy * dt;

        if (br.bx < 10) { br.bx = 10; br.vx = Math.abs(br.vx); tvAudio.sfxBounce(); }
        if (br.bx > W - 10) { br.bx = W - 10; br.vx = -Math.abs(br.vx); tvAudio.sfxBounce(); }
        if (br.by < 34) { br.by = 34; br.vy = Math.abs(br.vy); tvAudio.sfxBounce(); }

        // פגיעה במחבט
        if (br.vy > 0 && br.by >= 232 && br.by <= 246 && Math.abs(br.bx - br.px) <= br.pw / 2 + 7) {
          const offset = (br.bx - br.px) / (br.pw / 2);
          const spd = Math.hypot(br.vx, br.vy);
          br.vx = offset * spd * 0.85;
          br.vy = -Math.sqrt(Math.max(12000, spd * spd - br.vx * br.vx));
          br.by = 231;
          br.combo = 0;
          tvAudio.sfxBounce();
        }

        // פגיעה בלבנים
        let remaining = 0;
        for (const b of br.bricks) {
          if (!b.alive) continue;
          remaining++;
          if (br.bx + 6 > b.x && br.bx - 6 < b.x + b.w && br.by + 6 > b.y && br.by - 6 < b.y + b.h) {
            b.alive = false;
            remaining--;
            br.vy *= -1;
            br.combo++;
            br.score += 20 + br.combo * 5;
            saveBest(GAMES[2].key, br.score);
            tvAudio.sfxBrick(br.combo);
            break;
          }
        }
        if (remaining === 0) {
          br.level++;
          br.launched = false;
          buildBricks();
          tvAudio.sfxStart();
        }

        // נפילת כדור
        if (br.by > H + 12) {
          br.lives--;
          br.launched = false;
          br.combo = 0;
          tvAudio.sfxHit();
          if (br.lives <= 0) { br.over = true; tvAudio.sfxGameOver(); }
        }
      }
    }

    actionJustPressed = false;
  };

  // --- ציור מסך הקונסולה על הטלוויזיה ---
  const draw = (ctx, t) => {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#090d1a'); bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    if (mode === 'menu') {
      // רקע רשת ניאון עדינה
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)'; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 24px sans-serif';
      ctx.direction = 'ltr'; ctx.textAlign = 'center';
      ctx.fillText('HOUSESTATION 5', W / 2, 36);
      ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 12px sans-serif';
      ctx.direction = 'rtl'; ctx.fillText('בחר משחק עם החצים ולחץ ▶ שחק', W / 2, 56);

      GAMES.forEach((g, idx) => {
        const y = 74 + idx * 60;
        const sel = idx === menuIdx;
        ctx.fillStyle = sel ? 'rgba(30, 58, 138, 0.78)' : 'rgba(30, 41, 59, 0.65)';
        rRect(ctx, 34, y, W - 68, 50, 10); ctx.fill();
        ctx.strokeStyle = sel ? g.color : 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = sel ? 3 : 1.5;
        rRect(ctx, 34, y, W - 68, 50, 10); ctx.stroke();

        ctx.font = '24px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(g.icon, W - 62, y + 33);

        ctx.direction = 'rtl'; ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px sans-serif';
        ctx.fillText(g.title, W - 88, y + 23);
        ctx.fillStyle = '#cbd5e1'; ctx.font = '12px sans-serif';
        ctx.fillText(g.desc, W - 88, y + 41);

        ctx.direction = 'ltr'; ctx.textAlign = 'left';
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 13px monospace';
        ctx.fillText(`BEST ${getBest(g.key)}`, 48, y + 30);
      });
      return;
    }

    if (mode === 'space') {
      // כוכבים נעים
      ctx.fillStyle = '#94a3b8';
      for (let i = 0; i < 28; i++) {
        const sx = W - ((t * (70 + (i % 4) * 35) + i * 53) % W);
        ctx.fillRect(sx, 34 + (i * 19) % (H - 40), 2 + (i % 2) * 2, 2);
      }
      // חללית שחקן
      if (sp.invuln <= 0 || Math.floor(t * 16) % 2 === 0) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.moveTo(34, sp.y - 5); ctx.lineTo(20 - Math.sin(t * 40) * 6, sp.y); ctx.lineTo(34, sp.y + 5); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.moveTo(74, sp.y); ctx.lineTo(38, sp.y - 14); ctx.lineTo(44, sp.y); ctx.lineTo(38, sp.y + 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.fillRect(46, sp.y - 3, 12, 6);
      }
      // לייזרים
      ctx.fillStyle = '#4ade80';
      sp.bullets.forEach(b => { rRect(ctx, b.x - 10, b.y - 2.5, 20, 5, 2); ctx.fill(); });
      ctx.fillStyle = '#f43f5e';
      sp.eBullets.forEach(b => { ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill(); });
      // אויבים
      sp.enemies.forEach(en => {
        if (en.isUfo) {
          ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.ellipse(en.x, en.y, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ec4899'; ctx.beginPath(); ctx.arc(en.x, en.y - 3, 8, Math.PI, 0); ctx.fill();
        } else {
          ctx.fillStyle = '#78716c'; ctx.beginPath(); ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#57534e'; ctx.beginPath(); ctx.arc(en.x - 4, en.y - 3, 4, 0, Math.PI * 2); ctx.fill();
        }
      });
      // פיצוצים
      sp.booms.forEach(b => {
        const p = b.age / 0.42;
        ctx.fillStyle = `rgba(251,146,60,${1 - p})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, 8 + p * 22, 0, Math.PI * 2); ctx.fill();
      });
      // HUD עליון
      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(0, 0, W, 28);
      ctx.direction = 'ltr'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = '#facc15'; ctx.fillText(`SCORE ${sp.score}  BEST ${getBest(GAMES[0].key)}`, 14, 19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ef4444';
      ctx.fillText('❤️'.repeat(Math.max(0, sp.lives)), W - 14, 19);

      if (sp.over) drawGameOver(ctx, sp.score, getBest(GAMES[0].key));
    } else if (mode === 'runner') {
      // רקע סלון מצויר
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, W, 214);
      ctx.fillStyle = '#c49868'; ctx.fillRect(0, 214, W, H - 214);
      ctx.fillStyle = '#9c7448';
      for (let i = 0; i < 12; i++) {
        const lx = W - ((t * rn.speed + i * 48) % (W + 48));
        ctx.fillRect(lx, 214, 2, H - 214);
      }
      // מטבעות
      rn.coins.forEach(c => {
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(c.x, 212 - c.y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 2; ctx.stroke();
      });
      // מכשולים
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
      // הרומבה הקופץ!
      const ry = 214 - rn.y;
      ctx.fillStyle = '#0f172a'; rRect(ctx, 68, ry - 16, 36, 16, 6); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(80, ry - 14, 14, 4);
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(96, ry - 8, 3, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(0, 0, W, 28);
      ctx.direction = 'ltr'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = '#4ade80'; ctx.fillText(`SCORE ${rn.score}  BEST ${getBest(GAMES[1].key)}`, 14, 19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#94a3b8';
      ctx.fillText('DOUBLE JUMP OK', W - 14, 19);

      if (rn.over) drawGameOver(ctx, rn.score, getBest(GAMES[1].key));
    } else if (mode === 'bricks') {
      br.bricks.forEach(b => {
        if (!b.alive) return;
        ctx.fillStyle = b.col; rRect(ctx, b.x, b.y, b.w, b.h, 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 3);
      });
      // מחבט
      ctx.fillStyle = '#38bdf8'; rRect(ctx, br.px - br.pw / 2, 236, br.pw, 12, 6); ctx.fill();
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(br.px - br.pw / 2 + 10, 238, br.pw - 20, 3);
      // כדור
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(br.bx, br.by, 6.5, 0, Math.PI * 2); ctx.fill();

      if (!br.launched && !br.over) {
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 14px sans-serif';
        ctx.direction = 'rtl'; ctx.textAlign = 'center';
        ctx.fillText('לחץ ⚪ שגר כדי להתחיל!', W / 2, 185);
      }

      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(0, 0, W, 28);
      ctx.direction = 'ltr'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = '#facc15'; ctx.fillText(`LVL ${br.level}  SCORE ${br.score}  BEST ${getBest(GAMES[2].key)}`, 14, 19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ef4444';
      ctx.fillText('❤️'.repeat(Math.max(0, br.lives)), W - 14, 19);

      if (br.over) drawGameOver(ctx, br.score, getBest(GAMES[2].key));
    }
  };

  const drawGameOver = (ctx, score, best) => {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    rRect(ctx, 110, 82, W - 220, 112, 14); ctx.fill();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
    rRect(ctx, 110, 82, W - 220, 112, 14); ctx.stroke();
    ctx.fillStyle = '#f87171'; ctx.font = 'bold 26px sans-serif';
    ctx.direction = 'ltr'; ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', W / 2, 116);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 15px monospace';
    ctx.fillText(`SCORE ${score}  |  BEST ${best}`, W / 2, 144);
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 13px sans-serif';
    ctx.direction = 'rtl';
    ctx.fillText('לחץ על כפתור הפעולה לשחק שוב', W / 2, 174);
  };

  return {
    open,
    close,
    isActive: () => active,
    update,
    draw
  };
}

function initAmbientSystems() {
  const W = 480, H = 270;
  const tvCv = document.createElement('canvas');
  tvCv.width = W; tvCv.height = H;
  const tctx = tvCv.getContext('2d');
  const tvTex = new THREE.CanvasTexture(tvCv);
  tvTex.colorSpace = THREE.SRGBColorSpace;
  state.refs.tvMat.map = tvTex;
  state.refs.tvMat.color.setHex(0xffffff);

  const tvAudio = createTvAudioEngine();

  // קונסולת HouseStation פיזית מעוצבת על הצד הדרומי של המזנון בסלון
  const consoleGrp = new THREE.Group();
  consoleGrp.position.set(6.55, 0.58, 3.86);
  state.scene.add(consoleGrp);
  const cWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
  const cBlack = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const cLedMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const cCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.30), cBlack);
  cCore.position.y = 0.036; cCore.castShadow = true; consoleGrp.add(cCore);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.014, 0.32), cWhite);
  cTop.position.y = 0.072; consoleGrp.add(cTop);
  const cBot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.32), cWhite);
  cBot.position.y = 0.006; consoleGrp.add(cBot);
  const cLed = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 0.24), cLedMat);
  cLed.position.set(-0.125, 0.056, 0); consoleGrp.add(cLed);

  const CH_NAMES = [
    'כבוי',
    '1 · חדשות הערב',
    '2 · גמר הגביע',
    '3 · עולם המצולות',
    '4 · שף על האש',
    '5 · המרדף הגלקטי',
    'HDMI · HouseStation'
  ];

  let ch = 0;
  let osdTimer = 0;
  let powerOnAnim = 0;
  let powerOffAnim = 0;
  let noRemoteIdx = 0;
  const noRemoteQuips = [
    '📺 הכפתורים בצד תקועים — צריך שלט',
    '📺 ניסית ללחוץ על המסך. הוא לא טאץ׳',
    '📺 מבט נחוש בטלוויזיה לא באמת מדליק אותה',
    '📺 בלי שלט אי אפשר לזפזפ... כדאי לחפש אותו בבית'
  ];

  const gameConsole = createGameConsole(W, H, tvAudio, () => {
    cLedMat.color.setHex(ch === 6 ? 0x38bdf8 : 0x334155);
  });

  // --- משתני סאונד ואנימציה לערוצים ---
  let voiceTimer = 0, tickTimer = 0, bubbleTimer = 0, noteTimer = 0;
  let lastSubCycle = -1, lastWhaleCycle = -1, noteIdx = 0;
  const aquaScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63];

  let chefMusicTimer = 0, chefNoteIdx = 0, chopTimer = 0, lastFlipCycle = -1;
  const chefWaltz = [
    [523.25, 130.81], [659.25, 0], [783.99, 0],
    [587.33, 146.83], [698.46, 0], [880.0, 0],
    [659.25, 164.81], [783.99, 0], [659.25, 0],
    [587.33, 196.0], [493.88, 0], [392.0, 0]
  ];
  const chefCaptions = [
    'שלב 1: מקפיצים בביטחון כאילו יודעים מה עושים',
    'שלב 2: אם זה נשרף — קוראים לזה "מקורמל"',
    'שלב 3: מוסיפים פפריקה, ועוד קצת פפריקה',
    'שלב 4: בתיאבון! (את הכלים מישהו אחר ישטוף)'
  ];

  const scifi = {
    pulseTimer: 0, pulseIdx: 0, laserTimer: 1.2, lasers: [], booms: [],
    enemies: [
      { x: 360, y: 100, vx: -58, r: 16, type: 'ufo' },
      { x: 460, y: 168, vx: -72, r: 14, type: 'rock' },
      { x: 540, y: 132, vx: -64, r: 15, type: 'ufo' }
    ]
  };
  const scifiBass = [110, 110, 130.81, 110, 98, 98, 110, 146.83];
  const scifiArp = [440, 523.25, 659.25, 523.25, 392, 493.88, 587.33, 659.25];
  const scifiSubs = [
    '"קפטן! שדה אסטרואידים ישר לפנינו!"',
    '"תחזיקו חזק — מפעילים מנועי על-חלל!"',
    '"לייזר ירוק? לא, זה בטוח סתם בלון מזג אוויר..."',
    '"פגיעה ישירה! הם חוזרים לשבתאי!"'
  ];

  const updateSciFi = (dt, t, soundOn) => {
    const shipY = 135 + Math.sin(t * 2.1) * 44;
    scifi.pulseTimer -= dt;
    if (scifi.pulseTimer <= 0) {
      scifi.pulseTimer = 0.24;
      if (soundOn) tvAudio.playSciFiPulse(scifiBass[scifi.pulseIdx % scifiBass.length], scifiArp[scifi.pulseIdx % scifiArp.length]);
      scifi.pulseIdx++;
    }
    scifi.laserTimer -= dt;
    if (scifi.laserTimer <= 0) {
      scifi.laserTimer = 0.95 + Math.random() * 0.65;
      scifi.lasers.push({ x: 104, y: shipY, vx: 320 });
      if (soundOn) tvAudio.playLaser();
    }
    for (let i = scifi.lasers.length - 1; i >= 0; i--) {
      const l = scifi.lasers[i];
      l.x += l.vx * dt;
      let hit = false;
      for (const en of scifi.enemies) {
        if (Math.hypot(l.x - en.x, l.y - en.y) < en.r + 12) {
          scifi.booms.push({ x: en.x, y: en.y, age: 0 });
          en.x = W + 40 + Math.random() * 140; en.y = 74 + Math.random() * 118;
          en.type = Math.random() < 0.55 ? 'ufo' : 'rock';
          hit = true;
          if (soundOn) tvAudio.playExplosion();
          break;
        }
      }
      if (hit || l.x > W + 20) scifi.lasers.splice(i, 1);
    }
    for (const en of scifi.enemies) {
      en.x += en.vx * dt;
      if (en.type === 'ufo') en.y += Math.sin(t * 4 + en.x * 0.04) * 28 * dt;
      if (en.x < -30) { en.x = W + 30 + Math.random() * 100; en.y = 74 + Math.random() * 118; }
    }
    for (let i = scifi.booms.length - 1; i >= 0; i--) {
      scifi.booms[i].age += dt;
      if (scifi.booms[i].age > 0.55) scifi.booms.splice(i, 1);
    }
  };

  // --- ערוץ 2: גמר הגביע ---
  const match = {
    redScore: 0, blueScore: 0, clockSec: 0, phase: 'play', phaseTimer: 0,
    playDuration: 8.5, scorer: 'red', ballX: 240, ballY: 162,
    startX: 240, startY: 162, targetX: 240, targetY: 162,
    stepIdx: 0, passTimer: 0, passDur: 1.35, trail: [], confetti: [],
    players: [
      { team: 'red', bx: 88, by: 160, x: 88, y: 160 },
      { team: 'red', bx: 175, by: 112, x: 175, y: 112 },
      { team: 'red', bx: 195, by: 210, x: 195, y: 210 },
      { team: 'blue', bx: 392, by: 160, x: 392, y: 160 },
      { team: 'blue', bx: 305, by: 114, x: 305, y: 114 },
      { team: 'blue', bx: 285, by: 208, x: 285, y: 208 }
    ]
  };
  const resetKickoff = () => {
    match.phase = 'play'; match.phaseTimer = 0; match.stepIdx = 0;
    match.playDuration = 7.5 + Math.random() * 3.5;
    match.scorer = Math.random() < 0.5 ? 'red' : 'blue';
    match.ballX = match.startX = 240; match.ballY = match.startY = 160;
    match.passTimer = 0; match.passDur = 1.1;
    match.targetX = match.scorer === 'red' ? 280 : 200;
    match.targetY = 100 + Math.random() * 120;
    match.trail = []; match.confetti = [];
  };
  resetKickoff();

  const updateMatch = (dt) => {
    match.clockSec += dt * 4;
    if (match.clockSec >= 5400) match.clockSec = 0;
    if (match.phase === 'goal') {
      match.phaseTimer -= dt;
      match.confetti.forEach(c => { c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; });
      if (match.phaseTimer <= 0) { resetKickoff(); if (ch === 2 && state.powerOn) tvAudio.playWhistle(); }
      return;
    }
    match.phaseTimer += dt; match.passTimer += dt;
    const u = Math.min(1, match.passTimer / match.passDur);
    const ease = 1 - Math.pow(1 - u, 2);
    match.ballX = match.startX + (match.targetX - match.startX) * ease;
    match.ballY = match.startY + (match.targetY - match.startY) * ease;
    match.trail.push({ x: match.ballX, y: match.ballY });
    if (match.trail.length > 7) match.trail.shift();

    if (u >= 1) {
      match.stepIdx++; match.startX = match.ballX; match.startY = match.ballY; match.passTimer = 0;
      if (match.phaseTimer >= match.playDuration) {
        match.targetX = match.scorer === 'red' ? 446 : 34; match.targetY = 142 + Math.random() * 36;
        match.passDur = 0.62; match.playDuration = 999;
        if (ch === 2 && state.powerOn) tvAudio.playKick();
      } else if (match.playDuration === 999) {
        match.phase = 'goal'; match.phaseTimer = 3.2;
        if (match.scorer === 'red') match.redScore++; else match.blueScore++;
        match.confetti = [];
        const cols = ['#facc15', '#ef4444', '#38bdf8', '#22c55e', '#f472b6', '#ffffff'];
        for (let i = 0; i < 36; i++) {
          match.confetti.push({
            x: 60 + Math.random() * (W - 120), y: -10 - Math.random() * 60,
            vx: (Math.random() - 0.5) * 65, vy: 65 + Math.random() * 95,
            col: cols[i % cols.length], rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 8
          });
        }
        if (ch === 2 && state.powerOn) tvAudio.playGoal();
      } else {
        const dir = match.scorer === 'red' ? 1 : -1;
        const prog = Math.min(1, match.phaseTimer / match.playDuration);
        match.targetX = Math.max(76, Math.min(404, 240 + dir * (40 + prog * 135) + (Math.random() - 0.5) * 80));
        match.targetY = 86 + Math.random() * 145;
        match.passDur = 0.78 + Math.random() * 0.45;
        if (ch === 2 && state.powerOn) tvAudio.playKick();
      }
    }
    match.players.forEach((pl, i) => {
      const pull = (i === 0 || i === 3) ? 0.16 : 0.42;
      let tx = pl.bx * (1 - pull) + match.ballX * pull;
      let ty = pl.by * (1 - pull) + match.ballY * pull;
      if (i === 0) tx = Math.min(110, Math.max(46, tx));
      if (i === 3) tx = Math.max(370, Math.min(434, tx));
      pl.x += (tx - pl.x) * Math.min(1, dt * 3.8);
      pl.y += (ty - pl.y) * Math.min(1, dt * 3.8);
    });
  };

  // --- שליטת השלטים והקונסולה ---
  const launchConsole = () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל לקונסולה!'); return; }
    if (ch === 0) powerOnAnim = 1.0;
    ch = 6;
    osdTimer = 2.0;
    cLedMat.color.setHex(0x38bdf8);
    tvAudio.setChannel(6);
    gameConsole.open();
  };

  const tvCtrl = {
    nextChannel: () => {
      if (!state.powerOn) { showToast('🔌 אין חשמל לטלוויזיה'); return; }
      const prev = ch;
      ch = ch === 6 ? 1 : (ch + 1) % 6;
      osdTimer = 2.6;
      if (prev === 0 && ch > 0) powerOnAnim = 1.0;
      if (prev > 0 && ch === 0) powerOffAnim = 1.0;
      cLedMat.color.setHex(0x334155);
      tvAudio.setChannel(ch);
      showToast(ch === 0 ? '📺 הטלוויזיה כובתה' : `📺 ערוץ ${CH_NAMES[ch]}`);
    },
    gameAction: () => launchConsole(),
    getChannel: () => ch
  };
  state.refs.tvCtrl = tvCtrl;

  registerInteractable(
    consoleGrp,
    () => (state.heldItem?.tag === 'gamepad' ? '🎮 הפעל HouseStation 5' : '🎮 HouseStation 5'),
    () => {
      if (state.heldItem?.tag === 'gamepad') launchConsole();
      else showToast('🎮 צריך שלט גיימינג כדי לשחק בקונסולה');
    },
    4.5
  );

  registerInteractable(
    state.refs.tvScreen,
    () => {
      if (state.heldItem?.tag === 'tv_remote') {
        return ch === 0 ? '📺 הדלק טלוויזיה' : `📺 החלף ערוץ (${CH_NAMES[ch]})`;
      }
      if (state.heldItem?.tag === 'gamepad') return '🎮 שחק ב-HouseStation';
      return '📺 טלוויזיה';
    },
    () => {
      if (state.heldItem?.tag === 'tv_remote') tvCtrl.nextChannel();
      else if (state.heldItem?.tag === 'gamepad') launchConsole();
      else {
        showToast(noRemoteQuips[noRemoteIdx % noRemoteQuips.length]);
        noRemoteIdx++;
      }
    },
    6.5
  );

  // ==========================================
  // ציור 5 ערוצי הטלוויזיה
  // ==========================================

  const drawChannel1News = (t) => {
    const isSpeaking = (t % 3.8) < 2.65;
    const storyIdx = Math.floor(t / 7) % 4;

    const bg = tctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0b1933'); bg.addColorStop(0.55, '#1e3a8a'); bg.addColorStop(1, '#0f172a');
    tctx.fillStyle = bg; tctx.fillRect(0, 0, W, H);

    tctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    for (let i = 0; i < 6; i++) {
      const lx = ((i * 88 + t * 14) % (W + 60)) - 30;
      tctx.fillRect(lx, 0, 14, H - 36);
    }

    const px = 22, py = 46, pw = 212, ph = 148;
    tctx.fillStyle = '#020617'; rRect(tctx, px - 4, py - 4, pw + 8, ph + 8, 8); tctx.fill();
    tctx.strokeStyle = '#38bdf8'; tctx.lineWidth = 2.5; rRect(tctx, px - 4, py - 4, pw + 8, ph + 8, 8); tctx.stroke();

    tctx.save();
    tctx.beginPath(); tctx.rect(px, py, pw, ph); tctx.clip();

    if (storyIdx === 0) {
      tctx.fillStyle = '#d6b084'; tctx.fillRect(px, py, pw, ph);
      tctx.fillStyle = '#475569';
      for (let i = 0; i < 5; i++) tctx.fillRect(px, py + i * 32, pw, 2);
      tctx.fillStyle = '#1e293b'; tctx.fillRect(px + 158, py + 44, 24, 62);
      const cyc = (t * 0.9) % 2;
      const rx = cyc < 1 ? px + 40 + cyc * 94 : px + 134 - (cyc - 1) * 94;
      const bump = Math.abs(cyc - 1) < 0.1;
      tctx.fillStyle = bump ? '#ef4444' : '#0f172a';
      tctx.beginPath(); tctx.arc(rx, py + 76, 24, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#38bdf8'; tctx.fillRect(rx - 6, py + 62, 12, 5);
      if (bump) {
        tctx.fillStyle = '#facc15'; tctx.font = 'bold 28px sans-serif';
        tctx.textAlign = 'center'; tctx.direction = 'ltr'; tctx.fillText('!', px + 148, py + 40);
      }
      tctx.fillStyle = 'rgba(15,23,42,0.86)'; tctx.fillRect(px, py + ph - 30, pw, 30);
      tctx.fillStyle = '#fef08a'; tctx.font = 'bold 14px sans-serif';
      tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText('רומבה נתקע שוב בסלון', px + pw / 2, py + ph - 10);
    } else if (storyIdx === 1) {
      const ig = tctx.createLinearGradient(px, py, px, py + ph);
      ig.addColorStop(0, '#0284c7'); ig.addColorStop(1, '#e0f2fe');
      tctx.fillStyle = ig; tctx.fillRect(px, py, pw, ph);
      tctx.fillStyle = '#ffffff';
      for (let i = 0; i < 16; i++) {
        const sx = px + ((i * 31 + Math.sin(t * 2 + i) * 12) % pw);
        const sy = py + ((t * (28 + (i % 4) * 8) + i * 19) % (ph - 30));
        tctx.beginPath(); tctx.arc(sx, sy, 3 + (i % 2) * 1.5, 0, Math.PI * 2); tctx.fill();
      }
      const shiv = Math.sin(t * 36) * 3, fx = px + pw / 2 + shiv, fy = py + 62;
      tctx.fillStyle = '#7dd3fc'; tctx.beginPath(); tctx.arc(fx, fy, 30, 0, Math.PI * 2); tctx.fill();
      tctx.strokeStyle = '#0c4a6e'; tctx.lineWidth = 3; tctx.stroke();
      tctx.fillStyle = '#0f172a';
      tctx.beginPath(); tctx.arc(fx - 10, fy - 6, 4, 0, Math.PI * 2); tctx.fill();
      tctx.beginPath(); tctx.arc(fx + 10, fy - 6, 4, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#ffffff'; tctx.fillRect(fx - 12, fy + 8, 24, 9);
      tctx.fillStyle = 'rgba(15,23,42,0.86)'; tctx.fillRect(px, py + ph - 30, pw, 30);
      tctx.fillStyle = '#7dd3fc'; tctx.font = 'bold 14px sans-serif';
      tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText('אזהרת קור מאזור המקפיא', px + pw / 2, py + ph - 10);
    } else if (storyIdx === 2) {
      tctx.fillStyle = '#0f172a'; tctx.fillRect(px, py, pw, ph);
      tctx.fillStyle = '#fef9c3';
      for (let i = 0; i < 12; i++) tctx.fillRect(px + (i * 43) % pw, py + (i * 23) % 75, 2, 2);
      const ux = px + pw / 2 + Math.sin(t * 2.1) * 44, uy = py + 42 + Math.cos(t * 3.4) * 6;
      tctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
      tctx.beginPath(); tctx.moveTo(ux - 14, uy + 8); tctx.lineTo(ux + 14, uy + 8);
      tctx.lineTo(ux + 38, py + ph - 30); tctx.lineTo(ux - 38, py + ph - 30); tctx.fill();
      tctx.fillStyle = '#94a3b8'; tctx.beginPath(); tctx.ellipse(ux, uy, 28, 9, 0, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#38bdf8'; tctx.beginPath(); tctx.arc(ux, uy - 4, 12, Math.PI, 0); tctx.fill();
      tctx.fillStyle = '#1e293b'; tctx.fillRect(px + 20, py + 95, 36, 30); tctx.fillRect(px + 135, py + 86, 48, 40);
      tctx.fillStyle = 'rgba(15,23,42,0.86)'; tctx.fillRect(px, py + ph - 30, pw, 30);
      tctx.fillStyle = '#4ade80'; tctx.font = 'bold 14px sans-serif';
      tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText('אור ירוק נצפה מעל הבית', px + pw / 2, py + ph - 10);
    } else {
      const isNight = state.timeMode === 'night', isSunset = state.timeMode === 'sunset';
      const wg = tctx.createLinearGradient(px, py, px, py + ph);
      if (isNight) { wg.addColorStop(0, '#0f172a'); wg.addColorStop(1, '#1e293b'); }
      else if (isSunset) { wg.addColorStop(0, '#9a3412'); wg.addColorStop(1, '#f59e0b'); }
      else { wg.addColorStop(0, '#0284c7'); wg.addColorStop(1, '#7dd3fc'); }
      tctx.fillStyle = wg; tctx.fillRect(px, py, pw, ph);
      tctx.fillStyle = isNight ? '#e2e8f0' : '#facc15';
      tctx.beginPath(); tctx.arc(px + 54, py + 58, 26 + Math.sin(t * 2) * 2, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#ffffff'; tctx.font = 'bold 34px sans-serif';
      tctx.direction = 'ltr'; tctx.textAlign = 'center';
      tctx.fillText(isNight ? '18°C' : (isSunset ? '22°C' : '26°C'), px + 142, py + 70);
      tctx.fillStyle = 'rgba(15,23,42,0.86)'; tctx.fillRect(px, py + ph - 30, pw, 30);
      tctx.fillStyle = '#fef08a'; tctx.font = 'bold 14px sans-serif';
      tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText(isNight ? 'תחזית: לילה בהיר לתצפית' : (isSunset ? 'תחזית: שקיעה חמה לקמין' : 'תחזית: יום מושלם לבריכה'), px + pw / 2, py + ph - 10);
    }
    tctx.restore();

    const ax = 352, ay = 94, headBob = isSpeaking ? Math.sin(t * 14) * 2.5 : 0;
    tctx.fillStyle = '#0f172a'; rRect(tctx, ax - 38, ay + 16, 76, 80, 12); tctx.fill();
    tctx.fillStyle = '#1e293b'; rRect(tctx, ax - 54, ay + 42 + headBob * 0.4, 108, 86, 20); tctx.fill();
    tctx.fillStyle = '#f8fafc';
    tctx.beginPath(); tctx.moveTo(ax - 18, ay + 42); tctx.lineTo(ax + 18, ay + 42); tctx.lineTo(ax, ay + 84); tctx.fill();
    tctx.fillStyle = '#dc2626';
    tctx.beginPath(); tctx.moveTo(ax - 6, ay + 44); tctx.lineTo(ax + 6, ay + 44); tctx.lineTo(ax + 9, ay + 84); tctx.lineTo(ax, ay + 96); tctx.lineTo(ax - 9, ay + 84); tctx.fill();
    tctx.fillStyle = '#f1c27d'; tctx.beginPath(); tctx.arc(ax, ay + headBob, 34, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#292524'; tctx.beginPath(); tctx.arc(ax, ay - 6 + headBob, 35, Math.PI, Math.PI * 2); tctx.fill();
    const blinking = (t % 4.1) > 3.96;
    tctx.fillStyle = '#0f172a';
    if (blinking) {
      tctx.fillRect(ax - 17, ay - 4 + headBob, 11, 2.5); tctx.fillRect(ax + 6, ay - 4 + headBob, 11, 2.5);
    } else {
      tctx.beginPath(); tctx.arc(ax - 12, ay - 4 + headBob, 4, 0, Math.PI * 2); tctx.fill();
      tctx.beginPath(); tctx.arc(ax + 12, ay - 4 + headBob, 4, 0, Math.PI * 2); tctx.fill();
    }
    const browY = isSpeaking ? -14 - Math.abs(Math.sin(t * 7)) * 4 : -13;
    tctx.fillStyle = '#292524';
    tctx.fillRect(ax - 19, ay + browY + headBob, 13, 3.5); tctx.fillRect(ax + 6, ay + browY + headBob, 13, 3.5);
    if (isSpeaking) {
      const mH = 3 + Math.abs(Math.sin(t * 17)) * 10;
      tctx.fillStyle = '#7f1d1d'; tctx.beginPath(); tctx.ellipse(ax, ay + 15 + headBob, 10, mH * 0.65, 0, 0, Math.PI * 2); tctx.fill();
    } else {
      tctx.strokeStyle = '#7f1d1d'; tctx.lineWidth = 2.5;
      tctx.beginPath(); tctx.moveTo(ax - 8, ay + 16 + headBob); tctx.lineTo(ax + 8, ay + 16 + headBob); tctx.stroke();
    }
    const dg = tctx.createLinearGradient(0, 178, 0, 234);
    dg.addColorStop(0, '#334155'); dg.addColorStop(1, '#0f172a');
    tctx.fillStyle = dg; tctx.fillRect(256, 178, 224, 56);
    tctx.fillStyle = '#38bdf8'; tctx.fillRect(256, 178, 224, 4);
    tctx.fillStyle = '#f8fafc'; tctx.fillRect(306, 184, 56, 10);
    tctx.fillStyle = '#d4a03e'; tctx.fillRect(422, 168, 16, 14);
    tctx.fillStyle = '#e2e8f0'; tctx.font = 'bold 18px sans-serif';
    tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('חדשות הבית', 368, 212);

    tctx.fillStyle = '#dc2626'; rRect(tctx, W - 114, 12, 100, 26, 6); tctx.fill();
    if (Math.floor(t * 2.5) % 2 === 0) {
      tctx.fillStyle = '#ffffff'; tctx.beginPath(); tctx.arc(W - 99, 25, 5, 0, Math.PI * 2); tctx.fill();
    }
    tctx.fillStyle = '#ffffff'; tctx.font = 'bold 14px sans-serif';
    tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('שידור חי', W - 54, 30);

    tctx.fillStyle = '#b91c1c'; tctx.fillRect(0, H - 36, W, 36);
    tctx.fillStyle = '#fef08a'; tctx.fillRect(0, H - 36, W, 3);
    tctx.font = 'bold 16px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'right';
    const ticker = 'מבזק: שואב האבק הרובוטי דווח שנתקע שוב ברגל השולחן   •   אזהרת קיפאון מסתורית ליד המקפיא במטבח   •   תצפיתנים דיווחו על אור ירוק בשמיים מעל הבית   •   שיא סלים חדש נרשם בחצר האחורית   •   תחזית: ערב מושלם לפופקורן מול המסך';
    const tw = tctx.measureText(ticker).width;
    const tx = ((t * 64) % (W + tw + 60)) - 20;
    tctx.fillStyle = '#fef9c3'; tctx.fillText(ticker, tx, H - 12);
  };

  const drawChannel2Sports = (t) => {
    tctx.fillStyle = '#0f172a'; tctx.fillRect(0, 0, W, 56);
    const cheerMult = match.phase === 'goal' ? 5.5 : 1.5;
    const fanCols = ['#ef4444', '#3b82f6', '#f8fafc', '#facc15', '#94a3b8'];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 34; c++) {
        const fx = 10 + c * 14;
        const fy = 18 + r * 12 + Math.sin(t * (match.phase === 'goal' ? 18 : 6) + c * 1.3 + r) * cheerMult;
        tctx.fillStyle = fanCols[(c * 3 + r) % fanCols.length];
        tctx.beginPath(); tctx.arc(fx, fy, 4, 0, Math.PI * 2); tctx.fill();
      }
    }
    for (let i = 0; i < 12; i++) {
      tctx.fillStyle = i % 2 === 0 ? '#15803d' : '#166534';
      tctx.fillRect(i * 40, 56, 40, H - 56);
    }
    tctx.fillStyle = match.phase === 'goal' && Math.floor(t * 10) % 2 === 0
      ? 'rgba(250, 204, 21, 0.22)' : 'rgba(255, 255, 255, 0.06)';
    tctx.beginPath(); tctx.moveTo(0, 56); tctx.lineTo(140, 56); tctx.lineTo(220, H); tctx.lineTo(0, H); tctx.fill();
    tctx.beginPath(); tctx.moveTo(W, 56); tctx.lineTo(W - 140, 56); tctx.lineTo(W - 220, H); tctx.lineTo(W, H); tctx.fill();

    tctx.strokeStyle = 'rgba(255,255,255,0.78)'; tctx.lineWidth = 2.5;
    tctx.strokeRect(32, 68, 416, 184);
    tctx.beginPath(); tctx.moveTo(240, 68); tctx.lineTo(240, 252); tctx.stroke();
    tctx.beginPath(); tctx.arc(240, 160, 32, 0, Math.PI * 2); tctx.stroke();
    tctx.strokeRect(32, 110, 58, 100); tctx.strokeRect(390, 110, 58, 100);

    const wobbleL = (match.phase === 'goal' && match.scorer === 'blue') ? Math.sin(t * 28) * 5 : 0;
    const wobbleR = (match.phase === 'goal' && match.scorer === 'red') ? Math.sin(t * 28) * 5 : 0;
    tctx.fillStyle = 'rgba(255,255,255,0.22)';
    tctx.fillRect(16 + wobbleL, 128, 16, 64); tctx.fillRect(448 + wobbleR, 128, 16, 64);
    tctx.strokeStyle = '#ffffff'; tctx.lineWidth = 2.5;
    tctx.strokeRect(16 + wobbleL, 128, 16, 64); tctx.strokeRect(448 + wobbleR, 128, 16, 64);

    match.trail.forEach((pt, idx) => {
      tctx.fillStyle = `rgba(255,255,255,${(idx / match.trail.length) * 0.45})`;
      tctx.beginPath(); tctx.arc(pt.x, pt.y, 4 + idx * 0.4, 0, Math.PI * 2); tctx.fill();
    });
    match.players.forEach(pl => {
      tctx.fillStyle = 'rgba(0,0,0,0.3)';
      tctx.beginPath(); tctx.ellipse(pl.x, pl.y + 8, 9, 4, 0, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = pl.team === 'red' ? '#ef4444' : '#3b82f6';
      tctx.beginPath(); tctx.arc(pl.x, pl.y, 9, 0, Math.PI * 2); tctx.fill();
      tctx.strokeStyle = '#ffffff'; tctx.lineWidth = 2; tctx.stroke();
    });

    tctx.fillStyle = '#ffffff'; tctx.beginPath(); tctx.arc(match.ballX, match.ballY, 6.5, 0, Math.PI * 2); tctx.fill();
    tctx.strokeStyle = '#0f172a'; tctx.lineWidth = 1.5; tctx.stroke();

    const min = Math.floor(match.clockSec / 60), sec = Math.floor(match.clockSec % 60);
    const clockStr = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    tctx.fillStyle = 'rgba(15, 23, 42, 0.92)'; rRect(tctx, 114, 6, 252, 34, 8); tctx.fill();
    tctx.fillStyle = '#ef4444'; tctx.fillRect(114, 6, 6, 34);
    tctx.fillStyle = '#3b82f6'; tctx.fillRect(360, 6, 6, 34);

    tctx.direction = 'rtl'; tctx.font = 'bold 15px sans-serif'; tctx.textAlign = 'center';
    tctx.fillStyle = '#fca5a5'; tctx.fillText('אדומים', 154, 28);
    tctx.fillStyle = '#93c5fd'; tctx.fillText('כחולים', 326, 28);
    tctx.direction = 'ltr'; tctx.font = 'bold 18px monospace';
    tctx.fillStyle = '#ffffff'; tctx.fillText(`${match.redScore} - ${match.blueScore}`, 240, 22);
    tctx.fillStyle = '#facc15'; tctx.font = 'bold 11px monospace'; tctx.fillText(clockStr, 240, 36);

    if (match.phase === 'goal') {
      match.confetti.forEach(c => {
        tctx.save(); tctx.translate(c.x, c.y); tctx.rotate(c.rot);
        tctx.fillStyle = c.col; tctx.fillRect(-5, -3, 10, 6); tctx.restore();
      });
      const pulse = 1 + Math.sin(t * 16) * 0.08;
      tctx.save(); tctx.translate(W / 2, H / 2 + 12); tctx.scale(pulse, pulse);
      tctx.fillStyle = match.scorer === 'red' ? 'rgba(220,38,38,0.92)' : 'rgba(37,99,235,0.92)';
      rRect(tctx, -110, -34, 220, 68, 14); tctx.fill();
      tctx.strokeStyle = '#fef08a'; tctx.lineWidth = 4; rRect(tctx, -110, -34, 220, 68, 14); tctx.stroke();
      tctx.fillStyle = '#fef08a'; tctx.font = 'bold 42px sans-serif';
      tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('גוללל!', 0, 14);
      tctx.restore();
    }
  };

  const drawChannel3Ocean = (t) => {
    const og = tctx.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, '#0284c7'); og.addColorStop(0.45, '#075985'); og.addColorStop(1, '#082f49');
    tctx.fillStyle = og; tctx.fillRect(0, 0, W, H);

    tctx.fillStyle = 'rgba(186, 230, 253, 0.11)';
    for (let i = 0; i < 4; i++) {
      const rx = 50 + i * 115 + Math.sin(t * 0.5 + i) * 20;
      tctx.beginPath(); tctx.moveTo(rx, 0); tctx.lineTo(rx + 46, 0);
      tctx.lineTo(rx + 96, H); tctx.lineTo(rx - 10, H); tctx.fill();
    }

    const whaleCycle = Math.floor(t / 18), whalePhase = (t % 18) / 18;
    if (whalePhase < 0.7) {
      const wx = W + 110 - (whalePhase / 0.7) * (W + 240);
      const wy = 92 + Math.sin(t * 0.7) * 8;
      if (whalePhase > 0.12 && whaleCycle !== lastWhaleCycle && ch === 3 && state.powerOn) {
        lastWhaleCycle = whaleCycle; tvAudio.playWhaleSong();
      }
      tctx.fillStyle = 'rgba(12, 46, 74, 0.72)';
      tctx.beginPath(); tctx.ellipse(wx, wy, 72, 24, 0, 0, Math.PI * 2); tctx.fill();
      const tailWag = Math.sin(t * 2.5) * 8;
      tctx.beginPath(); tctx.moveTo(wx + 60, wy); tctx.lineTo(wx + 100, wy - 20 + tailWag);
      tctx.lineTo(wx + 90, wy + tailWag * 0.4); tctx.lineTo(wx + 100, wy + 18 + tailWag); tctx.fill();
      tctx.beginPath(); tctx.moveTo(wx - 10, wy + 14); tctx.lineTo(wx + 18, wy + 34); tctx.lineTo(wx + 10, wy + 12); tctx.fill();
      tctx.fillStyle = 'rgba(224,242,254,0.35)'; tctx.beginPath(); tctx.arc(wx - 46, wy - 2, 2.5, 0, Math.PI * 2); tctx.fill();
    }

    tctx.fillStyle = '#0f3d56';
    tctx.beginPath(); tctx.moveTo(0, H); tctx.lineTo(0, 232);
    tctx.quadraticCurveTo(130, 212, 260, 238); tctx.quadraticCurveTo(380, 254, W, 224); tctx.lineTo(W, H); tctx.fill();

    tctx.strokeStyle = '#f472b6'; tctx.lineWidth = 7; tctx.lineCap = 'round';
    [[64, 232], [408, 228]].forEach(([cx, cy]) => {
      tctx.beginPath(); tctx.moveTo(cx, cy); tctx.lineTo(cx, cy - 36);
      tctx.moveTo(cx, cy - 18); tctx.lineTo(cx - 14, cy - 32);
      tctx.moveTo(cx, cy - 22); tctx.lineTo(cx + 15, cy - 38); tctx.stroke();
    });
    tctx.strokeStyle = '#10b981'; tctx.lineWidth = 6;
    [28, 112, 344, 444].forEach((kx, i) => {
      tctx.beginPath(); tctx.moveTo(kx, 240);
      tctx.quadraticCurveTo(kx + Math.sin(t * 2 + i) * 16, 198, kx + Math.cos(t * 1.4 + i) * 14, 152); tctx.stroke();
    });

    tctx.fillStyle = '#78350f'; rRect(tctx, 222, 216, 44, 28, 4); tctx.fill();
    tctx.fillStyle = '#facc15'; tctx.fillRect(222, 224, 44, 4); tctx.fillRect(241, 221, 6, 10);
    if (Math.sin(t * 4) > 0.2) {
      tctx.fillStyle = `rgba(254, 240, 138, ${0.45 + Math.sin(t * 6) * 0.35})`;
      tctx.beginPath(); tctx.arc(244, 214, 12, 0, Math.PI * 2); tctx.fill();
    }

    [{ x: 118, speed: 0.7, col: 'rgba(244, 114, 182, 0.72)' }, { x: 374, speed: 0.55, col: 'rgba(167, 139, 250, 0.72)' }].forEach((j, ji) => {
      const jy = 120 + Math.sin(t * j.speed + ji * 2) * 42, pulse = 1 + Math.sin(t * 3 + ji) * 0.14;
      tctx.fillStyle = j.col; tctx.beginPath(); tctx.ellipse(j.x, jy, 18 * pulse, 12 / pulse, 0, Math.PI, 0); tctx.fill();
      tctx.strokeStyle = j.col; tctx.lineWidth = 2;
      for (let ti = -2; ti <= 2; ti++) {
        tctx.beginPath(); tctx.moveTo(j.x + ti * 6, jy);
        tctx.quadraticCurveTo(j.x + ti * 7 + Math.sin(t * 4 + ti) * 6, jy + 16, j.x + ti * 6, jy + 32); tctx.stroke();
      }
    });

    const subCycle = Math.floor(t / 13), subP = (t % 13) / 13;
    const sx = -80 + subP * (W + 160), sy = 152 + Math.sin(t * 1.4) * 14;
    if (subP > 0.44 && subP < 0.5 && subCycle !== lastSubCycle && ch === 3 && state.powerOn) {
      lastSubCycle = subCycle; tvAudio.playSonar();
    }
    const fg = tctx.createLinearGradient(sx + 34, sy, sx + 150, sy);
    fg.addColorStop(0, 'rgba(254, 240, 138, 0.42)'); fg.addColorStop(1, 'rgba(254, 240, 138, 0.0)');
    tctx.fillStyle = fg;
    tctx.beginPath(); tctx.moveTo(sx + 34, sy - 6); tctx.lineTo(sx + 150, sy - 34); tctx.lineTo(sx + 150, sy + 34); tctx.lineTo(sx + 34, sy + 6); tctx.fill();
    tctx.fillStyle = '#facc15'; tctx.beginPath(); tctx.ellipse(sx, sy, 36, 17, 0, 0, Math.PI * 2); tctx.fill();
    tctx.fillRect(sx - 10, sy - 27, 16, 12);
    tctx.strokeStyle = '#ca8a04'; tctx.lineWidth = 3;
    tctx.beginPath(); tctx.moveTo(sx, sy - 27); tctx.lineTo(sx, sy - 36); tctx.lineTo(sx + 7, sy - 36); tctx.stroke();
    [-12, 8].forEach(wx => {
      tctx.fillStyle = '#38bdf8'; tctx.beginPath(); tctx.arc(sx + wx, sy - 2, 6, 0, Math.PI * 2); tctx.fill();
      tctx.strokeStyle = '#854d0e'; tctx.lineWidth = 2; tctx.stroke();
    });
    tctx.fillStyle = '#94a3b8'; tctx.fillRect(sx - 44, sy - 7 + Math.sin(t * 28) * 3, 8, 14);

    ['#fb923c', '#38bdf8', '#fde047', '#f43f5e', '#4ade80', '#fb923c'].forEach((col, i) => {
      const fx = ((t * (42 + (i % 3) * 8) + i * 86) % (W + 70)) - 35;
      const fy = 46 + i * 26 + Math.sin(t * 3 + i * 1.4) * 9;
      tctx.fillStyle = col; tctx.beginPath(); tctx.ellipse(fx, fy, 15, 7.5, 0, 0, Math.PI * 2); tctx.fill();
      tctx.beginPath(); tctx.moveTo(fx - 13, fy); tctx.lineTo(fx - 24, fy - 7); tctx.lineTo(fx - 24, fy + 7); tctx.fill();
      tctx.fillStyle = '#0f172a'; tctx.beginPath(); tctx.arc(fx + 8, fy - 1.5, 2, 0, Math.PI * 2); tctx.fill();
    });

    tctx.strokeStyle = 'rgba(224, 242, 254, 0.72)'; tctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const bx = 30 + (i * 38) + Math.sin(t * 2 + i) * 7;
      const by = H - ((t * (30 + (i % 4) * 8) + i * 26) % H);
      tctx.beginPath(); tctx.arc(bx, by, 2.5 + (i % 3) * 1.5, 0, Math.PI * 2); tctx.stroke();
    }

    tctx.fillStyle = 'rgba(15, 23, 42, 0.55)'; rRect(tctx, W - 122, 12, 108, 24, 6); tctx.fill();
    tctx.fillStyle = '#38bdf8'; tctx.font = 'bold 13px sans-serif';
    tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('נשיונל האוס', W - 68, 29);
  };

  const drawChannel4Cooking = (t) => {
    tctx.fillStyle = '#fef3c7'; tctx.fillRect(0, 0, W, H);
    tctx.strokeStyle = '#fde68a'; tctx.lineWidth = 2;
    for (let x = 0; x < W; x += 40) { tctx.beginPath(); tctx.moveTo(x, 0); tctx.lineTo(x, 182); tctx.stroke(); }
    for (let y = 0; y < 182; y += 36) { tctx.beginPath(); tctx.moveTo(0, y); tctx.lineTo(W, y); tctx.stroke(); }

    tctx.fillStyle = '#92400e'; tctx.fillRect(28, 66, 128, 10);
    ['#dc2626', '#16a34a', '#eab308', '#ea580c'].forEach((col, i) => {
      tctx.fillStyle = col; rRect(tctx, 38 + i * 28, 38, 20, 28, 4); tctx.fill();
      tctx.fillStyle = '#d6b084'; tctx.fillRect(41 + i * 28, 33, 14, 6);
    });

    const cx = 315, cy = 104, bounce = Math.sin(t * 7) * 3;
    tctx.fillStyle = '#ffffff'; rRect(tctx, cx - 48, cy + 28 + bounce * 0.4, 96, 84, 22); tctx.fill();
    tctx.strokeStyle = '#cbd5e1'; tctx.lineWidth = 2; rRect(tctx, cx - 48, cy + 28 + bounce * 0.4, 96, 84, 22); tctx.stroke();
    tctx.fillStyle = '#dc2626';
    tctx.beginPath(); tctx.moveTo(cx - 18, cy + 32); tctx.lineTo(cx + 18, cy + 32); tctx.lineTo(cx, cy + 52); tctx.fill();
    tctx.fillStyle = '#334155';
    [48, 66].forEach(by => {
      tctx.beginPath(); tctx.arc(cx - 12, cy + by, 3, 0, Math.PI * 2); tctx.fill();
      tctx.beginPath(); tctx.arc(cx + 12, cy + by, 3, 0, Math.PI * 2); tctx.fill();
    });

    tctx.fillStyle = '#f6c79c'; tctx.beginPath(); tctx.arc(cx, cy + bounce, 30, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#ffffff';
    tctx.fillRect(cx - 24, cy - 42 + bounce, 48, 22);
    tctx.beginPath(); tctx.arc(cx - 16, cy - 46 + bounce, 16, 0, Math.PI * 2); tctx.fill();
    tctx.beginPath(); tctx.arc(cx, cy - 54 + bounce, 19, 0, Math.PI * 2); tctx.fill();
    tctx.beginPath(); tctx.arc(cx + 16, cy - 46 + bounce, 16, 0, Math.PI * 2); tctx.fill();
    tctx.strokeStyle = '#cbd5e1'; tctx.lineWidth = 2; tctx.strokeRect(cx - 24, cy - 30 + bounce, 48, 10);
    tctx.fillStyle = '#0f172a';
    tctx.beginPath(); tctx.arc(cx - 10, cy - 4 + bounce, 3.5, 0, Math.PI * 2); tctx.fill();
    tctx.beginPath(); tctx.arc(cx + 10, cy - 4 + bounce, 3.5, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#451a03';
    const mstW = Math.sin(t * 14) * 2;
    tctx.beginPath(); tctx.ellipse(cx - 11, cy + 10 + bounce, 13, 5, -0.25 + mstW * 0.03, 0, Math.PI * 2); tctx.fill();
    tctx.beginPath(); tctx.ellipse(cx + 11, cy + 10 + bounce, 13, 5, 0.25 - mstW * 0.03, 0, Math.PI * 2); tctx.fill();

    tctx.fillStyle = '#d97706'; tctx.fillRect(0, 174, W, 60);
    tctx.fillStyle = '#f8fafc'; tctx.fillRect(0, 174, W, 14);

    tctx.fillStyle = '#b45309'; rRect(tctx, 36, 178, 92, 16, 4); tctx.fill();
    tctx.fillStyle = '#f97316';
    for (let i = 0; i < 4; i++) { tctx.beginPath(); tctx.arc(54 + i * 16, 176, 6, 0, Math.PI * 2); tctx.fill(); }
    const chopY = Math.abs(Math.sin(t * 16)) * 22;
    tctx.fillStyle = '#cbd5e1'; tctx.fillRect(68, 146 - chopY, 38, 14);
    tctx.fillStyle = '#1e293b'; tctx.fillRect(106, 148 - chopY, 18, 7);

    const panX = 196, panY = 172;
    for (let i = -2; i <= 2; i++) {
      const fh = 10 + Math.sin(t * 24 + i * 2) * 4;
      tctx.fillStyle = i % 2 === 0 ? '#f97316' : '#38bdf8';
      tctx.beginPath(); tctx.moveTo(panX + i * 11 - 5, 180); tctx.lineTo(panX + i * 11, 180 - fh); tctx.lineTo(panX + i * 11 + 5, 180); tctx.fill();
    }

    const flipCycle = Math.floor(t / 2.6), flipP = (t % 2.6) / 2.6, isFlipping = flipP < 0.45;
    if (isFlipping && flipCycle !== lastFlipCycle && ch === 4 && state.powerOn) {
      lastFlipCycle = flipCycle; tvAudio.playPanFlip();
    }
    const panLift = isFlipping ? Math.sin((flipP / 0.45) * Math.PI) * 14 : 0;
    const panTilt = isFlipping ? -Math.sin((flipP / 0.45) * Math.PI) * 0.25 : 0;

    tctx.save(); tctx.translate(panX, panY - panLift); tctx.rotate(panTilt);
    tctx.fillStyle = '#1e293b';
    tctx.beginPath(); tctx.moveTo(-42, -8); tctx.lineTo(42, -8); tctx.lineTo(32, 6); tctx.lineTo(-32, 6); tctx.closePath(); tctx.fill();
    tctx.fillRect(36, -6, 48, 7); tctx.restore();

    const arcY = isFlipping ? Math.sin((flipP / 0.45) * Math.PI) * 92 : 0;
    const spin = isFlipping ? (flipP / 0.45) * Math.PI * 2 : 0;
    tctx.save(); tctx.translate(panX, panY - 12 - arcY); tctx.rotate(spin);
    tctx.fillStyle = '#d97706'; tctx.beginPath(); tctx.ellipse(0, 0, 26, 7, 0, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#fde047'; tctx.beginPath(); tctx.ellipse(0, -2, 22, 4, 0, 0, Math.PI * 2); tctx.fill();
    tctx.restore();

    tctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 5; i++) {
      const sp = (t * 0.7 + i * 0.2) % 1;
      tctx.beginPath(); tctx.arc(panX - 18 + i * 9 + Math.sin(t * 3 + i) * 6, 152 - sp * 75, 6 + sp * 8, 0, Math.PI * 2); tctx.fill();
    }

    tctx.fillStyle = '#ea580c'; rRect(tctx, W - 126, 12, 112, 26, 6); tctx.fill();
    tctx.fillStyle = '#ffffff'; tctx.font = 'bold 14px sans-serif';
    tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('שף על האש 🔥', W - 70, 30);

    tctx.fillStyle = '#7c2d12'; tctx.fillRect(0, H - 36, W, 36);
    tctx.fillStyle = '#facc15'; tctx.fillRect(0, H - 36, W, 3);
    tctx.fillStyle = '#fef9c3'; tctx.font = 'bold 15px sans-serif';
    tctx.direction = 'rtl'; tctx.textAlign = 'center';
    tctx.fillText(chefCaptions[Math.floor(t / 5.5) % chefCaptions.length], W / 2, H - 12);
  };

  const drawChannel5SciFi = (t) => {
    const sg = tctx.createLinearGradient(0, 0, W, H);
    sg.addColorStop(0, '#020617'); sg.addColorStop(0.5, '#0f172a'); sg.addColorStop(1, '#1e1b4b');
    tctx.fillStyle = sg; tctx.fillRect(0, 0, W, H);

    const neb = tctx.createRadialGradient(340, 120, 12, 340, 120, 140);
    neb.addColorStop(0, 'rgba(139, 92, 246, 0.32)'); neb.addColorStop(1, 'rgba(15, 23, 42, 0)');
    tctx.fillStyle = neb; tctx.fillRect(0, 0, W, H);

    tctx.fillStyle = '#38bdf8'; tctx.beginPath(); tctx.arc(365, 92, 26, 0, Math.PI * 2); tctx.fill();
    tctx.strokeStyle = 'rgba(250, 204, 21, 0.72)'; tctx.lineWidth = 4;
    tctx.beginPath(); tctx.ellipse(365, 92, 46, 11, -0.25, 0, Math.PI * 2); tctx.stroke();

    for (let i = 0; i < 34; i++) {
      const spd = 65 + (i % 4) * 55;
      const sx = W - ((t * spd + i * 67) % (W + 30));
      const sy = 36 + ((i * 29) % (H - 72));
      tctx.fillStyle = i % 3 === 0 ? '#bae6fd' : '#ffffff';
      tctx.fillRect(sx, sy, 2 + (i % 3) * 4, 2);
    }

    const shipX = 76, shipY = 135 + Math.sin(t * 2.1) * 44;
    const flameLen = 18 + Math.sin(t * 36) * 8;
    tctx.fillStyle = '#f97316';
    tctx.beginPath(); tctx.moveTo(shipX - 24, shipY - 7); tctx.lineTo(shipX - 24 - flameLen, shipY); tctx.lineTo(shipX - 24, shipY + 7); tctx.fill();
    tctx.fillStyle = '#fef08a';
    tctx.beginPath(); tctx.moveTo(shipX - 24, shipY - 3); tctx.lineTo(shipX - 24 - flameLen * 0.6, shipY); tctx.lineTo(shipX - 24, shipY + 3); tctx.fill();

    tctx.fillStyle = '#e2e8f0';
    tctx.beginPath(); tctx.moveTo(shipX + 32, shipY); tctx.lineTo(shipX - 14, shipY - 18); tctx.lineTo(shipX - 24, shipY - 10);
    tctx.lineTo(shipX - 24, shipY + 10); tctx.lineTo(shipX - 14, shipY + 18); tctx.closePath(); tctx.fill();
    tctx.fillStyle = '#dc2626'; tctx.fillRect(shipX - 18, shipY - 14, 14, 5); tctx.fillRect(shipX - 18, shipY + 9, 14, 5);
    tctx.fillStyle = '#38bdf8'; tctx.beginPath(); tctx.ellipse(shipX + 6, shipY, 10, 5, 0, 0, Math.PI * 2); tctx.fill();

    tctx.fillStyle = '#4ade80';
    scifi.lasers.forEach(l => { rRect(tctx, l.x - 14, l.y - 2.5, 28, 5, 2); tctx.fill(); });

    scifi.enemies.forEach(en => {
      if (en.type === 'ufo') {
        tctx.fillStyle = '#94a3b8'; tctx.beginPath(); tctx.ellipse(en.x, en.y, 20, 8, 0, 0, Math.PI * 2); tctx.fill();
        tctx.fillStyle = '#ec4899'; tctx.beginPath(); tctx.arc(en.x, en.y - 3, 9, Math.PI, 0); tctx.fill();
        tctx.fillStyle = '#4ade80';
        for (let d = -1; d <= 1; d++) { tctx.beginPath(); tctx.arc(en.x + d * 9, en.y + 1, 2.5, 0, Math.PI * 2); tctx.fill(); }
      } else {
        tctx.fillStyle = '#78716c'; tctx.beginPath(); tctx.arc(en.x, en.y, en.r, 0, Math.PI * 2); tctx.fill();
        tctx.fillStyle = '#57534e'; tctx.beginPath(); tctx.arc(en.x - 4, en.y - 3, 4, 0, Math.PI * 2); tctx.fill();
        tctx.beginPath(); tctx.arc(en.x + 5, en.y + 4, 3, 0, Math.PI * 2); tctx.fill();
      }
    });

    scifi.booms.forEach(b => {
      const p = b.age / 0.55;
      tctx.fillStyle = `rgba(251, 146, 60, ${1 - p})`; tctx.beginPath(); tctx.arc(b.x, b.y, 10 + p * 28, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = `rgba(254, 240, 138, ${1 - p})`; tctx.beginPath(); tctx.arc(b.x, b.y, 5 + p * 14, 0, Math.PI * 2); tctx.fill();
    });

    tctx.fillStyle = '#000000'; tctx.fillRect(0, 0, W, 30); tctx.fillRect(0, H - 38, W, 38);
    tctx.fillStyle = '#fef08a'; tctx.font = 'bold 15px sans-serif';
    tctx.direction = 'rtl'; tctx.textAlign = 'center';
    tctx.fillText(scifiSubs[Math.floor(t / 5.2) % scifiSubs.length], W / 2, H - 13);
    tctx.fillStyle = '#94a3b8'; tctx.font = 'bold 12px sans-serif';
    tctx.fillText('סינמה חלל HD', W - 56, 20);
  };

  const drawTV = (t) => {
    if (!state.powerOn || ch === 0) {
      tctx.fillStyle = '#06090e'; tctx.fillRect(0, 0, W, H);
      if (powerOffAnim > 0 && state.powerOn) {
        const lh = Math.max(2, powerOffAnim * H * 0.4);
        const lw = powerOffAnim > 0.3 ? W : (powerOffAnim / 0.3) * W;
        tctx.fillStyle = `rgba(224, 242, 254, ${Math.min(1, powerOffAnim * 1.4)})`;
        tctx.fillRect((W - lw) / 2, (H - lh) / 2, lw, lh);
      } else if (state.powerOn) {
        const pulse = 0.55 + Math.sin(t * 2.5) * 0.45;
        tctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
        tctx.beginPath(); tctx.arc(W - 16, H - 14, 3.5, 0, Math.PI * 2); tctx.fill();
      }
      tvTex.needsUpdate = true;
      return;
    }

    if (ch === 1) drawChannel1News(t);
    else if (ch === 2) drawChannel2Sports(t);
    else if (ch === 3) drawChannel3Ocean(t);
    else if (ch === 4) drawChannel4Cooking(t);
    else if (ch === 5) drawChannel5SciFi(t);
    else if (ch === 6) gameConsole.draw(tctx, t);

    if (powerOnAnim > 0) {
      const p = 1 - powerOnAnim;
      const barH = Math.max(4, p * H);
      tctx.fillStyle = '#06090e';
      tctx.fillRect(0, 0, W, (H - barH) / 2);
      tctx.fillRect(0, (H + barH) / 2, W, (H - barH) / 2);
      tctx.fillStyle = `rgba(255,255,255,${powerOnAnim * 0.7})`;
      tctx.fillRect(0, (H - barH) / 2, W, barH);
    }

    if (osdTimer > 0 && !gameConsole.isActive()) {
      tctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      rRect(tctx, 14, 12, 174, 30, 8); tctx.fill();
      tctx.strokeStyle = '#38bdf8'; tctx.lineWidth = 2;
      rRect(tctx, 14, 12, 174, 30, 8); tctx.stroke();
      tctx.fillStyle = '#e0f2fe'; tctx.font = 'bold 14px sans-serif';
      tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText(CH_NAMES[ch], 101, 32);
    }
    tvTex.needsUpdate = true;
  };

  drawTV(0);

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
    if (powerOnAnim > 0) powerOnAnim = Math.max(0, powerOnAnim - dt * 3.8);
    if (powerOffAnim > 0) powerOffAnim = Math.max(0, powerOffAnim - dt * 4.2);

    // אם החשמל נופל בזמן שמשחקים בקונסולה — יציאה נקייה
    if (!state.powerOn && gameConsole.isActive()) {
      gameConsole.close();
      showToast('🔌 החשמל נפל באמצע המשחק!');
    }

    if (gameConsole.isActive()) {
      gameConsole.update(dt);
      drawTV(t); // 60fps מלא בזמן משחק בקונסולה!
      return;
    }

    const tvActive = state.powerOn && ch > 0 && ch < 6 && !state.inComputer && !state.inTelescope;
    tvAudio.updateVolume(ch, tvActive, dt);

    if (state.powerOn && ch === 1) {
      const isSpeaking = (t % 3.8) < 2.65;
      if (isSpeaking && tvActive) {
        voiceTimer -= dt;
        if (voiceTimer <= 0) { tvAudio.playAnchorSyllable(); voiceTimer = 0.095 + Math.random() * 0.075; }
      }
      tickTimer -= dt;
      if (tickTimer <= 0 && tvActive) { tvAudio.playStudioTick(); tickTimer = 0.34; }
    } else if (state.powerOn && ch === 2) {
      updateMatch(dt);
    } else if (state.powerOn && ch === 3 && tvActive) {
      bubbleTimer -= dt;
      if (bubbleTimer <= 0) { tvAudio.playBubble(); bubbleTimer = 0.65 + Math.random() * 1.4; }
      noteTimer -= dt;
      if (noteTimer <= 0) { tvAudio.playAquaNote(aquaScale[noteIdx % aquaScale.length]); noteIdx++; noteTimer = 0.95 + Math.random() * 0.6; }
    } else if (state.powerOn && ch === 4 && tvActive) {
      chefMusicTimer -= dt;
      if (chefMusicTimer <= 0) {
        const [mel, bas] = chefWaltz[chefNoteIdx % chefWaltz.length];
        tvAudio.playChefNote(mel, bas); chefNoteIdx++; chefMusicTimer = 0.32;
      }
      chopTimer -= dt;
      if (chopTimer <= 0) { tvAudio.playChop(); chopTimer = 0.24 + Math.random() * 0.14; }
    } else if (state.powerOn && ch === 5) {
      updateSciFi(dt, t, tvActive);
    }

    tvAccum += dt;
    if (tvAccum >= 0.042) {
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
