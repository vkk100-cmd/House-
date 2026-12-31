import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer, consumeHeldItem
} from '../engine.js';
import {
  makeBox, makeWorldBox, makeRoundedBox, makeLathe, makeTube
} from './base.js';
import { playSimpleTone } from './basement_games.js';

function addLocalBox(parent, w, h, d, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const pickQuip = (arr, ref) => {
  const msg = arr[ref.i % arr.length];
  ref.i++;
  return msg;
};

function getInteractObj(mesh) {
  let found = null;
  mesh.traverse((c) => {
    if (!found && c.isMesh && c.userData.interactable) found = c.userData.interactable;
  });
  return found;
}

// ==========================================
// צבעי עשייה + יצרני בשרים, לחמניות, תוספות וכוסות
// ==========================================
const COL_PATTY_RAW = new THREE.Color(0xc44d4b);
const COL_PATTY_MED = new THREE.Color(0x6b3419);
const COL_PATTY_WELL = new THREE.Color(0x3a1c0c);
const COL_BURNT = new THREE.Color(0x161414);

const COL_SAUS_RAW = new THREE.Color(0xd96b59);
const COL_SAUS_MED = new THREE.Color(0x9e3f24);
const COL_SAUS_WELL = new THREE.Color(0x521d0e);

function colorForProgress(type, prog, targetCol) {
  const raw = type === 'burger' ? COL_PATTY_RAW : COL_SAUS_RAW;
  const med = type === 'burger' ? COL_PATTY_MED : COL_SAUS_MED;
  const well = type === 'burger' ? COL_PATTY_WELL : COL_SAUS_WELL;
  if (prog < 0.55) {
    targetCol.lerpColors(raw, med, Math.min(1, prog / 0.55));
  } else if (prog < 1.05) {
    targetCol.lerpColors(med, well, Math.min(1, (prog - 0.55) / 0.50));
  } else {
    targetCol.lerpColors(well, COL_BURNT, Math.min(1, (prog - 1.05) / 0.25));
  }
}

function getSideLabel(prog) {
  if (prog < 0.42) return 'נא';
  if (prog < 0.85) return 'מדיום';
  if (prog < 1.15) return 'וול-דאן';
  return 'פחם';
}

function computeDoneness(s1, s2) {
  if (s1 >= 1.15 || s2 >= 1.15) return 'burnt';
  if (s1 < 0.42 || s2 < 0.42) return 'raw';
  return (s1 + s2) / 2 >= 0.82 ? 'welldone' : 'medium';
}

const DONENESS_HE = {
  raw: 'נא',
  medium: 'מדיום',
  welldone: 'וול-דאן',
  burnt: 'שרוף'
};

const TOPPING_NAMES = {
  cheese: 'גבינה',
  veg: 'חסה ועגבנייה',
  pickles: 'חמוצים',
  ketchup: 'קטשופ',
  mustard: 'חרדל'
};

const TOPPING_EMOJI = {
  cheese: '🧀',
  veg: '🥬',
  pickles: '🥒',
  ketchup: '🍅',
  mustard: '🟡'
};

function makePattyMesh() {
  const g = new THREE.Group();
  const mat1 = new THREE.MeshStandardMaterial({ color: COL_PATTY_RAW.clone(), roughness: 0.78 });
  const mat2 = new THREE.MeshStandardMaterial({ color: COL_PATTY_RAW.clone(), roughness: 0.78 });
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.074, 0.014, 14), mat1);
  bot.position.y = -0.007; bot.castShadow = true; g.add(bot);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.073, 0.014, 14), mat2);
  top.position.y = 0.007; top.castShadow = true; g.add(top);
  return { mesh: g, mat1, mat2 };
}

function makeSausageMesh() {
  const g = new THREE.Group();
  const mat1 = new THREE.MeshStandardMaterial({ color: COL_SAUS_RAW.clone(), roughness: 0.55 });
  const mat2 = new THREE.MeshStandardMaterial({ color: COL_SAUS_RAW.clone(), roughness: 0.55 });
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10, 1, false, Math.PI, Math.PI), mat1);
  bot.rotation.z = Math.PI / 2; bot.castShadow = true; g.add(bot);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10, 1, false, 0, Math.PI), mat2);
  top.rotation.z = Math.PI / 2; top.castShadow = true; g.add(top);
  for (const sx of [-0.08, 0.08]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), mat1);
    cap.position.x = sx; g.add(cap);
  }
  return { mesh: g, mat1, mat2 };
}

function makeBurgerBunMesh() {
  const g = new THREE.Group();
  const bunMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.72 });
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.024, 14), bunMat);
  bot.position.y = 0.012; g.add(bot);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bunMat);
  top.scale.y = 0.62; top.position.y = 0.024; top.castShadow = true; g.add(top);
  return g;
}

function makeHotdogBunMesh() {
  const g = new THREE.Group();
  const bunMat = new THREE.MeshStandardMaterial({ color: 0xdda158, roughness: 0.72 });
  const body = makeRoundedBox(0.18, 0.048, 0.068, 0.02, bunMat, 0, 0.024, 0, { parent: g });
  body.castShadow = true;
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.016, 0.022), new THREE.MeshStandardMaterial({ color: 0xf3dfc1, roughness: 0.85 }));
  slit.position.y = 0.044; g.add(slit);
  return g;
}

function makeAssembledDish(type, doneness) {
  const g = new THREE.Group();
  const bunMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.7 });
  const meatCol = new THREE.Color();
  const prog = doneness === 'raw' ? 0.15 : doneness === 'medium' ? 0.58 : doneness === 'welldone' ? 0.96 : 1.3;
  colorForProgress(type, prog, meatCol);
  const meatMat = new THREE.MeshStandardMaterial({ color: meatCol, roughness: doneness === 'burnt' ? 0.98 : 0.75 });

  let topCap = null;
  if (type === 'burger') {
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.022, 14), bunMat);
    bot.position.y = 0.011; g.add(bot);
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.026, 14), meatMat);
    patty.position.y = 0.036; patty.castShadow = true; g.add(patty);
    topCap = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bunMat);
    topCap.scale.y = 0.62; topCap.position.y = 0.052; topCap.castShadow = true; g.add(topCap);
  } else {
    makeRoundedBox(0.18, 0.046, 0.072, 0.02, bunMat, 0, 0.023, 0, { parent: g });
    const saus = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.185, 10), meatMat);
    saus.rotation.z = Math.PI / 2;
    saus.position.y = 0.048; saus.castShadow = true; g.add(saus);
  }

  const addVisualTopping = (key) => {
    const wrap = new THREE.Group();
    if (type === 'burger') {
      if (key === 'cheese') {
        const ch = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.007, 0.118), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
        ch.position.y = 0.051; ch.rotation.y = 0.35; wrap.add(ch);
        if (topCap) topCap.position.y = Math.max(topCap.position.y, 0.060);
      } else if (key === 'veg') {
        const letM = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.082, 0.008, 12), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }));
        letM.position.y = 0.024; wrap.add(letM);
        const tom = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.010, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
        tom.position.y = 0.059; wrap.add(tom);
        if (topCap) topCap.position.y = Math.max(topCap.position.y, 0.068);
      } else if (key === 'pickles') {
        const pMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.55 });
        for (const [px, pz] of [[-0.032, 0.022], [0.032, -0.018], [0.005, 0.032]]) {
          const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.007, 10), pMat);
          pk.position.set(px, 0.055, pz); wrap.add(pk);
        }
        if (topCap) topCap.position.y = Math.max(topCap.position.y, 0.065);
      } else if (key === 'ketchup' || key === 'mustard') {
        const sMat = new THREE.MeshStandardMaterial({ color: key === 'ketchup' ? 0xdc2626 : 0xeab308, roughness: 0.35 });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 6, 14), sMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.052; wrap.add(ring);
      }
    } else {
      if (key === 'cheese') {
        const ch = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.007, 0.048), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
        ch.position.y = 0.069; wrap.add(ch);
      } else if (key === 'veg') {
        const letM = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.062), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }));
        letM.position.y = 0.044; wrap.add(letM);
      } else if (key === 'pickles') {
        const pMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.55 });
        for (const px of [-0.05, 0, 0.05]) {
          const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.007, 10), pMat);
          pk.position.set(px, 0.071, 0.01); wrap.add(pk);
        }
      } else if (key === 'ketchup' || key === 'mustard') {
        const sMat = new THREE.MeshStandardMaterial({ color: key === 'ketchup' ? 0xdc2626 : 0xeab308, roughness: 0.35 });
        const zOff = key === 'ketchup' ? -0.008 : 0.008;
        makeTube([
          [-0.07, 0.072, zOff - 0.01], [-0.035, 0.074, zOff + 0.012],
          [0, 0.072, zOff - 0.01], [0.035, 0.074, zOff + 0.012], [0.07, 0.072, zOff - 0.01]
        ], 0.005, sMat, { parent: wrap, tubularSegments: 10, radialSegments: 5, shadow: false });
      }
    }
    g.add(wrap);
    return wrap;
  };

  return { mesh: g, addVisualTopping };
}

function makeLemonadeCup(glassMat) {
  const g = new THREE.Group();
  makeLathe([
    [0, 0], [0.030, 0], [0.038, 0.115], [0.035, 0.115], [0.027, 0.01], [0, 0.008]
  ], glassMat, 0, 0, 0, { parent: g, segments: 14 });

  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.026, 0.088, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, transparent: true, opacity: 0.82, roughness: 0.2 })
  );
  liquid.position.y = 0.054;
  liquid.visible = false;
  g.add(liquid);

  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0035, 0.0035, 0.145, 6),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4 })
  );
  straw.position.set(0.012, 0.085, 0);
  straw.rotation.z = -0.18;
  straw.visible = false;
  g.add(straw);

  return { mesh: g, liquid, straw };
}

function buildCounterCabinet(cx, yBot, cz, w, h, d, cabMat, doorMat, handleMat, label) {
  const grp = new THREE.Group();
  grp.position.set(cx, yBot, cz);
  state.scene.add(grp);

  const t = 0.03;
  addLocalBox(grp, w, h, t, cabMat, 0, h / 2, -d / 2 + t / 2, true);
  addLocalBox(grp, w, t, d, cabMat, 0, t / 2, 0, true);
  addLocalBox(grp, t, h, d, cabMat, -w / 2 + t / 2, h / 2, 0, true);
  addLocalBox(grp, t, h, d, cabMat, w / 2 - t / 2, h / 2, 0, true);
  addLocalBox(grp, w - t * 2, 0.025, d - 0.06, cabMat, 0, h * 0.48, -0.02, false);

  const dw = (w - 0.04) / 2;
  const doors = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * (w / 2 - 0.015), h / 2, d / 2);
    grp.add(pivot);

    const panel = makeRoundedBox(dw - 0.015, h - 0.04, 0.028, 0.01, doorMat, -side * (dw / 2), 0, 0, { parent: pivot });
    addLocalBox(pivot, 0.02, 0.16, 0.028, handleMat, -side * (dw - 0.08), 0.12, 0.024, false);
    doors.push({ pivot, panel, side });
  }

  let open = false, ang = 0;
  const toggle = () => {
    open = !open;
    playSimpleTone(open ? 300 : 220, open ? 420 : 160, 0.08, 0.05);
  };
  doors.forEach((dr) => {
    registerInteractable(dr.panel, () => (open ? `🚪 סגור ${label}` : `🚪 פתח ${label}`), toggle, 4.5);
  });

  addUpdater((dt) => {
    ang += ((open ? Math.PI * 0.58 : 0) - ang) * Math.min(1, dt * 7.5);
    doors.forEach((dr) => { dr.pivot.rotation.y = dr.side * ang; });
  });

  return {
    shelfBotY: yBot + t,
    shelfMidY: yBot + h * 0.48 + 0.014
  };
}

// ==========================================
// הזרקת סגנון CSS עבור חלונית השף (Chef Mode)
// ==========================================
function ensureChefUIStyles() {
  if (document.getElementById('bbq-chef-styles')) return;
  const style = document.createElement('style');
  style.id = 'bbq-chef-styles';
  style.textContent = `
    #bbq-chef-ui {
      position: fixed; inset: 0; z-index: 950;
      pointer-events: none;
      display: flex; flex-direction: column; justify-content: space-between;
      padding: 10px 12px 14px;
      font-family: system-ui, -apple-system, sans-serif;
      direction: rtl;
      user-select: none; -webkit-user-select: none;
    }
    #bbq-chef-ui.hidden { display: none; }
    .bbq-top-card {
      pointer-events: auto;
      background: rgba(18, 22, 29, 0.90);
      border: 2px solid #f97316;
      border-radius: 16px;
      padding: 10px 14px;
      color: #f8fafc;
      max-width: 560px; width: 100%; margin: 0 auto;
      box-shadow: 0 10px 28px rgba(0,0,0,0.45);
      backdrop-filter: blur(8px);
    }
    .bbq-top-row {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    .bbq-guest { font-size: 13px; color: #fb923c; font-weight: 700; }
    .bbq-stats { font-size: 12px; color: #94a3b8; font-weight: 700; }
    .bbq-exit-btn {
      background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #fca5a5;
      border-radius: 10px; padding: 4px 10px; font-size: 13px; font-weight: 700; cursor: pointer;
    }
    .bbq-order-main {
      font-size: 19px; font-weight: 800; margin: 4px 0 6px;
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    .bbq-badge {
      font-size: 12px; padding: 2px 8px; border-radius: 999px;
      background: rgba(255,255,255,0.12); color: #fde047; font-weight: 700;
    }
    .bbq-badge.done { background: rgba(34,197,94,0.28); color: #86efac; text-decoration: line-through; }
    .bbq-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .bbq-bottom-panel {
      pointer-events: auto;
      max-width: 580px; width: 100%; margin: 0 auto;
      display: flex; flex-direction: column; gap: 8px;
    }
    .bbq-grill-row {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
    }
    .bbq-slot {
      background: rgba(18, 22, 29, 0.88);
      border: 1.5px solid rgba(148,163,184,0.35);
      border-radius: 14px; padding: 8px;
      color: #e2e8f0; text-align: center;
      backdrop-filter: blur(6px);
      transition: border-color 0.2s, transform 0.15s;
    }
    .bbq-slot.burning {
      border-color: #ef4444;
      animation: bbqPulse 0.45s infinite alternate;
    }
    @keyframes bbqPulse {
      from { box-shadow: 0 0 0 rgba(239,68,68,0.2); }
      to { box-shadow: 0 0 14px rgba(239,68,68,0.85); }
    }
    .bbq-slot-title { font-size: 12px; font-weight: 700; margin-bottom: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bbq-bar-bg {
      height: 8px; background: rgba(255,255,255,0.12); border-radius: 999px;
      overflow: hidden; position: relative; margin-bottom: 6px;
    }
    .bbq-bar-fill { height: 100%; width: 0%; transition: width 0.08s linear; border-radius: 999px; }
    .bbq-slot-btn {
      width: 100%; border: none; border-radius: 9px; padding: 6px 4px;
      font-size: 12px; font-weight: 800; cursor: pointer;
      background: #f97316; color: #fff;
    }
    .bbq-slot-btn.ready { background: #22c55e; }
    .bbq-slot-btn.burnt { background: #dc2626; }
    .bbq-slot-btn:disabled { background: rgba(148,163,184,0.2); color: #64748b; cursor: default; }
    .bbq-actions-bar {
      background: rgba(18, 22, 29, 0.90);
      border: 1.5px solid rgba(255,255,255,0.15);
      border-radius: 16px; padding: 8px;
      display: flex; flex-direction: column; gap: 7px;
      backdrop-filter: blur(8px);
    }
    .bbq-btn-row { display: flex; gap: 6px; flex-wrap: nowrap; }
    .bbq-btn {
      flex: 1; border: none; border-radius: 11px; padding: 9px 6px;
      font-size: 13px; font-weight: 800; cursor: pointer;
      background: #334155; color: #f8fafc;
      transition: transform 0.08s, background 0.15s;
    }
    .bbq-btn:active { transform: scale(0.95); }
    .bbq-btn.primary { background: #ea580c; }
    .bbq-btn.blue { background: #0284c7; }
    .bbq-btn.yellow { background: #ca8a04; color: #fff; }
    .bbq-btn.serve { background: #16a34a; flex: 1.7; font-size: 15px; }
    .bbq-btn.danger { background: #991b1b; flex: 0.6; }
    .bbq-btn.top-on { background: #15803d; box-shadow: inset 0 0 0 2px #86efac; }
  `;
  document.head.appendChild(style);
}

// ==========================================
// בניית מטבח החוץ, מערכת המנגל, מצב שף, שולחן האוכל והגרילנדות
// ==========================================
export function buildOutdoorKitchenAndDining(mats, paverMat, nightEmissives) {
  ensureChefUIStyles();
  const { oak, darkWood, matteBlack, chrome, glass } = mats;
  const deckTopY = 0.08;

  const slateTopMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.34, metalness: 0.18 });
  const cabBodyMat = new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.78 });
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });

  const kx = -4.4, kz = -14.1;
  const counterH = 0.86;
  const gTopY = deckTopY + counterH + 0.06; // 1.00

  makeWorldBox(0.24, counterH, 0.74, paverMat, kx - 1.82, deckTopY + counterH / 2, kz, 1.4, true, true);
  makeWorldBox(0.24, counterH, 0.74, paverMat, kx + 1.82, deckTopY + counterH / 2, kz, 1.4, true, true);
  makeRoundedBox(3.96, 0.06, 0.82, 0.02, slateTopMat, kx, deckTopY + counterH + 0.03, kz, { col: true });
  addCollider(kx, deckTopY + counterH / 2, kz, 3.84, counterH, 0.74);

  const leftCab = buildCounterCabinet(kx - 0.85, deckTopY, kz, 1.66, counterH, 0.70, cabBodyMat, darkWood, chrome, 'ארון בשרים');
  const rightCab = buildCounterCabinet(kx + 0.85, deckTopY, kz, 1.66, counterH, 0.70, cabBodyMat, darkWood, chrome, 'ארון לחמניות');

  // --- מנהל אנימציות קשת וקפיצה (Juice!) ---
  const activeTweens = [];
  const addArcAnim = (mesh, from, to, arcH, dur, onDone, spinX = 0) => {
    const start = from.clone();
    const end = to.clone();
    activeTweens.push({
      t: 0, dur,
      update: (u) => {
        mesh.position.lerpVectors(start, end, u);
        mesh.position.y += Math.sin(u * Math.PI) * arcH;
        if (spinX) mesh.rotation.x = u * spinX;
      },
      onDone
    });
  };

  const addBounceAnim = (mesh, dur = 0.28) => {
    activeTweens.push({
      t: 0, dur,
      update: (u) => {
        const s = 1 + Math.sin(u * Math.PI) * 0.26;
        mesh.scale.set(s, 1 / Math.sqrt(s), s);
      },
      onDone: () => mesh.scale.set(1, 1, 1)
    });
  };

  // --- 1. מגשי מצרכים מתחדשים אוטומטית בארונות ---
  const autoRefillSlots = [];
  const registerAutoSupply = (x, y, z, factory) => {
    makeRoundedBox(0.32, 0.018, 0.24, 0.008, trayMat, x, y + 0.009, z);
    const slot = { pos: new THREE.Vector3(x, y + 0.024, z), factory, current: null, timer: 0 };
    slot.current = factory(slot.pos);
    autoRefillSlots.push(slot);
  };

  const createMeatPickable = (type, pos) => {
    const obj = type === 'burger' ? makePattyMesh() : makeSausageMesh();
    obj.mesh.position.set(pos.x, pos.y + (type === 'burger' ? 0.014 : 0.022), pos.z);
    state.scene.add(obj.mesh);
    const item = registerPickable(
      obj.mesh,
      type === 'burger' ? 'קציצה נאה' : 'נקניקייה נאה',
      { radius: 0.075, tag: type === 'burger' ? 'raw_patty' : 'raw_sausage' }
    );
    item.meatType = type;
    item.baseName = type === 'burger' ? 'קציצה' : 'נקניקייה';
    item.mat1 = obj.mat1;
    item.mat2 = obj.mat2;
    item.side1 = 0;
    item.side2 = 0;
    item.flipped = false;
    return item;
  };

  registerAutoSupply(-5.58, leftCab.shelfMidY, kz + 0.04, (pos) => createMeatPickable('burger', pos));
  registerAutoSupply(-4.92, leftCab.shelfMidY, kz + 0.04, (pos) => createMeatPickable('hotdog', pos));

  registerAutoSupply(-3.88, rightCab.shelfMidY, kz + 0.04, (pos) => {
    const mesh = makeBurgerBunMesh();
    mesh.position.copy(pos);
    state.scene.add(mesh);
    return registerPickable(mesh, 'לחמניית המבורגר', { radius: 0.078, tag: 'burger_bun' });
  });

  registerAutoSupply(-3.22, rightCab.shelfMidY, kz + 0.04, (pos) => {
    const mesh = makeHotdogBunMesh();
    mesh.position.copy(pos);
    state.scene.add(mesh);
    return registerPickable(mesh, 'לחמניית נקניקייה', { radius: 0.078, tag: 'hotdog_bun' });
  });

  // --- 2. מנגל גחלים + חום דינמי + להבות + מנפנף ---
  const gx = -5.32, gz = -14.08;
  makeRoundedBox(1.12, 0.14, 0.56, 0.015, matteBlack, gx, gTopY + 0.05, gz);
  const coalsMat = new THREE.MeshStandardMaterial({ color: 0x3b1504, emissive: 0xea580c, emissiveIntensity: 0.85, roughness: 0.88 });
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.05, 0.44), coalsMat);
  coals.position.set(gx, gTopY + 0.11, gz); state.scene.add(coals);

  for (let i = 0; i < 9; i++) {
    makeBox(0.012, 0.01, 0.46, chrome, gx - 0.44 + i * 0.11, gTopY + 0.155, gz, false, false);
  }

  const grillFlames = [];
  const gFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 6), gFlameMat);
    fl.position.set(gx - 0.30 + i * 0.20, gTopY + 0.20, gz + (i % 2 ? 0.05 : -0.05));
    fl.visible = false;
    fl.userData.ignoreRaycast = true;
    state.scene.add(fl);
    grillFlames.push(fl);
  }

  const fanSparks = [];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), sparkMat);
    sp.visible = false;
    sp.userData.ignoreRaycast = true;
    state.scene.add(sp);
    fanSparks.push({ mesh: sp, vel: new THREE.Vector3(), life: 0 });
  }

  const grillSlots = [-0.30, 0, 0.30].map((ox, i) => {
    const sMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.0, depthWrite: false });
    const smokePuffs = [];
    for (let k = 0; k < 3; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 7), sMat);
      s.visible = false;
      s.userData.ignoreRaycast = true;
      state.scene.add(s);
      smokePuffs.push(s);
    }
    return {
      pos: new THREE.Vector3(gx + ox, gTopY + 0.175, gz + (i === 1 ? -0.03 : 0.03)),
      item: null,
      smokeMat: sMat,
      smokePuffs
    };
  });

  const fanHomePos = new THREE.Vector3(-6.10, gTopY + 0.015, -14.08);
  const fanGrp = new THREE.Group();
  fanGrp.position.copy(fanHomePos);
  state.scene.add(fanGrp);
  const fanBlade = makeRoundedBox(0.24, 0.014, 0.28, 0.006, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }), 0, 0, 0, { parent: fanGrp });
  addLocalBox(fanGrp, 0.04, 0.018, 0.11, new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.5 }), 0, 0, 0.17, false);

  let grillOn = true;
  let coalHeat = 0.85;
  let fanAnim = 0;

  const fanQuips = [
    '💨 וואוש! עכשיו זה מנגל של יום העצמאות',
    '💨 הגחלים מתעוררות לחיים',
    '💨 עוד קצת נפנוף ואנחנו מתיכים כאן פלדה',
    '💨 טכניקת מפרק של אבא מנוסה'
  ];
  const fanQ = { i: 0 };

  const triggerFan = () => {
    if (!grillOn) {
      grillOn = true;
      coalHeat = 0.72;
      showToast('🔥 נפנוף אחד והגחלים שוב בפנים');
    } else {
      coalHeat = Math.min(1.35, coalHeat + 0.36);
      showToast(coalHeat > 1.15 ? '🔥 להבות! תיזהר לא להפוך את זה לפחם' : pickQuip(fanQuips, fanQ));
    }
    fanAnim = 0.75;
    playSimpleTone(220, 440, 0.14, 0.07, 'sine');
    fanSparks.forEach((sp) => {
      sp.mesh.position.set(gx + (Math.random() - 0.5) * 0.75, gTopY + 0.14, gz + (Math.random() - 0.5) * 0.32);
      sp.vel.set((Math.random() - 0.5) * 0.9, 1.0 + Math.random() * 1.1, (Math.random() - 0.5) * 0.7);
      sp.life = 0.45 + Math.random() * 0.35;
      sp.mesh.visible = true;
    });
  };
  registerInteractable(fanBlade, '💨 נפנף על הגחלים', triggerFan, 4.5);

  const grillHit = makeBox(1.06, 0.14, 0.52, new THREE.MeshBasicMaterial({ visible: false }), gx, gTopY + 0.08, gz, false, false);

  const flipGrillSlot = (slot) => {
    const it = slot.item;
    if (!it || it.flipped) return;
    it.flipped = true;
    it.flipAnim = 1.0;
    playSimpleTone(360, 520, 0.09, 0.06);
    if (it.side1 >= 1.15) showToast('💀 צד אחד כבר הפך לפחם, אבל אופטימיות זה חשוב');
    else if (it.side1 < 0.42) showToast('🥩 הפכת מוקדם — צד א׳ בקושי הרגיש את החום');
  };

  const placeMeatOnGrill = (meatItem, slot, fromPos = null) => {
    if (meatItem.held) {
      meatItem.held = false; meatItem.dynamic = false; meatItem.vel.set(0, 0, 0);
      state.heldItem = null;
      document.getElementById('hold-bar')?.classList.add('hidden');
      state.scene.add(meatItem.mesh);
    }
    meatItem.mesh.rotation.set(0, 0, 0);
    meatItem.onGrill = true;
    meatItem.flipped = false;
    meatItem.flipAnim = 0;
    meatItem.warnedBurn = false;
    slot.item = meatItem;

    if (fromPos) {
      meatItem.mesh.position.copy(fromPos);
      addArcAnim(meatItem.mesh, fromPos, slot.pos, 0.32, 0.34, () => addBounceAnim(meatItem.mesh, 0.18));
    } else {
      meatItem.mesh.position.copy(slot.pos);
      addBounceAnim(meatItem.mesh, 0.18);
    }

    const iObj = getInteractObj(meatItem.mesh);
    if (iObj) {
      const origLabel = iObj.label;
      const origInteract = iObj.onInteract;
      iObj.label = () => {
        if (!meatItem.flipped) return `🔄 הפוך ${meatItem.baseName} (צד א׳: ${getSideLabel(meatItem.side1)})`;
        const d = computeDoneness(meatItem.side1, meatItem.side2);
        return `✋ הורד מהאש (${DONENESS_HE[d]})`;
      };
      iObj.onInteract = () => {
        if (!meatItem.flipped) {
          flipGrillSlot(slot);
          return;
        }
        const doneness = computeDoneness(meatItem.side1, meatItem.side2);
        meatItem.onGrill = false;
        slot.item = null;
        meatItem.doneness = doneness;
        meatItem.tag = meatItem.meatType === 'burger' ? 'grilled_patty' : 'grilled_sausage';
        meatItem.name = `${meatItem.baseName} (${DONENESS_HE[doneness]})`;
        iObj.label = origLabel;
        iObj.onInteract = origInteract;
        origInteract();
      };
    }
    playSimpleTone(300, 460, 0.11, 0.07);
    if (!grillOn) showToast('🥩 שקט חשוד על הרשת... אולי הגחלים כבויות');
  };

  registerInteractable(
    grillHit,
    () => {
      const t = state.heldItem?.tag;
      if (t === 'raw_patty' || t === 'raw_sausage') return `🔥 הנח ${state.heldItem.baseName} על האש`;
      const heatTxt = !grillOn ? 'כבוי' : coalHeat < 0.5 ? 'חלש' : coalHeat < 1.05 ? 'חם' : 'לוהט!';
      return grillOn ? `🥩 כבה מנגל (חום: ${heatTxt})` : '🔥 הדלק מנגל';
    },
    () => {
      const held = state.heldItem;
      if (held && (held.tag === 'raw_patty' || held.tag === 'raw_sausage')) {
        const emptySlot = grillSlots.find((sl) => !sl.item);
        if (!emptySlot) { showToast('🔥 הרשת מפוצצת — תוריד קודם משהו'); return; }
        placeMeatOnGrill(held, emptySlot);
        return;
      }
      grillOn = !grillOn;
      if (grillOn) coalHeat = Math.max(coalHeat, 0.78);
      playSimpleTone(grillOn ? 320 : 220, grillOn ? 520 : 140, 0.12, 0.07);
      showToast(grillOn ? '🔥 הגחלים לוחשות. השכנים כבר פותחים חלון' : '🥩 המנגל כובה');
    },
    4.5
  );

  // --- 3. עמדת הרכבה (קרש חיתוך + 3 מגשי תוספות + 2 רטבים) ---
  const boardX = -4.08, boardZ = -13.94;
  const boardPos = new THREE.Vector3(boardX, gTopY + 0.032, boardZ);
  const cutBoard = makeRoundedBox(0.58, 0.032, 0.34, 0.015, oak, boardX, gTopY + 0.016, boardZ);

  const openBunGrp = new THREE.Group();
  openBunGrp.position.copy(boardPos);
  state.scene.add(openBunGrp);

  const openBurgerVisual = new THREE.Mesh(
    new THREE.CylinderGeometry(0.076, 0.072, 0.024, 14),
    new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.72 })
  );
  openBurgerVisual.position.y = 0.012; openBurgerVisual.visible = false; openBunGrp.add(openBurgerVisual);

  const openHotdogVisual = makeHotdogBunMesh();
  openHotdogVisual.visible = false; openBunGrp.add(openHotdogVisual);

  let boardBunType = null;
  let boardDish = null;

  const eatQuips = {
    raw: ['🤢 עדיין שומע "מווו" מהצלחת', '🤢 נא מדי. לא בדיוק מה שהתכוונת'],
    medium: ['😋 מדיום של מסעדת שף, רק בלי חשבון של 98 ₪', '😋 ביס אחד ושכחת מכל הצרות', '😋 עסיסי בצורה לא חוקית'],
    welldone: ['😋 וול-דאן כמו שאבא אוהב — יציב, אמין, בלי הפתעות', '😋 צלוי היטב, כבוד למנגליסט'],
    burnt: ['💨 קראנצ׳י ברמה של פחם. השיעול בחינם', '💨 יש לזה טעם של קומזיץ. רק קומזיץ']
  };
  const eatQ = { i: 0 };

  const spawnAssembledOnBoard = (dishType, doneness) => {
    boardBunType = null;
    openBurgerVisual.visible = false;
    openHotdogVisual.visible = false;

    const dishObj = makeAssembledDish(dishType, doneness);
    dishObj.mesh.position.copy(boardPos);
    state.scene.add(dishObj.mesh);
    addBounceAnim(dishObj.mesh, 0.30);

    const baseTitle = dishType === 'burger' ? 'המבורגר' : 'נקניקייה בלחמנייה';
    const dishItem = registerPickable(dishObj.mesh, `${baseTitle} (${DONENESS_HE[doneness]})`, {
      radius: 0.085,
      tag: 'finished_dish',
      useLabel: dishType === 'burger' ? '🍔 אכול המבורגר' : '🌭 אכול נקניקייה',
      onUse: () => {
        consumeHeldItem();
        if (doneness === 'medium' || doneness === 'welldone') {
          state.player.speedBoost = Math.max(state.player.speedBoost, 12);
          playSimpleTone(420, 680, 0.14, 0.08);
        } else {
          playSimpleTone(220, 140, 0.16, 0.07, 'sawtooth');
        }
        showToast(pickQuip(eatQuips[doneness], eatQ));
      }
    });
    dishItem.dishType = dishType;
    dishItem.doneness = doneness;
    dishItem.toppings = new Set();
    dishItem.addVisualTopping = dishObj.addVisualTopping;
    boardDish = dishItem;
    playSimpleTone(520, 740, 0.12, 0.07, 'triangle');
  };

  registerInteractable(
    cutBoard,
    () => {
      const t = state.heldItem?.tag;
      if (!boardBunType && !boardDish) {
        if (t === 'burger_bun') return '🍔 הנח לחמניית המבורגר';
        if (t === 'hotdog_bun') return '🥖 הנח לחמניית נקניקייה';
        if (t === 'grilled_patty' || t === 'grilled_sausage') return '🍞 צריך קודם לחמנייה על הקרש';
      } else if (boardBunType && !boardDish) {
        if (t === 'grilled_patty' && boardBunType === 'burger') return '🍔 הנח קציצה בלחמנייה';
        if (t === 'grilled_sausage' && boardBunType === 'hotdog') return '🌭 הנח נקניקייה בלחמנייה';
      }
      return '🔪 קרש הרכבה';
    },
    () => {
      const held = state.heldItem;
      if (!boardBunType && !boardDish) {
        if (held?.tag === 'burger_bun') {
          consumeHeldItem();
          boardBunType = 'burger';
          openBurgerVisual.visible = true;
          addBounceAnim(openBurgerVisual);
          playSimpleTone(420, 520, 0.08, 0.05);
        } else if (held?.tag === 'hotdog_bun') {
          consumeHeldItem();
          boardBunType = 'hotdog';
          openHotdogVisual.visible = true;
          addBounceAnim(openHotdogVisual);
          playSimpleTone(420, 520, 0.08, 0.05);
        } else if (held?.tag === 'raw_patty' || held?.tag === 'raw_sausage') {
          showToast('🤨 טרטר זה לא הקונספט של החצר הזו');
        } else {
          showToast('🔪 קרש אלון נקי ומסודר');
        }
        return;
      }

      if (boardBunType && !boardDish) {
        const isMatch = (boardBunType === 'burger' && held?.tag === 'grilled_patty') ||
                        (boardBunType === 'hotdog' && held?.tag === 'grilled_sausage');
        if (!isMatch) {
          if (held?.tag === 'grilled_patty' || held?.tag === 'grilled_sausage') {
            showToast('🤨 הנדסת מזון יצירתית מדי — הלחמנייה לא מתאימה');
          } else {
            showToast('🍞 הלחמנייה מחכה לבשר חם מהמנגל');
          }
          return;
        }
        const dishType = boardBunType;
        const doneness = held.doneness || 'medium';
        consumeHeldItem();
        spawnAssembledOnBoard(dishType, doneness);
      }
    },
    4.5
  );

  // בקבוקי רטבים (עם אנימציית שפריץ)
  const sauceBottles = {};
  [
    { key: 'ketchup', emoji: '🍅', z: -14.24, col: 0xdc2626 },
    { key: 'mustard', emoji: '🟡', z: -14.00, col: 0xeab308 }
  ].forEach(({ key, emoji, z, col }) => {
    const bGrp = new THREE.Group();
    const home = new THREE.Vector3(-3.60, gTopY, z);
    bGrp.position.copy(home);
    state.scene.add(bGrp);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.13, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    body.position.y = 0.065; body.castShadow = true; bGrp.add(body);
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    nozzle.position.y = 0.15; bGrp.add(nozzle);
    sauceBottles[key] = { grp: bGrp, home };
    registerInteractable(bGrp, `${emoji} שפריץ ${TOPPING_NAMES[key]}`, () => addToppingToBoard(key, emoji), 4.5);
  });

  const addToppingToBoard = (key, emoji = TOPPING_EMOJI[key]) => {
    if (!boardDish || boardDish.held) {
      showToast(`${emoji} אין מנה על הקרש לשים עליה ${TOPPING_NAMES[key]}`);
      return;
    }
    if (boardDish.toppings.has(key)) {
      showToast(`${emoji} כבר יש ${TOPPING_NAMES[key]} על המנה`);
      return;
    }
    boardDish.toppings.add(key);
    const wrap = boardDish.addVisualTopping(key);
    if (wrap) {
      wrap.position.y = 0.18;
      activeTweens.push({
        t: 0, dur: 0.22,
        update: (u) => { wrap.position.y = 0.18 * (1 - u * u); },
        onDone: () => { wrap.position.y = 0; addBounceAnim(boardDish.mesh, 0.16); }
      });
    }
    if (sauceBottles[key]) {
      const { grp, home } = sauceBottles[key];
      const hover = new THREE.Vector3(boardX, gTopY + 0.32, boardZ);
      addArcAnim(grp, home, hover, 0.12, 0.22, () => {
        grp.rotation.z = Math.PI;
        setTimeout(() => {
          grp.rotation.z = 0;
          addArcAnim(grp, hover, home, 0.10, 0.24);
        }, 160);
      });
    }
    playSimpleTone(540, 700, 0.08, 0.05);
    refreshChefUI();
  };

  [
    { key: 'cheese', emoji: '🧀', x: -4.34, col: 0xfacc15 },
    { key: 'veg', emoji: '🥬', x: -4.08, col: 0x22c55e },
    { key: 'pickles', emoji: '🥒', x: -3.82, col: 0x4d7c0f }
  ].forEach(({ key, emoji, x, col }) => {
    const tGrp = new THREE.Group();
    tGrp.position.set(x, gTopY, -14.34);
    state.scene.add(tGrp);
    makeRoundedBox(0.20, 0.045, 0.18, 0.01, trayMat, 0, 0.022, 0, { parent: tGrp });
    const fill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
    fill.position.y = 0.04; tGrp.add(fill);
    registerInteractable(tGrp, `${emoji} הוסף ${TOPPING_NAMES[key]}`, () => addToppingToBoard(key, emoji), 4.5);
  });

  // --- 4. משמרת מנגליסט + מצב שף (Chef Mode) + צלחת הגשה ---
  const servX = -3.22, servZ = -13.94;
  const platePos = new THREE.Vector3(servX, gTopY + 0.024, servZ);
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.125, 0.022, 18),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
  );
  plate.position.set(servX, gTopY + 0.011, servZ);
  plate.receiveShadow = true;
  state.scene.add(plate);

  const obCv = document.createElement('canvas');
  obCv.width = 512; obCv.height = 320;
  const octx = obCv.getContext('2d');
  const obTex = new THREE.CanvasTexture(obCv);
  obTex.colorSpace = THREE.SRGBColorSpace;

  const boardFrame = makeRoundedBox(0.84, 0.54, 0.04, 0.015, darkWood, servX, gTopY + 0.42, -14.42);
  makeBox(0.05, 0.16, 0.04, matteBlack, servX - 0.28, gTopY + 0.08, -14.42, false, true);
  makeBox(0.05, 0.16, 0.04, matteBlack, servX + 0.28, gTopY + 0.08, -14.42, false, true);
  const obScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.46), new THREE.MeshBasicMaterial({ map: obTex }));
  obScreen.position.set(servX, gTopY + 0.42, -14.398);
  state.scene.add(obScreen);

  const GUESTS = [
    { name: 'אבא (מבין בבשר)', ok: '👏 "סוף סוף מישהו יודע לעבוד על גחלים בבית הזה"', bad: '🤨 "בפעם הבאה תן לי את המלקחיים"' },
    { name: 'החבר מהבריכה', ok: '🏊 "בול מה שהייתי צריך אחרי 3 בריכות"', bad: '🏊 "המים בבריכה היו יותר מדויקים מזה"' },
    { name: 'השכן מעבר לגדר', ok: '🏡 "טוב, סולח לכם על העשן. זה מעולה"', bad: '🏡 "עשיתם את כל העשן הזה בשביל זה?"' },
    { name: 'הדוד המבקר', ok: '🧐 "מודה — אפילו לי אין תלונות. ציון 9.8"', bad: '🧐 "לא רע, אם מתעלמים ממה שביקשתי"' },
    { name: 'האורח מהערסל', ok: '🌿 "קמתי מהערסל בשביל זה — והיה שווה כל צעד"', bad: '🌿 "חוזר לערסל, תעיר אותי כשיצא טוב"' }
  ];

  let shiftActive = false;
  let chefMode = false;
  let shiftStreak = 0;
  let bestShift = Number(localStorage.getItem('hs_bbq_best') || 0);
  let curOrder = null;

  const chefCamPos = new THREE.Vector3(-4.25, 2.28, -12.25);
  const chefCamLook = new THREE.Vector3(-4.25, 1.05, -14.05);

  const drawOrderBoard = () => {
    octx.fillStyle = '#181c22';
    octx.fillRect(0, 0, 512, 320);
    octx.strokeStyle = shiftActive ? '#f97316' : '#64748b';
    octx.lineWidth = 8;
    octx.strokeRect(6, 6, 500, 308);
    octx.textAlign = 'center';

    if (!shiftActive || !curOrder) {
      octx.fillStyle = '#facc15'; octx.font = 'bold 34px sans-serif';
      octx.fillText('🔥 משמרת מנגליסט', 256, 86);
      octx.fillStyle = '#e2e8f0'; octx.font = '24px sans-serif';
      octx.fillText('לחץ כאן למצב שף והזמנות', 256, 152);
      octx.fillStyle = '#38bdf8'; octx.font = 'bold 26px sans-serif';
      octx.fillText(`שיא רצף: ${bestShift} 🏆`, 256, 232);
    } else {
      octx.fillStyle = '#fb923c'; octx.font = 'bold 24px sans-serif';
      octx.fillText(`הזמנה מ: ${curOrder.guest.name}`, 256, 48);

      const mainTxt = curOrder.dishType === 'burger' ? '🍔 המבורגר' : '🌭 נקניקייה';
      const doneTxt = curOrder.doneness === 'medium' ? 'מדיום' : 'וול-דאן';
      octx.fillStyle = '#ffffff'; octx.font = 'bold 34px sans-serif';
      octx.fillText(`${mainTxt} · ${doneTxt}`, 256, 108);

      const tops = curOrder.toppings.length
        ? curOrder.toppings.map((k) => TOPPING_NAMES[k]).join(' + ')
        : 'נקי (בלי תוספות)';
      octx.fillStyle = '#fde047'; octx.font = 'bold 23px sans-serif';
      octx.fillText(tops, 256, 162);

      if (curOrder.wantLemonade) {
        octx.fillStyle = curOrder.gotLemonade ? '#4ade80' : '#bae6fd';
        octx.font = 'bold 24px sans-serif';
        octx.fillText(curOrder.gotLemonade ? '🍋 לימונדה בצד ✓' : '🍋 + כוס לימונדה בצד', 256, 214);
      }

      octx.fillStyle = '#94a3b8'; octx.font = 'bold 22px sans-serif';
      octx.fillText(`רצף: ${shiftStreak}  |  שיא: ${bestShift}`, 256, 282);
    }
    obTex.needsUpdate = true;
  };

  const generateNextOrder = () => {
    const guest = GUESTS[Math.floor(Math.random() * GUESTS.length)];
    const dishType = Math.random() < 0.55 ? 'burger' : 'hotdog';
    const doneness = Math.random() < 0.55 ? 'medium' : 'welldone';
    const pool = ['cheese', 'veg', 'pickles', 'ketchup', 'mustard'];
    const numTops = shiftStreak === 0 ? 1 : Math.min(3, 1 + Math.floor(Math.random() * (shiftStreak >= 3 ? 3 : 2)));
    const toppings = [];
    while (toppings.length < numTops) {
      const k = pool[Math.floor(Math.random() * pool.length)];
      if (!toppings.includes(k)) toppings.push(k);
    }
    const wantLemonade = shiftStreak >= 2 && Math.random() < 0.5;
    curOrder = { guest, dishType, doneness, toppings, wantLemonade, gotDish: false, gotLemonade: false };
    drawOrderBoard();
    refreshChefUI();
  };
  drawOrderBoard();

  // --- 5. עמדת לימונדה + מזיגה ---
  const pitchX = -2.74, pitchZ = -14.20;
  const pitcherGrp = new THREE.Group();
  pitcherGrp.position.set(pitchX, gTopY, pitchZ);
  state.scene.add(pitcherGrp);

  const pitcherPivot = new THREE.Group();
  pitcherGrp.add(pitcherPivot);

  makeLathe([
    [0, 0], [0.072, 0], [0.080, 0.05], [0.074, 0.18], [0.056, 0.22], [0.065, 0.255], [0.061, 0.255], [0.053, 0.21], [0.068, 0.04], [0, 0.01]
  ], glass, 0, 0, 0, { parent: pitcherPivot, segments: 16 });
  makeTube([
    [-0.064, 0.21, 0], [-0.115, 0.19, 0], [-0.118, 0.11, 0], [-0.076, 0.06, 0]
  ], 0.008, glass, { parent: pitcherPivot, tubularSegments: 10, radialSegments: 6, shadow: false });

  const pitchLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.070, 0.165, 14),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, transparent: true, opacity: 0.78, roughness: 0.18 })
  );
  pitchLiquid.position.y = 0.095; pitcherPivot.add(pitchLiquid);

  const lemonSliceMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 10), lemonSliceMat);
    sl.position.set(Math.cos(i * 2.1) * 0.026, 0.07 + i * 0.045, Math.sin(i * 2.1) * 0.026);
    sl.rotation.z = 0.5; pitcherPivot.add(sl);
  }
  for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), mintMat);
    leaf.scale.set(1.4, 0.3, 0.8);
    leaf.position.set(Math.cos(i * 2.2 + 1) * 0.03, 0.165, Math.sin(i * 2.2 + 1) * 0.03);
    pitcherPivot.add(leaf);
  }

  const pourStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.009, 0.24, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
  );
  pourStream.visible = false;
  pourStream.userData.ignoreRaycast = true;
  state.scene.add(pourStream);

  const lemDrinkQuips = [
    '🍋 חמוץ-מתוק עם נענע. כמעט שווה את החום בחוץ',
    '🍋 טעם של מרפסת בקיץ',
    '🍋 מי בכלל צריך בית קפה'
  ];
  const lemQ = { i: 0 };

  const cupSpots = [
    new THREE.Vector3(-2.54, gTopY, -13.90),
    new THREE.Vector3(-2.82, gTopY, -13.86)
  ];
  const cups = cupSpots.map((pos, idx) => {
    const cObj = makeLemonadeCup(glass);
    cObj.mesh.position.copy(pos);
    state.scene.add(cObj.mesh);

    const cupItem = registerPickable(cObj.mesh, `כוס ${idx + 1}`, { radius: 0.055, tag: 'lemonade_cup' });
    cupItem.filled = false;
    cupItem.emptyCup = () => {
      cupItem.filled = false;
      cObj.liquid.visible = false;
      cObj.straw.visible = false;
      cupItem.name = `כוס ${idx + 1}`;
      cupItem.useLabel = null;
      cupItem.onUse = null;
    };
    cupItem.fill = () => {
      cupItem.filled = true;
      cObj.liquid.visible = true;
      cObj.straw.visible = true;
      cupItem.name = 'כוס לימונדה';
      cupItem.useLabel = '🍋 שתה לימונדה';
      cupItem.onUse = () => {
        cupItem.emptyCup();
        playSimpleTone(540, 820, 0.16, 0.08);
        showToast(pickQuip(lemDrinkQuips, lemQ));
      };
    };
    return cupItem;
  });

  let pourTimer = 0;
  let pourTargetCup = null;
  let pourAutoServe = false;

  const triggerPourLemonade = (autoServe = false) => {
    if (pourTimer > 0) return;

    let target = null;
    if (state.heldItem?.tag === 'lemonade_cup' && !state.heldItem.filled) {
      target = state.heldItem;
      target.held = false; target.dynamic = false; target.vel.set(0, 0, 0);
      state.heldItem = null;
      document.getElementById('hold-bar')?.classList.add('hidden');
      state.scene.add(target.mesh);
      target.mesh.position.copy(cupSpots[0]);
    } else {
      target = cups.find((c) => !c.filled && !c.held);
    }

    if (!target) {
      if (autoServe && curOrder?.wantLemonade && !curOrder.gotLemonade) {
        const fullCup = cups.find((c) => c.filled);
        if (fullCup) serveLemonadeToOrder(fullCup);
        return;
      }
      showToast('🍋 הכוסות כבר מלאות עד השפה');
      return;
    }

    pourTargetCup = target;
    pourAutoServe = autoServe;
    pourTimer = 0.95;
    pourStream.position.set(target.mesh.position.x, gTopY + 0.16, target.mesh.position.z);
    pourStream.visible = true;
    playSimpleTone(380, 620, 0.30, 0.06, 'sine');
  };

  registerInteractable(pitcherGrp, () => (pourTimer > 0 ? '🍋 מוזג...' : '🍋 מזוג לימונדה'), () => triggerPourLemonade(false), 4.5);

  // --- לוגיקת הגשת מנה ולימונדה ---
  const serveLemonadeToOrder = (cup) => {
    if (!shiftActive || !curOrder) return;
    if (!curOrder.wantLemonade) {
      showToast('🍋 נחמד מצדך, אבל ההזמנה הזו בלי לימונדה');
      return;
    }
    cup.emptyCup();
    curOrder.gotLemonade = true;
    playSimpleTone(600, 860, 0.12, 0.06);
    if (curOrder.gotDish) {
      shiftStreak++;
      if (shiftStreak > bestShift) { bestShift = shiftStreak; localStorage.setItem('hs_bbq_best', String(bestShift)); }
      [523.25, 659.25, 783.99].forEach((f, i) => playSimpleTone(f, f, 0.13, 0.07, 'triangle', i * 0.06));
      showToast(`${curOrder.guest.ok} (רצף ${shiftStreak} 🔥)`);
      generateNextOrder();
    } else {
      drawOrderBoard();
      refreshChefUI();
      showToast('🍋 הלימונדה על השולחן — נשאר רק הבשר');
    }
  };

  const evaluateDishSubmission = (dish) => {
    let failReason = null;
    if (dish.dishType !== curOrder.dishType) {
      failReason = curOrder.dishType === 'burger' ? 'ביקשתי המבורגר, לא נקניקייה!' : 'ביקשתי נקניקייה, לא המבורגר!';
    } else if (dish.doneness === 'raw') {
      failReason = 'זה עדיין נא לגמרי!';
    } else if (dish.doneness === 'burnt') {
      failReason = 'הגשת לי גחל בתוך לחמנייה!';
    } else if (dish.doneness !== curOrder.doneness) {
      failReason = `ביקשתי ${DONENESS_HE[curOrder.doneness]}, יצא ${DONENESS_HE[dish.doneness]}`;
    } else {
      const missing = curOrder.toppings.filter((k) => !dish.toppings.has(k));
      const extra = [...dish.toppings].filter((k) => !curOrder.toppings.includes(k));
      if (missing.length) failReason = `חסר ${TOPPING_NAMES[missing[0]]}!`;
      else if (extra.length) failReason = `ביקשתי בלי ${TOPPING_NAMES[extra[0]]}!`;
    }

    if (failReason) {
      shiftStreak = 0;
      playSimpleTone(220, 130, 0.18, 0.08, 'sawtooth');
      showToast(`😬 ${failReason} · ${curOrder.guest.bad}`);
      generateNextOrder();
      return;
    }

    curOrder.gotDish = true;
    if (curOrder.wantLemonade && !curOrder.gotLemonade) {
      drawOrderBoard();
      refreshChefUI();
      playSimpleTone(560, 720, 0.12, 0.06);
      showToast('🍔 המנה בול! רק אל תשכח את הלימונדה בצד');
      return;
    }

    shiftStreak++;
    if (shiftStreak > bestShift) { bestShift = shiftStreak; localStorage.setItem('hs_bbq_best', String(bestShift)); }
    [523.25, 659.25, 783.99].forEach((f, i) => playSimpleTone(f, f, 0.13, 0.07, 'triangle', i * 0.06));
    showToast(`${curOrder.guest.ok} (רצף ${shiftStreak} 🔥)`);
    generateNextOrder();
  };

  registerInteractable(
    plate,
    () => {
      if (!shiftActive) return '🍽️ צלחת הגשה';
      if (state.heldItem?.tag === 'finished_dish') return '🍽️ הגש מנה להזמנה';
      if (state.heldItem?.tag === 'lemonade_cup' && state.heldItem.filled) return '🍋 הגש לימונדה להזמנה';
      return '🍽️ צלחת הגשה (הבא מנה מהקרש)';
    },
    () => {
      if (!shiftActive || !curOrder) {
        showToast('🍽️ צלחת נקייה ומבריקה');
        return;
      }
      const held = state.heldItem;
      if (held?.tag === 'lemonade_cup' && held.filled) {
        serveLemonadeToOrder(held);
        return;
      }
      if (held?.tag !== 'finished_dish') {
        showToast('🍽️ היד ריקה — האורחים מתחילים לאכול את הסלט');
        return;
      }
      const d = held;
      consumeHeldItem();
      evaluateDishSubmission(d);
    },
    4.5
  );

  // --- בניית חלונית השף (Chef Mode HUD) ---
  let chefUI = document.getElementById('bbq-chef-ui');
  if (!chefUI) {
    chefUI = document.createElement('div');
    chefUI.id = 'bbq-chef-ui';
    chefUI.className = 'hidden';
    chefUI.innerHTML = `
      <div class="bbq-top-card">
        <div class="bbq-top-row">
          <div class="bbq-guest" id="bbq-ui-guest"></div>
          <div class="bbq-stats" id="bbq-ui-stats"></div>
          <button class="bbq-exit-btn" id="bbq-ui-exit">✖ יציאה</button>
        </div>
        <div class="bbq-order-main" id="bbq-ui-main"></div>
        <div class="bbq-chips" id="bbq-ui-chips"></div>
      </div>

      <div class="bbq-bottom-panel">
        <div class="bbq-grill-row" id="bbq-ui-grill">
          ${[0, 1, 2].map((i) => `
            <div class="bbq-slot" id="bbq-slot-${i}">
              <div class="bbq-slot-title" id="bbq-slot-t-${i}">עמדה ${i + 1} (פנוי)</div>
              <div class="bbq-bar-bg"><div class="bbq-bar-fill" id="bbq-slot-b-${i}"></div></div>
              <button class="bbq-slot-btn" id="bbq-slot-btn-${i}" disabled>ריק</button>
            </div>
          `).join('')}
        </div>

        <div class="bbq-actions-bar">
          <div class="bbq-btn-row">
            <button class="bbq-btn primary" id="bbq-add-burger">🥩 +קציצה</button>
            <button class="bbq-btn primary" id="bbq-add-hotdog">🌭 +נקניקייה</button>
            <button class="bbq-btn blue" id="bbq-fan-btn">💨 נפנף</button>
            <button class="bbq-btn yellow" id="bbq-lem-btn">🍋 לימונדה</button>
          </div>
          <div class="bbq-btn-row" id="bbq-board-row" style="display:none;">
            <button class="bbq-btn" data-top="cheese">🧀</button>
            <button class="bbq-btn" data-top="veg">🥬</button>
            <button class="bbq-btn" data-top="pickles">🥒</button>
            <button class="bbq-btn" data-top="ketchup">🍅</button>
            <button class="bbq-btn" data-top="mustard">🟡</button>
            <button class="bbq-btn danger" id="bbq-trash-btn" title="זרוק מנה">🗑️</button>
            <button class="bbq-btn serve" id="bbq-serve-btn">🍽️ הגש!</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(chefUI);
  }

  function refreshChefUI() {
    if (!chefMode || !curOrder) return;
    document.getElementById('bbq-ui-guest').textContent = `הזמנה מ: ${curOrder.guest.name}`;
    document.getElementById('bbq-ui-stats').textContent = `🔥 רצף: ${shiftStreak} | 🏆 שיא: ${bestShift}`;

    const mainIcon = curOrder.dishType === 'burger' ? '🍔 המבורגר' : '🌭 נקניקייה';
    const doneTxt = DONENESS_HE[curOrder.doneness];
    document.getElementById('bbq-ui-main').innerHTML = `
      <span>${mainIcon}</span>
      <span class="bbq-badge">${doneTxt}</span>
      ${curOrder.gotDish ? '<span class="bbq-badge done">מנה הוגשה ✓</span>' : ''}
    `;

    const chipsEl = document.getElementById('bbq-ui-chips');
    const addedSet = boardDish ? boardDish.toppings : new Set();
    let chipsHtml = curOrder.toppings.map((k) => {
      const has = addedSet.has(k);
      return `<span class="bbq-badge ${has ? 'done' : ''}">${TOPPING_EMOJI[k]} ${TOPPING_NAMES[k]} ${has ? '✓' : ''}</span>`;
    }).join('');
    if (curOrder.wantLemonade) {
      chipsHtml += `<span class="bbq-badge ${curOrder.gotLemonade ? 'done' : ''}">🍋 לימונדה ${curOrder.gotLemonade ? '✓' : ''}</span>`;
    }
    chipsEl.innerHTML = chipsHtml;

    const boardRow = document.getElementById('bbq-board-row');
    boardRow.style.display = boardDish ? 'flex' : 'none';
    if (boardDish) {
      boardRow.querySelectorAll('[data-top]').forEach((btn) => {
        btn.classList.toggle('top-on', boardDish.toppings.has(btn.dataset.top));
      });
    }
  }

  const clearBoardDish = () => {
    if (!boardDish) return;
    state.scene.remove(boardDish.mesh);
    boardDish.mesh.visible = false;
    boardDish = null;
    refreshChefUI();
  };

  // חיבור כפתורי חלונית השף
  document.getElementById('bbq-ui-exit').onclick = () => exitChefMode();
  document.getElementById('bbq-fan-btn').onclick = () => triggerFan();
  document.getElementById('bbq-lem-btn').onclick = () => triggerPourLemonade(true);

  const launchMeatToGrill = (type) => {
    const emptySlot = grillSlots.find((sl) => !sl.item);
    if (!emptySlot) { showToast('🔥 הרשת מלאה! הפוך או הורד בשר קיים'); return; }
    if (!grillOn) { grillOn = true; coalHeat = 0.85; }
    const spawnFrom = new THREE.Vector3(gx - 0.6, gTopY + 0.1, gz + 0.45);
    const meat = createMeatPickable(type, spawnFrom);
    placeMeatOnGrill(meat, emptySlot, spawnFrom);
  };
  document.getElementById('bbq-add-burger').onclick = () => launchMeatToGrill('burger');
  document.getElementById('bbq-add-hotdog').onclick = () => launchMeatToGrill('hotdog');

  [0, 1, 2].forEach((idx) => {
    document.getElementById(`bbq-slot-btn-${idx}`).onclick = () => {
      const slot = grillSlots[idx];
      const it = slot.item;
      if (!it) return;
      if (!it.flipped) {
        flipGrillSlot(slot);
        return;
      }
      const doneness = computeDoneness(it.side1, it.side2);
      // אם נשרף — זורקים לפח ישר
      if (doneness === 'burnt') {
        it.onGrill = false;
        slot.item = null;
        state.scene.remove(it.mesh);
        it.mesh.visible = false;
        playSimpleTone(180, 110, 0.12, 0.06, 'sawtooth');
        showToast('🗑️ הגחל נזרק לפח');
        return;
      }
      if (boardDish) {
        showToast('🔪 הקרש תפוס! תגיש או תזרוק קודם את המנה שעל הקרש');
        return;
      }
      // הטסת הבשר מהגריל אל הקרש והרכבה אוטומטית בלחמנייה!
      it.onGrill = false;
      slot.item = null;
      const startPos = it.mesh.position.clone();
      addArcAnim(it.mesh, startPos, boardPos, 0.34, 0.32, () => {
        state.scene.remove(it.mesh);
        it.mesh.visible = false;
        spawnAssembledOnBoard(it.meatType, doneness);
        refreshChefUI();
      });
    };
  });

  document.querySelectorAll('#bbq-board-row [data-top]').forEach((btn) => {
    btn.onclick = () => addToppingToBoard(btn.dataset.top);
  });

  document.getElementById('bbq-trash-btn').onclick = () => {
    clearBoardDish();
    playSimpleTone(200, 130, 0.1, 0.05);
    showToast('🗑️ המנה נזרקה לפח');
  };

  document.getElementById('bbq-serve-btn').onclick = () => {
    if (!boardDish || !curOrder) return;
    const dishToServe = boardDish;
    boardDish = null;
    refreshChefUI();
    addArcAnim(dishToServe.mesh, boardPos, platePos, 0.36, 0.34, () => {
      state.scene.remove(dishToServe.mesh);
      dishToServe.mesh.visible = false;
      evaluateDishSubmission(dishToServe);
    });
  };

  const enterChefMode = () => {
    shiftActive = true;
    chefMode = true;
    shiftStreak = 0;
    if (!grillOn) { grillOn = true; coalHeat = 0.85; }
    generateNextOrder();
    chefUI.classList.remove('hidden');
    playSimpleTone(520, 780, 0.14, 0.07);
    showToast(`🔥 מצב שף פעיל! ${curOrder.guest.name} מחכה למנה`);
  };

  const exitChefMode = () => {
    chefMode = false;
    shiftActive = false;
    curOrder = null;
    chefUI.classList.add('hidden');
    drawOrderBoard();
    showToast('🥩 יצאת ממצב שף. בחזרה לחצר');
  };

  const toggleShift = () => {
    if (chefMode) exitChefMode();
    else enterChefMode();
  };

  registerInteractable(boardFrame, () => (chefMode ? '⏹️ צא ממצב שף' : '🔥 התחל משמרת שף'), toggleShift, 4.8);
  registerInteractable(obScreen, () => (chefMode ? '⏹️ צא ממצב שף' : '🔥 התחל משמרת שף'), toggleShift, 4.8);

  // --- 6. לולאת עדכון: מצלמת שף, טווינים, מלאי, צלייה, נפנוף ומזיגה ---
  const smokeWhite = new THREE.Color(0xe2e8f0);
  const smokeDark = new THREE.Color(0x1f2937);

  addUpdater((dt, t) => {
    // נעילת מצלמה חלקה במצב שף
    if (chefMode && state.camera) {
      state.camera.position.lerp(chefCamPos, Math.min(1, dt * 7));
      state.camera.lookAt(chefCamLook);
    }

    // עדכון אנימציות קשת וקפיצה
    for (let i = activeTweens.length - 1; i >= 0; i--) {
      const tw = activeTweens[i];
      tw.t += dt;
      const u = Math.min(1, tw.t / tw.dur);
      tw.update(u);
      if (u >= 1) {
        activeTweens.splice(i, 1);
        if (tw.onDone) tw.onDone();
      }
    }

    // חידוש מלאי בארונות
    for (const sl of autoRefillSlots) {
      const it = sl.current;
      const taken = !it || it.held || !it.mesh.visible || it.mesh.position.distanceTo(sl.pos) > 0.25;
      if (taken) {
        sl.timer += dt;
        if (sl.timer >= 0.7) {
          sl.timer = 0;
          sl.current = sl.factory(sl.pos);
        }
      }
    }

    if (boardDish && (boardDish.held || !boardDish.mesh.visible)) {
      boardDish = null;
      refreshChefUI();
    }

    // אנימציית מנפנף + גיצים
    if (fanAnim > 0) {
      fanAnim = Math.max(0, fanAnim - dt);
      const u = 1 - fanAnim / 0.75;
      fanGrp.position.set(gx - 0.1, gTopY + 0.34, gz + 0.34);
      fanGrp.rotation.set(0.35, 0, Math.sin(u * Math.PI * 6) * 0.65);
      if (fanAnim === 0) {
        fanGrp.position.copy(fanHomePos);
        fanGrp.rotation.set(0, 0, 0);
      }
    }

    for (const sp of fanSparks) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.vel.y -= 2.4 * dt;
      if (sp.life <= 0) sp.mesh.visible = false;
    }

    // חום הגחלים, להבות, צלייה ועדכון סרגל הגריל במצב שף
    if (grillOn) {
      coalHeat = Math.max(0.28, coalHeat - dt * 0.015);
      coalsMat.emissiveIntensity = coalHeat * 0.95 + Math.sin(t * 6.5) * 0.12;

      const showFlames = coalHeat > 1.02;
      grillFlames.forEach((fl, i) => {
        fl.visible = showFlames;
        if (showFlames) fl.scale.set(1, 0.7 + Math.sin(t * 16 + i * 2) * 0.35, 1);
      });

      const cookRate = 0.135 * coalHeat;
      for (let i = 0; i < grillSlots.length; i++) {
        const sl = grillSlots[i];
        const it = sl.item;
        if (!it || !it.onGrill) {
          sl.smokePuffs.forEach((p) => { p.visible = false; });
          if (chefMode) {
            const slotEl = document.getElementById(`bbq-slot-${i}`);
            const btnEl = document.getElementById(`bbq-slot-btn-${i}`);
            slotEl.classList.remove('burning');
            document.getElementById(`bbq-slot-t-${i}`).textContent = `עמדה ${i + 1} (פנוי)`;
            document.getElementById(`bbq-slot-b-${i}`).style.width = '0%';
            btnEl.textContent = 'ריק';
            btnEl.className = 'bbq-slot-btn';
            btnEl.disabled = true;
          }
          continue;
        }

        if (!it.flipped) {
          it.side1 = Math.min(1.45, it.side1 + dt * cookRate);
          colorForProgress(it.meatType, it.side1, it.mat1.color);
        } else {
          it.side2 = Math.min(1.45, it.side2 + dt * cookRate);
          colorForProgress(it.meatType, it.side2, it.mat2.color);
        }

        if (it.flipAnim > 0) {
          it.flipAnim = Math.max(0, it.flipAnim - dt * 3.2);
          const u = 1 - it.flipAnim;
          it.mesh.rotation.x = u * Math.PI;
          it.mesh.position.y = sl.pos.y + Math.sin(u * Math.PI) * 0.22;
        } else {
          it.mesh.rotation.x = it.flipped ? Math.PI : 0;
        }

        const activeProg = it.flipped ? it.side2 : it.side1;
        const burnFactor = THREE.MathUtils.clamp((activeProg - 0.78) / 0.42, 0, 1);
        sl.smokeMat.color.lerpColors(smokeWhite, smokeDark, burnFactor);
        sl.smokeMat.opacity = 0.22 + burnFactor * 0.42;

        sl.smokePuffs.forEach((p, k) => {
          p.visible = true;
          const phase = (t * (0.45 + burnFactor * 0.35) + k * 0.33 + i * 0.17) % 1;
          p.position.set(
            sl.pos.x + Math.sin(t * 2.5 + k + i) * 0.06,
            sl.pos.y + 0.06 + phase * (0.55 + burnFactor * 0.4),
            sl.pos.z + Math.cos(t * 2 + k) * 0.05
          );
          p.scale.setScalar(0.5 + phase * (0.9 + burnFactor * 0.6));
        });

        if (activeProg >= 1.15 && !it.warnedBurn) {
          it.warnedBurn = true;
          playSimpleTone(180, 120, 0.14, 0.06, 'sawtooth');
          showToast(`💨 ריח של שרוף עולה מה${it.baseName}!`);
        }

        // עדכון חי של כרטיס הגריל במצב שף
        if (chefMode) {
          const slotEl = document.getElementById(`bbq-slot-${i}`);
          const barEl = document.getElementById(`bbq-slot-b-${i}`);
          const btnEl = document.getElementById(`bbq-slot-btn-${i}`);
          const icon = it.meatType === 'burger' ? '🥩' : '🌭';
          const sideTxt = it.flipped ? 'צד ב׳' : 'צד א׳';
          const lbl = getSideLabel(activeProg);
          document.getElementById(`bbq-slot-t-${i}`).textContent = `${icon} ${sideTxt}: ${lbl}`;

          const pct = Math.min(100, (activeProg / 1.25) * 100);
          barEl.style.width = `${pct}%`;
          barEl.style.background = activeProg < 0.42 ? '#f87171' : activeProg < 0.85 ? '#22c55e' : activeProg < 1.15 ? '#f59e0b' : '#ef4444';
          slotEl.classList.toggle('burning', activeProg >= 1.0);

          btnEl.disabled = false;
          if (!it.flipped) {
            btnEl.textContent = '🔄 הפוך';
            btnEl.className = 'bbq-slot-btn';
          } else {
            const d = computeDoneness(it.side1, it.side2);
            if (d === 'burnt') {
              btnEl.textContent = '🗑️ זרוק (שרוף)';
              btnEl.className = 'bbq-slot-btn burnt';
            } else {
              btnEl.textContent = `🍔 לקרש (${DONENESS_HE[d]})`;
              btnEl.className = 'bbq-slot-btn ready';
            }
          }
        }
      }
    } else {
      coalsMat.emissiveIntensity = 0;
      grillFlames.forEach((fl) => { fl.visible = false; });
      grillSlots.forEach((sl) => sl.smokePuffs.forEach((p) => { p.visible = false; }));
    }

    // מזיגת לימונדה
    if (pourTimer > 0 && pourTargetCup) {
      pourTimer = Math.max(0, pourTimer - dt);
      const tx = pourTargetCup.mesh.position.x - 0.14;
      const tz = pourTargetCup.mesh.position.z;
      pitcherGrp.position.x += (tx - pitcherGrp.position.x) * Math.min(1, dt * 8);
      pitcherGrp.position.z += (tz - pitcherGrp.position.z) * Math.min(1, dt * 8);
      pitcherGrp.position.y += (gTopY + 0.22 - pitcherGrp.position.y) * Math.min(1, dt * 8);
      pitcherPivot.rotation.z += (-0.75 - pitcherPivot.rotation.z) * Math.min(1, dt * 8);

      if (pourTimer === 0) {
        pourStream.visible = false;
        pourTargetCup.fill();
        const filledCup = pourTargetCup;
        pourTargetCup = null;
        if (pourAutoServe && chefMode && curOrder?.wantLemonade && !curOrder.gotLemonade) {
          serveLemonadeToOrder(filledCup);
        }
        pourAutoServe = false;
      }
    } else {
      pitcherGrp.position.x += (pitchX - pitcherGrp.position.x) * Math.min(1, dt * 7);
      pitcherGrp.position.z += (pitchZ - pitcherGrp.position.z) * Math.min(1, dt * 7);
      pitcherGrp.position.y += (gTopY - pitcherGrp.position.y) * Math.min(1, dt * 7);
      pitcherPivot.rotation.z += (0 - pitcherPivot.rotation.z) * Math.min(1, dt * 7);
    }
  });

  // --- 7. שולחן אוכל חיצוני ---
  const tx = -4.3, tz = -10.9;
  makeRoundedBox(2.05, 0.07, 0.96, 0.025, oak, tx, deckTopY + 0.76, tz, { col: true });
  for (const lx of [-0.82, 0.82]) {
    makeBox(0.07, 0.74, 0.76, matteBlack, tx + lx, deckTopY + 0.37, tz, false, true);
  }
  const tblLanternMat = new THREE.MeshStandardMaterial({ color: 0xfff7e6, emissive: 0xffb347, emissiveIntensity: 0.0, roughness: 0.3 });
  nightEmissives.push(tblLanternMat);
  makeBox(0.14, 0.22, 0.14, matteBlack, tx, deckTopY + 0.905, tz, false, true);
  const tCore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10), tblLanternMat);
  tCore.position.set(tx, deckTopY + 0.905, tz); state.scene.add(tCore);

  const tableQuips = [
    '🍽️ שולחן של ארוחת שישי שמתארכת עד חצות',
    '🍽️ חסרה רק קערת סלט שאף אחד לא נוגע בה',
    '🍽️ נוף למנגל מצד אחד, לבריכה מצד שני'
  ];
  const tblQ = { i: 0 };

  [
    { bz: tz - 0.78, yaw: Math.PI },
    { bz: tz + 0.78, yaw: 0 }
  ].forEach(({ bz, yaw }) => {
    const benchTop = makeRoundedBox(1.88, 0.06, 0.38, 0.02, oak, tx, deckTopY + 0.45, bz, { col: true });
    for (const lx of [-0.74, 0.74]) {
      makeBox(0.06, 0.42, 0.32, matteBlack, tx + lx, deckTopY + 0.21, bz, false, true);
    }
    registerInteractable(benchTop, '🍽️ שב בשולחן', () => {
      sitPlayer({ seatPos: new THREE.Vector3(tx, deckTopY + 1.18, bz), yaw, pitch: -0.05, standLabel: '🧍 קום מהשולחן', toast: pickQuip(tableQuips, tblQ) });
    }, 4.5);
  });

  // --- 8. גרילנדות ---
  const postH = 2.86;
  const postTopY = deckTopY + postH;
  const posts = [
    [-6.55, -14.55],
    [-2.05, -14.55],
    [-6.55, -8.85],
    [-2.05, -8.85]
  ];
  posts.forEach(([px, pz]) => {
    makeBox(0.08, postH, 0.08, matteBlack, px, deckTopY + postH / 2, pz, true, true);
  });

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc, emissive: 0xffc66d, emissiveIntensity: 0.0, roughness: 0.2
  });
  const bulbGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.8 });

  const addStringLine = (p1, p2, sag = 0.34, bulbs = 7) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const bx = p1[0] + (p2[0] - p1[0]) * u;
      const bz = p1[1] + (p2[1] - p1[1]) * u;
      const by = postTopY - Math.sin(u * Math.PI) * sag;
      pts.push([bx, by, bz]);
    }
    makeTube(pts, 0.008, wireMat, { tubularSegments: 14, radialSegments: 5, shadow: false });
    for (let i = 1; i <= bulbs; i++) {
      const u = i / (bulbs + 1);
      const bx = p1[0] + (p2[0] - p1[0]) * u;
      const bz = p1[1] + (p2[1] - p1[1]) * u;
      const by = postTopY - Math.sin(u * Math.PI) * sag - 0.045;
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(bx, by, bz);
      bulb.userData.ignoreRaycast = true;
      state.scene.add(bulb);
    }
  };

  addStringLine(posts[0], posts[3], 0.38, 8);
  addStringLine(posts[1], posts[2], 0.38, 8);
  addStringLine(posts[0], posts[1], 0.26, 6);
  addStringLine(posts[2], posts[3], 0.26, 6);

  const garlandLight = new THREE.PointLight(0xffcf7d, 0, 14, 1.35);
  garlandLight.position.set(-4.3, deckTopY + 2.55, -11.5);
  state.scene.add(garlandLight);

  let garlandOverride = null;
  const swGarland = makeRoundedBox(0.11, 0.16, 0.06, 0.01, matteBlack, -2.05, deckTopY + 1.25, -8.81);
  registerInteractable(swGarland, () => (garlandLight.intensity > 0.5 ? '✨ כבה גרילנדות' : '✨ הדלק גרילנדות'), () => {
    if (!state.powerOn) { showToast('🔌 הפקק למטה — אין אור ואין אווירה'); return; }
    const isCurrentlyOn = garlandLight.intensity > 0.5;
    garlandOverride = !isCurrentlyOn;
    playSimpleTone(garlandOverride ? 880 : 520, garlandOverride ? 1100 : 380, 0.07, 0.05);
    showToast(garlandOverride ? '✨ תאורת פאב יווני בחצר' : '✨ חזרה לחושך טבעי');
  }, 4.5);

  let lastTimeMode = state.timeMode;
  addUpdater((dt) => {
    if (state.timeMode !== lastTimeMode) {
      lastTimeMode = state.timeMode;
      garlandOverride = null;
    }
    const autoOn = state.timeMode === 'night' || state.timeMode === 'sunset';
    const wantOn = state.powerOn && (garlandOverride !== null ? garlandOverride : autoOn);
    const target = wantOn ? (state.timeMode === 'sunset' && garlandOverride === null ? 0.72 : 1.0) : 0.0;
    const cur = bulbMat.emissiveIntensity;
    if (Math.abs(cur - target * 1.45) < 0.01) return;
    const next = cur + (target * 1.45 - cur) * Math.min(1, dt * 4);
    bulbMat.emissiveIntensity = next;
    garlandLight.intensity = (next / 1.45) * 14.0;
  });
}
