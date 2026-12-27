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
  makeBox(0.2
