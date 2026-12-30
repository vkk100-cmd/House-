import {
  THREE, state, createTex, addCollider, addRamp,
  registerInteractable, registerPickable, addUpdater
} from '../engine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const FLOORS = [-3.5, 0, 3.5, 7.0, 10.5];

const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
const gltfCache = new Map();

function loadGLTF(url, noCache = false) {
  const safeUrl = encodeURI(url);
  if (noCache) return gltfLoader.loadAsync(safeUrl);
  if (!gltfCache.has(safeUrl)) {
    gltfCache.set(safeUrl, gltfLoader.loadAsync(safeUrl));
  }
  return gltfCache.get(safeUrl);
}

// ==========================================
// טוען מודלים חיצוניים (.glb) עם נירמול אוטומטי לגודל ולרצפה
// ==========================================
export function placeModel(url, x, y, z, opts = {}) {
  const wrapper = new THREE.Group();
  wrapper.position.set(x, y, z);
  if (opts.rotX) wrapper.rotation.x = opts.rotX;
  if (opts.rotY) wrapper.rotation.y = opts.rotY;
  if (opts.rotZ) wrapper.rotation.z = opts.rotZ;
  (opts.parent || state.scene).add(wrapper);

  if (opts.col) {
    const [cw, ch, cd] = opts.col;
    addCollider(x, y + ch / 2, z, cw, ch, cd);
  }

  loadGLTF(url, !!opts.noCache).then((gltf) => {
    const model = opts.noCache ? gltf.scene : gltf.scene.clone(true);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);

    let s = 1;
    if (opts.height && size.y > 0.0001) {
      s = opts.height / size.y;
    } else if (opts.maxSize) {
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0.0001) s = opts.maxSize / maxDim;
    } else if (opts.scale) {
      s = opts.scale;
    }

    model.scale.multiplyScalar(s);
    model.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(model);
    const center2 = new THREE.Vector3();
    box2.getCenter(center2);
    model.position.x -= center2.x;
    model.position.z -= center2.z;
    model.position.y -= box2.min.y;

    const cast = opts.castShadow !== false;
    const recv = opts.receiveShadow !== false;
    model.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = cast;
      ch.receiveShadow = recv;
      if (opts.ignoreRaycast) ch.userData.ignoreRaycast = true;
      const matsArr = Array.isArray(ch.material) ? ch.material : [ch.material];
      matsArr.forEach((m) => {
        if (!m) return;
        if (opts.alphaTest && m.map) {
          m.alphaTest = opts.alphaTest;
          m.transparent = false;
          m.side = THREE.DoubleSide;
        }
        if (opts.doubleSide) m.side = THREE.DoubleSide;
      });
    });

    wrapper.add(model);
    if (opts.fallback) opts.fallback.visible = false;
    if (opts.onLoad) opts.onLoad(wrapper, gltf.animations || [], model);
  }).catch(() => {});

  return wrapper;
}

function applyExternalTex(mat, url, rx = 1, ry = 1, resetColor = false) {
  const fallback = mat.map;
  texLoader.load(url, (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (state.renderer?.capabilities) {
      tex.anisotropy = Math.min(4, state.renderer.capabilities.getMaxAnisotropy());
    }
    mat.map = tex;
    if (resetColor) mat.color.setHex(0xffffff);
    mat.needsUpdate = true;
    if (fallback && fallback !== tex) fallback.dispose();
  });
}

let mats = null;
export function getMats() {
  if (mats) return mats;
  mats = {
    plaster: new THREE.MeshStandardMaterial({ map: createTex('plaster', 3, 2), roughness: 0.88 }),
    brick: new THREE.MeshStandardMaterial({ map: createTex('brick', 3, 2), roughness: 0.85 }),
    wood: new THREE.MeshStandardMaterial({ map: createTex('wood', 4, 4), roughness: 0.65 }),
    darkWood: new THREE.MeshStandardMaterial({ map: createTex('darkWood', 2, 2), roughness: 0.58 }),
    concrete: new THREE.MeshStandardMaterial({ map: createTex('concrete', 4, 4), roughness: 0.9 }),
    tile: new THREE.MeshStandardMaterial({ map: createTex('tile', 4, 4), roughness: 0.52 }),
    marble: new THREE.MeshStandardMaterial({ map: createTex('marble', 2, 1), roughness: 0.32 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.32 }),
    matteBlack: new THREE.MeshStandardMaterial({ color: 0x1e242b, metalness: 0.35, roughness: 0.55 }),
    oak: new THREE.MeshStandardMaterial({ map: createTex('wood', 1, 1), color: 0xf4e7d7, roughness: 0.62 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.14 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xdbeafe, transparent: true, opacity: 0.24,
      roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false
    }),
    baseboard: new THREE.MeshStandardMaterial({ color: 0xeae4da, roughness: 0.75 }),

    worldWood: new THREE.MeshStandardMaterial({ map: createTex('wood', 1, 1), roughness: 0.64 }),
    worldDarkWood: new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 1), roughness: 0.58 }),
    worldConcrete: new THREE.MeshStandardMaterial({ map: createTex('concrete', 1, 1), roughness: 0.9 }),
    worldTile: new THREE.MeshStandardMaterial({ map: createTex('tile', 1, 1), roughness: 0.5 }),
    worldPlaster: new THREE.MeshStandardMaterial({ map: createTex('plaster', 1, 1), roughness: 0.88 })
  };

  applyExternalTex(mats.wood, './assets/tex/wood_floor.jpg', 4, 4);
  applyExternalTex(mats.worldWood, './assets/tex/wood_floor.jpg', 1, 1);
  applyExternalTex(mats.oak, './assets/tex/wood_oak.jpg', 1, 1, true);
  applyExternalTex(mats.darkWood, './assets/tex/wood_dark.jpg', 2, 2);
  applyExternalTex(mats.worldDarkWood, './assets/tex/wood_dark.jpg', 1, 1);
  applyExternalTex(mats.concrete, './assets/tex/concrete.jpg', 4, 4);
  applyExternalTex(mats.worldConcrete, './assets/tex/concrete.jpg', 1, 1);
  applyExternalTex(mats.marble, './assets/tex/marble.jpg', 2, 1);

  return mats;
}

// ==========================================
// כלי עזר למידול: World-Space UVs, Bevel, Lathe, Tube
// ==========================================

function applyWorldUVs(geo, cx, cy, cz, tileSize = 1.6) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const wx = cx + pos.getX(i);
    const wy = cy + pos.getY(i);
    const wz = cz + pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.5) {
      uv.setXY(i, wx / tileSize, wz / tileSize);
    } else if (nx > 0.5) {
      uv.setXY(i, wz / tileSize, wy / tileSize);
    } else {
      uv.setXY(i, wx / tileSize, wy / tileSize);
    }
  }
  uv.needsUpdate = true;
}

export function makeBox(w, h, d, mat, x, y, z, col = false, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  state.scene.add(m);
  if (col) addCollider(x, y, z, w, h, d);
  return m;
}

export function makeWorldBox(w, h, d, mat, x, y, z, tileSize = 1.6, col = false, shadow = true) {
  const geo = new THREE.BoxGeometry(w, h, d);
  applyWorldUVs(geo, x, y, z, tileSize);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  state.scene.add(m);
  if (col) addCollider(x, y, z, w, h, d);
  return m;
}

export function makeRoundedBox(w, h, d, radius, mat, x, y, z, opts = {}) {
  const r = Math.min(radius, w * 0.45, h * 0.45);
  const b = Math.min(opts.bevel ?? Math.min(r * 0.45, 0.025), d * 0.4, r * 0.8);
  const ew = Math.max(0.01, w - b * 2);
  const eh = Math.max(0.01, h - b * 2);
  const ed = Math.max(0.005, d - b * 2);
  const cr = Math.min(r, ew * 0.45, eh * 0.45);

  const shape = new THREE.Shape();
  const hw = ew / 2, hh = eh / 2;
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: ed,
    bevelEnabled: b > 0.001,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: opts.bevelSegments ?? 2,
    curveSegments: opts.curveSegments ?? 4
  });
  geo.center();

  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  if (opts.shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
  (opts.parent || state.scene).add(m);
  if (opts.col) addCollider(x, y, z, w, h, d);
  return m;
}

export function makeLathe(points2D, mat, x, y, z, opts = {}) {
  const pts = points2D.map(([r, py]) => new THREE.Vector2(r, py));
  const geo = new THREE.LatheGeometry(pts, opts.segments ?? 16);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  if (opts.shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
  (opts.parent || state.scene).add(m);
  return m;
}

export function makeTube(points3D, radius, mat, opts = {}) {
  const vecs = points3D.map(p => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  const curve = new THREE.CatmullRomCurve3(vecs);
  const geo = new THREE.TubeGeometry(curve, opts.tubularSegments ?? 16, radius, opts.radialSegments ?? 8, false);
  const m = new THREE.Mesh(geo, mat);
  if (opts.x || opts.y || opts.z) m.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
  if (opts.shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
  (opts.parent || state.scene).add(m);
  return m;
}

// ==========================================
// רצפות, קירות מפוצלים ומדרגות
// ==========================================

function makeSlabRect(x1, x2, z1, z2, yTop, mat, tileSize = 1.6) {
  const w = x2 - x1, d = z2 - z1, h = 0.24;
  makeWorldBox(w, h, d, mat, (x1 + x2) / 2, yTop - h / 2, (z1 + z2) / 2, tileSize, true, true);
}

function buildFloorSlab(yTop, openLane, isBasement, mat, tileSize = 1.6) {
  makeSlabRect(-1.4, 7.0, -6.0, 6.0, yTop, mat, tileSize);
  makeSlabRect(-7.0, -6.6, -6.0, 6.0, yTop, mat, tileSize);
  makeSlabRect(-6.6, -1.4, 2.5, 6.0, yTop, mat, tileSize);
  makeSlabRect(-6.6, -1.4, -3.6, -2.0, yTop, mat, tileSize);
  makeSlabRect(-6.6, -1.4, -6.0, -5.6, yTop, mat, tileSize);
  makeSlabRect(-4.6, -1.4, -5.6, -3.6, yTop, mat, tileSize);
  makeSlabRect(-6.6, -4.4, -2.0, 2.5, yTop, mat, tileSize);
  makeSlabRect(-3.0, -2.8, -2.0, 2.5, yTop, mat, tileSize);
  if (openLane !== 'A') makeSlabRect(-4.4, -3.0, -2.0, 2.5, yTop, mat, tileSize);
  if (openLane !== 'B') makeSlabRect(-2.8, -1.4, -2.0, 2.5, yTop, mat, tileSize);
  if (isBasement) makeSlabRect(-6.6, -4.6, -5.6, -3.6, yTop, mat, tileSize);
}

function buildWallZWithOpenings(x1, x2, yBot, yTop, z, thick, mat, openings = [], tileSize = 2.4) {
  const sorted = [...openings].sort((a, b) => a.x1 - b.x1);
  let curX = x1;
  const fullH = yTop - yBot;

  for (const op of sorted) {
    if (op.x1 > curX + 0.01) {
      const segW = op.x1 - curX;
      makeWorldBox(segW, fullH, thick, mat, (curX + op.x1) / 2, (yBot + yTop) / 2, z, tileSize, true, true);
    }
    const opW = op.x2 - op.x1;
    const opCx = (op.x1 + op.x2) / 2;
    if (op.y1 > yBot + 0.01) {
      const botH = op.y1 - yBot;
      makeWorldBox(opW, botH, thick, mat, opCx, yBot + botH / 2, z, tileSize, true, true);
    }
    if (op.y2 < yTop - 0.01) {
      const topH = yTop - op.y2;
      makeWorldBox(opW, topH, thick, mat, opCx, op.y2 + topH / 2, z, tileSize, true, true);
    }
    curX = op.x2;
  }

  if (x2 > curX + 0.01) {
    const segW = x2 - curX;
    makeWorldBox(segW, fullH, thick, mat, (curX + x2) / 2, (yBot + yTop) / 2, z, tileSize, true, true);
  }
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

// ==========================================
// דלתות אוטומטיות (נפתחות ונסגרות לבד בהתקרבות, בלי כפתור מיותר)
// ==========================================

export function buildDoor(x, y, z, rotY) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.rotation.y = rotY;
  state.scene.add(pivot);

  const doorMat = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 2), roughness: 0.58 });
  applyExternalTex(doorMat, './assets/tex/wood_dark.jpg', 1, 2);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.65 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.22 });

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.24, 0.08), doorMat);
  panel.position.set(0.475, 1.12, 0);
  panel.castShadow = true; panel.receiveShadow = true;
  pivot.add(panel);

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

  let autoOpen = false;
  let curAngle = 0;

  addUpdater((dt) => {
    const p = state.player.pos;
    const sameFloor = Math.abs(p.y - y) < 1.25;
    const dist = Math.hypot(p.x - cx, p.z - cz);

    if (sameFloor && dist < 1.75) {
      autoOpen = true;
    } else if (!sameFloor || dist > 2.55) {
      autoOpen = false;
    }

    col.active = !autoOpen;
    const target = autoOpen ? Math.PI * 0.50 : 0;
    curAngle += (target - curAngle) * Math.min(1, dt * 9.5);
    pivot.rotation.y = rotY + curAngle;
  });
}

let blindTexCache = null;
function getBlindTex() {
  if (blindTexCache) return blindTexCache;
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#e5e0d8';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#f1ede6';
    ctx.fillRect(0, y, 128, 13);
    ctx.fillStyle = '#b8b0a4';
    ctx.fillRect(0, y + 13, 128, 3);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  blindTexCache = tex;
  return tex;
}

export function buildWindowWithBlind(x, y, z, w, h, rotY = 0) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  state.scene.add(grp);

  const { matteBlack, oak, glass } = getMats();
  const blindMat = new THREE.MeshStandardMaterial({ map: getBlindTex(), roughness: 0.72 });

  const isZ = Math.abs(Math.sin(rotY)) > 0.5;
  addCollider(x, y, z, isZ ? 0.24 : w, h, isZ ? w : 0.24);

  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), glass);
  glassPane.position.z = 0.01;
  glassPane.userData.blocksRaycast = true;
  grp.add(glassPane);

  const frameDepth = 0.26;
  const topF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.07, frameDepth), matteBlack);
  topF.position.y = h / 2 - 0.035; grp.add(topF);
  const botF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.06, frameDepth), matteBlack);
  botF.position.y = -h / 2 + 0.03; grp.add(botF);
  for (const sx of [-w / 2 + 0.035, w / 2 - 0.035]) {
    const sideF = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, frameDepth), matteBlack);
    sideF.position.x = sx; grp.add(sideF);
  }

  const midV = new THREE.Mesh(new THREE.BoxGeometry(0.04, h - 0.1, 0.06), matteBlack);
  midV.position.set(0, 0, 0.01); grp.add(midV);
  const topH = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.035, 0.05), matteBlack);
  topH.position.set(0, h * 0.22, 0.01); grp.add(topH);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.045, 0.34), oak);
  sill.position.set(0, -h / 2 - 0.01, -0.02);
  sill.castShadow = true; sill.receiveShadow = true;
  grp.add(sill);

  const boxH = 0.09;
  const rollerBox = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, boxH, 0.09), matteBlack);
  rollerBox.position.set(0, h / 2 - 0.07 - boxH / 2, -0.075);
  grp.add(rollerBox);

  const blindMaxH = h - 0.14;
  const blind = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, blindMaxH, 0.024), blindMat);
  blind.position.set(0, h / 2 - 0.11, -0.075);
  grp.add(blind);

  let closed = false, prog = 0.08;
  const toggle = () => { closed = !closed; };
  registerInteractable(rollerBox, () => (closed ? '🪟 פתח תריס חשמלי' : '🪟 סגור תריס חשמלי'), toggle, 5.2);
  registerInteractable(blind, () => (closed ? '🪟 פתח תריס חשמלי' : '🪟 סגור תריס חשמלי'), toggle, 5.2);
  if (state.refs?.blinds) state.refs.blinds.push({ toggle });

  addUpdater((dt) => {
    const target = closed ? 1.0 : 0.08;
    prog += (target - prog) * Math.min(1, dt * 5);
    blind.scale.y = prog;
    blind.position.y = (h / 2 - 0.11) - (blindMaxH * prog) / 2;
  });
}

export function buildDrawer(parent, x, y, z, w, h, d, label, items = []) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  parent.add(grp);

  let open = false, curZ = z;
  const floorLocalY = -h / 2 + 0.03;
  const drawerRef = { isOpen: () => open, w, h, d, floorLocalY };

  const wood = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 1, 1), roughness: 0.65 });
  applyExternalTex(wood, './assets/tex/wood_dark.jpg', 1, 1);
  const frontMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.55 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.25 });

  const bot = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.03, d - 0.04), wood);
  bot.position.y = -h / 2 + 0.015;
  bot.userData.drawerContainer = grp;
  bot.userData.drawerRef = drawerRef;
  grp.add(bot);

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
    mesh.position.set(ox, floorLocalY + 0.05, 0);
    grp.add(mesh);
    registerPickable(mesh, it.name, {
      radius: it.radius || 0.085,
      parentDrawer: grp,
      tag: it.tag || null,
      onUse: it.onUse || null,
      useLabel: it.useLabel || null
    });
  });

  registerInteractable(front, () => (open ? '🗄️ סגור ' + label : '🗄️ פתח ' + label), () => {
    open = !open;
  }, 4.0);
  addUpdater((dt) => {
    const target = open ? z + d * 0.74 : z;
    curZ += (target - curZ) * Math.min(1, dt * 8);
    grp.position.z = curZ;
  });
}

const PLANT_MODELS = [
  './assets/models/plant_1.glb',
  './assets/models/plant_3.glb',
  './assets/models/plant_4.glb',
  './assets/models/bush (2).glb'
];

export function buildPottedPlant(x, y, z, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  state.scene.add(grp);

  const fallback = new THREE.Group();
  fallback.scale.setScalar(scale);
  grp.add(fallback);

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.15, 0.34, 12),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
  );
  pot.position.y = 0.17; pot.castShadow = true; fallback.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.95 })
  );
  soil.position.y = 0.33; fallback.add(soil);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 6), leafMat);
    leaf.position.set(Math.cos(ang) * 0.14, 0.56, Math.sin(ang) * 0.14);
    leaf.rotation.z = -Math.cos(ang) * 0.45;
    leaf.rotation.x = Math.sin(ang) * 0.45;
    fallback.add(leaf);
  }

  const idx = Math.abs(Math.round(x * 7 + z * 13 + y * 5)) % PLANT_MODELS.length;
  placeModel(PLANT_MODELS[idx], 0, 0, 0, {
    parent: grp,
    height: 1.05 * scale,
    rotY: (x * 1.7 + z * 2.3) % (Math.PI * 2),
    alphaTest: 0.4,
    fallback
  });
}

export function addRoomLight(key, x, y, z, color = 0xfff1d6, intensity = 16, dist = 18) {
  const light = new THREE.PointLight(color, intensity, dist, 1.25);
  light.position.set(x, y, z);
  state.scene.add(light);
  state.lights.rooms[key] = { light, on: true, baseIntensity: intensity };

  const bulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.26, 0.08, 14),
    new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xffe4a0, emissiveIntensity: 0.85 })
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
  if (r.bulb) r.bulb.material.emissiveIntensity = active ? 0.85 : 0.05;
}

// ==========================================
// שלד הבית (5 מפלסים)
// ==========================================

export function buildShell() {
  const {
    darkWood, metal, glass, baseboard,
    worldWood, worldDarkWood, worldConcrete, worldTile, worldPlaster
  } = getMats();

  buildFloorSlab(-3.5, null, true, worldConcrete, 2.4);
  buildFloorSlab(0.0, 'A', false, worldWood, 1.6);
  buildFloorSlab(3.5, 'B', false, worldWood, 1.6);
  buildFloorSlab(7.0, 'A', false, worldTile, 2.0);
  buildFloorSlab(10.5, 'B', false, worldDarkWood, 1.8);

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

  // קירות מרתף
  makeWorldBox(14.0, 3.5, 0.24, worldConcrete, 0, -1.75, 6.0, 2.4, true);
  makeWorldBox(14.0, 3.5, 0.24, worldConcrete, 0, -1.75, -6.0, 2.4, true);
  makeWorldBox(0.24, 3.5, 12.0, worldConcrete, -7.0, -1.75, 0, 2.4, true);
  makeWorldBox(0.24, 3.5, 5.0, worldConcrete, 7.0, -1.75, -3.5, 2.4, true);
  makeWorldBox(0.24, 3.5, 5.0, worldConcrete, 7.0, -1.75, 3.5, 2.4, true);
  makeWorldBox(0.24, 1.0, 2.0, worldConcrete, 7.0, -0.5, 0, 2.4, true);

  // קירות קומה 1 + פתחים אמיתיים לדלתות ולחלון הסלון
  buildWallZWithOpenings(-7.0, 7.0, 0, 3.5, 6.0, 0.24, worldPlaster, [
    { x1: 1.5, x2: 2.5, y1: 0, y2: 2.25 },
    { x1: 3.7, x2: 5.9, y1: 1.125, y2: 2.575 }
  ]);
  buildWallZWithOpenings(-7.0, 7.0, 0, 3.5, -6.0, 0.24, worldPlaster, [
    { x1: 1.5, x2: 2.5, y1: 0, y2: 2.25 }
  ]);
  makeWorldBox(0.24, 3.5, 12.0, worldPlaster, -7.0, 1.75, 0, 2.4, true);
  makeWorldBox(0.24, 3.5, 12.0, worldPlaster, 7.0, 1.75, 0, 2.4, true);

  buildDoor(1.5, 0, 6.0, 0);
  buildDoor(1.5, 0, -6.0, 0);

  // קירות קומה 2 + פתח אמיתי לחלון חדר השינה
  makeWorldBox(14.0, 3.5, 0.24, worldPlaster, 0, 5.25, 6.0, 2.4, true);
  buildWallZWithOpenings(-7.0, 7.0, 3.5, 7.0, -6.0, 0.24, worldPlaster, [
    { x1: 3.6, x2: 6.0, y1: 4.625, y2: 6.075 }
  ]);
  makeWorldBox(0.24, 3.5, 12.0, worldPlaster, -7.0, 5.25, 0, 2.4, true);
  makeWorldBox(0.24, 3.5, 12.0, worldPlaster, 7.0, 5.25, 0, 2.4, true);

  // פנלים בהירים
  makeBox(8.3, 0.12, 0.04, baseboard, -2.7, 0.06, -5.86, false, false);
  makeBox(4.3, 0.12, 0.04, baseboard, 4.7, 0.06, -5.86, false, false);
  makeBox(13.7, 0.12, 0.04, baseboard, 0, 3.56, -5.86, false, false);
  for (const fy of [0, 3.5]) {
    makeBox(0.04, 0.12, 11.7, baseboard, 6.86, fy + 0.06, 0, false, false);
    makeBox(0.04, 0.12, 11.7, baseboard, -6.86, fy + 0.06, 0, false, false);
  }

  buildWindowWithBlind(4.8, 1.85, 6.0, 2.2, 1.45, 0);
  buildWindowWithBlind(4.8, 5.35, -6.0, 2.4, 1.45, Math.PI);

  // קומה 3 (תצפית פנורמית)
  makeWorldBox(14.0, 3.5, 0.24, worldPlaster, 0, 8.75, -6.0, 2.4, true);
  makeWorldBox(0.24, 3.5, 12.0, worldPlaster, -7.0, 8.75, 0, 2.4, true);
  makeBox(14.0, 1.1, 0.12, glass, 0, 7.55, 6.0, true, false);
  makeBox(0.12, 1.1, 12.0, glass, 7.0, 7.55, 0, true, false);

  // מעקה גג
  makeWorldBox(14.0, 1.05, 0.18, worldConcrete, 0, 11.02, 6.0, 2.4, true);
  makeWorldBox(14.0, 1.05, 0.18, worldConcrete, 0, 11.02, -6.0, 2.4, true);
  makeWorldBox(0.18, 1.05, 12.0, worldConcrete, -7.0, 11.02, 0, 2.4, true);
  makeWorldBox(0.18, 1.05, 12.0, worldConcrete, 7.0, 11.02, 0, 2.4, true);

  // תאורת חדרים מכוילת ל-Three.js 0.160
  addRoomLight('basement', 1.5, -0.35, 0, 0xbfe0ff, 18, 18);
  addRoomLight('floor1', 3.2, 3.15, 0.5, 0xfff4de, 20, 20);
  addRoomLight('floor2', 3.0, 6.65, 0, 0xfff4de, 18, 18);
  addRoomLight('floor3', 2.0, 10.1, 0, 0xe0f2fe, 14, 16);
}
