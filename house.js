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
  makeSlabRect(-1.4, 7.0, -6.0, 6.0, yTop, mat);    // חצי ימני מלא
  makeSlabRect(-7.0, -6.6, -6.0, 6.0, yTop, mat);   // פס שמאלי
  makeSlabRect(-6.6, -1.4, 2.5, 6.0, yTop, mat);    // קדמי למדרגות
  makeSlabRect(-6.6, -1.4, -3.6, -2.0, yTop, mat);  // לובי מול המעלית (אטום!)
  makeSlabRect(-6.6, -1.4, -6.0, -5.6, yTop, mat);  // אחורי למעלית
  makeSlabRect(-4.6, -1.4, -5.6, -3.6, yTop, mat);  // מימין למעלית
  makeSlabRect(-6.6, -4.4, -2.0, 2.5, yTop, mat);   // משמאל למדרגות
  makeSlabRect(-3.0, -2.8, -2.0, 2.5, yTop, mat);   // מפריד בין מסלולי המדרגות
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
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const sy = yBot + t * (yTop - yBot);
    const sz = zBot + t * (zTop - zBot);
    makeBox(w, 0.14, (zBot - zTop) / steps + 0.05, woodMat, cx, sy - 0.07, sz, false, true);
  }
  // מדרון פיזיקלי חלק ורציף
  addRamp(x1, x2, zTop, zBot, yBot, yTop, 'z', -1);

  // מעקות צד למניעת נפילה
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

  const doorMat = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 2), roughness: 0.65 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.25 });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.08), doorMat);
  panel.position.set(0.475, 1.125, 0);
  panel.castShadow = true; panel.receiveShadow = true;
  pivot.add(panel);

  for (const side of [-0.07, 0.07]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), handleMat);
    h.position.set(0.82, 1.05, side);
    pivot.add(h);
  }

  const isZ = Math.abs(Math.sin(rotY)) > 0.5;
  const cx = x + Math.cos(rotY) * 0.475;
  const cz = z - Math.sin(rotY) * 0.475;
  const col = addCollider(cx, y + 1.125, cz, isZ ? 0.16 : 0.95, 2.25, isZ ? 0.95 : 0.16);

  let open = false, curAngle = 0;
  registerInteractable(panel, () => (open ? `🚪 סגור ${label}` : `🚪 פתח ${label}`), () => {
    open = !open;
    col.active = !open;
  }, 4.5);

  addUpdater((dt) => {
    const target = open ? Math.PI * 0.48 : 0;
    curAngle += (target - curAngle) * Math.min(1, dt * 8);
    pivot.rotation.y = rotY + curAngle;
  });
}

function buildDrawer(parent, x, y, z, w, h, d, label, items = []) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  parent.add(grp);

  const wood = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 1), roughness: 0.65 });
  const frontMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.55 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.25 });

  // מגירה חלולה אמיתית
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
  const handle = new THREE.Mesh(new THREE.BoxGeometry(w * 0.35, 0.025, 0.04), handleMat);
  handle.position.set(0, 0, d / 2 + 0.03); grp.add(handle);

  // חפצים שזזים עם המגירה
  items.forEach((it, idx) => {
    const mesh = it.make();
    const ox = (idx - (items.length - 1) / 2) * (w * 0.32);
    mesh.position.set(ox, -h / 2 + 0.08, 0);
    grp.add(mesh);
    registerPickable(mesh, it.name, { radius: 0.09, parentDrawer: grp });
  });

  let open = false, curZ = z;
  registerInteractable(front, () => (open ? `🗄️ סגור ${label}` : `🗄️ פתח ${label}`), () => {
    open = !open;
  }, 4.0);
  addUpdater((dt) => {
    const target = open ? z + d * 0.72 : z;
    curZ += (target - curZ) * Math.min(1, dt * 8);
    grp.position.z = curZ;
  });
}

function addRoomLight(key, x, y, z, color = 0xfff1d6, intensity = 1.6, dist = 12) {
  const light = new THREE.PointLight(color, intensity, dist, 1.4);
  light.position.set(x, y, z);
  state.scene.add(light);
  state.lights.rooms[key] = { light, on: true, baseIntensity: intensity };

  const bulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12),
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
  const darkWood = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 2, 2), roughness: 0.6 });
  const concrete = new THREE.MeshStandardMaterial({ map: createTex('concrete', 4, 4), roughness: 0.9 });
  const tile = new THREE.MeshStandardMaterial({ map: createTex('tile', 4, 4), roughness: 0.55 });
  const marble = new THREE.MeshStandardMaterial({ map: createTex('marble', 2, 1), roughness: 0.35 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.32, roughness: 0.1 });

  // ===== 1. חצר מגודרת (±16m) =====
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({ map: createTex('grass', 10, 10), roughness: 0.95 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  state.scene.add(grass);

  // גדר היקפית סגורה (בסיס בטון + עץ אגוז)
  const fenceSides = [
    [0, 16, 32, 0.35], [0, -16, 32, 0.35],
    [16, 0, 0.35, 32], [-16, 0, 0.35, 32]
  ];
  for (const [fx, fz, fw, fd] of fenceSides) {
    makeBox(fw, 0.55, fd, concrete, fx, 0.275, fz, true, true);
    makeBox(fw, 1.45, fd * 0.7, darkWood, fx, 1.28, fz, true, true);
  }
  // שביל אבן לכניסה
  makeBox(2.4, 0.05, 8.5, concrete, 1.9, 0.01, 10.4, false, true);

  // ===== 2. רצפות ומדרגות (5 מפלסים) =====
  buildFloorSlab(-3.5, null, true, concrete);   // מרתף (B)
  buildFloorSlab(0.0, 'A', false, wood);        // קומה 1 (פתח ל-B)
  buildFloorSlab(3.5, 'B', false, wood);        // קומה 2 (פתח ל-1)
  buildFloorSlab(7.0, 'A', false, tile);        // קומה 3 (פתח ל-2)
  buildFloorSlab(10.5, 'B', false, darkWood);   // גג (פתח ל-3)

  buildStairFlight('A', -3.5, 0.0, darkWood, metal);
  buildStairFlight('B', 0.0, 3.5, darkWood, metal);
  buildStairFlight('A', 3.5, 7.0, darkWood, metal);
  buildStairFlight('B', 7.0, 10.5, darkWood, metal);

  // מעקה בטיחות מסביב לפיר המדרגות הפתוח בכל קומה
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

  // ===== 3. קירות חיצוניים של כל קומה =====
  // מרתף (B: y=-3.5..0)
  makeBox(14.0, 3.5, 0.24, concrete, 0, -1.75, 6.0, true);
  makeBox(14.0, 3.5, 0.24, concrete, 0, -1.75, -6.0, true);
  makeBox(0.24, 3.5, 12.0, concrete, -7.0, -1.75, 0, true);
  // קיר מזרחי במרתף עם פתח לחדר הסודי (z=-1.0..1.0)
  makeBox(0.24, 3.5, 5.0, concrete, 7.0, -1.75, -3.5, true);
  makeBox(0.24, 3.5, 5.0, concrete, 7.0, -1.75, 3.5, true);
  makeBox(0.24, 1.0, 2.0, concrete, 7.0, -0.5, 0, true);

  // קומה 1 (y=0..3.5) — קיר קדמי ואחורי עם פתחי דלתות ב-x=1.5..2.5
  const buildWallWithDoor = (y, z, mat) => {
    makeBox(8.5, 3.5, 0.24, mat, -2.75, y + 1.75, z, true);
    makeBox(4.5, 3.5, 0.24, mat, 4.75, y + 1.75, z, true);
    makeBox(1.0, 1.25, 0.24, mat, 2.0, y + 2.875, z, true);
  };
  buildWallWithDoor(0, 6.0, plaster);
  buildWallWithDoor(0, -6.0, plaster);
  makeBox(0.24, 3.5, 12.0, plaster, -7.0, 1.75, 0, true);
  makeBox(0.24, 3.5, 12.0, brick, 7.0, 1.75, 0, true); // קיר לבנים בסלון
  buildDoor(1.5, 0, 6.0, 0, 'דלת כניסה');
  buildDoor(1.5, 0, -6.0, 0, 'דלת חצר אחורית');

  // קומה 2 (y=3.5..7.0)
  makeBox(14.0, 3.5, 0.24, plaster, 0, 5.25, 6.0, true);
  makeBox(14.0, 3.5, 0.24, plaster, 0, 5.25, -6.0, true);
  makeBox(0.24, 3.5, 12.0, plaster, -7.0, 5.25, 0, true);
  makeBox(0.24, 3.5, 12.0, plaster, 7.0, 5.25, 0, true);

  // קומה 3 (y=7.0..10.5) — קומת תצפית פנורמית עם מעקה זכוכית בחזית ובמזרח
  makeBox(14.0, 3.5, 0.24, plaster, 0, 8.75, -6.0, true);
  makeBox(0.24, 3.5, 12.0, plaster, -7.0, 8.75, 0, true);
  makeBox(14.0, 1.1, 0.12, glass, 0, 7.55, 6.0, true, false);
  makeBox(0.12, 1.1, 12.0, glass, 7.0, 7.55, 0, true, false);

  // גג (y=10.5) — מעקה היקפי
  makeBox(14.0, 1.05, 0.18, concrete, 0, 11.02, 6.0, true);
  makeBox(14.0, 1.05, 0.18, concrete, 0, 11.02, -6.0, true);
  makeBox(0.18, 1.05, 12.0, concrete, -7.0, 11.02, 0, true);
  makeBox(0.18, 1.05, 12.0, concrete, 7.0, 11.02, 0, true);

  // ===== 4. תאורת חדרים (4 נקודות קלות למניעת קריסת WebGL) =====
  addRoomLight('basement', 1.5, -0.35, 0, 0x93c5fd, 1.5, 14);
  addRoomLight('floor1', 3.0, 3.15, 0.5, 0xfff1d6, 1.7, 16);
  addRoomLight('floor2', 3.0, 6.65, 0, 0xfff1d6, 1.6, 15);
  addRoomLight('floor3', 2.0, 10.1, 0, 0xe0f2fe, 1.3, 14);

  // ===== 5. קומה 1: סלון + מטבח =====
  // ספת L מפורטת (ניתנת לישיבה)
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
  const sofa = new THREE.Group();
  sofa.position.set(3.2, 0, 3.0);
  state.scene.add(sofa);
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.42, 0.95), sofaMat);
  sBase.position.set(0, 0.28, 0); sofa.add(sBase);
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 0.22), sofaMat);
  sBack.position.set(0, 0.65, 0.38); sofa.add(sBack);
  for (const ax of [-1.32, 1.32]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.95), sofaMat);
    arm.position.set(ax, 0.42, 0); sofa.add(arm);
  }
  for (const cx of [-0.8, 0, 0.8]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.74), cushionMat);
    c.position.set(cx, 0.52, -0.05); sofa.add(c);
  }
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.32, 0.14), pillowMat);
  p1.position.set(-0.95, 0.72, 0.16); p1.rotation.z = 0.15; sofa.add(p1);
  addCollider(3.2, 0.5, 3.0, 2.8, 1.0, 0.95);
  registerInteractable(sBase, '🛋️ שב על הספה', () => {
    state.player.sitting = new THREE.Vector3(3.2, 1.18, 2.85);
    state.player.yaw = 0;
    showToast('🛋️ יושב בסלון (הזז ג׳ויסטיק לקום)');
  });

  // שולחן קפה זכוכית
  makeBox(1.5, 0.05, 0.8, glass, 3.2, 0.44, 1.65, true, false);
  for (const [lx, lz] of [[-0.65, -0.32], [0.65, -0.32], [-0.65, 0.32], [0.65, 0.32]]) {
    makeBox(0.05, 0.42, 0.05, metal, 3.2 + lx, 0.21, 1.65 + lz);
  }

  // מזנון טלוויזיה + 2 מגירות חלולות עם פיצ׳פקעס
  const tvStand = new THREE.Group();
  tvStand.position.set(3.2, 0, 0.15);
  state.scene.add(tvStand);
  const standTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.52, 0.55), darkWood);
  standTop.position.y = 0.26; tvStand.add(standTop);
  addCollider(3.2, 0.26, 0.15, 2.5, 0.52, 0.55);

  buildDrawer(tvStand, -0.6, 0.26, 0.02, 1.0, 0.34, 0.48, 'מגירת מזנון', [
    { name: 'שלט טלוויזיה', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.18), new THREE.MeshStandardMaterial({ color: 0x111827 })) },
    { name: 'שלט גיימינג', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0x2563eb })) }
  ]);
  buildDrawer(tvStand, 0.6, 0.26, 0.02, 1.0, 0.34, 0.48, 'מגירת מזנון', [
    { name: 'נר ריחני', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xfef08a })) }
  ]);

  // טלוויזיה (מונפשת ב-systems.js)
  makeBox(2.05, 1.18, 0.07, new THREE.MeshStandardMaterial({ color: 0x0f172a }), 3.2, 1.25, 0.05);
  const tvMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 1.06), tvMat);
  tvScreen.position.set(3.2, 1.25, 0.1);
  state.scene.add(tvScreen);
  state.refs.tvScreen = tvScreen;
  state.refs.tvMat = tvMat;

  // תמונה ממוסגרת צמודה שטוח לקיר הלבנים (x=6.86)
  const artCv = document.createElement('canvas');
  artCv.width = 256; artCv.height = 192;
  const actx = artCv.getContext('2d');
  const g = actx.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, '#0f172a'); g.addColorStop(0.6, '#c2410c'); g.addColorStop(1, '#f59e0b');
  actx.fillStyle = g; actx.fillRect(0, 0, 256, 192);
  actx.fillStyle = '#fef3c7'; actx.beginPath(); actx.arc(170, 68, 28, 0, Math.PI * 2); actx.fill();
  actx.fillStyle = '#1e293b'; actx.beginPath(); actx.moveTo(0, 192); actx.lineTo(80, 115); actx.lineTo(155, 165); actx.lineTo(220, 125); actx.lineTo(256, 192); actx.fill();
  makeBox(0.06, 1.15, 1.55, darkWood, 6.84, 1.85, 3.0);
  const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.02), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(artCv) }));
  artMesh.position.set(6.8, 1.85, 3.0);
  artMesh.rotation.y = -Math.PI / 2;
  state.scene.add(artMesh);

  // אח אדריכלית צמודה לקיר הלבנים (x=6.55, z=0.6)
  makeBox(0.75, 1.15, 1.45, concrete, 6.52, 0.575, 0.6, true);
  makeBox(0.48, 2.35, 0.72, concrete, 6.62, 2.32, 0.6, true); // ארובה לתקרה
  makeBox(0.55, 0.65, 0.95, new THREE.MeshStandardMaterial({ color: 0x18181b }), 6.48, 0.42, 0.6);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 });
  for (const lz of [0.46, 0.74]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), logMat);
    log.rotation.z = Math.PI / 2; log.position.set(6.42, 0.22, lz); state.scene.add(log);
  }
  const fireGroup = new THREE.Group();
  fireGroup.position.set(6.42, 0.34, 0.6);
  state.scene.add(fireGroup);
  const flames = [];
  for (let i = 0; i < 4; i++) {
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.32, 7),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf97316 : 0xfacc15 })
    );
    fl.position.set(0, 0.12, (i - 1.5) * 0.14);
    fireGroup.add(fl);
    flames.push(fl);
  }
  state.refs.fireplace = { group: fireGroup, flames, on: true };
  registerInteractable(makeBox(0.2, 0.7, 1.0, new THREE.MeshBasicMaterial({ visible: false }), 6.1, 0.5, 0.6, false, false),
    () => (state.refs.fireplace.on ? '🔥 כבה אח' : '🔥 הדלק אח'),
    () => {
      state.refs.fireplace.on = !state.refs.fireplace.on;
      fireGroup.visible = state.refs.fireplace.on;
    });

  // מאוורר תקרה בסלון
  const fanPivot = new THREE.Group();
  fanPivot.position.set(3.2, 3.25, 2.2);
  state.scene.add(fanPivot);
  fanPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 12), metal));
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.02, 0.16), darkWood);
    blade.position.x = 0.52;
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 2;
    holder.add(blade);
    fanPivot.add(holder);
  }
  state.refs.fan = { pivot: fanPivot, on: true };
  // מפסק אור ומאוורר על הקיר ליד דלת הכניסה
  const swLight = makeBox(0.12, 0.18, 0.05, chrome, 2.8, 1.25, 5.85);
  registerInteractable(swLight, '💡 הדלק/כבה אור קומה 1', () => toggleRoomLight('floor1'));
  const swFan = makeBox(0.12, 0.18, 0.05, new THREE.MeshStandardMaterial({ color: 0x38bdf8 }), 3.05, 1.25, 5.85);
  registerInteractable(swFan, '🌀 הפעל/כבה מאוורר', () => { state.refs.fan.on = !state.refs.fan.on; });

  // ===== מטבח (קומה 1 אחורי-ימני, Z=-5.4..-2.5, X=2.5..6.6) =====
  // משטח שיש קררה + ארון בסיס
  const kCounter = new THREE.Group();
  kCounter.position.set(4.6, 0, -5.35);
  state.scene.add(kCounter);
  makeBox(3.6, 0.88, 0.82, new THREE.MeshStandardMaterial({ color: 0x334155 }), 4.6, 0.44, -5.35, true);
  makeBox(3.68, 0.06, 0.88, marble, 4.6, 0.91, -5.35);

  // מגירות מטבח עם חפצים
  buildDrawer(kCounter, -1.0, 0.62, 0.18, 0.95, 0.24, 0.55, 'מגירת מטבח', [
    { name: 'לימון', make: () => new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15 })) },
    { name: 'מלחייה', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.1, 8), chrome) }
  ]);
  buildDrawer(kCounter, 0.9, 0.62, 0.18, 0.95, 0.24, 0.55, 'מגירת מטבח', [
    { name: 'ספל אדום', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626 })) }
  ]);

  // כיור נירוסטה שקוע + ברז ברבור עם מים זורמים
  makeBox(0.75, 0.08, 0.52, new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.25 }), 4.6, 0.92, -5.35);
  makeBox(0.65, 0.04, 0.42, new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }), 4.6, 0.945, -5.35);
  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8), chrome);
  faucet.position.set(4.6, 1.11, -5.62); state.scene.add(faucet);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), chrome);
  spout.rotation.x = Math.PI / 2; spout.position.set(4.6, 1.26, -5.52); state.scene.add(spout);
  const kWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.32, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
  );
  k
