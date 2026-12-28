import {
  THREE, state, createTex, addCollider, registerInteractable,
  registerPickable, addUpdater, showToast
} from '../engine.js';
import { getMats, makeBox, buildPottedPlant, toggleRoomLight } from './base.js';

function buildTree(x, z, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.scale.setScalar(scale);
  state.scene.add(grp);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.32, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 })
  );
  trunk.position.y = 1.2; trunk.castShadow = true; grp.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d6a31, roughness: 0.9 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), foliageMat);
  c1.position.set(0, 3.1, 0); c1.castShadow = true; grp.add(c1);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), foliageMat);
  c2.position.set(0.65, 2.75, 0.45); grp.add(c2);
  addCollider(x, 1.2, z, 0.6 * scale, 2.4 * scale, 0.6 * scale);
}

export function buildSpecialAndYard() {
  const { darkWood, concrete, tile, metal, chrome } = getMats();

  // ===== 1. מרתף (B): ארון חשמל + חדר דיסקו סודי =====
  const breaker = makeBox(0.56, 0.78, 0.14, metal, -1.8, -2.0, -5.85);
  const brLed = makeBox(0.12, 0.12, 0.06, new THREE.MeshBasicMaterial({ color: 0x22c55e }), -1.8, -1.8, -5.76);
  registerInteractable(breaker, () => (state.powerOn ? '⚡ הורד פקק חשמל ראשי' : '⚡ הרם פקק חשמל ראשי'), () => {
    state.powerOn = !state.powerOn;
    brLed.material.color.setHex(state.powerOn ? 0x22c55e : 0xef4444);
    Object.keys(state.lights.rooms).forEach(k => toggleRoomLight(k, state.lights.rooms[k].on));
    showToast(state.powerOn ? '⚡ החשמל חזר בכל הבית!' : '🔌 הפקק קפץ! הבית והמעלית כבו.');
  });

  const neonWall = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.7 });
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -3.62, 0, true);
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -0.12, 0, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, -2.6, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, 2.6, true);
  makeBox(0.24, 3.5, 5.2, neonWall, 11.2, -1.75, 0, true);

  const bookPivot = new THREE.Group();
  bookPivot.position.set(6.85, -3.5, -1.0);
  state.scene.add(bookPivot);
  const bFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.45, 2.0), darkWood);
  bFrame.position.set(0, 1.225, 1.0); bookPivot.add(bFrame);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.26, 0.14),
      new THREE.MeshStandardMaterial({ color: [0x1d4ed8, 0x047857, 0x7c3aed, 0xb45309][i] })
    );
    b.position.set(-0.08, 1.45, 0.45 + i * 0.22); bookPivot.add(b);
  }
  const redBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.28, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.7 })
  );
  redBook.position.set(-0.1, 1.45, 1.45);
  bookPivot.add(redBook);

  const secretCol = addCollider(6.85, -2.25, 0, 0.45, 2.5, 2.0);
  let secretOpen = false, secretAng = 0;
  registerInteractable(redBook, () => (secretOpen ? '📕 סגור ספרייה סודית' : '📕 משוך ספר אדום (סודי!)'), () => {
    secretOpen = !secretOpen;
    secretCol.active = !secretOpen;
    showToast(secretOpen ? '✨ חשפת את חדר הדיסקו הסודי!' : '📕 הספרייה נסגרה');
  });
  addUpdater((dt) => {
    secretAng += ((secretOpen ? -Math.PI * 0.48 : 0) - secretAng) * Math.min(1, dt * 5);
    bookPivot.rotation.y = secretAng;
  });

  const disco = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.36, 1),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, metalness: 0.9, roughness: 0.1, emissive: 0xec4899, emissiveIntensity: 0.7 })
  );
  disco.position.set(9.1, -0.75, 0);
  state.scene.add(disco);
  state.refs.disco = disco;

  const trophy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.08, 0.36, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 })
  );
  trophy.position.set(10.2, -2.42, 0);
  state.scene.add(trophy);
  makeBox(0.6, 0.9, 0.6, darkWood, 10.2, -3.05, 0, true);
  registerPickable(trophy, '🏆 גביע הזהב הסודי', { radius: 0.16 });

  // ===== 2. קומה 3 (y=7.0): טלסקופ על חצובה =====
  const scopeGrp = new THREE.Group();
  scopeGrp.position.set(4.5, 7.0, 3.8);
  state.scene.add(scopeGrp);
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 1.38, 8), metal);
    leg.position.set(Math.cos(ang) * 0.25, 0.65, Math.sin(ang) * 0.25);
    leg.rotation.z = Math.cos(ang) * 0.34;
    leg.rotation.x = -Math.sin(ang) * 0.34;
    scopeGrp.add(leg);
  }
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.058, 1.1, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.2 })
  );
  tube.position.set(0, 1.44, 0);
  tube.rotation.x = Math.PI / 2 - 0.28;
  scopeGrp.add(tube);
  state.refs.telescope = scopeGrp;
  buildPottedPlant(6.1, 7.0, -4.8, 1.1);
  buildPottedPlant(1.2, 7.0, -4.8, 1.0);

  // ===== 3. גג (y=10.5): ג׳קוזי מבעבע + מיטות שיזוף =====
  makeBox(2.9, 0.88, 2.9, darkWood, 3.6, 10.94, -1.8, true);
  makeBox(1.2, 0.32, 0.45, darkWood, 2.0, 10.66, -1.8, true);
  const jWater = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.1, 2.42),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, transparent: true, opacity: 0.84 })
  );
  jWater.position.set(3.6, 11.32, -1.8);
  state.scene.add(jWater);

  const bubMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), bubMat);
    b.position.set(3.6 + (Math.random() - 0.5) * 1.95, 11.36, -1.8 + (Math.random() - 0.5) * 1.95);
    state.scene.add(b);
    state.refs.jacuzziBubbles.push(b);
  }
  state.refs.jacuzziOn = true;
  registerInteractable(jWater, () => (state.refs.jacuzziOn ? '♨️ כבה בועות ג׳קוזי' : '♨️ הפעל ג׳קוזי'), () => {
    state.refs.jacuzziOn = !state.refs.jacuzziOn;
  });

  for (const lz of [2.2, 3.8]) {
    makeBox(1.85, 0.25, 0.72, darkWood, 3.6, 10.65, lz, true);
    makeBox(1.75, 0.08, 0.66, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), 3.6, 10.81, lz);
  }

  // ===== 4. חצר מגודרת, עצים, בריכה, מנגל וטרמפולינה =====
  // דשא מפוצל ל-4 מלבנים סביב מעטפת הבית (x: -7..7, z: -6..6) כדי לא לחתוך את הירידה למרתף
  const grassMat = new THREE.MeshStandardMaterial({ map: createTex('grass', 1, 1), roughness: 0.95 });
  const addGrassRect = (x1, x2, z1, z2) => {
    const w = x2 - x1, d = z2 - z1;
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const geo = new THREE.PlaneGeometry(w, d);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const wx = cx + pos.getX(i);
      const wz = cz - pos.getY(i);
      uv.setXY(i, wx / 3.4, wz / 3.4);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, grassMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, -0.02, cz);
    mesh.receiveShadow = true;
    state.scene.add(mesh);
  };
  addGrassRect(-17, 17, 6.0, 17);
  addGrassRect(-17, 17, -17, -6.0);
  addGrassRect(-17, -7.0, -6.0, 6.0);
  addGrassRect(7.0, 17, -6.0, 6.0);

  const fenceSides = [
    [0, 16, 32, 0.35], [0, -16, 32, 0.35],
    [16, 0, 0.35, 32], [-16, 0, 0.35, 32]
  ];
  for (const [fx, fz, fw, fd] of fenceSides) {
    makeBox(fw, 0.55, fd, concrete, fx, 0.275, fz, true, true);
    makeBox(fw, 1.48, fd * 0.65, darkWood, fx, 1.29, fz, true, true);
  }

  const bushMat = new THREE.MeshStandardMaterial({ color: 0x26592a, roughness: 0.9 });
  for (let p = -14; p <= 14; p += 4) {
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, 16, false, false);
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, -16, false, false);
    makeBox(0.4, 2.1, 0.16, metal, 16, 1.05, p, false, false);
    makeBox(0.4, 2.1, 0.16, metal, -16, 1.05, p, false, false);
    if (Math.abs(p) > 3) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), bushMat);
      b.position.set(p, 0.4, -15.2); state.scene.add(b);
    }
  }
  buildTree(-13.2, -12.8, 1.15);
  buildTree(-13.2, 3.5, 1.0);
  buildTree(13.2, -12.5, 1.1);
  buildTree(-13.5, 14.0, 0.9);

  for (let i = 0; i < 6; i++) {
    makeBox(2.2, 0.06, 1.15, concrete, 2.0, 0.02, 7.1 + i * 1.45, false, true);
  }

  // טרמפולינה
  const tramp = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.15, 24), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  tramp.position.set(-10.5, 0.55, 10.5); state.scene.add(tramp);
  const trampRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 8, 24), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
  trampRing.rotation.x = Math.PI / 2; trampRing.position.set(-10.5, 0.6, 10.5); state.scene.add(trampRing);
  state.refs.trampoline = { x: -10.5, z: 10.5, r: 1.95 };

  // בריכת שחייה
  makeBox(8.0, 0.26, 5.2, tile, 1.75, 0.13, -10.85, false);
  const poolW = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.8, roughness: 0.14 })
  );
  poolW.rotation.x = -Math.PI / 2;
  poolW.position.set(1.75, 0.27, -10.85);
  state.scene.add(poolW);
  for (const lx of [4.8, 5.25]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), chrome);
    rail.position.set(lx, 0.6, -8.55); state.scene.add(rail);
  }
  state.refs.pool = { mesh: poolW, minX: -1.8, maxX: 5.3, minZ: -13.0, maxZ: -8.7 };

  // מנגל
  makeBox(1.15, 0.88, 0.68, metal, -5.5, 0.44, -10.5, true);
  makeBox(1.15, 0.35, 0.08, metal, -5.5, 1.06, -10.82);
  const coals = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.08, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.9 })
  );
  coals.position.set(-5.5, 0.91, -10.5);
  state.scene.add(coals);
  let grillOn = true;
  registerInteractable(coals, () => (grillOn ? '🥩 כבה מנגל' : '🔥 הדלק מנגל'), () => {
    grillOn = !grillOn;
    coals.material.emissiveIntensity = grillOn ? 0.9 : 0.0;
    showToast(grillOn ? '🔥 המנגל דולק! תביא אוכל מהמקרר' : '🥩 המנגל כובה');
  });
}
