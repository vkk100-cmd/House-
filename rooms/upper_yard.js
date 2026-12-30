import {
  THREE, state, createTex, addCollider, registerInteractable,
  addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, placeModel
} from './base.js';
import { playSimpleTone } from './basement_games.js';

const TREE_MODELS = [
  './assets/models/tree_1.glb',
  './assets/models/tree_2.glb',
  './assets/models/tree_3.glb'
];

function buildTree(x, z, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  state.scene.add(grp);

  const fallback = new THREE.Group();
  fallback.scale.setScalar(scale);
  grp.add(fallback);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.30, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 })
  );
  trunk.position.y = 1.2; trunk.castShadow = true; fallback.add(trunk);

  const foliage1 = new THREE.MeshStandardMaterial({ color: 0x2d6a31, roughness: 0.9 });
  const foliage2 = new THREE.MeshStandardMaterial({ color: 0x3b8240, roughness: 0.88 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), foliage1);
  c1.position.set(0, 3.1, 0); c1.castShadow = true; fallback.add(c1);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), foliage2);
  c2.position.set(0.65, 2.75, 0.45); fallback.add(c2);
  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), foliage2);
  c3.position.set(-0.6, 2.65, -0.35); fallback.add(c3);

  addCollider(x, 1.2, z, 0.65 * scale, 2.6 * scale, 0.65 * scale);

  const idx = Math.abs(Math.round(x * 3 + z * 5)) % TREE_MODELS.length;
  placeModel(TREE_MODELS[idx], 0, 0, 0, {
    parent: grp,
    height: 4.8 * scale,
    rotY: (x + z) * 0.7,
    alphaTest: 0.4,
    fallback
  });
}

function buildYardDog() {
  const waypoints = [
    new THREE.Vector3(-9.5, 0, 4.2),
    new THREE.Vector3(-9.8, 0, -2.5),
    new THREE.Vector3(-8.8, 0, -7.8),
    new THREE.Vector3(-3.2, 0, -7.3),
    new THREE.Vector3(8.8, 0, -7.3),
    new THREE.Vector3(9.6, 0, -2.0),
    new THREE.Vector3(9.6, 0, 3.2)
  ];

  let wpIdx = 3;
  let dirStep = 1;
  let mode = 'idle'; // 'walk' | 'idle' | 'sit'
  let timer = 2.5;
  let happyTimer = 0;

  let mixer = null;
  let curAction = null;
  const clips = { walk: null, idle: null, sit: null, happy: null };

  const playClip = (clip, speed = 1) => {
    if (!mixer || !clip) return;
    const next = mixer.clipAction(clip);
    if (curAction === next) {
      next.timeScale = speed;
      return;
    }
    next.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).play();
    if (curAction) curAction.crossFadeTo(next, 0.35, true);
    curAction = next;
  };

  const dogGrp = placeModel('./assets/models/pet_dog.glb', waypoints[wpIdx].x, 0, waypoints[wpIdx].z, {
    height: 0.76,
    noCache: true,
    onLoad: (_wrapper, animations, model) => {
      if (!animations.length) return;
      mixer = new THREE.AnimationMixer(model);
      const findClip = (rx) => animations.find((a) => rx.test(a.name));
      clips.walk = findClip(/walk|trot|run|gallop/i) || animations[0];
      clips.idle = findClip(/idle|stand|breath/i) || animations[0];
      clips.sit = findClip(/sit|lie|rest|sleep/i) || clips.idle;
      clips.happy = findClip(/jump|bark|eat|attack|happy|play/i) || clips.idle;
      playClip(clips.idle);
    }
  });

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.8, 1.05),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.y = 0.4;
  dogGrp.add(hit);

  const barkQuips = [
    '🐶 האו! הכלב מקשקש בזנב בשמחה',
    '🐶 ליטוף מעולה! הוא ממש אוהב אותך',
    '🐶 האו האו! נראה שהוא רוצה לשחק בחצר',
    '🐶 *גרגור מרוצה* — כלב טוב!'
  ];
  let barkIdx = 0;

  registerInteractable(hit, '🐶 לטף את הכלב', () => {
    playSimpleTone(420, 620, 0.09, 0.08);
    setTimeout(() => playSimpleTone(480, 700, 0.11, 0.08), 110);
    happyTimer = 2.6;
    mode = 'idle';
    timer = 3.2;
    playClip(clips.happy || clips.idle, 1.15);
    showToast(barkQuips[barkIdx % barkQuips.length]);
    barkIdx++;
  }, 4.5);

  const targetPos = waypoints[wpIdx].clone();
  addUpdater((dt) => {
    if (mixer) mixer.update(dt);

    const p = state.player.pos;
    const distPlayer = Math.hypot(p.x - dogGrp.position.x, p.z - dogGrp.position.z);

    if (happyTimer > 0) {
      happyTimer = Math.max(0, happyTimer - dt);
      const lookAng = Math.atan2(p.x - dogGrp.position.x, p.z - dogGrp.position.z);
      let diff = lookAng - dogGrp.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      dogGrp.rotation.y += diff * Math.min(1, dt * 6);
      if (happyTimer === 0) playClip(clips.idle);
      return;
    }

    if (mode === 'walk') {
      const dx = targetPos.x - dogGrp.position.x;
      const dz = targetPos.z - dogGrp.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        mode = Math.random() < 0.45 ? 'sit' : 'idle';
        timer = 3.0 + Math.random() * 4.5;
        playClip(mode === 'sit' ? clips.sit : clips.idle);
      } else {
        const speed = 1.45;
        dogGrp.position.x += (dx / dist) * speed * dt;
        dogGrp.position.z += (dz / dist) * speed * dt;
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - dogGrp.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        dogGrp.rotation.y += diff * Math.min(1, dt * 5);
      }
    } else {
      timer -= dt;
      if (distPlayer < 3.6 && p.y < 1.5) {
        const lookAng = Math.atan2(p.x - dogGrp.position.x, p.z - dogGrp.position.z);
        let diff = lookAng - dogGrp.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        dogGrp.rotation.y += diff * Math.min(1, dt * 3.5);
      }
      if (timer <= 0) {
        if (wpIdx <= 0) dirStep = 1;
        else if (wpIdx >= waypoints.length - 1) dirStep = -1;
        else if (Math.random() < 0.35) dirStep *= -1;
        wpIdx = Math.max(0, Math.min(waypoints.length - 1, wpIdx + dirStep));
        targetPos.copy(waypoints[wpIdx]);
        mode = 'walk';
        playClip(clips.walk, 1.0);
      }
    }
  });
}

export function buildUpperAndYard() {
  const { oak, darkWood, concrete, tile, metal, matteBlack, chrome } = getMats();
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });

  // ==========================================
  // 1. גג (y = 10.5): ג׳קוזי ספא + פרגולה + מיטות שיזוף + אדניות
  // ==========================================
  makeRoundedBox(2.96, 0.88, 2.96, 0.04, darkWood, 3.6, 10.94, -1.8, { col: true });
  makeRoundedBox(1.24, 0.34, 0.50, 0.02, oak, 1.98, 10.67, -1.8, { col: true });
  for (const [px, pz, rot] of [[3.6, -3.14, 0], [3.6, -0.46, 0], [4.94, -1.8, Math.PI / 2]]) {
    const headP = makeRoundedBox(0.46, 0.09, 0.16, 0.04, matteBlack, px, 11.41, pz); headP.rotation.y = rot;
  }
  for (const [px, pz] of [[1.95, -3.45], [5.25, -3.45], [1.95, -0.15], [5.25, -0.15]]) makeBox(0.14, 2.55, 0.14, darkWood, px, 11.77, pz, true);
  for (let i = 0; i < 8; i++) makeBox(3.5, 0.08, 0.12, oak, 3.6, 13.06, -3.35 + i * 0.44);

  const jWater = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.1, 2.44), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, transparent: true, opacity: 0.84 }));
  jWater.position.set(3.6, 11.32, -1.8); state.scene.add(jWater);

  const bubMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), bubMat);
    b.position.set(3.6 + (Math.random() - 0.5) * 1.95, 11.36, -1.8 + (Math.random() - 0.5) * 1.95);
    state.scene.add(b); state.refs.jacuzziBubbles.push(b);
  }
  state.refs.jacuzziOn = true;
  registerInteractable(jWater, () => (state.refs.jacuzziOn ? '♨️ כבה בועות ג׳קוזי' : '♨️ הפעל ג׳קוזי'), () => { state.refs.jacuzziOn = !state.refs.jacuzziOn; });

  for (const lz of [2.1, 3.7]) {
    const fallbackLounger = new THREE.Group();
    state.scene.add(fallbackLounger);
    makeRoundedBox(1.88, 0.24, 0.74, 0.03, oak, 3.6, 10.64, lz, { parent: fallbackLounger });
    makeRoundedBox(1.78, 0.09, 0.66, 0.04, linenMat, 3.6, 10.80, lz, { parent: fallbackLounger });
    makeRoundedBox(0.46, 0.09, 0.64, 0.04, oliveMat, 2.9, 10.94, lz, { parent: fallbackLounger, rotZ: -0.42 });

    addCollider(3.6, 10.8, lz, 1.88, 0.55, 0.78);
    placeModel('./assets/models/sun_lounger.glb', 3.6, 10.5, lz, {
      maxSize: 1.95,
      rotY: Math.PI / 2,
      fallback: fallbackLounger
    });

    const sitHit = makeBox(1.85, 0.45, 0.76, new THREE.MeshBasicMaterial({ visible: false }), 3.6, 10.78, lz, false, false);
    registerInteractable(sitHit, '☀️ שכב במיטת השיזוף', () => {
      sitPlayer({ seatPos: new THREE.Vector3(3.15, 11.24, lz), yaw: -Math.PI / 2, pitch: 0.45, isBed: true, toast: '☀️ תופס צבע על הגג!' });
    }, 4.5);
  }

  // אדניות עץ ירוקות בפינות הגג
  placeModel('./assets/models/bush (3).glb', -5.7, 10.5, 4.9, { maxSize: 1.7, col: [1.6, 0.85, 0.65] });
  placeModel('./assets/models/bush (3).glb', 5.8, 10.5, 4.9, { maxSize: 1.7, col: [1.6, 0.85, 0.65] });
  placeModel('./assets/models/bush (3).glb', -5.7, 10.5, -5.0, { maxSize: 1.7, col: [1.6, 0.85, 0.65] });

  makeRoundedBox(0.46, 0.04, 0.46, 0.08, oak, 3.6, 10.92, 2.9);
  makeBox(0.06, 0.40, 0.06, matteBlack, 3.6, 10.70, 2.9);
  const drinkGrp = new THREE.Group(); drinkGrp.position.set(3.6, 10.94, 2.9); state.scene.add(drinkGrp);
  const dCup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.034, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.25 }));
  dCup.position.y = 0.07; drinkGrp.add(dCup);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.20, 6), new THREE.MeshStandardMaterial({ color: 0xec4899 }));
  straw.position.set(0.015, 0.13, 0); straw.rotation.z = -0.22; drinkGrp.add(straw);
  registerInteractable(drinkGrp, '🍹 לגום שייק טרופי', () => { playSimpleTone(420, 620, 0.16, 0.07); showToast('🍹 מנגו-פסיפלורה קר על הגג! החיים הטובים'); }, 4.2);

  // ==========================================
  // 2. חצר מגודרת, בריכה, מנגל, טרמפולינה, אופניים, מכונית וכלב
  // ==========================================
  const grassFallback = createTex('grass', 1, 1);
  const grassMat = new THREE.MeshStandardMaterial({ map: grassFallback, roughness: 0.95 });
  new THREE.TextureLoader().load('./assets/tex/grass.jpg', (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    if (state.renderer?.capabilities) {
      tex.anisotropy = Math.min(4, state.renderer.capabilities.getMaxAnisotropy());
    }
    grassMat.map = tex;
    grassMat.needsUpdate = true;
    grassFallback.dispose();
  });

  const addGrassRect = (x1, x2, z1, z2) => {
    const w = x2 - x1, d = z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const geo = new THREE.PlaneGeometry(w, d);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (cx + pos.getX(i)) / 3.4, (cz - pos.getY(i)) / 3.4);
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, grassMat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(cx, -0.02, cz); mesh.receiveShadow = true; state.scene.add(mesh);
  };
  addGrassRect(-17, 17, 6.0, 17);
  addGrassRect(-17, 17, -17, -6.0);
  addGrassRect(-17, -7.0, -6.0, 6.0);
  addGrassRect(7.0, 17, -6.0, 6.0);

  for (const [fx, fz, fw, fd] of [[0, 16, 32, 0.35], [0, -16, 32, 0.35], [16, 0, 0.35, 32], [-16, 0, 0.35, 32]]) {
    makeBox(fw, 0.55, fd, concrete, fx, 0.275, fz, true, true);
    makeBox(fw, 1.48, fd * 0.65, darkWood, fx, 1.29, fz, true, true);
  }

  const bushMat = new THREE.MeshStandardMaterial({ color: 0x26592a, roughness: 0.9 });
  let bushIdx = 0;
  for (let p = -14; p <= 14; p += 4) {
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, 16, false, false);
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, -16, false, false);
    makeBox(0.4, 2.1, 0.16, metal, 16, 1.05, p, false, false);
    makeBox(0.4, 2.1, 0.16, metal, -16, 1.05, p, false, false);
    if (Math.abs(p) > 3) {
      const bFallback = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), bushMat);
      bFallback.position.set(p, 0.4, -15.0);
      state.scene.add(bFallback);
      const isFlower = bushIdx % 2 === 0;
      placeModel(isFlower ? './assets/models/bush.glb' : './assets/models/bush (1).glb', p, 0, -15.0, {
        height: isFlower ? 1.15 : 1.05,
        rotY: p * 0.8,
        alphaTest: isFlower ? 0.45 : 0,
        fallback: bFallback
      });
      bushIdx++;
    }
  }
  // שיחים נוספים לאורך הגדר הצידית
  placeModel('./assets/models/bush (1).glb', -15.0, 0, -5.0, { height: 1.05, rotY: 0.6 });
  placeModel('./assets/models/bush.glb', -15.0, 0, 8.5, { height: 1.1, rotY: 1.9, alphaTest: 0.45 });
  placeModel('./assets/models/bush (1).glb', 15.0, 0, -5.0, { height: 1.05, rotY: 2.4 });

  buildTree(-13.2, -12.8, 1.15);
  buildTree(-13.2, 3.5, 1.0);
  buildTree(13.2, -12.5, 1.1);
  buildTree(-13.5, 14.0, 0.9);

  for (let i = 0; i < 6; i++) makeRoundedBox(2.2, 0.06, 1.15, 0.04, concrete, 2.0, 0.02, 7.1 + i * 1.45);

  // אופניים שעונים ליד קיר הבית
  placeModel('./assets/models/bicycle.glb', 7.55, 0, 4.2, {
    height: 1.08,
    rotY: 0.16,
    rotZ: -0.14,
    col: [0.65, 1.05, 1.7]
  });
  const bikeHit = makeBox(0.7, 1.1, 1.7, new THREE.MeshBasicMaterial({ visible: false }), 7.55, 0.55, 4.2, false, false);
  registerInteractable(bikeHit, '🚲 צלצל בפעמון האופניים', () => {
    playSimpleTone(1480, 1520, 0.12, 0.07);
    setTimeout(() => playSimpleTone(1480, 1520, 0.16, 0.07), 130);
    showToast('🚲 טרינג טרינג! האופניים מוכנים לרכיבה');
  }, 4.5);

  // מכונית חונה בחצר הקדמית
  placeModel('./assets/models/car.glb', -4.2, 0, 12.8, {
    height: 1.48,
    rotY: Math.PI / 2,
    col: [3.6, 1.5, 1.85]
  });
  const carHit = makeBox(3.6, 1.5, 1.85, new THREE.MeshBasicMaterial({ visible: false }), -4.2, 0.75, 12.8, false, false);
  registerInteractable(carHit, '🚗 צפור ברכב', () => {
    playSimpleTone(390, 390, 0.14, 0.09);
    setTimeout(() => playSimpleTone(465, 465, 0.22, 0.09), 150);
    showToast('🚗 ביפ ביפ! החניה הפרטית מסודרת');
  }, 5.5);

  // כלב חי שמסתובב בחצר
  buildYardDog();

  const trampX = -10.5, trampZ = 10.5;
  const tramp = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.12, 24), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
  tramp.position.set(trampX, 0.56, trampZ); state.scene.add(tramp);
  const trampRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.13, 10, 28), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 }));
  trampRing.rotation.x = Math.PI / 2; trampRing.position.set(trampX, 0.59, trampZ); state.scene.add(trampRing);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8), chrome);
    leg.position.set(trampX + Math.cos(a) * 1.82, 0.28, trampZ + Math.sin(a) * 1.82); state.scene.add(leg);
  }
  state.refs.trampoline = { x: trampX, z: trampZ, r: 1.95 };

  makeBox(8.0, 0.26, 5.2, tile, 1.75, 0.13, -10.85, false);
  const poolW = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.4), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.8, roughness: 0.14 }));
  poolW.rotation.x = -Math.PI / 2; poolW.position.set(1.75, 0.27, -10.85); state.scene.add(poolW);
  for (const lx of [4.8, 5.25]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), chrome);
    rail.position.set(lx, 0.6, -8.55); state.scene.add(rail);
  }
  makeBox(0.45, 0.025, 0.06, chrome, 5.025, 0.42, -8.55);

  const floatie = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 12, 24), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 }));
  floatie.rotation.x = Math.PI / 2; floatie.position.set(0.6, 0.32, -11.1); state.scene.add(floatie);
  addUpdater((dt, t) => {
    floatie.position.y = 0.32 + Math.sin(t * 2.2) * 0.03;
    floatie.position.x = 0.6 + Math.sin(t * 0.5) * 0.45;
    floatie.rotation.z = Math.sin(t * 1.4) * 0.12;
  });
  state.refs.pool = { mesh: poolW, minX: -1.8, maxX: 5.3, minZ: -13.0, maxZ: -8.7 };

  const gx = -5.5, gz = -10.5;
  const grillFallback = new THREE.Group();
  state.scene.add(grillFallback);
  makeRoundedBox(1.18, 0.88, 0.68, 0.02, matteBlack, gx, 0.44, gz, { parent: grillFallback });
  makeBox(1.18, 0.36, 0.06, matteBlack, gx, 1.06, gz - 0.31);
  addCollider(gx, 0.5, gz, 1.2, 1.0, 0.72);
  placeModel('./assets/models/grill.glb', gx, 0, gz, {
    height: 1.08,
    fallback: grillFallback
  });

  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.52), new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.9 }));
  coals.position.set(gx, 0.90, gz); state.scene.add(coals);
  for (let i = 0; i < 8; i++) makeBox(0.014, 0.012, 0.50, chrome, gx - 0.42 + i * 0.12, 0.945, gz, false, false);

  const burgerMat = new THREE.MeshStandardMaterial({ color: 0x5c2c0e, roughness: 0.85 });
  const burgersGrp = new THREE.Group(); state.scene.add(burgersGrp);
  [-0.24, 0.02, 0.28].forEach(ox => {
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.082, 0.032, 12), burgerMat);
    patty.position.set(gx + ox, 0.968, gz + 0.04); burgersGrp.add(patty);
  });

  const bbqSmoke = [];
  const bbqSmokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.32, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bbqSmokeMat);
    s.userData.ignoreRaycast = true; state.scene.add(s); bbqSmoke.push(s);
  }

  let grillOn = true;
  registerInteractable(coals, () => (grillOn ? '🥩 כבה מנגל' : '🔥 הדלק מנגל'), () => {
    grillOn = !grillOn;
    coals.material.emissiveIntensity = grillOn ? 0.9 : 0.0;
    bbqSmoke.forEach(s => { s.visible = grillOn; });
    showToast(grillOn ? '🔥 המנגל דולק! ריח של על האש בכל החצר' : '🥩 המנגל כובה');
  });

  registerInteractable(burgersGrp, '🍔 טעם המבורגר מהאש', () => {
    if (!grillOn) { showToast('🥶 ההמבורגר עוד קר — הדלק קודם את המנגל!'); return; }
    playSimpleTone(320, 480, 0.14, 0.08); showToast('🍔 מממ... עשוי מדיום-וול על הגחלים! תענוג');
  }, 4.2);

  addUpdater((dt, t) => {
    if (!grillOn) return;
    bbqSmoke.forEach((s, i) => {
      const p = (t * 0.4 + i * 0.2) % 1;
      s.position.set(gx + Math.sin(t * 2 + i * 1.4) * 0.18, 1.05 + p * 0.95, gz + Math.cos(t * 1.5 + i) * 0.12);
      s.scale.setScalar(0.5 + p * 1.2);
    });
  });

  const gBench = makeRoundedBox(1.55, 0.08, 0.48, 0.02, oak, -2.8, 0.46, -10.8, { col: true });
  makeRoundedBox(1.55, 0.42, 0.07, 0.02, oak, -2.8, 0.72, -11.02);
  for (const lx of [-0.66, 0.66]) makeBox(0.06, 0.44, 0.42, matteBlack, -2.8 + lx, 0.22, -10.8);
  registerInteractable(gBench, '🪑 שב על ספסל הגינה', () => {
    sitPlayer({ seatPos: new THREE.Vector3(-2.8, 1.18, -10.75), yaw: -Math.PI / 2, pitch: 0, toast: '🌳 נחים בגינה מול הבריכה' });
  }, 4.5);
}
