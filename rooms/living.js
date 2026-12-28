import {
  THREE, state, addCollider, registerInteractable, addUpdater, showToast
} from '../engine.js';
import {
  getMats, makeBox, buildDrawer, buildPottedPlant, toggleRoomLight
} from './base.js';

export function buildLivingRoom() {
  const { darkWood, concrete, metal, chrome, glass } = getMats();

  // שטיח סלון דו-שכבתי
  makeBox(3.6, 0.02, 2.7, new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.95 }), 3.2, 0.01, 2.1, false, true);
  makeBox(3.2, 0.025, 2.3, new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.95 }), 3.2, 0.012, 2.1, false, true);

  // ספה מפורטת עם כריות נוי (ניתנת לישיבה)
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x273244, roughness: 0.88 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x3b495e, roughness: 0.92 });
  const sofa = new THREE.Group();
  sofa.position.set(3.2, 0, 3.05);
  state.scene.add(sofa);
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.36, 0.96), sofaMat);
  sBase.position.set(0, 0.24, 0); sBase.castShadow = true; sofa.add(sBase);
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.68, 0.22), sofaMat);
  sBack.position.set(0, 0.64, 0.39); sBack.castShadow = true; sofa.add(sBack);
  for (const ax of [-1.36, 1.36]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.54, 0.96), sofaMat);
    arm.position.set(ax, 0.4, 0); sofa.add(arm);
  }
  for (const cx of [-0.84, 0, 0.84]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.74), cushionMat);
    c.position.set(cx, 0.49, -0.05); sofa.add(c);
  }
  const pColors = [0xd97706, 0x0284c7, 0xd97706];
  [-1.0, 0.05, 1.0].forEach((px, i) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.14), new THREE.MeshStandardMaterial({ color: pColors[i], roughness: 0.85 }));
    pil.position.set(px, 0.7, 0.17); pil.rotation.z = (i - 1) * -0.14; sofa.add(pil);
  });
  addCollider(3.2, 0.5, 3.05, 2.9, 1.0, 0.96);
  registerInteractable(sBase, '🛋️ שב על הספה', () => {
    state.player.sitting = new THREE.Vector3(3.2, 1.18, 2.88);
    state.player.yaw = 0;
    showToast('🛋️ יושב בסלון (הזז ג׳ויסטיק לקום)');
  });

  // שולחן קפה זכוכית + ספרים
  makeBox(1.55, 0.05, 0.82, glass, 3.2, 0.44, 1.65, true, false);
  for (const [lx, lz] of [[-0.68, -0.34], [0.68, -0.34], [-0.68, 0.34], [0.68, 0.34]]) {
    makeBox(0.05, 0.42, 0.05, metal, 3.2 + lx, 0.21, 1.65 + lz);
  }
  makeBox(0.28, 0.04, 0.2, new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }), 2.85, 0.48, 1.6);
  makeBox(0.24, 0.035, 0.18, new THREE.MeshStandardMaterial({ color: 0xb91c1c }), 2.87, 0.515, 1.62);

  // מזנון טלוויזיה + 2 מגירות חלולות עם פיצ׳פקעס
  const tvStand = new THREE.Group();
  tvStand.position.set(3.2, 0, 0.15);
  state.scene.add(tvStand);
  const standBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 0.56), darkWood);
  standBody.position.y = 0.26; standBody.castShadow = true; tvStand.add(standBody);
  addCollider(3.2, 0.26, 0.15, 2.6, 0.52, 0.56);

  buildDrawer(tvStand, -0.62, 0.26, 0.04, 1.05, 0.34, 0.48, 'מגירת מזנון', [
    { name: 'שלט טלוויזיה', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.18), new THREE.MeshStandardMaterial({ color: 0x111827 })) },
    { name: 'שלט גיימינג', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0x2563eb })) }
  ]);
  buildDrawer(tvStand, 0.62, 0.26, 0.04, 1.05, 0.34, 0.48, 'מגירת מזנון', [
    { name: 'נר ריחני', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xfef08a })) },
    { name: 'מיני גלובוס', make: () => new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), new THREE.MeshStandardMaterial({ color: 0x0ea5e9 })) }
  ]);

  // טלוויזיה (מונפשת ב-systems.js)
  makeBox(2.08, 1.2, 0.07, new THREE.MeshStandardMaterial({ color: 0x0f172a }), 3.2, 1.28, 0.05);
  const tvMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.08), tvMat);
  tvScreen.position.set(3.2, 1.28, 0.1);
  state.scene.add(tvScreen);
  state.refs.tvScreen = tvScreen;
  state.refs.tvMat = tvMat;

  buildPottedPlant(5.6, 0, 5.2, 1.15);
  buildPottedPlant(0.1, 0, 0.2, 0.95);

  // תמונה ממוסגרת על קיר הלבנים
  const artCv = document.createElement('canvas');
  artCv.width = 256; artCv.height = 192;
  const actx = artCv.getContext('2d');
  const g = actx.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, '#0f172a'); g.addColorStop(0.55, '#c2410c'); g.addColorStop(1, '#f59e0b');
  actx.fillStyle = g; actx.fillRect(0, 0, 256, 192);
  actx.fillStyle = '#fef3c7'; actx.beginPath(); actx.arc(172, 66, 28, 0, Math.PI * 2); actx.fill();
  actx.fillStyle = '#1e293b'; actx.beginPath(); actx.moveTo(0, 192); actx.lineTo(80, 112); actx.lineTo(155, 162); actx.lineTo(220, 122); actx.lineTo(256, 192); actx.fill();
  makeBox(0.06, 1.18, 1.58, darkWood, 6.84, 1.88, 3.2);
  const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.04), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(artCv) }));
  artMesh.position.set(6.8, 1.88, 3.2);
  artMesh.rotation.y = -Math.PI / 2;
  state.scene.add(artMesh);

  // אח אדריכלית עם גחלים, להבות וניצוצות
  makeBox(0.76, 1.18, 1.5, concrete, 6.52, 0.59, 0.6, true);
  makeBox(0.84, 0.08, 1.62, darkWood, 6.48, 1.2, 0.6);
  makeBox(0.48, 2.3, 0.78, concrete, 6.62, 2.35, 0.6, true);
  makeBox(0.56, 0.68, 0.98, new THREE.MeshStandardMaterial({ color: 0x18181b }), 6.46, 0.44, 0.6);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 });
  for (const lz of [0.42, 0.6, 0.78]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.52, 8), logMat);
    log.rotation.z = Math.PI / 2; log.position.set(6.4, 0.2, lz); state.scene.add(log);
  }
  const embers = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.66), new THREE.MeshBasicMaterial({ color: 0xea580c }));
  embers.position.set(6.4, 0.16, 0.6); state.scene.add(embers);

  const fireGroup = new THREE.Group();
  fireGroup.position.set(6.4, 0.3, 0.6);
  state.scene.add(fireGroup);
  const flames = [];
  for (let i = 0; i < 5; i++) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 7), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf97316 : 0xfacc15 }));
    fl.position.set((i % 2 ? 0.03 : -0.03), 0.14, (i - 2) * 0.13);
    fireGroup.add(fl);
    flames.push(fl);
  }
  const sparks = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    sp.position.set(0, 0.2 + i * 0.08, (Math.random() - 0.5) * 0.4);
    fireGroup.add(sp);
    sparks.push(sp);
  }
  state.refs.fireplace = { group: fireGroup, flames, on: true };
  addUpdater((dt, t) => {
    if (!state.refs.fireplace.on) return;
    sparks.forEach((sp, i) => {
      sp.position.y = 0.15 + ((t * 0.55 + i * 0.19) % 0.58);
      sp.position.z = Math.sin(t * 3 + i * 2) * 0.22;
    });
  });
  registerInteractable(
    makeBox(0.24, 0.75, 1.05, new THREE.MeshBasicMaterial({ visible: false }), 6.08, 0.5, 0.6, false, false),
    () => (state.refs.fireplace.on ? '🔥 כבה אח' : '🔥 הדלק אח'),
    () => {
      state.refs.fireplace.on = !state.refs.fireplace.on;
      fireGroup.visible = state.refs.fireplace.on;
      embers.visible = state.refs.fireplace.on;
    }
  );

  // מאוורר תקרה ומפסקים
  const fanPivot = new THREE.Group();
  fanPivot.position.set(3.2, 3.26, 2.2);
  state.scene.add(fanPivot);
  fanPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12), metal));
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.02, 0.16), darkWood);
    blade.position.x = 0.52;
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 2;
    holder.add(blade);
    fanPivot.add(holder);
  }
  state.refs.fan = { pivot: fanPivot, on: true };

  const swLight = makeBox(0.12, 0.18, 0.05, chrome, 2.8, 1.25, 5.85);
  registerInteractable(swLight, '💡 הדלק/כבה אור קומה 1', () => toggleRoomLight('floor1'));
  const swFan = makeBox(0.12, 0.18, 0.05, new THREE.MeshStandardMaterial({ color: 0x38bdf8 }), 3.05, 1.25, 5.85);
  registerInteractable(swFan, '🌀 הפעל/כבה מאוורר', () => { state.refs.fan.on = !state.refs.fan.on; });
}
