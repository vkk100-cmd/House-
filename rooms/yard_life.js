import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, consumeHeldItem
} from '../engine.js';
import {
  makeBox, makeRoundedBox, makeTube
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

// ==========================================
// 1. צידנית קרח ליד הבריכה (מכסה נפתח + ארטיק קרח + פחית סודה)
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
      showToast('🥶 אאוץ׳! בריין-פריז מהארטיק — אבל היה שווה כל ביס');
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
      showToast('🥤 פסססט! מים מוגזים עם לימון מהצידנית — בול לקיץ');
    }
  });

  let open = false, ang = 0;
  registerInteractable(lid, () => (open ? '🧊 סגור צידנית' : '🧊 פתח צידנית קרח'), () => {
    open = !open;
    playSimpleTone(open ? 340 : 240, open ? 480 : 180, 0.09, 0.05);
    if (open) showToast('🧊 הצידנית פתוחה — יש בפנים ארטיק וסודה קפואה!');
  }, 4.5);

  addUpdater((dt) => {
    ang += ((open ? -Math.PI * 0.58 : 0) - ang) * Math.min(1, dt * 8);
    lidPivot.rotation.x = ang;
  });
}

// ==========================================
// 2. ברז גינה + ממטרה מסתובבת שמשקה את הדשא
// ==========================================
function buildGardenSprinkler(mats) {
  const { darkWood, chrome } = mats;
  const fx = -0.85, fz = 6.55;

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a03e, metalness: 0.75, roughness: 0.3 });
  makeBox(0.11, 0.76, 0.11, darkWood, fx, 0.38, fz, true, true);
  makeTube([[fx, 0.62, fz + 0.04], [fx, 0.62, fz + 0.18], [fx, 0.55, fz + 0.22]], 0.016, brassMat, { tubularSegments: 8, radialSegments: 6 });
  const faucetValve = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
  faucetValve.rotation.x = Math.PI / 2;
  faucetValve.position.set(fx, 0.68, fz + 0.14);
  state.scene.add(faucetValve);

  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 18), hoseMat);
    coil.position.set(fx - 0.12, 0.42, fz + i * 0.032 - 0.03);
    coil.rotation.y = Math.PI / 2;
    state.scene.add(coil);
  }

  const spX = -4.2, spZ = 10.6;
  const spBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
  spBase.position.set(spX, 0.025, spZ); state.scene.add(spBase);

  const spHead = new THREE.Group();
  spHead.position.set(spX, 0.12, spZ);
  state.scene.add(spHead);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), chrome);
  stem.position.y = -0.02; spHead.add(stem);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.022), brassMat);
  arm.position.y = 0.05; spHead.add(arm);

  const waterGrp = new THREE.Group();
  waterGrp.visible = false;
  spHead.add(waterGrp);

  const dropMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.78 });
  const drops = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), dropMat);
      d.userData.ignoreRaycast = true;
      d.userData.side = side;
      d.userData.phase = i / 8;
      waterGrp.add(d);
      drops.push(d);
    }
  }

  let sprinklerOn = false;
  const faucetHit = makeBox(0.35, 0.82, 0.35, new THREE.MeshBasicMaterial({ visible: false }), fx, 0.42, fz + 0.08, false, false);
  registerInteractable(faucetHit, () => (sprinklerOn ? '🚰 סגור ממטרה' : '💦 פתח ברז והפעל ממטרה'), () => {
    sprinklerOn = !sprinklerOn;
    waterGrp.visible = sprinklerOn;
    playSimpleTone(sprinklerOn ? 580 : 320, sprinklerOn ? 420 : 200, 0.12, 0.06);
    showToast(sprinklerOn ? '💦 הממטרה פועלת! הדשא של השכן כבר מקנא' : '🚰 ברז ההשקיה נסגר');
  }, 4.5);

  addUpdater((dt) => {
    if (!sprinklerOn) return;
    spHead.rotation.y += dt * 2.4;
    faucetValve.rotation.z += dt * 0.5;
    drops.forEach((d) => {
      d.userData.phase = (d.userData.phase + dt * 1.45) % 1;
      const u = d.userData.phase;
      const r = 0.16 + u * 2.2;
      const y = 0.05 + u * 1.35 - u * u * 1.45;
      d.position.set(d.userData.side * r, y, 0);
    });
  });
}

// ==========================================
// 3. גמד גינה "פילוסוף" ליד הערוגה הקדמית
// ==========================================
function buildGardenGnome() {
  const gx = -6.25, gz = 6.85;
  const grp = new THREE.Group();
  grp.position.set(gx, 0, gz);
  grp.rotation.y = 0.55;
  state.scene.add(grp);

  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.75 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf5cba7, roughness: 0.7 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.28, 12), blueMat);
  body.position.y = 0.14; body.castShadow = true; grp.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), skinMat);
  head.position.y = 0.34; grp.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.17, 10), whiteMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.26, 0.06); grp.add(beard);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
  nose.position.set(0, 0.34, 0.095); grp.add(nose);

  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.28, 12), redMat);
  hat.position.set(0, 0.53, -0.01); hat.rotation.x = -0.1; hat.castShadow = true; grp.add(hat);

  const quips = [
    '🧙‍♂️ "אני עומד פה כבר שלוש שנים ועדיין לא הביאו לי כיסא."',
    '🧙‍♂️ "אם הדשא של השכן ירוק יותר, כנראה ששכחת לפתוח את הממטרה."',
    '🧙‍♂️ "שמעתי שיש חדר דיסקו מתחת לאדמה. אל תדאג, אני שומר סוד."',
    '🧙‍♂️ "42. זו התשובה. עכשיו תפסיק להציק לי ותביא לימונדה."',
    '🧙‍♂️ "כולם שואלים איפה הגמד, אף אחד לא שואל מה שלום הגמד."',
    '🧙‍♂️ "אני לא זז כשאנשים מסתכלים. זו מדיניות מקצועית."'
  ];
  let qIdx = 0;

  registerInteractable(grp, '🧙‍♂️ דבר עם גמד הגינה', () => {
    playSimpleTone(300, 420, 0.1, 0.06, 'triangle');
    showToast(quips[qIdx % quips.length]);
    qIdx++;
  }, 4.2);
}

// ==========================================
// 4. פריזבי שאפשר להרים ולזרוק בחצר
// ==========================================
function buildFrisbee() {
  const fGrp = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.155, 0.022, 20),
    new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.35 })
  );
  disc.position.y = 0.011; disc.castShadow = true; fGrp.add(disc);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.006, 6, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 })
  );
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.023; fGrp.add(ring);

  fGrp.position.set(-6.8, 0.02, 11.2);
  state.scene.add(fGrp);

  registerPickable(fGrp, '🥏 פריזבי', {
    radius: 0.14,
    useLabel: '🥏 סובב פריזבי על האצבע',
    onUse: () => {
      playSimpleTone(520, 780, 0.14, 0.06);
      showToast('🥏 סיבוב מקצועי על האצבע! (אפשר גם לזרוק אותו ברחבי החצר)');
    }
  });
}

export function buildYardLife(mats) {
  buildPoolCooler(mats);
  buildGardenSprinkler(mats);
  buildGardenGnome();
  buildFrisbee();
}
