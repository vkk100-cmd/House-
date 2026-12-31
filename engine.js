import * as THREE from 'three';
export { THREE };

export const GRAVITY = -14.5;
export const YARD_LIMIT = 15.2;

export const state = {
  scene: null,
  camera: null,
  renderer: null,
  clock: new THREE.Clock(),
  player: {
    pos: new THREE.Vector3(0, 0, 5.2),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    radius: 0.34,
    eyeStand: 1.62,
    eyeCrouch: 1.0,
    crouch: false,
    onGround: true,
    inPool: false,
    sitting: null,
    sitData: null,
    speedBoost: 0,
    brainFreeze: 0
  },
  colliders: [],
  ramps: [],
  interactables: [],
  interactMeshes: [],
  pickables: [],
  updaters: [],
  lights: { sun: null, hemi: null, ambient: null, rooms: {} },
  timeMode: 'day',
  autoTimeCycle: true,
  powerOn: true,
  inTelescope: false,
  inComputer: false,
  heldItem: null,
  currentTarget: null,
  onThrowCallback: null,
  onChargeUpdate: null,
  ambientMuted: localStorage.getItem('hs_ambient_muted') === '1',
  pageHidden: false,
  isBasement: () => state.player.pos.y < -1.0,
  isOutside: () => {
    const p = state.player.pos;
    if (p.y < -1.0) return false;
    return Math.abs(p.x) > 7.1 || Math.abs(p.z) > 6.1 || p.y > 6.5;
  },
  isIndoors: () => !state.isOutside()
};

// ==========================================
// ניהול סאונד מרכזי: השתק רקע + השתקה גורפת ביציאה מכרום / נעילת מסך
// ==========================================
const trackedAudios = new Set();
const trackedCtxs = new Set();

const NativeAudio = window.Audio;
if (NativeAudio && !NativeAudio._hsWrapped) {
  const WrappedAudio = function (...args) {
    const a = new NativeAudio(...args);
    a._hsCat = 'other';
    trackedAudios.add(a);
    return a;
  };
  WrappedAudio.prototype = NativeAudio.prototype;
  WrappedAudio._hsWrapped = true;
  window.Audio = WrappedAudio;
}

const NativeAC = window.AudioContext || window.webkitAudioContext;
if (NativeAC && !NativeAC._hsWrapped) {
  const WrappedAC = function (...args) {
    const ctx = new NativeAC(...args);
    trackedCtxs.add(ctx);
    return ctx;
  };
  WrappedAC.prototype = NativeAC.prototype;
  WrappedAC._hsWrapped = true;
  if (window.AudioContext) window.AudioContext = WrappedAC;
  if (window.webkitAudioContext) window.webkitAudioContext = WrappedAC;
}

export function registerAudio(audio, category = 'ambient') {
  if (!audio) return audio;
  audio._hsCat = category;
  trackedAudios.add(audio);
  return audio;
}

export function registerAudioCtx(ctx) {
  if (ctx) trackedCtxs.add(ctx);
  return ctx;
}

function syncAudioVisibility() {
  const hidden = document.hidden || state.pageHidden;
  const domMedia = document.querySelectorAll('audio, video');
  const allMedia = new Set([...trackedAudios, ...domMedia]);

  allMedia.forEach((a) => {
    const shouldMute = hidden || (a._hsCat === 'ambient' && state.ambientMuted);
    if (shouldMute) {
      if (!a.paused) {
        a._hsWasPlaying = true;
        a.pause();
      }
    } else if (a._hsWasPlaying) {
      a._hsWasPlaying = false;
      a.play().catch(() => {});
    }
  });

  trackedCtxs.forEach((ctx) => {
    try {
      if (hidden && ctx.state === 'running') ctx.suspend();
      else if (!hidden && ctx.state === 'suspended') ctx.resume();
    } catch (_) {}
  });
}

document.addEventListener('visibilitychange', syncAudioVisibility);
window.addEventListener('pagehide', () => { state.pageHidden = true; syncAudioVisibility(); });
window.addEventListener('pageshow', () => { state.pageHidden = false; syncAudioVisibility(); });

const TIME_ORDER = ['day', 'sunset', 'night'];
const TIME_DURATIONS = { day: 90, sunset: 35, night: 75 };
let timePhaseElapsed = 0;

const LIGHT_PRESETS = {
  day:      { sunInt: 2.15, sunCol: new THREE.Color(0xfff9ed), hemiInt: 1.15, hemiCol: new THREE.Color(0xf0f8ff), hemiGnd: new THREE.Color(0x9c8f7e), ambInt: 0.68, exp: 1.15 },
  sunset:   { sunInt: 1.55, sunCol: new THREE.Color(0xff9e54), hemiInt: 0.82, hemiCol: new THREE.Color(0xffcfa3), hemiGnd: new THREE.Color(0x6b4c3b), ambInt: 0.45, exp: 1.08 },
  night:    { sunInt: 0.42, sunCol: new THREE.Color(0x93c5fd), hemiInt: 0.46, hemiCol: new THREE.Color(0x3b5998), hemiGnd: new THREE.Color(0x1e293b), ambInt: 0.26, exp: 0.96 },
  indoor:   { sunInt: 0.18, sunCol: new THREE.Color(0xfff9ed), hemiInt: 0.96, hemiCol: new THREE.Color(0xf8fafc), hemiGnd: new THREE.Color(0x9c8f7e), ambInt: 0.58, exp: 1.12 },
  basement: { sunInt: 0.00, sunCol: new THREE.Color(0xfff9ed), hemiInt: 0.62, hemiCol: new THREE.Color(0xe2e8f0), hemiGnd: new THREE.Color(0x475569), ambInt: 0.42, exp: 1.08 }
};

const texCache = {};
export function createTex(type, repeatX = 1, repeatY = 1) {
  const key = type + '_' + repeatX + '_' + repeatY;
  if (texCache[key]) return texCache[key];
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');

  if (type === 'wood') {
    ctx.fillStyle = '#cfa678'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#c49868' : '#d6b084';
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = '#9c7448'; ctx.fillRect(0, y + 30, 256, 2);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = 'rgba(120,78,35,0.09)';
        ctx.fillRect(0, y + i * 6, 256, 1);
      }
    }
  } else if (type === 'darkWood') {
    ctx.fillStyle = '#855c3c'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = 'rgba(55,32,16,0.16)'; ctx.fillRect(0, y, 256, 2);
    }
  } else if (type === 'tile') {
    ctx.fillStyle = '#eef2f6'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
  } else if (type === 'brick') {
    ctx.fillStyle = '#d6cfc7'; ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        ctx.fillStyle = (r + c) % 3 === 0 ? '#b85c42' : '#ca6c50';
        ctx.fillRect(c * 64 + off + 3, r * 32 + 3, 58, 26);
      }
    }
  } else if (type === 'plaster') {
    ctx.fillStyle = '#f3eee6'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.018)' : 'rgba(255,255,255,0.035)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
    }
  } else if (type === 'concrete') {
    ctx.fillStyle = '#a3abb5'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 5, 5);
    }
  } else if (type === 'grass') {
    ctx.fillStyle = '#5a9946'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = i % 2 ? '#4d873b' : '#6cb055';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 7);
    }
  } else if (type === 'marble') {
    ctx.fillStyle = '#f4f4f6'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(130,140,155,0.28)'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath(); ctx.moveTo(Math.random() * 256, 0);
      ctx.bezierCurveTo(Math.random() * 256, 85, Math.random() * 256, 170, Math.random() * 256, 256);
      ctx.stroke();
    }
  } else if (type === 'court') {
    ctx.fillStyle = '#3b6d9c'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache[key] = tex;
  return tex;
}

export function addCollider(x, y, z, w, h, d, id = null) {
  const col = {
    minX: x - w / 2, maxX: x + w / 2,
    minY: y - h / 2, maxY: y + h / 2,
    minZ: z - d / 2, maxZ: z + d / 2,
    active: true, id
  };
  state.colliders.push(col);
  return col;
}

export function addRamp(minX, maxX, minZ, maxZ, yStart, yEnd, axis = 'z', dir = 1) {
  state.ramps.push({ minX, maxX, minZ, maxZ, yStart, yEnd, axis, dir });
}

export function registerInteractable(mesh, label, onInteract, maxDist = 5.0) {
  const item = { mesh, label, onInteract, maxDist };
  state.interactables.push(item);
  mesh.traverse((child) => {
    if (child.isMesh) {
      if (!child.userData.interactable) state.interactMeshes.push(child);
      child.userData.interactable = item;
    }
  });
  return item;
}

export function registerPickable(mesh, name, opts = {}) {
  const item = {
    mesh, name,
    tag: opts.tag || null,
    vel: new THREE.Vector3(),
    held: false,
    dynamic: false,
    radius: opts.radius || 0.14,
    isBasketball: !!opts.isBasketball,
    homePos: mesh.position.clone(),
    parentDrawer: opts.parentDrawer || null,
    localOffset: opts.localOffset ? opts.localOffset.clone() : null,
    onUse: opts.onUse || null,
    useLabel: opts.useLabel || null
  };
  state.pickables.push(item);
  registerInteractable(mesh, () => '✋ הרם ' + item.name, () => pickUpItem(item), 4.2);
  return item;
}

export function addUpdater(fn) {
  state.updaters.push(fn);
}

let toastTimer = null;
export function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

let btnStandEl = null;
let boostHudEl = null;
let boostTxtEl = null;
let boostBarEl = null;
let freezeFxEl = null;
let waterFxEl = null;
let standTransition = 0;

// --- שמיים גרדיאנט וכוכבים ---
let skyMat = null;
let skyTexCache = {};
let starField = null;

function getSkyTex(mode) {
  if (skyTexCache[mode]) return skyTexCache[mode];
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (mode === 'day') {
    g.addColorStop(0.0, '#2563eb');
    g.addColorStop(0.32, '#60a5fa');
    g.addColorStop(0.50, '#bae6fd');
    g.addColorStop(0.58, '#e0f2fe');
    g.addColorStop(1.0, '#93c5fd');
  } else if (mode === 'sunset') {
    g.addColorStop(0.0, '#1e1b4b');
    g.addColorStop(0.24, '#6d28d9');
    g.addColorStop(0.42, '#ea580c');
    g.addColorStop(0.52, '#fb923c');
    g.addColorStop(0.58, '#fde047');
    g.addColorStop(1.0, '#7c2d12');
  } else {
    g.addColorStop(0.0, '#020617');
    g.addColorStop(0.35, '#0b132b');
    g.addColorStop(0.52, '#1e293b');
    g.addColorStop(1.0, '#0f172a');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  skyTexCache[mode] = tex;
  return tex;
}

function initSkyAndStars(scene) {
  skyMat = new THREE.MeshBasicMaterial({
    map: getSkyTex('day'),
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(185, 24, 16), skyMat);
  skyDome.userData.ignoreRaycast = true;
  scene.add(skyDome);

  const count = 450;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.08 + Math.random() * 0.92);
    const r = 172;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 1.35,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false
  });
  starField = new THREE.Points(starGeo, starMat);
  starField.userData.ignoreRaycast = true;
  scene.add(starField);
}

function updateStandButton() {
  if (!btnStandEl) return;
  const sd = state.player.sitData;
  if (sd) {
    btnStandEl.textContent = sd.standLabel || (sd.isBed ? '🛏️ קום מהמיטה' : '🧍 קום');
    btnStandEl.classList.remove('hidden');
  } else {
    btnStandEl.classList.add('hidden');
  }
}

export function sitPlayer({ seatPos, yaw, pitch = 0, isBed = false, standLabel = null, sway = null, toast = null }) {
  const p = state.player;
  const standPos = p.sitData ? p.sitData.standPos.clone() : p.pos.clone();
  const baseYaw = typeof yaw === 'number' ? yaw : p.yaw;
  p.sitting = seatPos.clone();
  p.sitData = {
    seatPos: seatPos.clone(),
    standPos,
    baseYaw,
    isBed,
    standLabel,
    sway
  };
  p.vel.set(0, 0, 0);
  p.yaw = baseYaw;
  p.pitch = pitch;
  updateStandButton();
  if (toast) showToast(toast);
}

export function standUpPlayer() {
  const p = state.player;
  if (!p.sitting && !p.sitData) return;
  if (p.sitData?.standPos) {
    p.pos.copy(p.sitData.standPos);
  }
  p.sitting = null;
  p.sitData = null;
  p.vel.set(0, 0, 0);
  p.pitch = Math.max(-0.5, Math.min(0.4, p.pitch * 0.25));
  standTransition = 0.28;
  resolveHorizontal(p);
  updateStandButton();
}

export function teleportPlayer(x, y, z, yaw = 0) {
  state.player.pos.set(x, y, z);
  state.player.vel.set(0, 0, 0);
  state.player.yaw = yaw;
  state.player.pitch = 0;
  state.player.sitting = null;
  state.player.sitData = null;
  standTransition = 0;
  updateStandButton();
}

export function rescuePlayer() {
  teleportPlayer(0, 0.05, 5.2, 0);
  showToast('🛟 הוחזרת בבטחה לסלון');
}

export function setTimeMode(mode) {
  state.timeMode = mode;
  timePhaseElapsed = 0;
  const btn = document.getElementById('btn-time');
  const { sun } = state.lights;

  if (skyMat) {
    skyMat.map = getSkyTex(mode);
    skyMat.needsUpdate = true;
  }

  if (mode === 'day') {
    state.scene.background = new THREE.Color(0xbae6fd);
    state.scene.fog = new THREE.Fog(0xcce9fb, 42, 138);
    sun.position.set(18, 28, 16);
    if (starField) { starField.visible = false; starField.material.opacity = 0; }
    btn.textContent = '☀️ יום';
  } else if (mode === 'sunset') {
    state.scene.background = new THREE.Color(0xe68a65);
    state.scene.fog = new THREE.Fog(0xe08d63, 34, 122);
    sun.position.set(-24, 10, 16);
    if (starField) { starField.visible = true; starField.material.opacity = 0.28; }
    btn.textContent = '🌅 שקיעה';
  } else {
    state.scene.background = new THREE.Color(0x0b132b);
    state.scene.fog = new THREE.Fog(0x131d36, 30, 128);
    sun.position.set(-14, 24, -14);
    if (starField) { starField.visible = true; starField.material.opacity = 0.92; }
    btn.textContent = '🌙 לילה';
  }
}

function updateDynamicLighting(dt) {
  const { sun, hemi, ambient } = state.lights;
  if (!sun || !hemi || !ambient) return;

  const isBase = state.isBasement();
  const isIn = state.isIndoors();
  const preset = isBase
    ? LIGHT_PRESETS.basement
    : isIn
      ? LIGHT_PRESETS.indoor
      : (LIGHT_PRESETS[state.timeMode] || LIGHT_PRESETS.day);

  const pwrMult = (isIn && !state.powerOn) ? 0.35 : 1.0;
  const k = Math.min(1, dt * 4.5);

  sun.intensity += (preset.sunInt * pwrMult - sun.intensity) * k;
  sun.color.lerp(preset.sunCol, k);

  hemi.intensity += (preset.hemiInt * pwrMult - hemi.intensity) * k;
  hemi.color.lerp(preset.hemiCol, k);
  hemi.groundColor.lerp(preset.hemiGnd, k);

  ambient.intensity += (preset.ambInt * pwrMult - ambient.intensity) * k;

  if (state.renderer) {
    state.renderer.toneMappingExposure += (preset.exp - state.renderer.toneMappingExposure) * k;
  }
}

// --- עזרי Raycast לקו ראייה אמיתי והנחה חכמה ---
function isObjectVisible(obj) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function isChildOf(obj, root) {
  if (!root) return false;
  let cur = obj;
  while (cur) {
    if (cur === root) return true;
    cur = cur.parent;
  }
  return false;
}

function getMainMat(mesh) {
  return Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
}

function findDrawerInfo(obj) {
  let cur = obj;
  for (let i = 0; i < 4 && cur; i++) {
    if (cur.userData && cur.userData.drawerRef) {
      return { grp: cur.userData.drawerContainer, ref: cur.userData.drawerRef };
    }
    cur = cur.parent;
  }
  return null;
}

// --- הרמה, הנחה חכמה, שימוש וזריקה ---
const arcDots = [];
let charging = false;
let chargeVal = 0;
let chargeDir = 1;
const placeRaycaster = new THREE.Raycaster();
placeRaycaster.far = 3.4;

function pickUpItem(item) {
  if (state.heldItem) placeHeldItem();
  if (item.parentDrawer) {
    const wp = new THREE.Vector3();
    item.mesh.getWorldPosition(wp);
    state.scene.add(item.mesh);
    item.mesh.position.copy(wp);
    item.parentDrawer = null;
  }
  item.held = true;
  item.dynamic = false;
  item.vel.set(0, 0, 0);
  state.heldItem = item;
  document.getElementById('hold-bar').classList.remove('hidden');
  showToast('✋ ' + item.name);
}

export function consumeHeldItem() {
  const item = state.heldItem;
  if (!item) return;
  item.held = false;
  item.dynamic = false;
  item.mesh.visible = false;
  state.heldItem = null;
  document.getElementById('hold-bar').classList.add('hidden');
}

function getThrowVelocity(power) {
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(state.camera.quaternion).normalize();
  dir.y += 0.24;
  dir.normalize();
  const speed = 5.5 + power * 10.5;
  return dir.multiplyScalar(speed);
}

function releaseThrow() {
  if (!charging) return;
  charging = false;
  document.getElementById('charge-wrap').classList.add('hidden');
  arcDots.forEach(d => d.visible = false);
  if (state.onChargeUpdate) state.onChargeUpdate(false, 0, null);
  const item = state.heldItem;
  if (!item) return;

  const rawPower = chargeVal;
  const power = Math.max(0.32, rawPower);
  const vel = getThrowVelocity(power);
  item.held = false;
  item.dynamic = true;
  item.vel.copy(vel);
  state.heldItem = null;
  document.getElementById('hold-bar').classList.add('hidden');
  if (state.onThrowCallback) state.onThrowCallback(item, rawPower);
}

function snapMeshBottomToY(mesh, targetY) {
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  if (isFinite(box.min.y)) {
    mesh.position.y += (targetY - box.min.y) + 0.004;
  }
}

function placeHeldItem() {
  const item = state.heldItem;
  if (!item) return;

  placeRaycaster.setFromCamera(centerNDC, state.camera);
  const hits = placeRaycaster.intersectObjects(state.scene.children, true);

  let surfaceHit = null;
  for (const h of hits) {
    const obj = h.object;
    if (!obj.isMesh || !isObjectVisible(obj)) continue;
    if (obj.userData.ignoreRaycast) continue;
    if (isChildOf(obj, item.mesh)) continue;
    const mat = getMainMat(obj);
    if (!mat || mat.visible === false) continue;
    if (mat.transparent && mat.opacity < 0.45 && !obj.userData.blocksRaycast) continue;
    surfaceHit = h;
    break;
  }

  item.held = false;
  item.vel.set(0, 0, 0);
  state.heldItem = null;
  document.getElementById('hold-bar').classList.add('hidden');

  if (surfaceHit) {
    const drawerInfo = findDrawerInfo(surfaceHit.object);
    if (drawerInfo && drawerInfo.ref.isOpen()) {
      const { grp, ref } = drawerInfo;
      grp.updateMatrixWorld(true);
      const localPt = grp.worldToLocal(surfaceHit.point.clone());
      const halfW = Math.max(0.05, ref.w / 2 - 0.08);
      const halfD = Math.max(0.05, ref.d / 2 - 0.08);
      localPt.x = Math.max(-halfW, Math.min(halfW, localPt.x));
      localPt.z = Math.max(-halfD, Math.min(halfD, localPt.z));
      localPt.y = ref.floorLocalY + 0.05;

      grp.add(item.mesh);
      item.mesh.position.copy(localPt);
      const worldFloor = grp.localToWorld(new THREE.Vector3(localPt.x, ref.floorLocalY, localPt.z));
      snapMeshBottomToY(item.mesh, worldFloor.y);

      item.parentDrawer = grp;
      item.dynamic = false;
      showToast('🗄️ הנחת במגירה');
      return;
    }

    const worldNormal = surfaceHit.face
      ? surfaceHit.face.normal.clone().transformDirection(surfaceHit.object.matrixWorld)
      : new THREE.Vector3(0, 1, 0);

    if (worldNormal.y > 0.65) {
      state.scene.add(item.mesh);
      item.parentDrawer = null;
      item.mesh.position.copy(surfaceHit.point);
      snapMeshBottomToY(item.mesh, surfaceHit.point.y);
      item.dynamic = false;
      return;
    }
  }

  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(state.camera.quaternion).normalize();
  const pos = state.camera.position.clone().addScaledVector(dir, 1.05);
  pos.y = Math.max(state.player.pos.y + item.radius, pos.y - 0.15);
  state.scene.add(item.mesh);
  item.parentDrawer = null;
  item.mesh.position.copy(pos);
  item.dynamic = true;
  item.vel.set(0, -0.4, 0);
}

// --- שליטה (מגע + מקלדת) ---
let joyX = 0, joyY = 0;
const keys = {};

function triggerPrimaryAction() {
  if (state.currentTarget) {
    state.currentTarget.onInteract();
  } else if (state.heldItem && state.heldItem.onUse) {
    state.heldItem.onUse(state.heldItem);
  }
}

function setupDynamicHUD() {
  boostHudEl = document.createElement('div');
  boostHudEl.id = 'boost-hud';
  boostHudEl.className = 'hidden';
  boostHudEl.style.cssText = [
    'position:fixed',
    'top:max(54px, calc(env(safe-area-inset-top) + 46px))',
    'right:12px',
    'z-index:22',
    'background:linear-gradient(135deg, rgba(245,158,11,0.92), rgba(234,88,12,0.92))',
    'border:1.5px solid rgba(254,240,138,0.85)',
    'border-radius:14px',
    'padding:6px 12px',
    'min-width:128px',
    'box-shadow:0 4px 16px rgba(234,88,12,0.5)',
    'pointer-events:none',
    'backdrop-filter:blur(6px)'
  ].join(';');

  boostTxtEl = document.createElement('div');
  boostTxtEl.style.cssText = 'font-size:13px;font-weight:800;color:#fff;text-align:center;margin-bottom:4px;';
  boostHudEl.appendChild(boostTxtEl);

  const barWrap = document.createElement('div');
  barWrap.style.cssText = 'width:100%;height:5px;background:rgba(0,0,0,0.35);border-radius:999px;overflow:hidden;';
  boostBarEl = document.createElement('div');
  boostBarEl.style.cssText = 'height:100%;width:100%;background:#fef08a;transition:width 0.1s linear;';
  barWrap.appendChild(boostBarEl);
  boostHudEl.appendChild(barWrap);
  document.body.appendChild(boostHudEl);

  freezeFxEl = document.createElement('div');
  freezeFxEl.id = 'freeze-fx';
  freezeFxEl.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:12',
    'pointer-events:none',
    'opacity:0',
    'transition:opacity 0.25s ease',
    'background:radial-gradient(circle, transparent 44%, rgba(125,211,252,0.52) 100%)',
    'box-shadow:inset 0 0 65px rgba(56,189,248,0.7)'
  ].join(';');
  document.body.appendChild(freezeFxEl);

  waterFxEl = document.createElement('div');
  waterFxEl.id = 'water-fx';
  waterFxEl.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:11',
    'pointer-events:none',
    'opacity:0',
    'transition:opacity 0.25s ease',
    'background:linear-gradient(180deg, rgba(14,165,233,0.28), rgba(3,105,161,0.48))',
    'box-shadow:inset 0 0 70px rgba(6,182,212,0.55)'
  ].join(';');
  document.body.appendChild(waterFxEl);

  // כפתור השתקת צלילי אווירה בלבד (ציפורים, צרצרים, אש)
  const btnMute = document.createElement('button');
  btnMute.id = 'btn-ambient-mute';
  btnMute.style.cssText = [
    'position:fixed',
    'top:max(54px, calc(env(safe-area-inset-top) + 46px))',
    'left:12px',
    'z-index:26',
    'background:rgba(15,23,42,0.78)',
    'color:#f8fafc',
    'border:1px solid rgba(255,255,255,0.22)',
    'border-radius:10px',
    'padding:5px 10px',
    'font-size:12px',
    'font-weight:700',
    'cursor:pointer',
    'backdrop-filter:blur(6px)'
  ].join(';');
  const syncMuteBtn = () => {
    btnMute.textContent = state.ambientMuted ? '🔇 רקע' : '🔊 רקע';
    btnMute.style.opacity = state.ambientMuted ? '0.62' : '1';
  };
  syncMuteBtn();
  btnMute.addEventListener('click', (e) => {
    e.stopPropagation();
    state.ambientMuted = !state.ambientMuted;
    localStorage.setItem('hs_ambient_muted', state.ambientMuted ? '1' : '0');
    syncMuteBtn();
    syncAudioVisibility();
    showToast(state.ambientMuted ? '🔇 צלילי רקע הושתקו' : '🔊 צלילי רקע הופעלו');
  });
  document.body.appendChild(btnMute);
}

function setupControls(canvas) {
  setupDynamicHUD();

  btnStandEl = document.createElement('button');
  btnStandEl.id = 'btn-stand';
  btnStandEl.className = 'act-btn hidden';
  btnStandEl.style.background = 'linear-gradient(135deg, #d97706, #ea580c)';
  btnStandEl.style.boxShadow = '0 6px 18px rgba(234, 88, 12, 0.45)';
  btnStandEl.textContent = '🧍 קום';
  btnStandEl.addEventListener('click', (e) => {
    e.stopPropagation();
    standUpPlayer();
  });
  const rightControls = document.getElementById('right-controls');
  rightControls.insertBefore(btnStandEl, rightControls.querySelector('.move-btns'));

  const joyZone = document.getElementById('joy-zone');
  const joyKnob = document.getElementById('joy-knob');
  let joyId = null;

  const updateJoy = (t) => {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = t.clientX - cx;
    let dy = t.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    joyKnob.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
    joyX = dx / maxR;
    joyY = -dy / maxR;
  };

  joyZone.addEventListener('touchstart', (e) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    joyId = t.identifier;
    updateJoy(t);
  }, { passive: false });

  joyZone.addEventListener('touchmove', (e) => {
    e.preventDefault(); e.stopPropagation();
    for (const t of e.changedTouches) if (t.identifier === joyId) updateJoy(t);
  }, { passive: false });

  const endJoy = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null; joyX = 0; joyY = 0;
        joyKnob.style.transform = 'translate(0,0)';
      }
    }
  };
  joyZone.addEventListener('touchend', endJoy);
  joyZone.addEventListener('touchcancel', endJoy);

  let lookId = null, lastX = 0, lastY = 0, startX = 0, startY = 0, startT = 0;
  canvas.addEventListener('touchstart', (e) => {
    if (state.inComputer) return;
    const t = e.changedTouches[0];
    lookId = t.identifier;
    lastX = startX = t.clientX;
    lastY = startY = t.clientY;
    startT = performance.now();
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (state.inComputer) return;
    for (const t of e.changedTouches) {
      if (t.identifier === lookId) {
        const dx = t.clientX - lastX;
        const dy = t.clientY - lastY;
        lastX = t.clientX; lastY = t.clientY;
        const sens = state.inTelescope ? 0.0018 : 0.0052;
        state.player.yaw -= dx * sens;
        state.player.pitch = Math.max(-1.42, Math.min(1.42, state.player.pitch - dy * sens));
      }
    }
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookId) {
        const moved = Math.hypot(t.clientX - startX, t.clientY - startY);
        const dt = performance.now() - startT;
        lookId = null;
        if (moved < 12 && dt < 280 && !state.inTelescope && !state.inComputer) {
          if (state.currentTarget) state.currentTarget.onInteract();
        }
      }
    }
  });

  document.getElementById('btn-action').addEventListener('click', (e) => {
    e.stopPropagation();
    triggerPrimaryAction();
  });

  const btnThrow = document.getElementById('btn-throw');
  btnThrow.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!state.heldItem) return;
    charging = true; chargeVal = 0; chargeDir = 1;
    document.getElementById('charge-wrap').classList.remove('hidden');
    if (state.onChargeUpdate) state.onChargeUpdate(true, 0, state.heldItem);
  });
  window.addEventListener('pointerup', releaseThrow);
  window.addEventListener('pointercancel', releaseThrow);

  document.getElementById('btn-place').addEventListener('click', (e) => {
    e.stopPropagation();
    placeHeldItem();
  });

  const doJump = () => {
    if (state.player.sitting || state.player.sitData) { standUpPlayer(); return; }
    if (state.player.inPool) {
      state.player.vel.y = 6.8;
      state.player.onGround = false;
      return;
    }
    if (state.player.onGround) {
      state.player.vel.y = state.player.speedBoost > 0 ? 7.8 : 6.1;
      state.player.onGround = false;
    }
  };

  document.getElementById('btn-jump').addEventListener('click', (e) => {
    e.stopPropagation();
    doJump();
  });

  const btnCrouch = document.getElementById('btn-crouch');
  btnCrouch.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.player.sitting || state.player.sitData) { standUpPlayer(); return; }
    state.player.crouch = !state.player.crouch;
    btnCrouch.classList.toggle('on', state.player.crouch);
  });

  document.getElementById('btn-time').addEventListener('click', () => {
    const next = TIME_ORDER[(TIME_ORDER.indexOf(state.timeMode) + 1) % TIME_ORDER.length];
    setTimeMode(next);
  });
  document.getElementById('btn-rescue').addEventListener('click', rescuePlayer);
  document.getElementById('btn-reset').addEventListener('click', () => location.reload());

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyE' && !state.inComputer) triggerPrimaryAction();
    if (e.code === 'Space' && !state.inComputer) doJump();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
}

export function initEngine(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 220);

  const ambient = new THREE.AmbientLight(0xffffff, 0.68);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight(0xf0f8ff, 0x9c8f7e, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff9ed, 2.15);
  sun.position.set(18, 28, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 75;
  const d = 22;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  initSkyAndStars(scene);

  state.scene = scene;
  state.camera = camera;
  state.renderer = renderer;
  state.lights.sun = sun;
  state.lights.hemi = hemi;
  state.lights.ambient = ambient;

  const dotGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (let i = 0; i < 16; i++) {
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.visible = false;
    dot.userData.ignoreRaycast = true;
    scene.add(dot);
    arcDots.push(dot);
  }

  setTimeMode('day');
  setupControls(canvas);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// --- לולאת פיזיקה ורינדור ---
const interactRaycaster = new THREE.Raycaster();
interactRaycaster.far = 6.6;
const occlusionRaycaster = new THREE.Raycaster();
const centerNDC = new THREE.Vector2(0, 0);

function getFloorHeight(x, z, curY) {
  let floorY = -100;
  const inHouseFootprint = x > -7.1 && x < 7.1 && z > -6.1 && z < 6.1;
  const inDiscoUnderground = x >= 6.8 && x <= 11.4 && z >= -2.8 && z <= 2.8 && curY < -1.0;

  const pool = state.refs?.pool;
  const inPoolArea = pool && x > pool.minX && x < pool.maxX && z > pool.minZ && z < pool.maxZ;

  if (inPoolArea) {
    floorY = pool.floorY ?? -1.22;
  } else if (!inHouseFootprint && !inDiscoUnderground) {
    floorY = 0;
  }

  for (const r of state.ramps) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      const t = r.axis === 'z'
        ? (r.dir > 0 ? (z - r.minZ) / (r.maxZ - r.minZ) : (r.maxZ - z) / (r.maxZ - r.minZ))
        : (r.dir > 0 ? (x - r.minX) / (r.maxX - r.minX) : (r.maxX - x) / (r.maxX - r.minX));
      const ry = r.yStart + (r.yEnd - r.yStart) * Math.max(0, Math.min(1, t));
      if (ry <= curY + 0.72 && ry > floorY) floorY = ry;
    }
  }

  const rad = state.player.radius * 0.8;
  for (const c of state.colliders) {
    if (!c.active) continue;
    if (x + rad > c.minX && x - rad < c.maxX && z + rad > c.minZ && z - rad < c.maxZ) {
      if (c.maxY <= curY + 0.55 && c.maxY > floorY) floorY = c.maxY;
    }
  }
  return floorY < -50 ? 0 : floorY;
}

function resolveHorizontal(p) {
  const r = p.radius;
  const footY = p.pos.y + 0.35;
  const headY = p.pos.y + (p.crouch ? 1.15 : 1.72);
  for (const c of state.colliders) {
    if (!c.active) continue;
    if (headY <= c.minY || footY >= c.maxY) continue;
    const cx = Math.max(c.minX, Math.min(p.pos.x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(p.pos.z, c.maxZ));
    const dx = p.pos.x - cx;
    const dz = p.pos.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < r * r) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const push = r - dist;
      p.pos.x += (dx / dist) * push;
      p.pos.z += (dz / dist) * push;
    }
  }
  p.pos.x = Math.max(-YARD_LIMIT, Math.min(YARD_LIMIT, p.pos.x));
  p.pos.z = Math.max(-YARD_LIMIT, Math.min(YARD_LIMIT, p.pos.z));
}

function updatePlayer(dt, elapsed) {
  const p = state.player;
  if (p.speedBoost > 0) p.speedBoost = Math.max(0, p.speedBoost - dt);
  if (p.brainFreeze > 0) p.brainFreeze = Math.max(0, p.brainFreeze - dt);

  if (boostHudEl) {
    if (p.speedBoost > 0) {
      boostHudEl.classList.remove('hidden');
      boostTxtEl.textContent = `⚡ קפאין · ${Math.ceil(p.speedBoost)}s`;
      boostBarEl.style.width = `${Math.min(100, (p.speedBoost / 30) * 100)}%`;
    } else {
      boostHudEl.classList.add('hidden');
    }
  }
  if (freezeFxEl) {
    freezeFxEl.style.opacity = p.brainFreeze > 0 ? Math.min(1, p.brainFreeze / 1.5).toFixed(2) : '0';
  }

  if (state.inTelescope || state.inComputer) return;

  const targetFov = p.speedBoost > 0 ? 77 : (p.brainFreeze > 0 ? 63 : 68);
  if (Math.abs(state.camera.fov - targetFov) > 0.05) {
    state.camera.fov += (targetFov - state.camera.fov) * Math.min(1, dt * 6);
    state.camera.updateProjectionMatrix();
  }

  if (p.sitting && !p.sitData) {
    p.sitData = {
      seatPos: p.sitting.clone(),
      standPos: p.pos.clone(),
      baseYaw: p.yaw,
      isBed: false,
      standLabel: null,
      sway: null
    };
    updateStandButton();
  }

  const shiver = p.brainFreeze > 0 ? Math.sin(elapsed * 42) * 0.012 : 0;

  if (p.sitData) {
    if (waterFxEl) waterFxEl.style.opacity = '0';
    p.inPool = false;
    const targetPos = p.sitData.seatPos.clone();
    let targetRoll = shiver;

    if (p.sitData.sway) {
      const sw = p.sitData.sway;
      const angle = Math.sin(elapsed * sw.freq) * sw.amp;
      const lateral = Math.sin(angle) * sw.radius;
      targetPos.x += Math.cos(sw.rotY || 0) * lateral;
      targetPos.z -= Math.sin(sw.rotY || 0) * lateral;
      targetPos.y += (1 - Math.cos(angle)) * sw.radius * 0.6;
      targetRoll += angle * 1.15;
    } else if (p.sitData.isBed) {
      targetPos.y += Math.sin(elapsed * 1.4) * 0.012;
      targetRoll += 0.06;
    }

    if (p.sitData.isBed) {
      p.pitch = Math.max(-0.22, Math.min(1.42, p.pitch));
      const dYaw = p.yaw - p.sitData.baseYaw;
      const clampedDYaw = Math.max(-1.32, Math.min(1.32, dYaw));
      p.yaw = p.sitData.baseYaw + clampedDYaw;
    }

    state.camera.position.lerp(targetPos, Math.min(1, dt * 8));
    state.camera.rotation.order = 'YXZ';
    state.camera.rotation.y = p.yaw;
    state.camera.rotation.x = p.pitch;
    state.camera.rotation.z += (targetRoll - state.camera.rotation.z) * Math.min(1, dt * 8);
    return;
  }

  const pool = state.refs?.pool;
  const wasInPool = p.inPool;
  const waterY = pool?.waterY ?? 0.05;
  p.inPool = !!(pool && p.pos.x > pool.minX && p.pos.x < pool.maxX && p.pos.z > pool.minZ && p.pos.z < pool.maxZ && p.pos.y < waterY - 0.05);

  if (p.inPool && !wasInPool) {
    p.vel.y *= 0.35;
    showToast('🏊 קפצת למים! לחץ ⬇️ לצלילה או ⬆️ לצאת');
  }

  let moveX = joyX;
  let moveY = joyY;
  if (keys['KeyW'] || keys['ArrowUp']) moveY += 1;
  if (keys['KeyS'] || keys['ArrowDown']) moveY -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;

  const freezeMult = p.brainFreeze > 0 ? 0.58 : 1;
  const baseSpeed = p.inPool ? 2.85 : (p.crouch ? 2.4 : 4.6);
  const speed = baseSpeed * (p.speedBoost > 0 ? 1.85 : 1) * freezeMult;
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
  const vx = (-sin * moveY + cos * moveX) * speed;
  const vz = (-cos * moveY - sin * moveX) * speed;

  p.pos.x += vx * dt;
  p.pos.z += vz * dt;
  resolveHorizontal(p);

  if (p.inPool) {
    const targetFloatY = p.crouch ? -1.16 : -0.92;
    const diff = targetFloatY - p.pos.y;
    p.vel.y += diff * 14.0 * dt;
    p.vel.y *= Math.pow(0.08, dt);
    p.pos.y += p.vel.y * dt;
  } else {
    p.vel.y += GRAVITY * dt;
    p.pos.y += p.vel.y * dt;
  }

  const floorY = getFloorHeight(p.pos.x, p.pos.z, p.pos.y);
  if (p.pos.y <= floorY) {
    p.pos.y = floorY;
    p.vel.y = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }

  const eye = p.crouch ? p.eyeCrouch : p.eyeStand;
  const swimBob = p.inPool ? Math.sin(elapsed * 2.6) * 0.045 : 0;
  const eyeWorldY = p.pos.y + eye + swimBob;

  if (waterFxEl) {
    if (p.inPool && eyeWorldY < waterY + 0.06) waterFxEl.style.opacity = '0.92';
    else if (p.inPool) waterFxEl.style.opacity = '0.22';
    else waterFxEl.style.opacity = '0';
  }

  if (standTransition > 0) {
    standTransition = Math.max(0, standTransition - dt);
    state.camera.position.lerp(new THREE.Vector3(p.pos.x, eyeWorldY, p.pos.z), Math.min(1, dt * 14));
  } else {
    state.camera.position.set(p.pos.x, eyeWorldY, p.pos.z);
  }
  state.camera.rotation.order = 'YXZ';
  state.camera.rotation.y = p.yaw;
  state.camera.rotation.x = p.pitch;
  const swimRoll = p.inPool ? Math.sin(elapsed * 1.9) * 0.025 : 0;
  state.camera.rotation.z += ((shiver + swimRoll) - state.camera.rotation.z) * Math.min(1, dt * 12);

  const badge = document.getElementById('loc-badge');
  const y = p.pos.y;
  const outside = Math.abs(p.pos.x) > 7.1 || Math.abs(p.pos.z) > 6.1;
  if (p.inPool) badge.textContent = '🏊 בריכת השחייה';
  else if (y < -1.5) badge.textContent = p.pos.x > 6.9 ? '🪩 מועדון סודי (B)' : '🕳️ מרתף (B)';
  else if (outside && y < 1.5) badge.textContent = '🌳 חצר ומגרש';
  else if (y < 2.5) badge.textContent = '🛋️ קומה 1 · סלון ומטבח';
  else if (y < 6.0) badge.textContent = '🛏️ קומה 2 · שינה ומשרד';
  else if (y < 9.5) badge.textContent = '🔭 קומה 3 · מרפסת תצפית';
  else badge.textContent = '♨️ גג · ג׳קוזי';
}

function updatePickables(dt) {
  if (state.heldItem) {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(state.camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(state.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(state.camera.quaternion);
    state.heldItem.mesh.position.copy(state.camera.position)
      .addScaledVector(dir, 0.72)
      .addScaledVector(right, 0.24)
      .addScaledVector(up, -0.2);

    if (charging) {
      const spd = state.heldItem.isBasketball ? 1.22 : 1.15;
      chargeVal += chargeDir * dt * spd;
      if (chargeVal >= 1) { chargeVal = 1; chargeDir = -1; }
      else if (chargeVal <= 0) { chargeVal = 0; chargeDir = 1; }

      document.getElementById('charge-fill').style.width = (chargeVal * 100) + '%';
      if (state.onChargeUpdate) state.onChargeUpdate(true, chargeVal, state.heldItem);
      const v0 = getThrowVelocity(Math.max(0.32, chargeVal));
      const p0 = state.heldItem.mesh.position;
      for (let i = 0; i < arcDots.length; i++) {
        const t = (i + 1) * 0.08;
        arcDots[i].position.set(
          p0.x + v0.x * t,
          p0.y + v0.y * t + 0.5 * GRAVITY * t * t,
          p0.z + v0.z * t
        );
        arcDots[i].visible = !state.heldItem.isBasketball;
      }
    }
  }

  const sub = 4;
  const sdt = dt / sub;
  for (const item of state.pickables) {
    if (!item.dynamic || item.held) continue;
    for (let s = 0; s < sub; s++) {
      item.vel.y += GRAVITY * sdt;
      item.mesh.position.addScaledVector(item.vel, sdt);
      const p = item.mesh.position;
      const r = item.radius;

      if (Math.abs(p.x) > 7.1 || Math.abs(p.z) > 6.1) {
        if (p.y < r) {
          p.y = r;
          item.vel.y = Math.abs(item.vel.y) > 0.7 ? -item.vel.y * (item.isBasketball ? 0.74 : 0.35) : 0;
          item.vel.x *= 0.94; item.vel.z *= 0.94;
        }
      }

      for (const c of state.colliders) {
        if (!c.active) continue;
        if (p.x + r > c.minX && p.x - r < c.maxX &&
            p.y + r > c.minY && p.y - r < c.maxY &&
            p.z + r > c.minZ && p.z - r < c.maxZ) {
          const ox = Math.min(p.x + r - c.minX, c.maxX - (p.x - r));
          const oy = Math.min(p.y + r - c.minY, c.maxY - (p.y - r));
          const oz = Math.min(p.z + r - c.minZ, c.maxZ - (p.z - r));
          const bounce = item.isBasketball ? 0.72 : 0.3;
          if (oy <= ox && oy <= oz) {
            if (p.y > (c.minY + c.maxY) / 2) { p.y = c.maxY + r; item.vel.y = Math.abs(item.vel.y) > 0.6 ? Math.abs(item.vel.y) * bounce : 0; }
            else { p.y = c.minY - r; item.vel.y = -Math.abs(item.vel.y) * bounce; }
            item.vel.x *= 0.94; item.vel.z *= 0.94;
          } else if (ox <= oz) {
            p.x += p.x > (c.minX + c.maxX) / 2 ? ox : -ox;
            item.vel.x = -item.vel.x * bounce;
          } else {
            p.z += p.z > (c.minZ + c.maxZ) / 2 ? oz : -oz;
            item.vel.z = -item.vel.z * bounce;
          }
        }
      }

      if (p.x > YARD_LIMIT - r) { p.x = YARD_LIMIT - r; item.vel.x *= -0.7; }
      if (p.x < -YARD_LIMIT + r) { p.x = -YARD_LIMIT + r; item.vel.x *= -0.7; }
      if (p.z > YARD_LIMIT - r) { p.z = YARD_LIMIT - r; item.vel.z *= -0.7; }
      if (p.z < -YARD_LIMIT + r) { p.z = -YARD_LIMIT + r; item.vel.z *= -0.7; }
    }
  }
}

let reticleAccum = 0;
function updateReticle(dt) {
  const ret = document.getElementById('reticle');
  const lbl = document.getElementById('reticle-label');
  const btn = document.getElementById('btn-action');

  if (state.inTelescope || state.inComputer) {
    state.currentTarget = null;
    ret.classList.remove('active'); lbl.classList.add('hidden'); btn.classList.add('hidden');
    return;
  }

  reticleAccum += dt;
  if (reticleAccum < 0.05) return;
  reticleAccum = 0;

  interactRaycaster.setFromCamera(centerNDC, state.camera);
  const iHits = interactRaycaster.intersectObjects(state.interactMeshes, false);

  let candidate = null;
  for (const h of iHits) {
    const obj = h.object;
    if (!isObjectVisible(obj) || obj.userData.ignoreRaycast) continue;
    if (state.heldItem && isChildOf(obj, state.heldItem.mesh)) continue;
    const item = obj.userData.interactable;
    if (item && h.distance <= (item.maxDist || 5.0)) {
      candidate = { item, distance: h.distance };
      break;
    }
  }

  let found = null;
  if (candidate) {
    occlusionRaycaster.far = candidate.distance + 0.04;
    occlusionRaycaster.setFromCamera(centerNDC, state.camera);
    const hits = occlusionRaycaster.intersectObjects(state.scene.children, true);

    for (const h of hits) {
      const obj = h.object;
      if (!obj.isMesh || !isObjectVisible(obj)) continue;
      if (obj.userData.ignoreRaycast) continue;
      if (state.heldItem && isChildOf(obj, state.heldItem.mesh)) continue;

      const item = obj.userData.interactable;
      if (item) {
        if (h.distance <= (item.maxDist || 5.0)) found = item;
        break;
      }

      const mat = getMainMat(obj);
      if (!mat || mat.visible === false) continue;
      if (mat.transparent && mat.opacity < 0.45 && !obj.userData.blocksRaycast) continue;
      break;
    }
  }

  state.currentTarget = found;
  if (found) {
    const text = typeof found.label === 'function' ? found.label() : found.label;
    ret.classList.add('active');
    lbl.textContent = text;
    lbl.classList.remove('hidden');
    btn.textContent = text;
    btn.classList.remove('hidden');
  } else if (state.heldItem && state.heldItem.onUse) {
    const useTxt = typeof state.heldItem.useLabel === 'function'
      ? state.heldItem.useLabel()
      : (state.heldItem.useLabel || ('✨ השתמש ב-' + state.heldItem.name));
    ret.classList.remove('active');
    lbl.classList.add('hidden');
    btn.textContent = useTxt;
    btn.classList.remove('hidden');
  } else {
    ret.classList.remove('active');
    lbl.classList.add('hidden');
    btn.classList.add('hidden');
  }
}

export function startLoop() {
  Object.values(state.lights.rooms).forEach((r) => {
    if (r.on && state.powerOn) r.light.intensity = r.baseIntensity;
  });

  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, state.clock.getDelta());
    const elapsed = state.clock.elapsedTime;

    if (state.autoTimeCycle) {
      timePhaseElapsed += dt;
      const limit = TIME_DURATIONS[state.timeMode] || 90;
      if (timePhaseElapsed >= limit) {
        const next = TIME_ORDER[(TIME_ORDER.indexOf(state.timeMode) + 1) % TIME_ORDER.length];
        setTimeMode(next);
      }
    }

    if (starField && starField.visible) starField.rotation.y += dt * 0.008;
    updatePlayer(dt, elapsed);
    updateDynamicLighting(dt);
    updatePickables(dt);
    updateReticle(dt);
    for (const fn of state.updaters) fn(dt, elapsed);
    state.renderer.render(state.scene, state.camera);
  }
  loop();
}
