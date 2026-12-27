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
    sitting: null,
    speedBoost: 0
  },
  colliders: [],
  ramps: [],
  interactables: [],
  interactMeshes: [],
  pickables: [],
  updaters: [],
  lights: { sun: null, hemi: null, ambient: null, rooms: {} },
  timeMode: 'day',
  powerOn: true,
  inTelescope: false,
  inComputer: false,
  heldItem: null,
  currentTarget: null,
  onThrowCallback: null
};

const texCache = {};
export function createTex(type, repeatX = 1, repeatY = 1) {
  const key = type + '_' + repeatX + '_' + repeatY;
  if (texCache[key]) return texCache[key];
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');

  if (type === 'wood') {
    // פרקט אלון בהיר וחמים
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
    // עץ אגוז עשיר (לא שחור)
    ctx.fillStyle = '#855c3c'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = 'rgba(55,32,16,0.16)'; ctx.fillRect(0, y, 256, 2);
    }
  } else if (type === 'tile') {
    // אריחי פורצלן בהירים עם רובה עדינה
    ctx.fillStyle = '#eef2f6'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
  } else if (type === 'brick') {
    // קיר לבנים אדומות-חמות עם טיט בהיר
    ctx.fillStyle = '#d6cfc7'; ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        ctx.fillStyle = (r + c) % 3 === 0 ? '#b85c42' : '#ca6c50';
        ctx.fillRect(c * 64 + off + 3, r * 32 + 3, 58, 26);
      }
    }
  } else if (type === 'plaster') {
    // טיח פנים לבן-שמנת בהיר
    ctx.fillStyle = '#f3eee6'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.018)' : 'rgba(255,255,255,0.035)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
    }
  } else if (type === 'concrete') {
    // בטון אדריכלי בהיר
    ctx.fillStyle = '#a3abb5'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 5, 5);
    }
  } else if (type === 'grass') {
    // דשא חי ומואר
    ctx.fillStyle = '#5a9946'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = i % 2 ? '#4d873b' : '#6cb055';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 7);
    }
  } else if (type === 'marble') {
    // שיש קררה לבן
    ctx.fillStyle = '#f4f4f6'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(130,140,155,0.28)'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath(); ctx.moveTo(Math.random() * 256, 0);
      ctx.bezierCurveTo(Math.random() * 256, 85, Math.random() * 256, 170, Math.random() * 256, 256);
      ctx.stroke();
    }
  } else if (type === 'court') {
    // משטח מגרש כדורסל כחול-ספורטיבי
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
      child.userData.interactable = item;
      state.interactMeshes.push(child);
    }
  });
  return item;
}

export function registerPickable(mesh, name, opts = {}) {
  const item = {
    mesh, name,
    vel: new THREE.Vector3(),
    held: false,
    dynamic: false,
    radius: opts.radius || 0.14,
    isBasketball: !!opts.isBasketball,
    homePos: mesh.position.clone(),
    parentDrawer: opts.parentDrawer || null,
    localOffset: opts.localOffset ? opts.localOffset.clone() : null
  };
  state.pickables.push(item);
  registerInteractable(mesh, () => '✋ הרם ' + name, () => pickUpItem(item), 4.2);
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
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}

export function teleportPlayer(x, y, z, yaw = 0) {
  state.player.pos.set(x, y, z);
  state.player.vel.set(0, 0, 0);
  state.player.yaw = yaw;
  state.player.pitch = 0;
  state.player.sitting = null;
}

export function rescuePlayer() {
  teleportPlayer(0, 0.05, 5.2, 0);
  showToast('🛟 הוחזרת בבטחה לסלון');
}

export function setTimeMode(mode) {
  state.timeMode = mode;
  const btn = document.getElementById('btn-time');
  const { sun, hemi, ambient } = state.lights;
  if (mode === 'day') {
    state.scene.background = new THREE.Color(0x93d0f5);
    state.scene.fog = new THREE.Fog(0x93d0f5, 32, 105);
    sun.intensity = 2.15; sun.color.setHex(0xfff9ed); sun.position.set(18, 28, 16);
    hemi.intensity = 1.15;
    ambient.intensity = 0.72;
    btn.textContent = '☀️ יום';
  } else if (mode === 'sunset') {
    state.scene.background = new THREE.Color(0xe68a65);
    state.scene.fog = new THREE.Fog(0xd47d5d, 28, 95);
    sun.intensity = 1.45; sun.color.setHex(0xffa764); sun.position.set(-22, 11, 16);
    hemi.intensity = 0.75;
    ambient.intensity = 0.48;
    btn.textContent = '🌅 שקיעה';
  } else {
    state.scene.background = new THREE.Color(0x0f172a);
    state.scene.fog = new THREE.Fog(0x0f172a, 24, 100);
    sun.intensity = 0.38; sun.color.setHex(0x93c5fd); sun.position.set(-14, 24, -14);
    hemi.intensity = 0.42;
    ambient.intensity = 0.28;
    btn.textContent = '🌙 לילה';
  }
}

// --- הרמה, הנחה וזריקה ---
const arcDots = [];
let charging = false;
let chargeVal = 0;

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
  showToast('✋ החזקת: ' + item.name);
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
