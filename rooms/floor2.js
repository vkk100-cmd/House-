import {
  THREE, state, addCollider, registerInteractable, addUpdater, showToast, sitPlayer
} from '../engine.js';
import { getMats, makeBox, buildDoor, buildDrawer } from './base.js';

export function buildFloor2() {
  const { plaster, darkWood, tile, marble, metal, chrome, glass } = getMats();
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x273244, roughness: 0.88 });

  // ===== חדר אמבטיה סגור =====
  makeBox(3.5, 0.03, 4.1, tile, 5.15, 3.515, 3.85, false, true);
  makeBox(0.2, 3.5, 2.8, plaster, 3.4, 5.25, 4.5, true);
  makeBox(0.2, 1.25, 1.1, plaster, 3.4, 6.37, 2.45, true);
  makeBox(3.6, 3.5, 0.2, plaster, 5.2, 5.25, 1.8, true);
  buildDoor(3.4, 3.5, 1.9, -Math.PI / 2, 'דלת אמבטיה');

  // מקלחון גשם
  makeBox(1.3, 0.12, 1.3, marble, 6.18, 3.56, 5.18, true);
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), chrome);
  drain.position.set(6.22, 3.63, 5.18); state.scene.add(drain);
  makeBox(0.06, 2.15, 1.3, glass, 5.52, 4.68, 5.18, true, false);
  makeBox(0.08, 0.05, 1.32, chrome, 5.52, 5.75, 5.18);
  makeBox(0.04, 2.05, 0.04, chrome, 6.72, 4.64, 5.18);
  makeBox(0.52, 0.035, 0.035, chrome, 6.46, 5.65, 5.18);
  const shHead = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.05, 16), chrome);
  shHead.position.set(6.22, 5.6, 5.18); state.scene.add(shHead);

  const shStreamGroup = new THREE.Group();
  shStreamGroup.visible = false;
  state.scene.add(shStreamGroup);
  const shCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.17, 1.94, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  shCore.position.set(6.22, 4.6, 5.18); shStreamGroup.add(shCore);

  const shDrops = [];
  for (let i = 0; i < 10; i++) {
    const drop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
    );
    drop.position.set(6.22 + (Math.random() - 0.5) * 0.22, 3.8 + Math.random() * 1.6, 5.18 + (Math.random() - 0.5) * 0.22);
    shStreamGroup.add(drop);
    shDrops.push(drop);
  }
  const shValve = makeBox(0.1, 0.16, 0.16, chrome, 6.72, 4.65, 5.18);
  registerInteractable(shValve, () => (shStreamGroup.visible ? '🚿 סגור מקלחת' : '🚿 פתח מקלחת גשם'), () => {
    shStreamGroup.visible = !shStreamGroup.visible;
  });
  addUpdater((dt) => {
    if (!shStreamGroup.visible) return;
    shDrops.forEach(d => {
      d.position.y -= dt * 3.8;
      if (d.position.y < 3.72) d.position.y = 5.52;
    });
  });

  // ארונית כיור + מראה
  makeBox(0.95, 0.82, 0.52, darkWood, 5.2, 3.91, 2.2, true);
  makeBox(0.98, 0.05, 0.56, marble, 5.2, 4.34, 2.2);
  makeBox(0.46, 0.06, 0.34, new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }), 5.2, 4.37, 2.2);
  makeBox(0.9, 1.05, 0.04, new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.85, roughness: 0.08 }), 5.2, 5.22, 1.94);
  const bWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.014, 0.2, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 })
  );
  bWater.position.set(5.2, 4.48, 2.15); bWater.visible = false; state.scene.add(bWater);
  const bFaucet = makeBox(0.04, 0.22, 0.12, chrome, 5.2, 4.5, 2.05);
  registerInteractable(bFaucet, () => (bWater.visible ? '🚰 סגור ברז אמבטיה' : '🚰 פתח ברז אמבטיה'), () => {
    bWater.visible = !bWater.visible;
  });

  // אסלה
  const toilet = new THREE.Group();
  toilet.position.set(4.25, 3.5, 5.38);
  state.scene.add(toilet);
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 14), ceramic);
  tBase.position.y = 0.21; toilet.add(tBase);
  const tSeat = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 16), ceramic);
  tSeat.rotation.x = Math.PI / 2; tSeat.position.y = 0.43; toilet.add(tSeat);
  const tTank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.2), ceramic);
  tTank.position.set(0, 0.62, 0.22); toilet.add(tTank);
  const tBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), chrome);
  tBtn.position.set(0, 0.86, 0.22); toilet.add(tBtn);
  registerInteractable(toilet, '🚽 הורד מים באסלה', () => showToast('🌊 מים ירדו באסלה!'));

  // ===== חדר שינה =====
  const bed = new THREE.Group();
  bed.position.set(5.1, 3.5, -4.3);
  state.scene.add(bed);
  const bFrame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 2.28), darkWood);
  bFrame.position.y = 0.18; bed.add(bFrame);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.15, 0.14), darkWood);
  headboard.position.set(0, 0.58, -1.14); bed.add(headboard);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 2.14), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  mattress.position.y = 0.45; bed.add(mattress);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 1.38), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.9 }));
  blanket.position.set(0, 0.46, 0.36); bed.add(blanket);
  for (const px of [-0.5, 0.5]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.4), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pil.position.set(px, 0.62, -0.78); bed.add(pil);
  }
  addCollider(5.1, 3.9, -4.3, 2.15, 0.8, 2.28);

  const lieOnBed = () => {
    sitPlayer({
      seatPos: new THREE.Vector3(5.55, 4.30, -5.04),
      yaw: Math.PI,
      pitch: 0.86,
      isBed: true,
      toast: '🛏️ שוכב במיטה'
    });
  };
  registerInteractable(mattress, '🛏️ שכב על המיטה', lieOnBed);
  registerInteractable(blanket, '🛏️ שכב על המיטה', lieOnBed);

  // שידות לילה
  const nsLeft = new THREE.Group();
  nsLeft.position.set(3.62, 3.5, -5.2);
  state.scene.add(nsLeft);
  const nsBody1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.48), darkWood);
  nsBody1.position.y = 0.28; nsLeft.add(nsBody1);
  buildDrawer(nsLeft, 0, 0.34, 0.04, 0.48, 0.2, 0.42, 'שידת לילה', [
    { name: 'פנס LED', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5 })) }
  ]);
  const lamp1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.5 }));
  lamp1.position.set(3.62, 4.26, -5.2); state.scene.add(lamp1);

  const nsRight = new THREE.Group();
  nsRight.position.set(6.52, 3.5, -5.2);
  state.scene.add(nsRight);
  const nsBody2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.48), darkWood);
  nsBody2.position.y = 0.28; nsRight.add(nsBody2);
  buildDrawer(nsRight, 0, 0.34, 0.04, 0.48, 0.2, 0.42, 'שידת לילה', [
    { name: 'פנקס', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.18), new THREE.MeshStandardMaterial({ color: 0x0284c7 })) },
    { name: 'שעון מעורר', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0xef4444 })) }
  ]);

  // ===== משרד ומחשב HouseOS =====
  const desk = new THREE.Group();
  desk.position.set(0.8, 3.5, 5.15);
  state.scene.add(desk);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.84), darkWood);
  deskTop.position.y = 0.78; desk.add(deskTop);
  for (const dx of [-0.88, 0.88]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.76), metal);
    leg.position.set(dx, 0.38, 0); desk.add(leg);
  }
  addCollider(0.8, 3.9, 5.15, 1.9, 0.8, 0.84);

  buildDrawer(desk, -0.5, 0.6, -0.15, 0.65, 0.18, 0.52, 'מגירת משרד', [
    { name: 'קובייה הונגרית', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0xef4444 })) },
    { name: 'מפתח זהב', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 0.12), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9 })) }
  ]);
  buildDrawer(desk, 0.5, 0.6, -0.15, 0.65, 0.18, 0.52, 'מגירת משרד', [
    { name: 'כדור לחץ', make: () => new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e })) }
  ]);

  makeBox(0.82, 0.5, 0.05, new THREE.MeshStandardMaterial({ color: 0x0f172a }), 0.8, 4.66, 5.3);
  makeBox(0.14, 0.18, 0.08, metal, 0.8, 4.38, 5.3);
  makeBox(0.46, 0.025, 0.16, new THREE.MeshStandardMaterial({ color: 0x1e293b }), 0.75, 4.33, 5.0);
  makeBox(0.07, 0.025, 0.11, new THREE.MeshStandardMaterial({ color: 0x334155 }), 1.12, 4.33, 5.0);

  const pcScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.44),
    new THREE.MeshBasicMaterial({ color: 0x0284c7 })
  );
  pcScreen.position.set(0.8, 4.66, 5.27);
  pcScreen.rotation.y = Math.PI;
  state.scene.add(pcScreen);
  state.refs.pcScreen = pcScreen;

  // כיסא משרדי
  const chair = new THREE.Group();
  chair.position.set(0.8, 3.5, 4.35);
  state.scene.add(chair);
  const chSeat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.54), sofaMat);
  chSeat.position.y = 0.48; chair.add(chSeat);
  const chBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.08), sofaMat);
  chBack.position.set(0, 0.82, -0.24); chair.add(chBack);
  const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.44, 8), metal);
  chStem.position.y = 0.24; chair.add(chStem);
  registerInteractable(chSeat, '🪑 שב בכיסא המשרד', () => {
    sitPlayer({
      seatPos: new THREE.Vector3(0.8, 4.55, 4.42),
      yaw: Math.PI,
      pitch: 0,
      toast: '💻 יושב מול המחשב'
    });
  });
}
