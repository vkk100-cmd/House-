import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer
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

// ==========================================
// צבעי עשייה + תוספות כשרות + יצרני מנות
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
  if (prog < 0.36) return 'נא';
  if (prog < 0.82) return 'מדיום';
  if (prog < 1.22) return 'וול-דאן';
  return 'פחם';
}

function computeDoneness(s1, s2) {
  if (s1 >= 1.22 || s2 >= 1.22) return 'burnt';
  const avg = (s1 + s2) / 2;
  if (s1 < 0.24 || s2 < 0.24 || avg < 0.36) return 'raw';
  return avg >= 0.80 ? 'welldone' : 'medium';
}

const DONENESS_HE = {
  raw: 'נא',
  medium: 'מדיום',
  welldone: 'וול-דאן',
  burnt: 'שרוף'
};

const TOPPING_NAMES = {
  onion: 'בצל מטוגן',
  veg: 'חסה ועגבנייה',
  pickles: 'חמוצים',
  ketchup: 'קטשופ',
  mustard: 'חרדל'
};

const TOPPING_EMOJI = {
  onion: '🧅',
  veg: '🥬',
  pickles: '🥒',
  ketchup: '🍅',
  mustard: '🟡'
};

function makePattyMesh() {
  const g = new THREE.Group();
  const mat1 = new THREE.MeshStandardMaterial({ color: COL_PATTY_RAW.clone(), roughness: 0.78 });
  const mat2 = new THREE.MeshStandardMaterial({ color: COL_PATTY_RAW.clone(), roughness: 0.78 });
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.079, 0.015, 14), mat1);
  bot.position.y = -0.0075; bot.castShadow = true; g.add(bot);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.078, 0.015, 14), mat2);
  top.position.y = 0.0075; top.castShadow = true; g.add(top);
  return { mesh: g, mat1, mat2 };
}

function makeSausageMesh() {
  const g = new THREE.Group();
  const mat1 = new THREE.MeshStandardMaterial({ color: COL_SAUS_RAW.clone(), roughness: 0.55 });
  const mat2 = new THREE.MeshStandardMaterial({ color: COL_SAUS_RAW.clone(), roughness: 0.55 });
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.175, 10, 1, false, Math.PI, Math.PI), mat1);
  bot.rotation.z = Math.PI / 2; bot.castShadow = true; g.add(bot);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.175, 10, 1, false, 0, Math.PI), mat2);
  top.rotation.z = Math.PI / 2; top.castShadow = true; g.add(top);
  for (const sx of [-0.088, 0.088]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), mat1);
    cap.position.x = sx; g.add(cap);
  }
  return { mesh: g, mat1, mat2 };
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
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.074, 0.022, 14), bunMat);
    bot.position.y = 0.011; g.add(bot);
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.026, 14), meatMat);
    patty.position.y = 0.036; patty.castShadow = true; g.add(patty);
    topCap = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bunMat);
    topCap.scale.y = 0.62; topCap.position.y = 0.052; topCap.castShadow = true; g.add(topCap);
  } else {
    makeRoundedBox(0.185, 0.048, 0.074, 0.02, bunMat, 0, 0.024, 0, { parent: g });
    const saus = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.19, 10), meatMat);
    saus.rotation.z = Math.PI / 2;
    saus.position.y = 0.050; saus.castShadow = true; g.add(saus);
  }

  const addVisualTopping = (key) => {
    const wrap = new THREE.Group();
    if (type === 'burger') {
      if (key === 'onion') {
        const oMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.55 });
        for (const [ox, oz, r] of [[-0.02, 0.01, 0.033], [0.022, -0.012, 0.029], [0, 0.02, 0.024]]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0065, 6, 14), oMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(ox, 0.053, oz);
          wrap.add(ring);
        }
        if (topCap) topCap.position.y = Math.max(topCap.position.y, 0.062);
      } else if (key === 'veg') {
        const letM = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.084, 0.008, 12), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }));
        letM.position.y = 0.024; wrap.add(letM);
        const tom = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.010, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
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
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.008, 6, 14), sMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.052; wrap.add(ring);
      }
    } else {
      if (key === 'onion') {
        const oMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.55 });
        for (const ox of [-0.055, -0.018, 0.018, 0.055]) {
          const strip = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.005, 6, 10), oMat);
          strip.rotation.x = Math.PI / 2;
          strip.position.set(ox, 0.072, 0);
          wrap.add(strip);
        }
      } else if (key === 'veg') {
        const letM = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.012, 0.064), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }));
        letM.position.y = 0.044; wrap.add(letM);
      } else if (key === 'pickles') {
        const pMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.55 });
        for (const px of [-0.05, 0, 0.05]) {
          const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.007, 10), pMat);
          pk.position.set(px, 0.073, 0.01); wrap.add(pk);
        }
      } else if (key === 'ketchup' || key === 'mustard') {
        const sMat = new THREE.MeshStandardMaterial({ color: key === 'ketchup' ? 0xdc2626 : 0xeab308, roughness: 0.35 });
        const zOff = key === 'ketchup' ? -0.008 : 0.008;
        makeTube([
          [-0.072, 0.074, zOff - 0.01], [-0.036, 0.076, zOff + 0.012],
          [0, 0.074, zOff - 0.01], [0.036, 0.076, zOff + 0.012], [0.072, 0.074, zOff - 0.01]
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

function buildStaticCabinet(cx, yBot, cz, w, h, d, cabMat, doorMat, handleMat) {
  const grp = new THREE.Group();
  grp.position.set(cx, yBot, cz);
  state.scene.add(grp);
  addLocalBox(grp, w, h, d - 0.04, cabMat, 0, h / 2, -0.02, true);
  const dw = (w - 0.06) / 2;
  for (const side of [-1, 1]) {
    makeRoundedBox(dw - 0.01, h - 0.05, 0.03, 0.01, doorMat, side * (dw / 2 + 0.01), h / 2, d / 2 - 0.01, { parent: grp });
    addLocalBox(grp, 0.02, 0.16, 0.028, handleMat, side * 0.07, h / 2 + 0.12, d / 2 + 0.015, false);
  }
}

// ==========================================
// סגנון CSS נקי ומרווח לאתגר המנגל + מסך סוף משמרת
// ==========================================
function ensureGrillStyles() {
  const prev = document.getElementById('bbq-chef-styles');
  if (prev) prev.remove();
  const style = document.createElement('style');
  style.id = 'bbq-chef-styles';
  style.textContent = `
    #bbq-chef-ui {
      position: fixed; inset: 0; z-index: 55;
      pointer-events: none;
      display: flex; flex-direction: column; justify-content: space-between;
      padding: max(54px, calc(env(safe-area-inset-top) + 46px)) 10px max(12px, env(safe-area-inset-bottom));
      font-family: system-ui, -apple-system, sans-serif;
      direction: rtl;
      user-select: none; -webkit-user-select: none;
    }
    #bbq-chef-ui.hidden { display: none; }

    .bbq-top-wrap {
      pointer-events: auto;
      max-width: 520px; width: 100%; margin: 0 auto;
      display: flex; flex-direction: column; gap: 6px;
    }
    .bbq-header {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: rgba(15, 23, 42, 0.86);
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 12px; padding: 6px 10px;
      color: #f8fafc; backdrop-filter: blur(8px);
    }
    .bbq-streak-pill { font-size: 14px; font-weight: 900; color: #fde047; }
    .bbq-lives { font-size: 15px; letter-spacing: 2px; }
    .bbq-exit-btn {
      background: rgba(239,68,68,0.22); border: 1px solid #ef4444; color: #fecaca;
      border-radius: 9px; padding: 4px 10px; font-size: 13px; font-weight: 800; cursor: pointer;
    }

    .bbq-orders-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 7px;
    }
    .bbq-order-card {
      background: rgba(15, 23, 42, 0.90);
      border: 1.5px solid rgba(249, 115, 22, 0.78);
      border-radius: 14px; padding: 8px 10px 7px;
      color: #f8fafc; backdrop-filter: blur(8px);
      box-shadow: 0 8px 22px rgba(0,0,0,0.4);
      transition: border-color 0.2s;
    }
    .bbq-order-card.urgent {
      border-color: #ef4444;
      animation: bbqPulse 0.45s infinite alternate;
    }
    .bbq-order-guest { font-size: 11.5px; color: #fb923c; font-weight: 800; margin-bottom: 2px; }
    .bbq-order-title { font-size: 15px; font-weight: 900; display: flex; align-items: center; gap: 6px; margin-bottom: 5px; }
    .bbq-done-tag {
      font-size: 11px; padding: 1px 7px; border-radius: 999px;
      background: rgba(250,204,21,0.2); color: #fde047; font-weight: 800;
    }
    .bbq-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
    .bbq-chip {
      font-size: 11.5px; padding: 2px 7px; border-radius: 999px;
      background: rgba(255,255,255,0.11); color: #e2e8f0; font-weight: 700;
    }
    .bbq-chip.ok { background: rgba(34,197,94,0.28); color: #86efac; }
    .bbq-patience-bg {
      height: 5px; background: rgba(255,255,255,0.12); border-radius: 999px; overflow: hidden;
    }
    .bbq-patience-fill {
      height: 100%; width: 100%; background: #22c55e; border-radius: 999px;
      transition: width 0.1s linear;
    }

    .bbq-feedback {
      padding: 6px 10px; border-radius: 11px;
      font-size: 13px; font-weight: 800; text-align: center;
      background: rgba(15, 23, 42, 0.90); color: #e0f2fe;
      border: 1px solid rgba(56,189,248,0.4);
      display: none; backdrop-filter: blur(8px);
    }
    .bbq-feedback.show { display: block; }
    .bbq-feedback.good { background: rgba(20, 83, 45, 0.92); color: #bbf7d0; border-color: #22c55e; }
    .bbq-feedback.bad { background: rgba(127, 29, 29, 0.92); color: #fecaca; border-color: #ef4444; }

    .bbq-bottom-wrap {
      pointer-events: auto;
      max-width: 520px; width: 100%; margin: 0 auto;
      display: flex; flex-direction: column; gap: 7px;
    }
    .bbq-grill-row {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px;
    }
    .bbq-slot-card {
      border: 1.5px solid rgba(148,163,184,0.32);
      background: rgba(15, 23, 42, 0.88);
      border-radius: 14px; padding: 8px 6px;
      color: #e2e8f0; text-align: center;
      cursor: pointer; backdrop-filter: blur(6px);
      display: flex; flex-direction: column; gap: 5px;
      transition: transform 0.08s, border-color 0.15s, background 0.15s;
    }
    .bbq-slot-card:active:not(:disabled) { transform: scale(0.96); }
    .bbq-slot-card:disabled { opacity: 0.45; cursor: default; }
    .bbq-slot-card.flip-ready { border-color: #f97316; background: rgba(124, 45, 18, 0.55); }
    .bbq-slot-card.serve-ready { border-color: #22c55e; background: rgba(20, 83, 45, 0.65); }
    .bbq-slot-card.burning {
      border-color: #ef4444; background: rgba(127, 29, 29, 0.72);
      animation: bbqPulse 0.42s infinite alternate;
    }
    @keyframes bbqPulse {
      from { box-shadow: 0 0 0 rgba(239,68,68,0.2); }
      to { box-shadow: 0 0 14px rgba(239,68,68,0.85); }
    }
    .bbq-slot-top { font-size: 12px; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bbq-bar-track {
      position: relative; height: 8px; background: rgba(255,255,255,0.14);
      border-radius: 999px; overflow: hidden;
    }
    .bbq-bar-fill { height: 100%; width: 0%; border-radius: 999px; transition: width 0.07s linear; }
    .bbq-bar-tick {
      position: absolute; top: 0; bottom: 0; width: 2px; background: rgba(255,255,255,0.55); pointer-events: none;
    }
    .bbq-slot-act { font-size: 11.5px; font-weight: 800; color: #f8fafc; }

    .bbq-controls-box {
      background: rgba(15, 23, 42, 0.92);
      border: 1.5px solid rgba(255,255,255,0.14);
      border-radius: 16px; padding: 8px;
      display: flex; flex-direction: column; gap: 7px;
      backdrop-filter: blur(8px);
    }
    .bbq-btn-row { display: flex; gap: 6px; }
    .bbq-btn {
      flex: 1; border: none; border-radius: 12px; padding: 11px 6px;
      font-size: 14px; font-weight: 900; cursor: pointer;
      background: #334155; color: #f8fafc;
      transition: transform 0.08s, background 0.15s;
    }
    .bbq-btn:active { transform: scale(0.95); }
    .bbq-btn.meat { background: #ea580c; }
    .bbq-btn.fan { background: #0284c7; }
    .bbq-btn.fan.cold { background: #0369a1; box-shadow: 0 0 0 2px #38bdf8; }
    .bbq-btn.top-btn { padding: 10px 4px; font-size: 17px; }
    .bbq-btn.top-on { background: #15803d; box-shadow: inset 0 0 0 2px #86efac; }
    .bbq-btn.serve { background: #16a34a; flex: 1.8; font-size: 15px; }
    .bbq-btn.trash { background: #991b1b; flex: 0.6; font-size: 16px; }

    .bbq-gameover-backdrop {
      position: fixed; inset: 0; z-index: 60;
      background: rgba(2, 6, 23, 0.68);
      backdrop-filter: blur(6px);
      display: flex; align-items: center; justify-content: center;
      padding: 18px; pointer-events: auto;
    }
    .bbq-gameover-backdrop.hidden { display: none; }
    .bbq-gameover-card {
      width: min(340px, 92vw);
      background: #0f172a;
      border: 2px solid #f97316;
      border-radius: 20px;
      padding: 20px 18px;
      text-align: center;
      color: #f8fafc;
      box-shadow: 0 18px 44px rgba(0,0,0,0.6);
      display: flex; flex-direction: column; gap: 10px;
    }
    .bbq-go-title { font-size: 22px; font-weight: 900; color: #fb923c; }
    .bbq-go-score { font-size: 32px; font-weight: 900; color: #fde047; }
    .bbq-go-quip { font-size: 14px; color: #cbd5e1; line-height: 1.45; }
    .bbq-go-btns { display: flex; gap: 8px; margin-top: 6px; }
  `;
  document.head.appendChild(style);
}

// ==========================================
// מטבח החוץ, אתגר המנגל, שולחן האוכל (עם לימונדה) והגרילנדות
// ==========================================
export function buildOutdoorKitchenAndDining(mats, paverMat, _nightEmissives) {
  ensureGrillStyles();
  const { oak, darkWood, matteBlack, chrome, glass } = mats;
  const deckTopY = 0.08;

  const slateTopMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.34, metalness: 0.18 });
  const cabBodyMat = new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.78 });
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });

  const kx = -4.4, kz = -14.1;
  const counterH = 0.86;
  const gTopY = deckTopY + counterH + 0.06; // 1.00

  // --- 1. מבנה הדלפק והארונות ---
  makeWorldBox(0.24, counterH, 0.74, paverMat, kx - 1.82, deckTopY + counterH / 2, kz, 1.4, true, true);
  makeWorldBox(0.24, counterH, 0.74, paverMat, kx + 1.82, deckTopY + counterH / 2, kz, 1.4, true, true);
  makeRoundedBox(3.96, 0.06, 0.82, 0.02, slateTopMat, kx, deckTopY + counterH + 0.03, kz, { col: true });
  addCollider(kx, deckTopY + counterH / 2, kz, 3.84, counterH, 0.74);

  buildStaticCabinet(kx - 0.85, deckTopY, kz, 1.66, counterH, 0.70, cabBodyMat, darkWood, chrome);
  buildStaticCabinet(kx + 0.85, deckTopY, kz, 1.66, counterH, 0.70, cabBodyMat, darkWood, chrome);

  // --- מנהל אנימציות קשת וקפיצה ---
  const activeTweens = [];
  const cancelTweensFor = (mesh) => {
    for (let i = activeTweens.length - 1; i >= 0; i--) {
      if (activeTweens[i].mesh === mesh) activeTweens.splice(i, 1);
    }
  };
  const addArcAnim = (mesh, from, to, arcH, dur, onDone) => {
    cancelTweensFor(mesh);
    const start = from.clone();
    const end = to.clone();
    activeTweens.push({
      mesh, t: 0, dur,
      update: (u) => {
        mesh.position.lerpVectors(start, end, u);
        mesh.position.y += Math.sin(u * Math.PI) * arcH;
      },
      onDone
    });
  };
  const addBounceAnim = (mesh, dur = 0.22) => {
    cancelTweensFor(mesh);
    activeTweens.push({
      mesh, t: 0, dur,
      update: (u) => {
        const s = 1 + Math.sin(u * Math.PI) * 0.20;
        mesh.scale.set(s, 1 / Math.sqrt(s), s);
      },
      onDone: () => mesh.scale.set(1, 1, 1)
    });
  };

  // --- 2. מנגל גחלים, להבות, מנפנף, קרש, תוספות וצלחת הגשה ---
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
  makeRoundedBox(0.24, 0.014, 0.28, 0.006, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }), 0, 0, 0, { parent: fanGrp });
  addLocalBox(fanGrp, 0.04, 0.018, 0.11, new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.5 }), 0, 0, 0.17, false);

  const boardX = -4.08, boardZ = -13.94;
  const boardPos = new THREE.Vector3(boardX, gTopY + 0.032, boardZ);
  makeRoundedBox(0.58, 0.032, 0.34, 0.015, oak, boardX, gTopY + 0.016, boardZ);

  [
    { x: -4.34, col: 0x92400e },
    { x: -4.08, col: 0x22c55e },
    { x: -3.82, col: 0x4d7c0f }
  ].forEach(({ x, col }) => {
    const tGrp = new THREE.Group();
    tGrp.position.set(x, gTopY, -14.34);
    state.scene.add(tGrp);
    makeRoundedBox(0.20, 0.045, 0.18, 0.01, trayMat, 0, 0.022, 0, { parent: tGrp });
    const fill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
    fill.position.y = 0.04; tGrp.add(fill);
  });

  const sauceBottles = {};
  [
    { key: 'ketchup', z: -14.24, col: 0xdc2626 },
    { key: 'mustard', z: -14.00, col: 0xeab308 }
  ].forEach(({ key, z, col }) => {
    const bGrp = new THREE.Group();
    const home = new THREE.Vector3(-3.58, gTopY, z);
    bGrp.position.copy(home);
    state.scene.add(bGrp);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.13, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    body.position.y = 0.065; body.castShadow = true; bGrp.add(body);
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    nozzle.position.y = 0.15; bGrp.add(nozzle);
    sauceBottles[key] = { grp: bGrp, home, animTimer: null };
  });

  const servX = -3.05, servZ = -13.94;
  const platePos = new THREE.Vector3(servX, gTopY + 0.024, servZ);
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.13, 0.022, 18),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
  );
  plate.position.set(servX, gTopY + 0.011, servZ);
  plate.receiveShadow = true;
  state.scene.add(plate);

  // --- 3. לוח שיאים תלת-ממדי ליד המנגל ---
  const obCv = document.createElement('canvas');
  obCv.width = 512; obCv.height = 320;
  const octx = obCv.getContext('2d');
  const obTex = new THREE.CanvasTexture(obCv);
  obTex.colorSpace = THREE.SRGBColorSpace;

  makeRoundedBox(0.86, 0.54, 0.04, 0.015, darkWood, servX, gTopY + 0.42, -14.42);
  makeBox(0.05, 0.16, 0.04, matteBlack, servX - 0.28, gTopY + 0.08, -14.42, false, true);
  makeBox(0.05, 0.16, 0.04, matteBlack, servX + 0.28, gTopY + 0.08, -14.42, false, true);
  const obScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.46), new THREE.MeshBasicMaterial({ map: obTex }));
  obScreen.position.set(servX, gTopY + 0.42, -14.398);
  state.scene.add(obScreen);

  let bestShift = Number(localStorage.getItem('hs_bbq_best') || 0);
  const drawYardScoreboard = () => {
    octx.fillStyle = '#181c22';
    octx.fillRect(0, 0, 512, 320);
    octx.strokeStyle = '#f97316';
    octx.lineWidth = 8;
    octx.strokeRect(6, 6, 500, 308);
    octx.textAlign = 'center';

    octx.fillStyle = '#facc15'; octx.font = 'bold 36px sans-serif';
    octx.fillText('🔥 מנגל וילה 26', 256, 84);
    octx.fillStyle = '#38bdf8'; octx.font = 'bold 42px sans-serif';
    octx.fillText(`שיא משמרת: ${bestShift} 🏆`, 256, 174);
    octx.fillStyle = '#94a3b8'; octx.font = '24px sans-serif';
    octx.fillText('כשר למהדרין · על גחלים', 256, 250);
    obTex.needsUpdate = true;
  };
  drawYardScoreboard();

  // --- 4. לוגיקת אתגר המנגל (3 לבבות + סבלנות אורחים + קושי הדרגתי) ---
  const GUESTS = [
    { name: 'אבא (מבין בבשר)', ok: '👏 "סוף סוף מישהו יודע לעבוד על גחלים"', bad: '🤨 "בפעם הבאה תן לי את המלקחיים"', left: '😤 אבא התייאש והלך להכין סנדוויץ׳' },
    { name: 'החבר מהבריכה', ok: '🏊 "בול מה שהייתי צריך אחרי 3 בריכות"', bad: '🏊 "המים בבריכה היו יותר מדויקים מזה"', left: '🏊 החבר מהבריכה ויתר וחזר לשחות' },
    { name: 'השכן מעבר לגדר', ok: '🏡 "טוב, סולח על העשן. יצא פגז"', bad: '🏡 "עשית את כל העשן הזה בשביל זה?"', left: '🏡 השכן איבד סבלנות והזמין וולט' },
    { name: 'הדוד המבקר', ok: '🧐 "מודה — אפילו לי אין תלונות. 9.8"', bad: '🧐 "טעים, אם מתעלמים ממה שביקשתי"', left: '🧐 הדוד כתב עליך ביקורת של כוכב אחד והלך' },
    { name: 'האורח מהערסל', ok: '🌿 "קמתי מהערסל בשביל זה — שווה כל צעד"', bad: '🌿 "חוזר לערסל, תעיר אותי כשיצא טוב"', left: '🌿 האורח נרדם חזרה בערסל' }
  ];

  const FAN_QUIPS = [
    '💨 וואוש! עכשיו זה מנגל של יום העצמאות',
    '💨 הגחלים מתעוררות לחיים',
    '💨 טכניקת מפרק של מנגליסט ותיק',
    '💨 עוד קצת נפנוף ואנחנו מתיכים כאן פלדה'
  ];
  const fanQ = { i: 0 };

  let chefMode = false;
  let gameOver = false;
  let shiftScore = 0;
  let lives = 3;
  let nextOrderId = 1;
  let activeOrders = [];
  let boardDish = null;
  let boardBusy = false;
  let coalHeat = 0.85;
  let fanAnim = 0;
  let feedbackTimer = null;

  // מצלמה משוכה אחורה ומכוונת נמוך כדי שהמנגל והבשרים יישבו במרכז החלון הפתוח
  const chefCamPos = new THREE.Vector3(-4.58, 2.38, -11.30);
  const chefCamLook = new THREE.Vector3(-4.58, 0.72, -14.08);

  const showChefFeedback = (msg, tone = 'info') => {
    const el = document.getElementById('bbq-ui-fb');
    if (!el) return;
    el.textContent = msg;
    el.className = `bbq-feedback show ${tone}`;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => el.classList.remove('show'), 2800);
  };

  const getTargetOrderCount = () => (shiftScore >= 2 ? 2 : 1);

  const createOrder = () => {
    const usedNames = new Set(activeOrders.map((o) => o.guest.name));
    const availGuests = GUESTS.filter((g) => !usedNames.has(g.name));
    const guest = (availGuests.length ? availGuests : GUESTS)[Math.floor(Math.random() * (availGuests.length || GUESTS.length))];
    const dishType = Math.random() < 0.55 ? 'burger' : 'hotdog';
    const doneness = shiftScore === 0 ? 'medium' : (Math.random() < 0.55 ? 'medium' : 'welldone');

    const pool = ['onion', 'veg', 'pickles', 'ketchup', 'mustard'];
    const numTops = shiftScore === 0 ? 1 : shiftScore < 3 ? (Math.random() < 0.5 ? 1 : 2) : shiftScore < 6 ? 2 : (Math.random() < 0.5 ? 2 : 3);
    const toppings = [];
    while (toppings.length < numTops) {
      const k = pool[Math.floor(Math.random() * pool.length)];
      if (!toppings.includes(k)) toppings.push(k);
    }
    // סבלנות נדיבה בהתחלה שיורדת בהדרגה עם הניקוד
    const maxTime = Math.max(24, 46 - shiftScore * 2.2);
    return { id: nextOrderId++, guest, dishType, doneness, toppings, timeLeft: maxTime, maxTime, warned: false };
  };

  const refillOrders = () => {
    const target = getTargetOrderCount();
    while (activeOrders.length < target) {
      activeOrders.push(createOrder());
    }
    refreshChefUI();
  };

  // --- בניית ה-HUD + מסך סוף משמרת ---
  const oldUI = document.getElementById('bbq-chef-ui');
  if (oldUI) oldUI.remove();

  const chefUI = document.createElement('div');
  chefUI.id = 'bbq-chef-ui';
  chefUI.className = 'hidden';
  chefUI.innerHTML = `
    <div class="bbq-top-wrap">
      <div class="bbq-header">
        <div class="bbq-streak-pill" id="bbq-ui-streak">🔥 מנות: 0</div>
        <div class="bbq-lives" id="bbq-ui-lives">❤️❤️❤️</div>
        <button class="bbq-exit-btn" id="bbq-ui-exit">✖ יציאה</button>
      </div>
      <div class="bbq-orders-grid" id="bbq-orders-grid"></div>
      <div class="bbq-feedback" id="bbq-ui-fb"></div>
    </div>

    <div class="bbq-bottom-wrap">
      <div class="bbq-grill-row">
        ${[0, 1, 2].map((i) => `
          <button class="bbq-slot-card" id="bbq-slot-${i}" disabled>
            <div class="bbq-slot-top" id="bbq-slot-t-${i}">עמדה ${i + 1}</div>
            <div class="bbq-bar-track">
              <div class="bbq-bar-fill" id="bbq-slot-b-${i}"></div>
              <div class="bbq-bar-tick" style="left:29%"></div>
              <div class="bbq-bar-tick" style="left:65%"></div>
            </div>
            <div class="bbq-slot-act" id="bbq-slot-a-${i}">פנוי</div>
          </button>
        `).join('')}
      </div>

      <div class="bbq-controls-box">
        <div class="bbq-btn-row">
          <button class="bbq-btn meat" id="bbq-add-burger">🥩 +קציצה</button>
          <button class="bbq-btn meat" id="bbq-add-hotdog">🌭 +נקניקייה</button>
          <button class="bbq-btn fan" id="bbq-fan-btn">💨 נפנף</button>
        </div>
        <div class="bbq-btn-row" id="bbq-board-row" style="display:none;">
          <button class="bbq-btn top-btn" data-top="onion" title="בצל מטוגן">🧅</button>
          <button class="bbq-btn top-btn" data-top="veg" title="חסה ועגבנייה">🥬</button>
          <button class="bbq-btn top-btn" data-top="pickles" title="חמוצים">🥒</button>
          <button class="bbq-btn top-btn" data-top="ketchup" title="קטשופ">🍅</button>
          <button class="bbq-btn top-btn" data-top="mustard" title="חרדל">🟡</button>
          <button class="bbq-btn trash" id="bbq-trash-btn" title="זרוק">🗑️</button>
          <button class="bbq-btn serve" id="bbq-serve-btn">🍽️ הגש!</button>
        </div>
      </div>
    </div>

    <div class="bbq-gameover-backdrop hidden" id="bbq-go-modal">
      <div class="bbq-gameover-card">
        <div class="bbq-go-title">🔥 המשמרת נגמרה!</div>
        <div class="bbq-go-score" id="bbq-go-score">0 מנות</div>
        <div class="bbq-go-quip" id="bbq-go-quip"></div>
        <div class="bbq-go-btns">
          <button class="bbq-btn meat" id="bbq-go-retry">🔥 סיבוב חדש</button>
          <button class="bbq-btn" id="bbq-go-exit">✖ יציאה</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(chefUI);

  function refreshChefUI() {
    if (!chefMode) return;
    document.getElementById('bbq-ui-streak').textContent = shiftScore >= 4 ? `🔥 לוהט: ${shiftScore}` : `🔥 מנות: ${shiftScore}`;
    document.getElementById('bbq-ui-lives').textContent = '❤️'.repeat(lives) + '🖤'.repeat(Math.max(0, 3 - lives));

    const addedSet = boardDish ? boardDish.toppings : new Set();
    const grid = document.getElementById('bbq-orders-grid');
    grid.innerHTML = activeOrders.map((ord) => {
      const icon = ord.dishType === 'burger' ? '🍔 המבורגר' : '🌭 נקניקייה';
      const matchDish = boardDish && boardDish.dishType === ord.dishType;
      const chips = ord.toppings.map((k) => {
        const has = matchDish && addedSet.has(k);
        return `<span class="bbq-chip ${has ? 'ok' : ''}">${TOPPING_EMOJI[k]} ${TOPPING_NAMES[k]}${has ? ' ✓' : ''}</span>`;
      }).join('');
      const pct = Math.max(0, Math.min(100, (ord.timeLeft / ord.maxTime) * 100));
      const barCol = pct > 45 ? '#22c55e' : pct > 22 ? '#f59e0b' : '#ef4444';
      return `
        <div class="bbq-order-card ${pct <= 22 ? 'urgent' : ''}" id="bbq-ord-card-${ord.id}">
          <div class="bbq-order-guest">${ord.guest.name}</div>
          <div class="bbq-order-title"><span>${icon}</span><span class="bbq-done-tag">${DONENESS_HE[ord.doneness]}</span></div>
          <div class="bbq-chips">${chips}</div>
          <div class="bbq-patience-bg">
            <div class="bbq-patience-fill" id="bbq-ord-bar-${ord.id}" style="width:${pct}%;background:${barCol};"></div>
          </div>
        </div>
      `;
    }).join('');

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
    boardDish = null;
    refreshChefUI();
  };

  const clearAllGrill = () => {
    grillSlots.forEach((sl) => {
      if (sl.item) {
        state.scene.remove(sl.item.mesh);
        sl.item = null;
      }
      sl.smokePuffs.forEach((p) => { p.visible = false; });
    });
    clearBoardDish();
    boardBusy = false;
  };

  const triggerGameOver = () => {
    gameOver = true;
    const isRecord = shiftScore > bestShift;
    if (isRecord) {
      bestShift = shiftScore;
      localStorage.setItem('hs_bbq_best', String(bestShift));
      drawYardScoreboard();
    }
    [280, 220, 160].forEach((f, i) => playSimpleTone(f, f * 0.9, 0.16, 0.08, 'sawtooth', i * 0.11));

    const rank = shiftScore === 0
      ? 'אולי עדיף להזמין פיצה הערב.'
      : shiftScore < 3
        ? 'עוזר מנפנף — יש פוטנציאל, אבל החבר׳ה עדיין רעבים.'
        : shiftScore < 6
          ? 'מנגליסט שכונתי מכובד. אבא מהנהן באישור.'
          : 'אגדת הגחלים של וילה 26! השכנים מוחאים כפיים.';

    document.getElementById('bbq-go-score').textContent = isRecord ? `🏆 שיא חדש: ${shiftScore}!` : `${shiftScore} מנות הוגשו`;
    document.getElementById('bbq-go-quip').textContent = rank;
    document.getElementById('bbq-go-modal').classList.remove('hidden');
  };

  const loseLife = (msg) => {
    lives = Math.max(0, lives - 1);
    playSimpleTone(220, 130, 0.18, 0.08, 'sawtooth');
    showChefFeedback(msg, 'bad');
    refreshChefUI();
    if (lives <= 0) {
      triggerGameOver();
      return true;
    }
    return false;
  };

  const startFreshRound = () => {
    gameOver = false;
    shiftScore = 0;
    lives = 3;
    coalHeat = 0.88;
    activeOrders = [];
    clearAllGrill();
    document.getElementById('bbq-go-modal').classList.add('hidden');
    refillOrders();
    playSimpleTone(520, 780, 0.14, 0.07);
    showChefFeedback('🔥 הגחלים מוכנות! שים בשר על האש');
  };

  const launchMeatToGrill = (type) => {
    if (gameOver) return;
    const emptySlot = grillSlots.find((sl) => !sl.item);
    if (!emptySlot) {
      showChefFeedback('🔥 הרשת מלאה! הורד קודם משהו');
      return;
    }
    const obj = type === 'burger' ? makePattyMesh() : makeSausageMesh();
    const spawnFrom = new THREE.Vector3(gx - 0.55, gTopY + 0.08, gz + 0.42);
    obj.mesh.position.copy(spawnFrom);
    state.scene.add(obj.mesh);

    const item = {
      meatType: type,
      baseName: type === 'burger' ? 'קציצה' : 'נקניקייה',
      mesh: obj.mesh,
      mat1: obj.mat1,
      mat2: obj.mat2,
      side1: 0,
      side2: 0,
      flipped: false,
      flipAnim: 0,
      inFlight: true,
      warnedBurn: false
    };
    emptySlot.item = item;

    addArcAnim(obj.mesh, spawnFrom, emptySlot.pos, 0.28, 0.26, () => {
      item.inFlight = false;
      addBounceAnim(obj.mesh, 0.16);
    });
    playSimpleTone(300, 460, 0.10, 0.06);
  };

  const handleSlotTap = (idx) => {
    if (gameOver) return;
    const slot = grillSlots[idx];
    const it = slot.item;
    if (!it || it.inFlight || it.flipAnim > 0) return;

    if (!it.flipped) {
      if (it.side1 < 0.22) {
        showChefFeedback('⏳ תן לצד א׳ שנייה לתפוס צבע');
        return;
      }
      it.flipped = true;
      it.flipAnim = 1.0;
      playSimpleTone(360, 520, 0.09, 0.06);
      if (it.side1 >= 1.22) showChefFeedback('💀 צד א׳ כבר פחם, אבל אופטימיות זה חשוב', 'bad');
      return;
    }

    const d = computeDoneness(it.side1, it.side2);
    if (d === 'burnt') {
      slot.item = null;
      state.scene.remove(it.mesh);
      playSimpleTone(180, 110, 0.12, 0.06, 'sawtooth');
      showChefFeedback('🗑️ הגחל נזרק לפח');
      return;
    }
    if (d === 'raw') {
      showChefFeedback('⏳ עוד רגע על האש — צד ב׳ עדיין נא');
      return;
    }
    if (boardDish || boardBusy) {
      showChefFeedback('🔪 הקרש תפוס — הגש או זרוק קודם את המנה');
      return;
    }

    slot.item = null;
    boardBusy = true;
    const startPos = it.mesh.position.clone();
    addArcAnim(it.mesh, startPos, boardPos, 0.34, 0.28, () => {
      state.scene.remove(it.mesh);
      boardBusy = false;
      const dishObj = makeAssembledDish(it.meatType, d);
      dishObj.mesh.position.copy(boardPos);
      state.scene.add(dishObj.mesh);
      addBounceAnim(dishObj.mesh, 0.24);
      boardDish = {
        mesh: dishObj.mesh,
        dishType: it.meatType,
        doneness: d,
        toppings: new Set(),
        addVisualTopping: dishObj.addVisualTopping
      };
      playSimpleTone(520, 740, 0.11, 0.06, 'triangle');
      refreshChefUI();
    });
  };

  const addToppingToBoard = (key) => {
    if (gameOver || !boardDish) return;
    if (boardDish.toppings.has(key)) {
      showChefFeedback(`${TOPPING_EMOJI[key]} כבר שמת ${TOPPING_NAMES[key]}`);
      return;
    }
    boardDish.toppings.add(key);
    const wrap = boardDish.addVisualTopping(key);
    if (wrap) {
      wrap.position.y = 0.16;
      activeTweens.push({
        mesh: wrap, t: 0, dur: 0.18,
        update: (u) => { wrap.position.y = 0.16 * (1 - u * u); },
        onDone: () => { wrap.position.y = 0; addBounceAnim(boardDish.mesh, 0.14); }
      });
    }
    if (sauceBottles[key]) {
      const sb = sauceBottles[key];
      if (sb.animTimer) clearTimeout(sb.animTimer);
      const hover = new THREE.Vector3(boardX, gTopY + 0.30, boardZ);
      addArcAnim(sb.grp, sb.grp.position.clone(), hover, 0.10, 0.16, () => {
        sb.grp.rotation.z = Math.PI;
        sb.animTimer = setTimeout(() => {
          sb.grp.rotation.z = 0;
          addArcAnim(sb.grp, sb.grp.position.clone(), sb.home, 0.08, 0.18);
        }, 120);
      });
    }
    playSimpleTone(540, 700, 0.08, 0.05);
    refreshChefUI();
  };

  const evaluateDish = (dish) => {
    if (gameOver) return;
    const isExactMatch = (ord) => (
      ord.dishType === dish.dishType &&
      ord.doneness === dish.doneness &&
      ord.toppings.length === dish.toppings.size &&
      ord.toppings.every((k) => dish.toppings.has(k))
    );

    const matchIdx = activeOrders.findIndex(isExactMatch);
    if (matchIdx !== -1) {
      const doneOrder = activeOrders.splice(matchIdx, 1)[0];
      shiftScore++;
      if (shiftScore > bestShift) {
        bestShift = shiftScore;
        localStorage.setItem('hs_bbq_best', String(bestShift));
        drawYardScoreboard();
      }
      [523.25, 659.25, 783.99].forEach((f, i) => playSimpleTone(f, f, 0.12, 0.07, 'triangle', i * 0.055));

      const milestone = shiftScore === 2
        ? '🔥 מתחממים! מעכשיו 2 הזמנות במקביל'
        : shiftScore === 5
          ? '👑 5 מנות! שף הגחלים הרשמי של הווילה'
          : doneOrder.guest.ok;
      showChefFeedback(milestone, 'good');
      refillOrders();
      return;
    }

    const refOrder = activeOrders.find((o) => o.dishType === dish.dishType) || activeOrders[0];
    let reason = '';
    if (dish.dishType !== refOrder.dishType) {
      reason = refOrder.dishType === 'burger' ? 'ביקשתי המבורגר!' : 'ביקשתי נקניקייה!';
    } else if (dish.doneness !== refOrder.doneness) {
      reason = `ביקשתי ${DONENESS_HE[refOrder.doneness]}, יצא ${DONENESS_HE[dish.doneness]}`;
    } else {
      const missing = refOrder.toppings.filter((k) => !dish.toppings.has(k));
      const extra = [...dish.toppings].filter((k) => !refOrder.toppings.includes(k));
      reason = missing.length ? `חסר ${TOPPING_NAMES[missing[0]]}!` : `ביקשתי בלי ${TOPPING_NAMES[extra[0]]}!`;
    }

    loseLife(`😬 ${reason} · ${refOrder.guest.bad}`);
  };

  const triggerFan = () => {
    if (gameOver) return;
    coalHeat = Math.min(1.32, coalHeat + 0.36);
    fanAnim = 0.68;
    playSimpleTone(220, 440, 0.14, 0.07, 'sine');
    showChefFeedback(coalHeat > 1.16 ? '🔥 להבות! זהירות שלא יישרף' : pickQuip(FAN_QUIPS, fanQ));
    fanSparks.forEach((sp) => {
      sp.mesh.position.set(gx + (Math.random() - 0.5) * 0.75, gTopY + 0.14, gz + (Math.random() - 0.5) * 0.32);
      sp.vel.set((Math.random() - 0.5) * 0.9, 1.0 + Math.random() * 1.1, (Math.random() - 0.5) * 0.7);
      sp.life = 0.45 + Math.random() * 0.35;
      sp.mesh.visible = true;
    });
  };

  // חיבור אירועי כפתורים ב-HUD
  document.getElementById('bbq-ui-exit').onclick = (e) => { e.stopPropagation(); exitChefMode(); };
  document.getElementById('bbq-go-retry').onclick = (e) => { e.stopPropagation(); startFreshRound(); };
  document.getElementById('bbq-go-exit').onclick = (e) => { e.stopPropagation(); exitChefMode(); };
  document.getElementById('bbq-add-burger').onclick = (e) => { e.stopPropagation(); launchMeatToGrill('burger'); };
  document.getElementById('bbq-add-hotdog').onclick = (e) => { e.stopPropagation(); launchMeatToGrill('hotdog'); };
  document.getElementById('bbq-fan-btn').onclick = (e) => { e.stopPropagation(); triggerFan(); };
  [0, 1, 2].forEach((i) => {
    document.getElementById(`bbq-slot-${i}`).onclick = (e) => { e.stopPropagation(); handleSlotTap(i); };
  });
  document.querySelectorAll('#bbq-board-row [data-top]').forEach((btn) => {
    btn.onclick = (e) => { e.stopPropagation(); addToppingToBoard(btn.dataset.top); };
  });
  document.getElementById('bbq-trash-btn').onclick = (e) => {
    e.stopPropagation();
    clearBoardDish();
    playSimpleTone(200, 130, 0.1, 0.05);
    showChefFeedback('🗑️ המנה נזרקה לפח');
  };
  document.getElementById('bbq-serve-btn').onclick = (e) => {
    e.stopPropagation();
    if (gameOver || !boardDish || boardBusy) return;
    const dishToServe = boardDish;
    boardDish = null;
    boardBusy = true;
    refreshChefUI();
    addArcAnim(dishToServe.mesh, boardPos, platePos, 0.34, 0.28, () => {
      state.scene.remove(dishToServe.mesh);
      boardBusy = false;
      evaluateDish(dishToServe);
    });
  };

  const setWorldControlsVisible = (visible) => {
    ['joy-zone', 'right-controls'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.visibility = visible ? '' : 'hidden';
    });
  };

  const enterChefMode = () => {
    if (chefMode) return;
    chefMode = true;
    state.inComputer = true;
    setWorldControlsVisible(false);
    chefUI.classList.remove('hidden');
    startFreshRound();
  };

  const exitChefMode = () => {
    if (!chefMode) return;
    chefMode = false;
    gameOver = false;
    state.inComputer = false;
    setWorldControlsVisible(true);
    clearAllGrill();
    activeOrders = [];
    document.getElementById('bbq-go-modal').classList.add('hidden');
    chefUI.classList.add('hidden');
    drawYardScoreboard();
    showToast('🥩 יצאת מאתגר המנגל');
  };

  window.addEventListener('keydown', (e) => {
    if (chefMode && e.code === 'Escape') exitChefMode();
  });
  const rescueBtn = document.getElementById('btn-rescue');
  if (rescueBtn) rescueBtn.addEventListener('click', exitChefMode);

  // אינטראקציה יחידה על כל אזור המנגל והדלפק
  const kitchenHit = makeBox(4.15, 1.65, 1.15, new THREE.MeshBasicMaterial({ visible: false }), kx, deckTopY + 0.84, kz, false, false);
  registerInteractable(kitchenHit, '🔥 התחל אתגר מנגל', enterChefMode, 5.2);

  // --- 5. שולחן אוכל חיצוני + עמדת לימונדה ---
  const tx = -4.3, tz = -10.9;
  const tableTopY = deckTopY + 0.76 + 0.035; // 0.875
  makeRoundedBox(2.05, 0.07, 0.96, 0.025, oak, tx, deckTopY + 0.76, tz, { col: true });
  for (const lx of [-0.82, 0.82]) {
    makeBox(0.07, 0.74, 0.76, matteBlack, tx + lx, deckTopY + 0.37, tz, false, true);
  }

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

  const pitchX = tx - 0.10, pitchZ = tz;
  const pitcherGrp = new THREE.Group();
  pitcherGrp.position.set(pitchX, tableTopY, pitchZ);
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
    new THREE.Vector3(tx + 0.22, tableTopY, tz + 0.14),
    new THREE.Vector3(tx + 0.22, tableTopY, tz - 0.14)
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

  registerInteractable(
    pitcherGrp,
    () => (pourTimer > 0 ? '🍋 מוזג...' : '🍋 מזוג לימונדה'),
    () => {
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
        target = cups.find((c) => !c.filled && !c.held && c.mesh.position.distanceTo(pitcherGrp.position) < 1.2);
      }
      if (!target) {
        showToast('🍋 הכוסות כבר מלאות עד השפה');
        return;
      }
      pourTargetCup = target;
      pourTimer = 1.05;
      pourStream.position.set(target.mesh.position.x, tableTopY + 0.16, target.mesh.position.z);
      pourStream.visible = true;
      playSimpleTone(380, 620, 0.30, 0.06, 'sine');
    },
    4.5
  );

  // --- 6. לולאת עדכון ---
  const smokeWhite = new THREE.Color(0xe2e8f0);
  const smokeDark = new THREE.Color(0x1f2937);
  const barColorFor = (prog) => (
    prog < 0.36 ? '#f87171' : prog < 0.82 ? '#22c55e' : prog < 1.22 ? '#f59e0b' : '#ef4444'
  );

  addUpdater((dt, t) => {
    if (chefMode && state.camera) {
      state.camera.position.lerp(chefCamPos, Math.min(1, dt * 8));
      state.camera.lookAt(chefCamLook);
    }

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

    if (fanAnim > 0) {
      fanAnim = Math.max(0, fanAnim - dt);
      const u = 1 - fanAnim / 0.68;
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

    // טיימר סבלנות של האורחים במצב שף
    if (chefMode && !gameOver) {
      let expiredIdx = -1;
      for (let i = 0; i < activeOrders.length; i++) {
        const ord = activeOrders[i];
        ord.timeLeft = Math.max(0, ord.timeLeft - dt);
        const pct = (ord.timeLeft / ord.maxTime) * 100;
        const barEl = document.getElementById(`bbq-ord-bar-${ord.id}`);
        const cardEl = document.getElementById(`bbq-ord-card-${ord.id}`);
        if (barEl) {
          barEl.style.width = `${pct}%`;
          barEl.style.background = pct > 45 ? '#22c55e' : pct > 22 ? '#f59e0b' : '#ef4444';
        }
        if (cardEl) cardEl.classList.toggle('urgent', pct <= 22);
        if (pct <= 22 && !ord.warned) {
          ord.warned = true;
          playSimpleTone(480, 480, 0.08, 0.05);
          showChefFeedback(`⏰ ${ord.guest.name} מתחיל לאבד סבלנות!`, 'bad');
        }
        if (ord.timeLeft <= 0 && expiredIdx === -1) expiredIdx = i;
      }

      if (expiredIdx !== -1) {
        const lost = activeOrders.splice(expiredIdx, 1)[0];
        const ended = loseLife(lost.guest.left);
        if (!ended) refillOrders();
      }
    }

    // חום הגחלים ועקומת קושי הדרגתית
    if (chefMode && !gameOver) {
      const heatDecay = 0.012 + Math.min(0.024, shiftScore * 0.003);
      coalHeat = Math.max(0.30, coalHeat - dt * heatDecay);
      const fanBtn = document.getElementById('bbq-fan-btn');
      if (fanBtn) {
        const heatLbl = coalHeat < 0.55 ? 'חלש' : coalHeat < 1.08 ? 'חם' : 'לוהט!';
        fanBtn.textContent = `💨 נפנף (${heatLbl})`;
        fanBtn.classList.toggle('cold', coalHeat < 0.55);
      }
    } else if (!chefMode) {
      coalHeat += (0.82 - coalHeat) * Math.min(1, dt * 2);
    }

    coalsMat.emissiveIntensity = coalHeat * 0.95 + Math.sin(t * 6.5) * 0.12;
    const showFlames = coalHeat > 1.05;
    grillFlames.forEach((fl, i) => {
      fl.visible = showFlames;
      if (showFlames) fl.scale.set(1, 0.7 + Math.sin(t * 16 + i * 2) * 0.35, 1);
    });

    const cookSpeed = (gameOver ? 0 : (0.095 + Math.min(0.065, shiftScore * 0.008))) * coalHeat;
    for (let i = 0; i < grillSlots.length; i++) {
      const sl = grillSlots[i];
      const it = sl.item;
      if (!it) {
        sl.smokePuffs.forEach((p) => { p.visible = false; });
        if (chefMode) {
          const card = document.getElementById(`bbq-slot-${i}`);
          card.disabled = true;
          card.className = 'bbq-slot-card';
          document.getElementById(`bbq-slot-t-${i}`).textContent = `עמדה ${i + 1}`;
          document.getElementById(`bbq-slot-b-${i}`).style.width = '0%';
          document.getElementById(`bbq-slot-a-${i}`).textContent = 'פנוי';
        }
        continue;
      }

      if (!it.inFlight) {
        if (!it.flipped) {
          it.side1 = Math.min(1.45, it.side1 + dt * cookSpeed);
          colorForProgress(it.meatType, it.side1, it.mat1.color);
        } else {
          it.side2 = Math.min(1.45, it.side2 + dt * cookSpeed);
          colorForProgress(it.meatType, it.side2, it.mat2.color);
        }

        if (it.flipAnim > 0) {
          it.flipAnim = Math.max(0, it.flipAnim - dt * 3.6);
          const u = 1 - it.flipAnim;
          it.mesh.rotation.x = u * Math.PI;
          it.mesh.position.y = sl.pos.y + Math.sin(u * Math.PI) * 0.22;
        } else {
          it.mesh.rotation.x = it.flipped ? Math.PI : 0;
          it.mesh.position.y = sl.pos.y;
        }
      }

      const activeProg = it.flipped ? it.side2 : it.side1;
      const burnFactor = THREE.MathUtils.clamp((activeProg - 0.85) / 0.37, 0, 1);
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

      if (activeProg >= 1.22 && !it.warnedBurn && !gameOver) {
        it.warnedBurn = true;
        playSimpleTone(180, 120, 0.14, 0.06, 'sawtooth');
        showChefFeedback(`💨 ריח של שרוף עולה מה${it.baseName}!`, 'bad');
      }

      if (chefMode) {
        const card = document.getElementById(`bbq-slot-${i}`);
        const titleEl = document.getElementById(`bbq-slot-t-${i}`);
        const barEl = document.getElementById(`bbq-slot-b-${i}`);
        const actEl = document.getElementById(`bbq-slot-a-${i}`);

        const icon = it.meatType === 'burger' ? '🥩' : '🌭';
        const d = computeDoneness(it.side1, it.side2);

        card.disabled = !!it.inFlight || gameOver;
        barEl.style.width = `${Math.min(100, (activeProg / 1.25) * 100)}%`;
        barEl.style.background = barColorFor(activeProg);

        if (!it.flipped) {
          titleEl.textContent = `${icon} צד א׳ · ${getSideLabel(it.side1)}`;
          const burning = it.side1 >= 1.05;
          const readyFlip = it.side1 >= 0.36;
          card.className = `bbq-slot-card ${burning ? 'burning' : readyFlip ? 'flip-ready' : ''}`;
          actEl.textContent = burning ? '🔥 הפוך מהר!' : '🔄 הפוך';
        } else {
          titleEl.textContent = `${icon} צד ב׳ · ${DONENESS_HE[d]}`;
          const burning = it.side2 >= 1.05 || d === 'burnt';
          const matchesAny = activeOrders.some((o) => o.dishType === it.meatType && o.doneness === d);
          card.className = `bbq-slot-card ${burning ? 'burning' : matchesAny ? 'serve-ready' : ''}`;
          actEl.textContent = d === 'burnt' ? '🗑️ זרוק (שרוף)' : d === 'raw' ? '⏳ נצלה...' : '🔪 לקרש!';
        }
      }
    }

    // מזיגת לימונדה על שולחן האוכל
    if (pourTimer > 0 && pourTargetCup) {
      pourTimer = Math.max(0, pourTimer - dt);
      const ptx = pourTargetCup.mesh.position.x - 0.14;
      const ptz = pourTargetCup.mesh.position.z;
      pitcherGrp.position.x += (ptx - pitcherGrp.position.x) * Math.min(1, dt * 8);
      pitcherGrp.position.z += (ptz - pitcherGrp.position.z) * Math.min(1, dt * 8);
      pitcherGrp.position.y += (tableTopY + 0.22 - pitcherGrp.position.y) * Math.min(1, dt * 8);
      pitcherPivot.rotation.z += (-0.75 - pitcherPivot.rotation.z) * Math.min(1, dt * 8);

      if (pourTimer === 0) {
        pourStream.visible = false;
        pourTargetCup.fill();
        pourTargetCup = null;
      }
    } else {
      pitcherGrp.position.x += (pitchX - pitcherGrp.position.x) * Math.min(1, dt * 7);
      pitcherGrp.position.z += (pitchZ - pitcherGrp.position.z) * Math.min(1, dt * 7);
      pitcherGrp.position.y += (tableTopY - pitcherGrp.position.y) * Math.min(1, dt * 7);
      pitcherPivot.rotation.z += (0 - pitcherPivot.rotation.z) * Math.min(1, dt * 7);
    }
  });

  // --- 7. גרילנדות ---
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
