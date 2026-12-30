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

// ==========================================
// יצרני חפצים למטבח החוץ (קציצה, לחמנייה, המבורגר, כוס לימונדה)
// ==========================================

function makePattyMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xb94a48, roughness: 0.78 });
  const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.074, 0.026, 14), mat);
  patty.position.y = 0.013;
  patty.castShadow = true;
  g.add(patty);
  return { mesh: g, mat };
}

function makeBunMesh() {
  const g = new THREE.Group();
  const bunMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.72 });
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.024, 14), bunMat);
  bot.position.y = 0.012; g.add(bot);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bunMat);
  top.scale.y = 0.62; top.position.y = 0.024; top.castShadow = true; g.add(top);
  return g;
}

function makeFullBurgerMesh() {
  const g = new THREE.Group();
  const bunMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.7 });
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.022, 14), bunMat);
  bot.position.y = 0.011; g.add(bot);
  const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.080, 0.008, 12), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }));
  lettuce.position.y = 0.026; g.add(lettuce);
  const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.026, 14), new THREE.MeshStandardMaterial({ color: 0x4a2511, roughness: 0.85 }));
  patty.position.y = 0.043; g.add(patty);
  const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.006, 0.115), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
  cheese.position.y = 0.058; cheese.rotation.y = 0.4; g.add(cheese);
  const tomato = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.01, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
  tomato.position.y = 0.066; g.add(tomato);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bunMat);
  top.scale.y = 0.62; top.position.y = 0.070; top.castShadow = true; g.add(top);
  return g;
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

// ==========================================
// ארון בסיס כפול נפתח על צירים (חלול מבפנים)
// ==========================================
function buildCounterCabinet(cx, yBot, cz, w, h, d, cabMat, doorMat, handleMat, label) {
  const grp = new THREE.Group();
  grp.position.set(cx, yBot, cz);
  state.scene.add(grp);

  const t = 0.03;
  // גב, תחתית, צדדים ומדף אמצעי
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
// בניית מטבח החוץ, המנגל, עמדת הלימונדה, שולחן האוכל והגרילנדות
// ==========================================
export function buildOutdoorKitchenAndDining(mats, paverMat, nightEmissives) {
  const { oak, darkWood, matteBlack, chrome, glass } = mats;
  const deckTopY = 0.08;

  const slateTopMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.34, metalness: 0.18 });
  const cabBodyMat = new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.78 });

  // --- 1. שלד דלפק מטבח החוץ + 2 ארונות נפתחים ---
  const kx = -4.4, kz = -14.1;
  const counterH = 0.86;
  const gTopY = deckTopY + counterH + 0.06;

  // צדדים דקורטיביים מאבן + משטח עליון מאבן צפחה כהה (במקום בטון)
  makeWorldBox(0.24, counterH, 0.74, paverMat, kx - 1.82, deckTopY + counterH / 2, kz, 1.4, true, true);
  makeWorldBox(0.24, counterH, 0.74, paverMat, kx + 1.82, deckTopY + counterH / 2, kz, 1.4, true, true);
  makeRoundedBox(3.96, 0.06, 0.82, 0.02, slateTopMat, kx, deckTopY + counterH + 0.03, kz, { col: true });
  addCollider(kx, deckTopY + counterH / 2, kz, 3.84, counterH, 0.74);

  const leftCab = buildCounterCabinet(kx - 0.85, deckTopY, kz, 1.66, counterH, 0.70, cabBodyMat, darkWood, chrome, 'ארון מצרכים למנגל');
  const rightCab = buildCounterCabinet(kx + 0.85, deckTopY, kz, 1.66, counterH, 0.70, cabBodyMat, darkWood, chrome, 'ארון כלים ורטבים');

  // --- 2. מצרכים בתוך הארון השמאלי (3 קציצות נאות + 3 לחמניות) ---
  const rawCol = new THREE.Color(0xb94a48);
  const cookedCol = new THREE.Color(0x4a2511);

  for (let i = 0; i < 3; i++) {
    const px = (kx - 1.35) + i * 0.24;
    const pObj = makePattyMesh();
    pObj.mesh.position.set(px, leftCab.shelfMidY, kz + 0.04);
    state.scene.add(pObj.mesh);
    const pItem = registerPickable(pObj.mesh, 'קציצה נאה', { radius: 0.075, tag: 'raw_patty' });
    pItem.pattyMat = pObj.mat;
    pItem.cookProg = 0;
  }

  for (let i = 0; i < 3; i++) {
    const bx = (kx - 1.35) + i * 0.26;
    const bunMesh = makeBunMesh();
    bunMesh.position.set(bx, leftCab.shelfBotY, kz + 0.06);
    state.scene.add(bunMesh);
    registerPickable(bunMesh, 'לחמניית המבורגר', { radius: 0.078, tag: 'bun' });
  }

  // רטבים (קטשופ וחרדל) בארון הימני
  [
    { ox: -0.22, col: 0xdc2626, name: 'בקבוק קטשופ', msg: '🍅 שפריץ קטשופ! אין המבורגר בלעדיו' },
    { ox: 0.04, col: 0xeab308, name: 'בקבוק חרדל', msg: '🌭 חרדל דיז׳ון חריף — בחירה של מביני עניין' }
  ].forEach(({ ox, col, name, msg }) => {
    const bGrp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.14, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    body.position.y = 0.07; bGrp.add(body);
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.045, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    nozzle.position.y = 0.16; bGrp.add(nozzle);
    bGrp.position.set(kx + 0.85 + ox, rightCab.shelfMidY, kz + 0.06);
    state.scene.add(bGrp);
    registerPickable(bGrp, name, {
      radius: 0.06,
      useLabel: `✨ לחץ על ${name}`,
      onUse: () => { playSimpleTone(240, 140, 0.1, 0.06); showToast(msg); }
    });
  });

  // --- 3. מנגל גחלים פתוח + 3 עמדות צלייה אינטראקטיביות ---
  const gx = -5.25, gz = -14.08;
  makeRoundedBox(1.12, 0.14, 0.56, 0.015, matteBlack, gx, gTopY + 0.05, gz);
  const coalsMat = new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.95, roughness: 0.85 });
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.05, 0.44), coalsMat);
  coals.position.set(gx, gTopY + 0.11, gz); state.scene.add(coals);

  for (let i = 0; i < 9; i++) {
    makeBox(0.012, 0.01, 0.46, chrome, gx - 0.44 + i * 0.11, gTopY + 0.155, gz, false, false);
  }

  const bbqSmoke = [];
  const bbqSmokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.30, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bbqSmokeMat);
    s.userData.ignoreRaycast = true;
    state.scene.add(s);
    bbqSmoke.push(s);
  }

  const grillSlots = [
    { pos: new THREE.Vector3(gx - 0.28, gTopY + 0.162, gz + 0.04), item: null },
    { pos: new THREE.Vector3(gx, gTopY + 0.162, gz - 0.04), item: null },
    { pos: new THREE.Vector3(gx + 0.28, gTopY + 0.162, gz + 0.04), item: null }
  ];

  let grillOn = true;
  const grillHit = makeBox(1.06, 0.24, 0.52, new THREE.MeshBasicMaterial({ visible: false }), gx, gTopY + 0.14, gz, false, false);

  registerInteractable(
    grillHit,
    () => {
      if (state.heldItem?.tag === 'raw_patty') return '🥩 הנח קציצה לצלייה על האש';
      return grillOn ? '🥩 כבה מנגל' : '🔥 הדלק מנגל';
    },
    () => {
      const held = state.heldItem;
      if (held && held.tag === 'raw_patty') {
        const emptySlot = grillSlots.find((sl) => !sl.item || sl.item.held);
        if (!emptySlot) { showToast('🔥 הרשת מלאה! תוריד קודם קציצה אחת'); return; }

        held.held = false; held.dynamic = false; held.vel.set(0, 0, 0);
        state.heldItem = null;
        document.getElementById('hold-bar').classList.add('hidden');
        state.scene.add(held.mesh);
        held.mesh.position.copy(emptySlot.pos);
        emptySlot.item = held;

        playSimpleTone(320, 480, 0.12, 0.07);
        showToast(grillOn ? '🔥 פססס! הקציצה על הגחלים — תוך כמה שניות היא מוכנה' : '🥩 הנחת את הקציצה (הדלק את המנגל כדי לצלות)');
        return;
      }

      grillOn = !grillOn;
      coalsMat.emissiveIntensity = grillOn ? 0.95 : 0.0;
      bbqSmoke.forEach((s) => { s.visible = grillOn; });
      playSimpleTone(grillOn ? 320 : 220, grillOn ? 520 : 140, 0.12, 0.07);
      showToast(grillOn ? '🔥 המנגל דולק! ריח של על האש בכל החצר' : '🥩 המנגל כובה');
    },
    4.5
  );

  // --- 4. עמדת הרכבת המבורגר (קרש חיתוך באמצע הדלפק) ---
  const boardX = -3.72, boardZ = -14.08;
  const cutBoard = makeRoundedBox(0.56, 0.032, 0.38, 0.015, oak, boardX, gTopY + 0.016, boardZ);

  const boardBunVisual = new THREE.Group();
  boardBunVisual.position.set(boardX, gTopY + 0.032, boardZ);
  boardBunVisual.visible = false;
  state.scene.add(boardBunVisual);
  const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.024, 14), new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.72 }));
  botBun.position.y = 0.012; boardBunVisual.add(botBun);
  const botLettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.080, 0.008, 12), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }));
  botLettuce.position.y = 0.027; boardBunVisual.add(botLettuce);

  let hasBunOnBoard = false;
  registerInteractable(
    cutBoard,
    () => {
      if (state.heldItem?.tag === 'bun' && !hasBunOnBoard) return '🍞 הנח לחמנייה על הקרש';
      if (state.heldItem?.tag === 'cooked_patty' && hasBunOnBoard) return '🍔 הרכב המבורגר שלם!';
      if (state.heldItem?.tag === 'raw_patty') return '🥩 צריך לצלות את הקציצה קודם על המנגל';
      return hasBunOnBoard ? '🍔 ממתין לקציצה צלויה מהמנגל' : '🔪 קרש הכנת המבורגרים';
    },
    () => {
      const held = state.heldItem;
      if (held?.tag === 'bun' && !hasBunOnBoard) {
        consumeHeldItem();
        hasBunOnBoard = true;
        boardBunVisual.visible = true;
        playSimpleTone(420, 520, 0.09, 0.06);
        showToast('🍞 הלחמנייה מוכנה על הקרש! עכשיו תביא קציצה צלויה מהאש');
      } else if (held?.tag === 'cooked_patty' && hasBunOnBoard) {
        consumeHeldItem();
        hasBunOnBoard = false;
        boardBunVisual.visible = false;

        const burgerMesh = makeFullBurgerMesh();
        burgerMesh.position.set(boardX, gTopY + 0.032, boardZ);
        state.scene.add(burgerMesh);
        registerPickable(burgerMesh, 'המבורגר שלם', {
          radius: 0.085,
          tag: 'burger',
          useLabel: '🍔 אכול המבורגר',
          onUse: () => {
            consumeHeldItem();
            state.player.speedBoost = Math.max(state.player.speedBoost, 12);
            playSimpleTone(360, 580, 0.14, 0.08);
            showToast('🍔 וואו!! ההמבורגר הכי טוב בשכונה — בתיאבון!');
          }
        });
        [523.25, 659.25, 783.99].forEach((f, i) => playSimpleTone(f, f, 0.14, 0.07, 'triangle', i * 0.06));
        showToast('🍔 ההמבורגר מוכן על הקרש! תרים אותו ותאכל');
      } else if (held?.tag === 'raw_patty') {
        showToast('🔥 הקציצה עדיין נאה! שים אותה קודם על המנגל');
      } else {
        showToast('🍔 פתח את הארון השמאלי למטה — יש שם קציצות ולחמניות!');
      }
    },
    4.5
  );

  // --- 5. עמדת לימונדה מעוצבת + אנימציית מזיגה לכוסות ---
  const pitchX = -2.98, pitchZ = -14.08;
  const pitcherGrp = new THREE.Group();
  pitcherGrp.position.set(pitchX, gTopY, pitchZ);
  state.scene.add(pitcherGrp);

  const pitcherPivot = new THREE.Group();
  pitcherGrp.add(pitcherPivot);

  // גוף קנקן זכוכית + ידית + נוזל לימונדה + פלחי לימון ונענע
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

  // זרם מזיגה צהוב (מופיע רק בזמן מזיגה)
  const pourStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.009, 0.24, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
  );
  pourStream.visible = false;
  pourStream.userData.ignoreRaycast = true;
  state.scene.add(pourStream);

  // 2 כוסות זכוכית ליד הקנקן (שאפשר למלא, להרים ולשתות)
  const cupSpots = [
    new THREE.Vector3(-2.68, gTopY, -13.96),
    new THREE.Vector3(-2.68, gTopY, -14.20)
  ];
  const cups = cupSpots.map((pos, idx) => {
    const cObj = makeLemonadeCup(glass);
    cObj.mesh.position.copy(pos);
    state.scene.add(cObj.mesh);

    const cupItem = registerPickable(cObj.mesh, `כוס לימונדה ${idx + 1}`, { radius: 0.055, tag: 'lemonade_cup' });
    cupItem.filled = false;
    cupItem.fill = () => {
      cupItem.filled = true;
      cObj.liquid.visible = true;
      cObj.straw.visible = true;
      cupItem.name = 'כוס לימונדה קרה';
      cupItem.useLabel = '🍋 שתה לימונדה קרה';
      cupItem.onUse = () => {
        cupItem.filled = false;
        cObj.liquid.visible = false;
        cObj.straw.visible = false;
        cupItem.name = `כוס ריקה ${idx + 1}`;
        cupItem.useLabel = null;
        cupItem.onUse = null;
        playSimpleTone(540, 820, 0.16, 0.08);
        showToast('🍋 אההה! לימונדה קרה עם נענע — מרענן בטירוף');
      };
    };
    return cupItem;
  });

  let pourTimer = 0;
  let pourTargetCup = null;

  registerInteractable(
    pitcherGrp,
    () => (pourTimer > 0 ? '🍋 מוזג לימונדה...' : '🍋 מזוג לימונדה לכוס'),
    () => {
      if (pourTimer > 0) return;

      // מחפש כוס ריקה שנמצאת על הדלפק ליד הקנקן (או כוס ריקה ביד השחקן)
      let target = null;
      if (state.heldItem?.tag === 'lemonade_cup' && !state.heldItem.filled) {
        target = state.heldItem;
        target.held = false; target.dynamic = false; target.vel.set(0, 0, 0);
        state.heldItem = null;
        document.getElementById('hold-bar').classList.add('hidden');
        state.scene.add(target.mesh);
        target.mesh.position.copy(cupSpots[0]);
      } else {
        target = cups.find((c) => !c.filled && !c.held && c.mesh.position.distanceTo(pitcherGrp.position) < 1.2);
      }

      if (!target) {
        showToast('🍋 כל הכוסות שליד הקנקן כבר מלאות! תרים אחת ותשתה');
        return;
      }

      pourTargetCup = target;
      pourTimer = 1.25;
      pourStream.position.set(target.mesh.position.x, gTopY + 0.16, target.mesh.position.z);
      pourStream.visible = true;
      playSimpleTone(380, 620, 0.35, 0.06, 'sine');
      showToast('🍋 מוזג לימונדה קרה לכוס...');
    },
    4.5
  );

  // --- 6. לולאת עדכון למנגל, צליית קציצות ומזיגת לימונדה ---
  addUpdater((dt, t) => {
    if (grillOn) {
      coalsMat.emissiveIntensity = 0.85 + Math.sin(t * 6.5) * 0.18;
      bbqSmoke.forEach((s, i) => {
        const p = (t * 0.42 + i * 0.2) % 1;
        s.position.set(gx + Math.sin(t * 2 + i * 1.4) * 0.16, gTopY + 0.24 + p * 0.92, gz + Math.cos(t * 1.5 + i) * 0.10);
        s.scale.setScalar(0.5 + p * 1.15);
      });

      // צלייה הדרגתית של קציצות שמונחות על הרשת
      for (const sl of grillSlots) {
        const it = sl.item;
        if (!it) continue;
        if (it.held || it.mesh.position.distanceTo(sl.pos) > 0.25) {
          sl.item = null;
          continue;
        }
        if (it.tag === 'raw_patty') {
          it.cookProg = Math.min(1, it.cookProg + dt / 5.0);
          it.pattyMat.color.lerpColors(rawCol, cookedCol, it.cookProg);
          if (it.cookProg >= 1) {
            it.tag = 'cooked_patty';
            it.name = 'קציצה צלויה';
            playSimpleTone(640, 880, 0.14, 0.07);
            showToast('🍔 הקציצה צלויה ומוכנה! קח אותה אל הלחמנייה על הקרש');
          }
        }
      }
    }

    // אנימציית מזיגת לימונדה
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
        pourTargetCup = null;
        showToast('🍋 הכוס מלאה! אפשר להרים ולשתות');
      }
    } else {
      pitcherGrp.position.x += (pitchX - pitcherGrp.position.x) * Math.min(1, dt * 7);
      pitcherGrp.position.z += (pitchZ - pitcherGrp.position.z) * Math.min(1, dt * 7);
      pitcherGrp.position.y += (gTopY - pitcherGrp.position.y) * Math.min(1, dt * 7);
      pitcherPivot.rotation.z += (0 - pitcherPivot.rotation.z) * Math.min(1, dt * 7);
    }
  });

  // --- 7. שולחן אוכל חיצוני מעץ אלון + 2 ספסלים ---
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

  [
    { bz: tz - 0.78, yaw: Math.PI },
    { bz: tz + 0.78, yaw: 0 }
  ].forEach(({ bz, yaw }) => {
    const benchTop = makeRoundedBox(1.88, 0.06, 0.38, 0.02, oak, tx, deckTopY + 0.45, bz, { col: true });
    for (const lx of [-0.74, 0.74]) {
      makeBox(0.06, 0.42, 0.32, matteBlack, tx + lx, deckTopY + 0.21, bz, false, true);
    }
    registerInteractable(benchTop, '🍽️ שב בשולחן הגינה', () => {
      sitPlayer({ seatPos: new THREE.Vector3(tx, deckTopY + 1.18, bz), yaw, pitch: -0.05, standLabel: '🧍 קום מהשולחן', toast: '🍔 אחלה שולחן לארוחת ערב בחצר!' });
    }, 4.5);
  });

  // --- 8. גרילנדות נורות תלויות מעל הדק המערבי ---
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
    if (!state.powerOn) { showToast('🔌 אין חשמל לגרילנדות'); return; }
    const isCurrentlyOn = garlandLight.intensity > 0.5;
    garlandOverride = !isCurrentlyOn;
    playSimpleTone(garlandOverride ? 880 : 520, garlandOverride ? 1100 : 380, 0.07, 0.05);
    showToast(garlandOverride ? '✨ הגרילנדות דולקות! אווירת אירוח' : '✨ הגרילנדות כובו');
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
