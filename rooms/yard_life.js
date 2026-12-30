import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, consumeHeldItem
} from '../engine.js';
import { makeRoundedBox } from './base.js';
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
// צידנית קרח ליד הבריכה (מכסה נפתח + ארטיק קרח + פחית סודה)
// ==========================================
function buildPoolCooler(mats) {
  const { chrome } = mats;
  const cx = 6.95, cy = 0.08, cz = -12.6;

  const grp = new THREE.Group();
  grp.position.set(cx, cy, cz);
  grp.rotation.y = -0.35;
  state.scene.add(grp);

  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.78, roughness: 0.12 });

  const w = 0.66, h = 0.42, d = 0.42, t = 0.035;
  addLocalBox(grp, w, t, d, blueMat, 0, t / 2, 0);
  addLocalBox(grp, w, h, t, blueMat, 0, h / 2, -d / 2 + t / 2);
  addLocalBox(grp, w, h, t, blueMat, 0, h / 2, d / 2 - t / 2);
  addLocalBox(grp, t, h, d, blueMat, -w / 2 + t / 2, h / 2, 0);
  addLocalBox(grp, t, h, d, blueMat, w / 2 - t / 2, h / 2, 0);

  for (const sx of [-w / 2 - 0.015, w / 2 + 0.015]) {
    addLocalBox(grp, 0.025, 0.04, 0.16, whiteMat, sx, h * 0.72, 0, false);
  }

  for (let i = 0; i < 10; i++) {
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.055), iceMat);
    ice.position.set(-0.22 + (i % 5) * 0.11, 0.07 + (i % 2) * 0.02, -0.07 + Math.floor(i / 5) * 0.14);
    ice.rotation.set(i * 0.4, i * 0.7, 0.2);
    grp.add(ice);
  }

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, h, -d / 2);
  grp.add(lidPivot);
  const lid = makeRoundedBox(w + 0.02, 0.06, d + 0.02, 0.015, whiteMat, 0, 0.03, d / 2, { parent: lidPivot });
  addLocalBox(lidPivot, 0.14, 0.025, 0.02, blueMat, 0, 0.03, d + 0.015, false);

  addCollider(cx, cy + h / 2, cz, 0.72, 0.48, 0.50);

  // ארטיק קרח בתוך הצידנית
  const popGrp = new THREE.Group();
  const popStick = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.09, 0.006), new THREE.MeshStandardMaterial({ color: 0xd6b084, roughness: 0.8 }));
  popStick.position.y = 0.045; popGrp.add(popStick);
  const popIce = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.022), new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.25 }));
  popIce.position.y = 0.12; popGrp.add(popIce);
  popGrp.position.set(cx - 0.12, cy + 0.12, cz + 0.02);
  state.scene.add(popGrp);
  registerPickable(popGrp, 'ארטיק דובדבן קפוא', {
    radius: 0.06,
    useLabel: '🍧 אכול ארטיק קרח',
    onUse: () => {
      consumeHeldItem();
      state.player.brainFreeze = 3.2;
      playSimpleTone(740, 420, 0.18, 0.07);
      showToast('🥶 אאוץ׳! המוח עשה ריסטארט. טעם דובדבן לפחות');
    }
  });

  // פחית סודה קפואה בתוך הצידנית
  const sodaGrp = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.25 }));
  sBody.position.y = 0.06; sodaGrp.add(sBody);
  const sTop = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.008, 12), chrome);
  sTop.position.y = 0.124; sodaGrp.add(sTop);
  sodaGrp.position.set(cx + 0.12, cy + 0.10, cz - 0.02);
  state.scene.add(sodaGrp);
  registerPickable(sodaGrp, 'פחית סודה קפואה', {
    radius: 0.055,
    useLabel: '🥤 שתה סודה קפואה',
    onUse: () => {
      consumeHeldItem();
      playSimpleTone(620, 920, 0.15, 0.07);
      showToast('🥤 פסססט! קר בדיוק ברמה שמצדיקה לסחוב צידנית');
    }
  });

  const coolerOpenQuips = [
    '🧊 90% קרח, 10% החלטות טובות',
    '🧊 משב קור שמרגיש כמו כרטיס טיסה לאיסלנד',
    '🧊 עדיין קר. חוקי התרמודינמיקה לוקחים הפסקה היום'
  ];
  const coolerQ = { i: 0 };

  let open = false, ang = 0;
  registerInteractable(lid, () => (open ? '🧊 סגור צידנית' : '🧊 פתח צידנית'), () => {
    open = !open;
    playSimpleTone(open ? 340 : 240, open ? 480 : 180, 0.09, 0.05);
    if (open) showToast(pickQuip(coolerOpenQuips, coolerQ));
  }, 4.5);

  addUpdater((dt) => {
    ang += ((open ? -Math.PI * 0.58 : 0) - ang) * Math.min(1, dt * 8);
    lidPivot.rotation.x = ang;
  });
}

export function buildYardLife(mats) {
  buildPoolCooler(mats);
}
