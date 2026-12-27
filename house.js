import {
  THREE, state, createTex, addCollider, addRamp,
  registerInteractable, registerPickable, addUpdater, showToast
} from './engine.js';

export const FLOORS = [-3.5, 0, 3.5, 7.0, 10.5];

function makeBox(w, h, d, mat, x, y, z, col = false, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  state.scene.add(m);
  if (col) addCollider(x, y, z, w, h, d);
  return m;
}

function makeSlabRect(x1, x2, z1, z2, yTop, mat) {
  const w = x2 - x1, d = z2 - z1, h = 0.24;
  makeBox(w, h, d, mat, (x1 + x2) / 2, yTop - h / 2, (z1 + z2) / 2, true, true);
}

// רצפת קומה מדויקת ללא חורים ליד המעלית ועם פתח מדרגות נקי
function buildFloorSlab(yTop, openLane, isBasement, mat) {
  makeSlabRect(-1.4, 7.0, -6.0, 6.0, yTop, mat);
  makeSlabRect(-7.0, -6.6, -6.0, 6.0, yTop, mat);
  makeSlabRect(-6.6, -1.4, 2.5, 6.0, yTop, mat);
  makeSlabRect(-6.6, -1.4, -3.6, -2.0, yTop, mat);
  makeSlabRect(-6.6, -1.4, -6.0, -5.6, yTop, mat);
  makeSlabRect(-4.6, -1.4, -5.6, -3.6, yTop, mat);
  makeSlabRect(-6.6, -4.4, -2.0, 2.5, yTop, mat);
  makeSlabRect(-3.0, -2.8, -2.0, 2.5, yTop, mat);
  if (openLane !== 'A') makeSlabRect(-4.4, -3.0, -2.0, 2.5, yTop, mat);
  if (openLane !== 'B') makeSlabRect(-2.8, -1.4, -2.0, 2.5, yTop, mat);
  if (isBasement) makeSlabRect(-6.6, -4.6, -5.6, -3.6, yTop, mat);
}

function buildStairFlight(lane, yBot, yTop, woodMat, metalMat) {
  const x1 = lane === 'A' ? -4.4 : -2.8;
  const x2 = lane === 'A' ? -3.0 : -1.4;
  const cx = (x1 + x2) / 2, w = x2 - x1 - 0.06;
  const zBot = 2.5, zTop = -2.0;
  const steps = 14;
  const stepH = (yTop - yBot) / steps;
  const stepD = (zBot - zTop) / steps;

  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const sy = yBot + t * (yTop - yBot);
    const sz = zBot + t * (zTop - zBot);
    makeBox(w, 0.12, stepD + 0.05, woodMat, cx, sy - 0.06, sz, false, true);
    makeBox(w - 0.04, stepH, 0.04, metalMat, cx, sy - stepH * 0.5, sz + stepD * 0.45, false, false);
  }
  addRamp(x1, x2, zTop, zBot, yBot, yTop, 'z', -1);

  const railLen = Math.hypot(zBot - zTop, yTop - yBot);
  const angle = Math.atan2(yTop - yBot, zBot - zTop);
  for (const rx of [x1 + 0.04, x2 - 0.04]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, railLen), metalMat);
    r.position.set(rx, (yBot + yTop) / 2 + 0.88, (zBot + zTop) / 2);
    r.rotation.x = angle;
    state.scene.add(r);
  }
}

function buildDoor(x, y, z, rotY, label = 'דלת') {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.rotation.y = rotY;
  state.scene.add(pivot);

  const doorMat = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 2), roughness: 0.62 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.7 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.22 });

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.24, 0.08), doorMat);
  panel.position.set(0.475, 1.12, 0);
  panel.castShadow = true; panel.receiveShadow = true;
  pivot.add(panel);

  // מסגרת פנימית דקורטיבית על הדלת
  const inset = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.85, 0.095), trimMat);
  inset.position.set(0.475, 1.12, 0);
  pivot.add(inset);

  for (const side of [-0.075, 0.075]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.05), handleMat);
    h.position.set(0.82, 1.05, side);
    pivot.add(h);
  }

  const isZ = Math.abs(Math.sin(rotY)) > 0.5;
  const cx = x + Math.cos(rotY) * 0.475;
  const cz = z - Math.sin(rotY) * 0.475;
  const col = addCollider(cx, y + 1.12, cz, isZ ? 0.16 : 0.95, 2.24, isZ ? 0.95 : 0.16);

  let open = false, curAngle = 0;
  registerInteractable(panel, () => (open ? '🚪 סגור ' + label : '🚪 פתח ' + label), () => {
    open = !open;
    col.active = !open;
  }, 4.5);

  addUpdater((dt) => {
    const target = open ? Math.PI * 0.48 : 0;
    curAngle += (target - curAngle) * Math.min(1, dt * 8);
    pivot.rotation.y = rotY + curAngle;
  });
}

function buildWindowWithBlind(x, y, z, w, h, rotY = 0) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  state.scene.add(grp);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.25, roughness: 0.1 });
  const blindMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  grp.add(glass);

  // מסגרת חלון
  const topF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.08, 0.14), frameMat);
  topF.position.y = h / 2; grp.add(topF);
  const botF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.08, 0.14), frameMat);
  botF.position.y = -h / 2; grp.add(botF);
  for (const sx of [-w / 2, w / 2]) {
    const sF = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.14), frameMat);
    sF.position.x = sx; grp.add(sF);
  }

  // תריס חשמלי נגלל
  const blind = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.04, 0.04), blindMat);
  blind.position.set(0, h / 2, -0.06);
  grp.add(blind);

  let closed = false, prog = 0.08;
  registerInteractable(topF, () => (closed ? '🪟 פתח תריס חשמלי' : '🪟 סגור תריס חשמלי'), () => {
    closed = !closed;
  }, 5.0);
  registerInteractable(blind, () => (closed ? '🪟 פתח תריס חשמלי' : '🪟 סגור תריס חשמלי'), () => {
    closed = !closed;
  }, 5.0);

  addUpdater((dt) => {
    const target = closed ? 1.0 : 0.08;
    prog += (target - prog) * Math.min(1, dt * 5);
    blind.scale.y = prog;
    blind.position.y = (h / 2) - (h * prog) / 2;
  });
}

function buildDrawer(parent, x, y, z, w, h, d, label, items = []) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  parent.add(grp);

  const wood = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 1), roughness: 0.65 });
  const frontMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.55 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.25 });

  const bot = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.03, d - 0.04), wood);
  bot.position.y = -h / 2 + 0.015; grp.add(bot);
  const front = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), frontMat);
  front.position.z = d / 2; grp.add(front);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.02, 0.03), wood);
  back.position.z = -d / 2; grp.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.03, h - 0.02, d - 0.04), wood);
    side.position.x = s * (w / 2 - 0.02); grp.add(side);
  }
  const handle = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 0.025, 0.04), handleMat);
  handle.position.set(0, 0, d / 2 + 0.03); grp.add(handle);

  items.forEach((it, idx) => {
    const mesh = it.make();
    const ox = (idx - (items.length - 1) / 2) * (w * 0.3);
    mesh.position.set(ox, -h / 2 + 0.08, 0);
    grp.add(mesh);
    registerPickable(mesh, it.name, { radius: 0.085, parentDrawer: grp });
  });

  let open = false, curZ = z;
  registerInteractable(front, () => (open ? '🗄️ סגור ' + label : '🗄️ פתח ' + label), () => {
    open = !open;
  }, 4.0);
  addUpdater((dt) => {
    const target = open ? z + d * 0.74 : z;
    curZ += (target - curZ) * Math.min(1, dt * 8);
    grp.position.z = curZ;
  });
}

function buildPottedPlant(x, y, z, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.scale.setScalar(scale);
  state.scene.add(grp);

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.15, 0.34, 12),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
  );
  pot.position.y = 0.17; pot.castShadow = true; grp.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.95 })
  );
  soil.position.y = 0.33; grp.add(soil);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 6), leafMat);
    leaf.position.set(Math.cos(ang) * 0.14, 0.56, Math.sin(ang) * 0.14);
    leaf.rotation.z = -Math.cos(ang) * 0.45;
    leaf.rotation.x = Math.sin(ang) * 0.45;
    grp.add(leaf);
  }
}

function buildTree(x, z, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.scale.setScalar(scale);
  state.scene.add(grp);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.32, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 })
  );
  trunk.position.y = 1.2; trunk.castShadow = true; grp.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d6a31, roughness: 0.9 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), foliageMat);
  c1.position.set(0, 3.1, 0); c1.castShadow = true; grp.add(c1);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), foliageMat);
  c2.position.set(0.65, 2.75, 0.45); grp.add(c2);
  addCollider(x, 1.2, z, 0.6 * scale, 2.4 * scale, 0.6 * scale);
}

function addRoomLight(key, x, y, z, color = 0xfff1d6, intensity = 1.6, dist = 14) {
  const light = new THREE.PointLight(color, intensity, dist, 1.35);
  light.position.set(x, y, z);
  state.scene.add(light);
  state.lights.rooms[key] = { light, on: true, baseIntensity: intensity };

  const bulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.26, 0.08, 14),
    new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xffe4a0, emissiveIntensity: 0.8 })
  );
  bulb.position.set(x, y + 0.22, z);
  state.scene.add(bulb);
  state.lights.rooms[key].bulb = bulb;
  return state.lights.rooms[key];
}

export function toggleRoomLight(key, force = null) {
  const r = state.lights.rooms[key];
  if (!r) return;
  r.on = force === null ? !r.on : force;
  const active = r.on && state.powerOn;
  r.light.intensity = active ? r.baseIntensity : 0;
  if (r.bulb) r.bulb.material.emissiveIntensity = active ? 0.8 : 0.05;
}

export function buildHouse() {
  state.refs = { blinds: [], jacuzziBubbles: [] };

  const plaster = new THREE.MeshStandardMaterial({ map: createTex('plaster', 3, 2), roughness: 0.88 });
  const brick = new THREE.MeshStandardMaterial({ map: createTex('brick', 3, 2), roughness: 0.85 });
  const wood = new THREE.MeshStandardMaterial({ map: createTex('wood', 4, 4), roughness: 0.65 });
  const darkWood = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 2, 2), roughness: 0.58 });
  const concrete = new THREE.MeshStandardMaterial({ map: createTex('concrete', 4, 4), roughness: 0.9 });
  const tile = new THREE.MeshStandardMaterial({ map: createTex('tile', 4, 4), roughness: 0.52 });
  const marble = new THREE.MeshStandardMaterial({ map: createTex('marble', 2, 1), roughness: 0.32 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.32 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.14 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.3, roughness: 0.1 });
  const baseboardMat = new THREE.MeshStandardMaterial({ color: 0x2b211a, roughness: 0.7 });

  // ===== 1. חצר מגודרת (±16m) עם עמודים, שיחים ועצים =====
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({ map: createTex('grass', 10, 10), roughness: 0.95 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  state.scene.add(grass);

  const fenceSides = [
    [0, 16, 32, 0.35], [0, -16, 32, 0.35],
    [16, 0, 0.35, 32], [-16, 0, 0.35, 32]
  ];
  for (const [fx, fz, fw, fd] of fenceSides) {
    makeBox(fw, 0.55, fd, concrete, fx, 0.275, fz, true, true);
    makeBox(fw, 1.48, fd * 0.65, darkWood, fx, 1.29, fz, true, true);
  }
  // עמודי מתכת לאורך הגדר + שיחים
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x26592a, roughness: 0.9 });
  for (let p = -14; p <= 14; p += 4) {
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, 16, false, false);
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, -16, false, false);
    makeBox(0.4, 2.1, 0.16, metal, 16, 1.05, p, false, false);
    makeBox(0.4, 2.1, 0.16, metal, -16, 1.05, p, false, false);
    if (Math.abs(p) > 3) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), bushMat);
      b.position.set(p, 0.4, -15.2); state.scene.add(b);
    }
  }
  buildTree(-13.2, -12.8, 1.15);
  buildTree(-13.2, 3.5, 1.0);
  buildTree(13.2, -12.5, 1.1);
  buildTree(-13.5, 14.0, 0.9);

  // שביל אבני מדרך לכניסה
  for (let i = 0; i < 6; i++) {
    makeBox(2.2, 0.06, 1.15, concrete, 2.0, 0.02, 7.1 + i * 1.45, false, true);
  }

  // ===== 2. רצפות ומדרגות (5 מפלסים) =====
  buildFloorSlab(-3.5, null, true, concrete);
  buildFloorSlab(0.0, 'A', false, wood);
  buildFloorSlab(3.5, 'B', false, wood);
  buildFloorSlab(7.0, 'A', false, tile);
  buildFloorSlab(10.5, 'B', false, darkWood);

  buildStairFlight('A', -3.5, 0.0, darkWood, metal);
  buildStairFlight('B', 0.0, 3.5, darkWood, metal);
  buildStairFlight('A', 3.5, 7.0, darkWood, metal);
  buildStairFlight('B', 7.0, 10.5, darkWood, metal);

  const addCutoutGuard = (y, lane) => {
    const x1 = lane === 'A' ? -4.4 : -2.8;
    const x2 = lane === 'A' ? -3.0 : -1.4;
    makeBox(x2 - x1, 0.95, 0.08, glass, (x1 + x2) / 2, y + 0.48, 2.52, true, false);
    makeBox(0.08, 0.95, 4.5, glass, x1, y + 0.48, 0.25, true, false);
    makeBox(0.08, 0.95, 4.5, glass, x2, y + 0.48, 0.25, true, false);
  };
  addCutoutGuard(0.0, 'A');
  addCutoutGuard(3.5, 'B');
  addCutoutGuard(7.0, 'A');
  addCutoutGuard(10.5, 'B');

  // ===== 3. קירות חיצוניים + פנלים + חלונות ותריסים =====
  // מרתף
  makeBox(14.0, 3.5, 0.24, concrete, 0, -1.75, 6.0, true);
  makeBox(14.0, 3.5, 0.24, concrete, 0, -1.75, -6.0, true);
  makeBox(0.24, 3.5, 12.0, concrete, -7.0, -1.75, 0, true);
  makeBox(0.24, 3.5, 5.0, concrete, 7.0, -1.75, -3.5, true);
  makeBox(0.24, 3.5, 5.0, concrete, 7.0, -1.75, 3.5, true);
  makeBox(0.24, 1.0, 2.0, concrete, 7.0, -0.5, 0, true);

  // קומה 1
  const buildWallWithDoor = (y, z, mat) => {
    makeBox(8.5, 3.5, 0.24, mat, -2.75, y + 1.75, z, true);
    makeBox(4.5, 3.5, 0.24, mat, 4.75, y + 1.75, z, true);
    makeBox(1.0, 1.25, 0.24, mat, 2.0, y + 2.875, z, true);
  };
  buildWallWithDoor(0, 6.0, plaster);
  buildWallWithDoor(0, -6.0, plaster);
  makeBox(0.24, 3.5, 12.0, plaster, -7.0, 1.75, 0, true);
  makeBox(0.24, 3.5, 12.0, brick, 7.0, 1.75, 0, true);
  buildDoor(1.5, 0, 6.0, 0, 'דלת כניסה');
  buildDoor(1.5, 0, -6.0, 0, 'דלת חצר אחורית');

  // פנלים דקורטיביים בקומה 1 ו-2
  for (const fy of [0, 3.5]) {
    makeBox(13.7, 0.12, 0.04, baseboardMat, 0, fy + 0.06, -5.86, false, false);
    makeBox(0.04, 0.12, 11.7, baseboardMat, 6.86, fy + 0.06, 0, false, false);
    makeBox(0.04, 0.12, 11.7, baseboardMat, -6.86, fy + 0.06, 0, false, false);
  }

  // חלונות עם תריסים חשמליים
  buildWindowWithBlind(4.8, 1.85, 5.84, 2.2, 1.45, 0);
  buildWindowWithBlind(4.8, 5.35, -5.84, 2.4, 1.45, Math.PI);

  // קומה 2
  makeBox(14.0, 3.5, 0.24, plaster, 0, 5.25, 6.0, true);
  makeBox(14.0, 3.5, 0.24, plaster, 0, 5.25, -6.0, true);
  makeBox(0.24, 3.5, 12.0, plaster, -7.0, 5.25, 0, true);
  makeBox(0.24, 3.5, 12.0, plaster, 7.0, 5.25, 0, true);

  // קומה 3 (תצפית פנורמית)
  makeBox(14.0, 3.5, 0.24, plaster, 0, 8.75, -6.0, true);
  makeBox(0.24, 3.5, 12.0, plaster, -7.0, 8.75, 0, true);
  makeBox(14.0, 1.1, 0.12, glass, 0, 7.55, 6.0, true, false);
  makeBox(0.12, 1.1, 12.0, glass, 7.0, 7.55, 0, true, false);

  // גג (y=10.5)
  makeBox(14.0, 1.05, 0.18, concrete, 0, 11.02, 6.0, true);
  makeBox(14.0, 1.05, 0.18, concrete, 0, 11.02, -6.0, true);
  makeBox(0.18, 1.05, 12.0, concrete, -7.0, 11.02, 0, true);
  makeBox(0.18, 1.05, 12.0, concrete, 7.0, 11.02, 0, true);

  // ===== 4. תאורת חדרים =====
  addRoomLight('basement', 1.5, -0.35, 0, 0x93c5fd, 1.5, 15);
  addRoomLight('floor1', 3.2, 3.15, 0.5, 0xfff1d6, 1.75, 16);
  addRoomLight('floor2', 3.0, 6.65, 0, 0xfff1d6, 1.65, 16);
  addRoomLight('floor3', 2.0, 10.1, 0, 0xe0f2fe, 1.35, 14);

  // ===== 5. קומה 1: סלון מעוצב =====
  // שטיח סלון
  makeBox(3.6, 0.02, 2.7, new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.95 }), 3.2, 0.01, 2.1, false, true);
  makeBox(3.2, 0.025, 2.3, new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.95 }), 3.2, 0.012, 2.1, false, true);

  // ספת L פחם עם כריות נוי (ניתנת לישיבה)
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x273244, roughness: 0.88 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x3b495e, roughness: 0.92 });
  const sofa = new THREE.Group();
  sofa.position.set(3.2, 0, 3.05);
  state.scene.add(sofa);
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.36, 0.96), sofaMat);
  sBase.position.set(0, 0.24, 0); sBase.castShadow = true; sofa.add(sBase);
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.68, 0.22), sofaMat);
  sBack.position.set(0, 0.64, 0.39); sBack.castShadow = true; sofa.add(sBack);
  for (const ax of [-1.36, 1.36]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.54, 0.96), sofaMat);
    arm.position.set(ax, 0.4, 0); sofa.add(arm);
  }
  for (const cx of [-0.84, 0, 0.84]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.74), cushionMat);
    c.position.set(cx, 0.49, -0.05); sofa.add(c);
  }
  const pColors = [0xd97706, 0x0284c7, 0xd97706];
  [-1.0, 0.05, 1.0].forEach((px, i) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.14), new THREE.MeshStandardMaterial({ color: pColors[i], roughness: 0.85 }));
    pil.position.set(px, 0.7, 0.17); pil.rotation.z = (i - 1) * -0.14; sofa.add(pil);
  });
  addCollider(3.2, 0.5, 3.05, 2.9, 1.0, 0.96);
  registerInteractable(sBase, '🛋️ שב על הספה', () => {
    state.player.sitting = new THREE.Vector3(3.2, 1.18, 2.88);
    state.player.yaw = 0;
    showToast('🛋️ יושב בסלון (הזז ג׳ויסטיק לקום)');
  });

  // שולחן קפה זכוכית + ספרים
  makeBox(1.55, 0.05, 0.82, glass, 3.2, 0.44, 1.65, true, false);
  for (const [lx, lz] of [[-0.68, -0.34], [0.68, -0.34], [-0.68, 0.34], [0.68, 0.34]]) {
    makeBox(0.05, 0.42, 0.05, metal, 3.2 + lx, 0.21, 1.65 + lz);
  }
  makeBox(0.28, 0.04, 0.2, new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }), 2.85, 0.48, 1.6);
  makeBox(0.24, 0.035, 0.18, new THREE.MeshStandardMaterial({ color: 0xb91c1c }), 2.87, 0.515, 1.62);

  // מזנון טלוויזיה + 2 מגירות חלולות עם פיצ׳פקעס
  const tvStand = new THREE.Group();
  tvStand.position.set(3.2, 0, 0.15);
  state.scene.add(tvStand);
  const standBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 0.56), darkWood);
  standBody.position.y = 0.26; standBody.castShadow = true; tvStand.add(standBody);
  addCollider(3.2, 0.26, 0.15, 2.6, 0.52, 0.56);

  buildDrawer(tvStand, -0.62, 0.26, 0.04, 1.05, 0.34, 0.48, 'מגירת מזנון', [
    { name: 'שלט טלוויזיה', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.18), new THREE.MeshStandardMaterial({ color: 0x111827 })) },
    { name: 'שלט גיימינג', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0x2563eb })) }
  ]);
  buildDrawer(tvStand, 0.62, 0.26, 0.04, 1.05, 0.34, 0.48, 'מגירת מזנון', [
    { name: 'נר ריחני', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xfef08a })) },
    { name: 'מיני גלובוס', make: () => new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), new THREE.MeshStandardMaterial({ color: 0x0ea5e9 })) }
  ]);

  // טלוויזיה
  makeBox(2.08, 1.2, 0.07, new THREE.MeshStandardMaterial({ color: 0x0f172a }), 3.2, 1.28, 0.05);
  const tvMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.08), tvMat);
  tvScreen.position.set(3.2, 1.28, 0.1);
  state.scene.add(tvScreen);
  state.refs.tvScreen = tvScreen;
  state.refs.tvMat = tvMat;

  buildPottedPlant(5.6, 0, 5.2, 1.15);
  buildPottedPlant(0.1, 0, 0.2, 0.95);

  // תמונה ממוסגרת צמודה שטוח לקיר הלבנים
  const artCv = document.createElement('canvas');
  artCv.width = 256; artCv.height = 192;
  const actx = artCv.getContext('2d');
  const g = actx.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, '#0f172a'); g.addColorStop(0.55, '#c2410c'); g.addColorStop(1, '#f59e0b');
  actx.fillStyle = g; actx.fillRect(0, 0, 256, 192);
  actx.fillStyle = '#fef3c7'; actx.beginPath(); actx.arc(172, 66, 28, 0, Math.PI * 2); actx.fill();
  actx.fillStyle = '#1e293b'; actx.beginPath(); actx.moveTo(0, 192); actx.lineTo(80, 112); actx.lineTo(155, 162); actx.lineTo(220, 122); actx.lineTo(256, 192); actx.fill();
  makeBox(0.06, 1.18, 1.58, darkWood, 6.84, 1.88, 3.2);
  const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.04), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(artCv) }));
  artMesh.position.set(6.8, 1.88, 3.2);
  artMesh.rotation.y = -Math.PI / 2;
  state.scene.add(artMesh);

  // אח אדריכלית צמודה לקיר הלבנים עם גחלים, להבות וניצוצות
  makeBox(0.76, 1.18, 1.5, concrete, 6.52, 0.59, 0.6, true);
  makeBox(0.84, 0.08, 1.62, darkWood, 6.48, 1.2, 0.6); // מדף אח מעץ
  makeBox(0.48, 2.3, 0.78, concrete, 6.62, 2.35, 0.6, true);
  makeBox(0.56, 0.68, 0.98, new THREE.MeshStandardMaterial({ color: 0x18181b }), 6.46, 0.44, 0.6);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 });
  for (const lz of [0.42, 0.6, 0.78]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.52, 8), logMat);
    log.rotation.z = Math.PI / 2; log.position.set(6.4, 0.2, lz); state.scene.add(log);
  }
  const embers = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.06, 0.66),
    new THREE.MeshBasicMaterial({ color: 0xea580c })
  );
  embers.position.set(6.4, 0.16, 0.6); state.scene.add(embers);

  const fireGroup = new THREE.Group();
  fireGroup.position.set(6.4, 0.3, 0.6);
  state.scene.add(fireGroup);
  const flames = [];
  for (let i = 0; i < 5; i++) {
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.34, 7),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf97316 : 0xfacc15 })
    );
    fl.position.set((i % 2 ? 0.03 : -0.03), 0.14, (i - 2) * 0.13);
    fireGroup.add(fl);
    flames.push(fl);
  }
  const sparks = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    sp.position.set(0, 0.2 + i * 0.08, (Math.random() - 0.5) * 0.4);
    fireGroup.add(sp);
    sparks.push(sp);
  }
  state.refs.fireplace = { group: fireGroup, flames, on: true };
  addUpdater((dt, t) => {
    if (!state.refs.fireplace.on) return;
    sparks.forEach((sp, i) => {
      sp.position.y = 0.15 + ((t * 0.55 + i * 0.19) % 0.58);
      sp.position.z = Math.sin(t * 3 + i * 2) * 0.22;
    });
  });
  registerInteractable(
    makeBox(0.24, 0.75, 1.05, new THREE.MeshBasicMaterial({ visible: false }), 6.08, 0.5, 0.6, false, false),
    () => (state.refs.fireplace.on ? '🔥 כבה אח' : '🔥 הדלק אח'),
    () => {
      state.refs.fireplace.on = !state.refs.fireplace.on;
      fireGroup.visible = state.refs.fireplace.on;
      embers.visible = state.refs.fireplace.on;
    }
  );

  // מאוורר תקרה בסלון + מפסקים
  const fanPivot = new THREE.Group();
  fanPivot.position.set(3.2, 3.26, 2.2);
  state.scene.add(fanPivot);
  fanPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12), metal));
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.02, 0.16), darkWood);
    blade.position.x = 0.52;
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 2;
    holder.add(blade);
    fanPivot.add(holder);
  }
  state.refs.fan = { pivot: fanPivot, on: true };
  const swLight = makeBox(0.12, 0.18, 0.05, chrome, 2.8, 1.25, 5.85);
  registerInteractable(swLight, '💡 הדלק/כבה אור קומה 1', () => toggleRoomLight('floor1'));
  const swFan = makeBox(0.12, 0.18, 0.05, new THREE.MeshStandardMaterial({ color: 0x38bdf8 }), 3.05, 1.25, 5.85);
  registerInteractable(swFan, '🌀 הפעל/כבה מאוורר', () => { state.refs.fan.on = !state.refs.fan.on; });

  // ===== 6. מטבח משודרג (קומה 1, Z=-5.4, X=2.6..6.7) =====
  // חיפוי אריחים + ארונות עליונים
  makeBox(4.0, 0.85, 0.05, tile, 4.6, 1.38, -5.85, false, false);
  makeBox(3.8, 0.72, 0.42, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }), 4.6, 2.25, -5.66);

  // משטח שיש קררה + ארון בסיס
  const kCounter = new THREE.Group();
  kCounter.position.set(4.6, 0, -5.35);
  state.scene.add(kCounter);
  makeBox(3.8, 0.88, 0.84, new THREE.MeshStandardMaterial({ color: 0x2c3645 }), 4.6, 0.44, -5.35, true);
  makeBox(3.88, 0.06, 0.9, marble, 4.6, 0.91, -5.35);

  // 3 מגירות מטבח מלאות פיצ׳פקעס
  buildDrawer(kCounter, -1.2, 0.62, 0.19, 1.0, 0.24, 0.55, 'מגירת מטבח', [
    { name: 'לימון', make: () => new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15 })) },
    { name: 'מלחייה', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.1, 8), chrome) }
  ]);
  buildDrawer(kCounter, 0.0, 0.62, 0.19, 1.0, 0.24, 0.55, 'מגירת סכו״ם', [
    { name: 'כף עץ', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.22), wood) },
    { name: 'תרווד', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.24), metal) }
  ]);
  buildDrawer(kCounter, 1.2, 0.62, 0.19, 1.0, 0.24, 0.55, 'מגירת תבלינים', [
    { name: 'ספל אדום', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626 })) },
    { name: 'צנצנת פפריקה', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 8), new THREE.MeshStandardMaterial({ color: 0xb91c1c })) }
  ]);

  // כיור נירוסטה שקוע אמיתי + ברז ברבור מעוקל + סבון וספוג
  const sinkSteel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.22 });
  const sinkDeep = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 });
  makeBox(0.8, 0.03, 0.56, sinkSteel, 4.6, 0.945, -5.35);
  makeBox(0.68, 0.035, 0.44, sinkDeep, 4.6, 0.95, -5.35);
  // ברז ברבור
  const fGroup = new THREE.Group();
  fGroup.position.set(4.6, 0.94, -5.66);
  state.scene.add(fGroup);
  const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.32, 10), chrome);
  fPost.position.y = 0.16; fGroup.add(fPost);
  const fArch = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 8, 16, Math.PI), chrome);
  fArch.position.set(0, 0.32, 0.09); fArch.rotation.y = Math.PI / 2; fGroup.add(fArch);
  const fTip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 8), chrome);
  fTip.position.set(0, 0.28, 0.18); fGroup.add(fTip);
  // סבון כלים וספוג
  const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e, transparent: true, opacity: 0.85 }));
  soap.position.set(5.12, 1.01, -5.58); state.scene.add(soap);
  makeBox(0.09, 0.035, 0.06, new THREE.MeshStandardMaterial({ color: 0xfacc15 }), 5.12, 0.96, -5.42);
  const kWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.34, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
  );
  kWater.position.set(4.6, 1.1, -5.48); kWater.visible = false; state.scene.add(kWater);
  registerInteractable(fGroup, () => (kWater.visible ? '🚰 סגור ברז מטבח' : '🚰 פתח ברז מטבח'), () => {
    kWater.visible = !kWater.visible;
  });

  // כיריים אינדוקציה + סיר פעיל
  makeBox(0.78, 0.025, 0.56, new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.15 }), 5.65, 0.95, -5.35);
  const burnerMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const burner1 = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.13, 18), burnerMat);
  burner1.rotation.x = -Math.PI / 2; burner1.position.set(5.5, 0.965, -5.35); state.scene.add(burner1);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.16, 14), chrome);
  pot.position.set(5.5, 1.045, -5.35); state.scene.add(pot);
  const potSteam = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })
  );
  potSteam.position.set(5.5, 1.24, -5.35); potSteam.visible = false; state.scene.add(potSteam);
  let stoveOn = false;
  registerInteractable(pot, () => (stoveOn ? '🍳 כבה כיריים' : '🍳 הדלק כיריים ובשל'), () => {
    stoveOn = !stoveOn;
    burnerMat.color.setHex(stoveOn ? 0xef4444 : 0x334155);
    potSteam.visible = stoveOn;
    showToast(stoveOn ? '🍲 הסיר מתבשל על הכיריים!' : '🍳 הכיריים כובו');
  });
  addUpdater((dt, t) => {
    if (stoveOn) potSteam.position.y = 1.2 + Math.sin(t * 5) * 0.08;
  });

  // מכונת אספרסו מקצועית רב-חלקית
  const esp = new THREE.Group();
  esp.position.set(3.25, 0.94, -5.38);
  state.scene.add(esp);
  const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.32), new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.45, roughness: 0.35 }));
  espBody.position.y = 0.2; esp.add(espBody);
  const espFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.04), chrome);
  espFront.position.set(0, 0.31, 0.16); esp.add(espFront);
  const espTank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.1), glass);
  espTank.position.set(0, 0.2, -0.18); esp.add(espTank);
  const espWater = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.07), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 }));
  espWater.position.set(0, 0.14, -0.18); esp.add(espWater);
  // מד לחץ + 3 נוריות
  const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  gauge.rotation.x = Math.PI / 2; gauge.position.set(0, 0.31, 0.185); esp.add(gauge);
  [-0.1, -0.06, 0.1].forEach((lx, i) => {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), new THREE.MeshBasicMaterial({ color: i === 2 ? 0x22c55e : 0xf59e0b }));
    led.position.set(lx, 0.31, 0.185); esp.add(led);
  });
  // ידית חליטה (Portafilter) + מקציף חלב
  const pf = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.06, 12), chrome);
  pf.position.set(0, 0.21, 0.18); esp.add(pf);
  const pfHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  pfHandle.rotation.x = Math.PI / 2; pfHandle.position.set(0, 0.21, 0.27); esp.add(pfHandle);
  const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), chrome);
  wand.position.set(0.13, 0.18, 0.17); wand.rotation.z = -0.2; esp.add(wand);
  // ספל + זרם קפה
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.085, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
  cup.position.set(0, 0.045, 0.18); esp.add(cup);
  const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6), new THREE.MeshBasicMaterial({ color: 0x451a03 }));
  pour.position.set(0, 0.13, 0.18); pour.visible = false; esp.add(pour);
  registerInteractable(esp, '☕ הכן ושתה אספרסו (בוסט!)', () => {
    pour.visible = true;
    showToast('☕ מוזג אספרסו... בוסט קפאין ל-30 שניות! ⚡');
    state.player.speedBoost = 30;
    setTimeout(() => { pour.visible = false; }, 1900);
  });

  // מקרר עם מדפים פנימיים ו-6 פריטים להרמה
  const fridge = new THREE.Group();
  fridge.position.set(6.42, 0, -4.1);
  fridge.rotation.y = -Math.PI / 2;
  state.scene.add(fridge);
  const fMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.24 });
  const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.05, 0.12), fMat);
  fBack.position.set(0, 1.025, -0.34); fridge.add(fBack);
  for (const sx of [-0.45, 0.45]) {
    const fSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.05, 0.72), fMat);
    fSide.position.set(sx, 1.025, 0); fridge.add(fSide);
  }
  for (const sy of [0.06, 0.75, 1.32, 2.02]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.66), glass);
    shelf.position.set(0, sy, -0.02); fridge.add(shelf);
  }
  addCollider(6.42, 1.02, -4.1, 0.82, 2.05, 0.96);

  const fDoorPivot = new THREE.Group();
  fDoorPivot.position.set(0.47, 1.05, 0.36);
  fridge.add(fDoorPivot);
  const fDoor = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.98, 0.06), fMat);
  fDoor.position.set(-0.47, 0, 0); fDoorPivot.add(fDoor);
  const fHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 8), chrome);
  fHandle.position.set(-0.84, 0.15, 0.06); fDoorPivot.add(fHandle);

  let fOpen = false, fAng = 0;
  registerInteractable(fDoor, () => (fOpen ? '🧊 סגור מקרר' : '🧊 פתח מקרר'), () => { fOpen = !fOpen; });
  addUpdater((dt) => {
    fAng += ((fOpen ? Math.PI * 0.58 : 0) - fAng) * Math.min(1, dt * 7);
    fDoorPivot.rotation.y = fAng;
  });

  // 6 פריטים בתוך המקרר
  const fridgeItems = [
    ['קרטון חלב', 6.36, 1.48, -4.3, () => new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.09), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }))],
    ['מיץ תפוזים', 6.36, 1.48, -3.9, () => new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.09), new THREE.MeshStandardMaterial({ color: 0xf97316 }))],
    ['פחית קולה', 6.36, 0.87, -4.32, () => new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.13, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626 }))],
    ['תפוח ירוק', 6.36, 0.85, -4.1, () => new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e }))],
    ['גבינה צהובה', 6.36, 0.84, -3.86, () => new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.1), new THREE.MeshStandardMaterial({ color: 0xfacc15 }))],
    ['יוגורט', 6.36, 1.42, -4.1, () => new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc }))]
  ];
  fridgeItems.forEach(([name, ix, iy, iz, make]) => {
    const m = make();
    m.position.set(ix, iy, iz);
    state.scene.add(m);
    registerPickable(m, name, { radius: 0.08 });
  });

  // ===== 7. מרתף (B: y=-3.5): ארון חשמל + ספרייה סודית + חדר דיסקו =====
  const breaker = makeBox(0.56, 0.78, 0.14, metal, -1.8, -2.0, -5.85);
  const brLed = makeBox(0.12, 0.12, 0.06, new THREE.MeshBasicMaterial({ color: 0x22c55e }), -1.8, -1.8, -5.76);
  registerInteractable(breaker, () => (state.powerOn ? '⚡ הורד פקק חשמל ראשי' : '⚡ הרם פקק חשמל ראשי'), () => {
    state.powerOn = !state.powerOn;
    brLed.material.color.setHex(state.powerOn ? 0x22c55e : 0xef4444);
    Object.keys(state.lights.rooms).forEach(k => toggleRoomLight(k, state.lights.rooms[k].on));
    showToast(state.powerOn ? '⚡ החשמל חזר בכל הבית!' : '🔌 הפקק קפץ! הבית והמעלית כבו.');
  });

  // חדר דיסקו סודי
  const neonWall = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.7 });
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -3.62, 0, true);
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -0.12, 0, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, -2.6, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, 2.6, true);
  makeBox(0.24, 3.5, 5.2, neonWall, 11.2, -1.75, 0, true);

  const bookPivot = new THREE.Group();
  bookPivot.position.set(6.85, -3.5, -1.0);
  state.scene.add(bookPivot);
  const bFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.45, 2.0), darkWood);
  bFrame.position.set(0, 1.225, 1.0); bookPivot.add(bFrame);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.14), new THREE.MeshStandardMaterial({ color: [0x1d4ed8, 0x047857, 0x7c3aed, 0xb45309][i] }));
    b.position.set(-0.08, 1.45, 0.45 + i * 0.22); bookPivot.add(b);
  }
  const redBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.28, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.7 })
  );
  redBook.position.set(-0.1, 1.45, 1.45);
  bookPivot.add(redBook);

  const secretCol = addCollider(6.85, -2.25, 0, 0.45, 2.5, 2.0);
  let secretOpen = false, secretAng = 0;
  registerInteractable(redBook, () => (secretOpen ? '📕 סגור ספרייה סודית' : '📕 משוך ספר אדום (סודי!)'), () => {
    secretOpen = !secretOpen;
    secretCol.active = !secretOpen;
    showToast(secretOpen ? '✨ חשפת את חדר הדיסקו הסודי!' : '📕 הספרייה נסגרה');
  });
  addUpdater((dt) => {
    secretAng += ((secretOpen ? -Math.PI * 0.48 : 0) - secretAng) * Math.min(1, dt * 5);
    bookPivot.rotation.y = secretAng;
  });

  const disco = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.36, 1),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, metalness: 0.9, roughness: 0.1, emissive: 0xec4899, emissiveIntensity: 0.7 })
  );
  disco.position.set(9.1, -0.75, 0);
  state.scene.add(disco);
  state.refs.disco = disco;
  const trophy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.08, 0.36, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 })
  );
  trophy.position.set(10.2, -2.42, 0);
  state.scene.add(trophy);
  makeBox(0.6, 0.9, 0.6, darkWood, 10.2, -3.05, 0, true);
  registerPickable(trophy, '🏆 גביע הזהב הסודי', { radius: 0.16 });

  // ===== 8. קומה 2 (y=3.5): חדר אמבטיה סגור + חדר שינה + משרד =====
  // רצפת אריחים לחדר האמבטיה + קירות סגורים
  makeBox(3.5, 0.03, 4.1, tile, 5.15, 3.515, 3.85, false, true);
  makeBox(0.2, 3.5, 2.8, plaster, 3.4, 5.25, 4.5, true);
  makeBox(0.2, 1.25, 1.1, plaster, 3.4, 6.37, 2.45, true);
  makeBox(3.6, 3.5, 0.2, plaster, 5.2, 5.25, 1.8, true);
  buildDoor(3.4, 3.5, 1.9, -Math.PI / 2, 'דלת אמבטיה');

  // מקלחון גשם מלא ומתוקן באמבטיה
  makeBox(1.3, 0.12, 1.3, marble, 6.18, 3.56, 5.18, true);
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), chrome);
  drain.position.set(6.22, 3.63, 5.18); state.scene.add(drain);
  makeBox(0.06, 2.15, 1.3, glass, 5.52, 4.68, 5.18, true, false);
  makeBox(0.08, 0.05, 1.32, chrome, 5.52, 5.75, 5.18);
  makeBox(0.04, 2.05, 0.04, chrome, 6.72, 4.64, 5.18);
  makeBox(0.52, 0.035, 0.035, chrome, 6.46, 5.65, 5.18);
  const shHead = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.05, 16), chrome);
  shHead.position.set(6.22, 5.6, 5.18); state.scene.add(shHead);

  const shStreamGroup = new THREE.Group();
  shStreamGroup.visible = false;
  state.scene.add(shStreamGroup);
  const shCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.17, 1.94, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  shCore.position.set(6.22, 4.6, 5.18); shStreamGroup.add(shCore);
  const shDrops = [];
  for (let i = 0; i < 10; i++) {
    const drop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
    );
    drop.position.set(6.22 + (Math.random() - 0.5) * 0.22, 3.8 + Math.random() * 1.6, 5.18 + (Math.random() - 0.5) * 0.22);
    shStreamGroup.add(drop);
    shDrops.push(drop);
  }
  const shValve = makeBox(0.1, 0.16, 0.16, chrome, 6.72, 4.65, 5.18);
  registerInteractable(shValve, () => (shStreamGroup.visible ? '🚿 סגור מקלחת' : '🚿 פתח מקלחת גשם'), () => {
    shStreamGroup.visible = !shStreamGroup.visible;
  });
  addUpdater((dt) => {
    if (!shStreamGroup.visible) return;
    shDrops.forEach(d => {
      d.position.y -= dt * 3.8;
      if (d.position.y < 3.72) d.position.y = 5.52;
    });
  });

  // ארונית כיור + מראה מוארת באמבטיה
  makeBox(0.95, 0.82, 0.52, darkWood, 5.2, 3.91, 2.2, true);
  makeBox(0.98, 0.05, 0.56, marble, 5.2, 4.34, 2.2);
  makeBox(0.46, 0.06, 0.34, new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }), 5.2, 4.37, 2.2);
  makeBox(0.9, 1.05, 0.04, new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.85, roughness: 0.08 }), 5.2, 5.22, 1.94);
  const bWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.014, 0.2, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 })
  );
  bWater.position.set(5.2, 4.48, 2.15); bWater.visible = false; state.scene.add(bWater);
  const bFaucet = makeBox(0.04, 0.22, 0.12, chrome, 5.2, 4.5, 2.05);
  registerInteractable(bFaucet, () => (bWater.visible ? '🚰 סגור ברז אמבטיה' : '🚰 פתח ברז אמבטיה'), () => {
    bWater.visible = !bWater.visible;
  });

  // אסלה תלת-ממדית מפורטת
  const toilet = new THREE.Group();
  toilet.position.set(4.25, 3.5, 5.38);
  state.scene.add(toilet);
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 14), ceramic);
  tBase.position.y = 0.21; toilet.add(tBase);
  const tSeat = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 16), ceramic);
  tSeat.rotation.x = Math.PI / 2; tSeat.position.y = 0.43; toilet.add(tSeat);
  const tTank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.2), ceramic);
  tTank.position.set(0, 0.62, 0.22); toilet.add(tTank);
  const tBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), chrome);
  tBtn.position.set(0, 0.86, 0.22); toilet.add(tBtn);
  registerInteractable(toilet, '🚽 הורד מים באסלה', () => showToast('🌊 מים ירדו באסלה!'));

  // חדר שינה (רחוק מהמדרגות: X=5.1, Z=-4.3)
  const bed = new THREE.Group();
  bed.position.set(5.1, 3.5, -4.3);
  state.scene.add(bed);
  const bFrame2 = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 2.28), darkWood);
  bFrame2.position.y = 0.18; bed.add(bFrame2);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.15, 0.14), darkWood);
  headboard.position.set(0, 0.58, -1.14); bed.add(headboard);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 2.14), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  mattress.position.y = 0.45; bed.add(mattress);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 1.38), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.9 }));
  blanket.position.set(0, 0.46, 0.36); bed.add(blanket);
  for (const px of [-0.5, 0.5]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.4), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pil.position.set(px, 0.62, -0.78); bed.add(pil);
  }
  addCollider(5.1, 3.9, -4.3, 2.15, 0.8, 2.28);
  registerInteractable(mattress, '🛏️ שכב על המיטה', () => {
    state.player.sitting = new THREE.Vector3(5.1, 4.45, -4.2);
    showToast('🛏️ נח על המיטה');
  });

  // 2 שידות לילה משני צידי המיטה עם פיצ׳פקעס
  const nsLeft = new THREE.Group();
  nsLeft.position.set(3.62, 3.5, -5.2);
  state.scene.add(nsLeft);
  const nsBody1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.48), darkWood);
  nsBody1.position.y = 0.28; nsLeft.add(nsBody1);
  buildDrawer(nsLeft, 0, 0.34, 0.04, 0.48, 0.2, 0.42, 'שידת לילה', [
    { name: 'פנס LED', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5 })) }
  ]);
  // מנורת לילה
  const lamp1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.5 }));
  lamp1.position.set(3.62, 4.26, -5.2); state.scene.add(lamp1);

  const nsRight = new THREE.Group();
  nsRight.position.set(6.52, 3.5, -5.2);
  state.scene.add(nsRight);
  const nsBody2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.48), darkWood);
  nsBody2.position.y = 0.28; nsRight.add(nsBody2);
  buildDrawer(nsRight, 0, 0.34, 0.04, 0.48, 0.2, 0.42, 'שידת לילה', [
    { name: 'פנקס', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.18), new THREE.MeshStandardMaterial({ color: 0x0284c7 })) },
    { name: 'שעון מעורר', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0xef4444 })) }
  ]);

  // משרד ומחשב HouseOS (קומה 2, X=0.8, Z=5.15)
  const desk = new THREE.Group();
  desk.position.set(0.8, 3.5, 5.15);
  state.scene.add(desk);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.84), darkWood);
  deskTop.position.y = 0.78; desk.add(deskTop);
  for (const dx of [-0.88, 0.88]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.76), metal);
    leg.position.set(dx, 0.38, 0); desk.add(leg);
  }
  addCollider(0.8, 3.9, 5.15, 1.9, 0.8, 0.84);

  // מגירות משרד עם פיצ׳פקעס
  buildDrawer(desk, -0.5, 0.6, -0.15, 0.65, 0.18, 0.52, 'מגירת משרד', [
    { name: 'קובייה הונגרית', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0xef4444 })) },
    { name: 'מפתח זהב', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 0.12), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9 })) }
  ]);
  buildDrawer(desk, 0.5, 0.6, -0.15, 0.65, 0.18, 0.52, 'מגירת משרד', [
    { name: 'כדור לחץ', make: () => new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e })) }
  ]);

  // מסך מחשב, מקלדת ועכבר
  makeBox(0.82, 0.5, 0.05, new THREE.MeshStandardMaterial({ color: 0x0f172a }), 0.8, 4.66, 5.3);
  makeBox(0.14, 0.18, 0.08, metal, 0.8, 4.38, 5.3);
  makeBox(0.46, 0.025, 0.16, new THREE.MeshStandardMaterial({ color: 0x1e293b }), 0.75, 4.33, 5.0);
  makeBox(0.07, 0.025, 0.11, new THREE.MeshStandardMaterial({ color: 0x334155 }), 1.12, 4.33, 5.0);

  const pcScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.44),
    new THREE.MeshBasicMaterial({ color: 0x0284c7 })
  );
  pcScreen.position.set(0.8, 4.66, 5.27);
  pcScreen.rotation.y = Math.PI;
  state.scene.add(pcScreen);
  state.refs.pcScreen = pcScreen;

  // כיסא משרדי (ניתן לישיבה)
  const chair = new THREE.Group();
  chair.position.set(0.8, 3.5, 4.35);
  state.scene.add(chair);
  const chSeat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.54), sofaMat);
  chSeat.position.y = 0.48; chair.add(chSeat);
  const chBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.08), sofaMat);
  chBack.position.set(0, 0.82, -0.24); chair.add(chBack);
  const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.44, 8), metal);
  chStem.position.y = 0.24; chair.add(chStem);
  registerInteractable(chSeat, '🪑 שב בכיסא המשרד', () => {
    state.player.sitting = new THREE.Vector3(0.8, 4.55, 4.42);
    state.player.yaw = Math.PI;
    showToast('💻 יושב מול המחשב');
  });

  // ===== 9. קומה 3 (y=7.0): טלסקופ על חצובה + פינת ישיבה =====
  const scopeGrp = new THREE.Group();
  scopeGrp.position.set(4.5, 7.0, 3.8);
  state.scene.add(scopeGrp);
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 1.38, 8), metal);
    leg.position.set(Math.cos(ang) * 0.25, 0.65, Math.sin(ang) * 0.25);
    leg.rotation.z = Math.cos(ang) * 0.34;
    leg.rotation.x = -Math.sin(ang) * 0.34;
    scopeGrp.add(leg);
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.058, 1.1, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.2 }));
  tube.position.set(0, 1.44, 0);
  tube.rotation.x = Math.PI / 2 - 0.28;
  scopeGrp.add(tube);
  state.refs.telescope = scopeGrp;
  buildPottedPlant(6.1, 7.0, -4.8, 1.1);
  buildPottedPlant(1.2, 7.0, -4.8, 1.0);

  // ===== 10. גג (y=10.5): ג׳קוזי מבעבע + מיטות שיזוף =====
  makeBox(2.9, 0.88, 2.9, darkWood, 3.6, 10.94, -1.8, true);
  makeBox(1.2, 0.32, 0.45, darkWood, 2.0, 10.66, -1.8, true); // מדרגת עלייה לג׳קוזי
  const jWater = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.1, 2.42),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, transparent: true, opacity: 0.84 })
  );
  jWater.position.set(3.6, 11.32, -1.8);
  state.scene.add(jWater);
  const bubMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), bubMat);
    b.position.set(3.6 + (Math.random() - 0.5) * 1.95, 11.36, -1.8 + (Math.random() - 0.5) * 1.95);
    state.scene.add(b);
    state.refs.jacuzziBubbles.push(b);
  }
  state.refs.jacuzziOn = true;
  registerInteractable(jWater, () => (state.refs.jacuzziOn ? '♨️ כבה בועות ג׳קוזי' : '♨️ הפעל ג׳קוזי'), () => {
    state.refs.jacuzziOn = !state.refs.jacuzziOn;
  });

  // 2 מיטות שיזוף על הגג
  for (const lz of [2.2, 3.8]) {
    makeBox(1.85, 0.25, 0.72, darkWood, 3.6, 10.65, lz, true);
    makeBox(1.75, 0.08, 0.66, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), 3.6, 10.81, lz);
  }

  // ===== 11. אטרקציות חצר: טרמפולינה + בריכת שחייה + מנגל =====
  const tramp = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.15, 24), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  tramp.position.set(-10.5, 0.55, 10.5); state.scene.add(tramp);
  const trampRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 8, 24), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
  trampRing.rotation.x = Math.PI / 2; trampRing.position.set(-10.5, 0.6, 10.5); state.scene.add(trampRing);
  state.refs.trampoline = { x: -10.5, z: 10.5, r: 1.95 };

  // בריכת שחייה עם מסגרת אריחים וסולם נירוסטה
  makeBox(8.0, 0.26, 5.2, tile, 1.75, 0.13, -10.85, false);
  const poolW = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.8, roughness: 0.14 })
  );
  poolW.rotation.x = -Math.PI / 2;
  poolW.position.set(1.75, 0.27, -10.85);
  state.scene.add(poolW);
  for (const lx of [4.8, 5.25]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), chrome);
    rail.position.set(lx, 0.6, -8.55); state.scene.add(rail);
  }
  state.refs.pool = { mesh: poolW, minX: -1.8, maxX: 5.3, minZ: -13.0, maxZ: -8.7 };

  // מנגל משודרג עם מכסה ורשת צלייה
  makeBox(1.15, 0.88, 0.68, metal, -5.5, 0.44, -10.5, true);
  makeBox(1.15, 0.35, 0.08, metal, -5.5, 1.06, -10.82); // מכסה פתוח
  const coals = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.08, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.9 })
  );
  coals.position.set(-5.5, 0.91, -10.5);
  state.scene.add(coals);
  let grillOn = true;
  registerInteractable(coals, () => (grillOn ? '🥩 כבה מנגל' : '🔥 הדלק מנגל'), () => {
    grillOn = !grillOn;
    coals.material.emissiveIntensity = grillOn ? 0.9 : 0.0;
    showToast(grillOn ? '🔥 המנגל דולק! תביא אוכל מהמקרר' : '🥩 המנגל כובה');
  });
}
