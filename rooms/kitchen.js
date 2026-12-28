import {
  THREE, state, addCollider, registerInteractable, registerPickable, addUpdater, showToast
} from '../engine.js';
import { getMats, makeBox, buildDrawer } from './base.js';

export function buildKitchen() {
  const { wood, tile, marble, metal, chrome, glass } = getMats();

  // חיפוי אריחים וארונות עליונים
  makeBox(4.0, 0.85, 0.05, tile, 4.6, 1.38, -5.85, false, false);
  makeBox(3.8, 0.72, 0.42, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }), 4.6, 2.25, -5.66);

  // משטח שיש קררה + ארון בסיס
  const kCounter = new THREE.Group();
  kCounter.position.set(4.6, 0, -5.35);
  state.scene.add(kCounter);
  makeBox(3.8, 0.88, 0.84, new THREE.MeshStandardMaterial({ color: 0x2c3645 }), 4.6, 0.44, -5.35, true);
  makeBox(3.88, 0.06, 0.9, marble, 4.6, 0.91, -5.35);

  // 3 מגירות מלאות פיצ׳פקעס
  buildDrawer(kCounter, -1.2, 0.62, 0.19, 1.0, 0.24, 0.55, 'מגירת מטבח', [
    { name: 'לימון', make: () => new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15 })) },
    { name: 'מלחייה', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.1, 8), chrome) }
  ]);
  buildDrawer(kCounter, 0.0, 0.62, 0.19, 1.0, 0.24, 0.55, 'מגירת סכו״ם', [
    { name: 'כף עץ', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.22), wood) },
    { name: 'תרווד', make: () => new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.24), metal) }
  ]);
  buildDrawer(kCounter, 1.2, 0.62, 0.19, 1.0, 0.24, 0.55, 'מגירת תבלינים', [
    { name: 'ספל אדום', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626 })) },
    { name: 'צנצנת פפריקה', make: () => new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 8), new THREE.MeshStandardMaterial({ color: 0xb91c1c })) }
  ]);

  // כיור נירוסטה שקוע + ברז ברבור + סבון וספוג
  const sinkSteel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.22 });
  const sinkDeep = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 });
  makeBox(0.8, 0.03, 0.56, sinkSteel, 4.6, 0.945, -5.35);
  makeBox(0.68, 0.035, 0.44, sinkDeep, 4.6, 0.95, -5.35);

  const fGroup = new THREE.Group();
  fGroup.position.set(4.6, 0.94, -5.66);
  state.scene.add(fGroup);
  const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.32, 10), chrome);
  fPost.position.y = 0.16; fGroup.add(fPost);
  const fArch = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 8, 16, Math.PI), chrome);
  fArch.position.set(0, 0.32, 0.09); fArch.rotation.y = Math.PI / 2; fGroup.add(fArch);
  const fTip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 8), chrome);
  fTip.position.set(0, 0.28, 0.18); fGroup.add(fTip);

  const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e, transparent: true, opacity: 0.85 }));
  soap.position.set(5.12, 1.01, -5.58); state.scene.add(soap);
  makeBox(0.09, 0.035, 0.06, new THREE.MeshStandardMaterial({ color: 0xfacc15 }), 5.12, 0.96, -5.42);

  const kWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.34, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
  );
  kWater.position.set(4.6, 1.1, -5.48); kWater.visible = false; state.scene.add(kWater);
  registerInteractable(fGroup, () => (kWater.visible ? '🚰 סגור ברז מטבח' : '🚰 פתח ברז מטבח'), () => {
    kWater.visible = !kWater.visible;
  });

  // כיריים אינדוקציה + סיר פעיל
  makeBox(0.78, 0.025, 0.56, new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.15 }), 5.65, 0.95, -5.35);
  const burnerMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const burner1 = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.13, 18), burnerMat);
  burner1.rotation.x = -Math.PI / 2; burner1.position.set(5.5, 0.965, -5.35); state.scene.add(burner1);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.16, 14), chrome);
  pot.position.set(5.5, 1.045, -5.35); state.scene.add(pot);
  const potSteam = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })
  );
  potSteam.position.set(5.5, 1.24, -5.35); potSteam.visible = false; state.scene.add(potSteam);
  let stoveOn = false;
  registerInteractable(pot, () => (stoveOn ? '🍳 כבה כיריים' : '🍳 הדלק כיריים ובשל'), () => {
    stoveOn = !stoveOn;
    burnerMat.color.setHex(stoveOn ? 0xef4444 : 0x334155);
    potSteam.visible = stoveOn;
    showToast(stoveOn ? '🍲 הסיר מתבשל על הכיריים!' : '🍳 הכיריים כובו');
  });
  addUpdater((dt, t) => {
    if (stoveOn) potSteam.position.y = 1.2 + Math.sin(t * 5) * 0.08;
  });

  // מכונת אספרסו מקצועית + בוסט קפאין
  const esp = new THREE.Group();
  esp.position.set(3.25, 0.94, -5.38);
  state.scene.add(esp);
  const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.32), new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.45, roughness: 0.35 }));
  espBody.position.y = 0.2; esp.add(espBody);
  const espFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.04), chrome);
  espFront.position.set(0, 0.31, 0.16); esp.add(espFront);
  const espTank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.1), glass);
  espTank.position.set(0, 0.2, -0.18); esp.add(espTank);
  const espWater = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.07), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 }));
  espWater.position.set(0, 0.14, -0.18); esp.add(espWater);

  const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  gauge.rotation.x = Math.PI / 2; gauge.position.set(0, 0.31, 0.185); esp.add(gauge);
  [-0.1, -0.06, 0.1].forEach((lx, i) => {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), new THREE.MeshBasicMaterial({ color: i === 2 ? 0x22c55e : 0xf59e0b }));
    led.position.set(lx, 0.31, 0.185); esp.add(led);
  });

  const pf = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.06, 12), chrome);
  pf.position.set(0, 0.21, 0.18); esp.add(pf);
  const pfHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  pfHandle.rotation.x = Math.PI / 2; pfHandle.position.set(0, 0.21, 0.27); esp.add(pfHandle);
  const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), chrome);
  wand.position.set(0.13, 0.18, 0.17); wand.rotation.z = -0.2; esp.add(wand);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.085, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
  cup.position.set(0, 0.045, 0.18); esp.add(cup);
  const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6), new THREE.MeshBasicMaterial({ color: 0x451a03 }));
  pour.position.set(0, 0.13, 0.18); pour.visible = false; esp.add(pour);

  registerInteractable(esp, '☕ הכן ושתה אספרסו (בוסט!)', () => {
    pour.visible = true;
    showToast('☕ מוזג אספרסו... בוסט קפאין ל-30 שניות! ⚡');
    state.player.speedBoost = 30;
    setTimeout(() => { pour.visible = false; }, 1900);
  });

  // מקרר עם מדפים ו-6 פריטים להרמה
  const fridge = new THREE.Group();
  fridge.position.set(6.42, 0, -4.1);
  fridge.rotation.y = -Math.PI / 2;
  state.scene.add(fridge);
  const fMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.24 });
  const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.05, 0.12), fMat);
  fBack.position.set(0, 1.025, -0.34); fridge.add(fBack);
  for (const sx of [-0.45, 0.45]) {
    const fSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.05, 0.72), fMat);
    fSide.position.set(sx, 1.025, 0); fridge.add(fSide);
  }
  for (const sy of [0.06, 0.75, 1.32, 2.02]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.66), glass);
    shelf.position.set(0, sy, -0.02); fridge.add(shelf);
  }
  addCollider(6.42, 1.02, -4.1, 0.82, 2.05, 0.96);

  const fDoorPivot = new THREE.Group();
  fDoorPivot.position.set(0.47, 1.05, 0.36);
  fridge.add(fDoorPivot);
  const fDoor = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.98, 0.06), fMat);
  fDoor.position.set(-0.47, 0, 0); fDoorPivot.add(fDoor);
  const fHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 8), chrome);
  fHandle.position.set(-0.84, 0.15, 0.06); fDoorPivot.add(fHandle);

  let fOpen = false, fAng = 0;
  registerInteractable(fDoor, () => (fOpen ? '🧊 סגור מקרר' : '🧊 פתח מקרר'), () => { fOpen = !fOpen; });
  addUpdater((dt) => {
    fAng += ((fOpen ? Math.PI * 0.58 : 0) - fAng) * Math.min(1, dt * 7);
    fDoorPivot.rotation.y = fAng;
  });

  const fridgeItems = [
    ['קרטון חלב', 6.36, 1.48, -4.3, () => new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.09), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }))],
    ['מיץ תפוזים', 6.36, 1.48, -3.9, () => new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.09), new THREE.MeshStandardMaterial({ color: 0xf97316 }))],
    ['פחית קולה', 6.36, 0.87, -4.32, () => new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.13, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626 }))],
    ['תפוח ירוק', 6.36, 0.85, -4.1, () => new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e }))],
    ['גבינה צהובה', 6.36, 0.84, -3.86, () => new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.1), new THREE.MeshStandardMaterial({ color: 0xfacc15 }))],
    ['יוגורט', 6.36, 1.42, -4.1, () => new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc }))]
  ];
  fridgeItems.forEach(([name, ix, iy, iz, make]) => {
    const m = make();
    m.position.set(ix, iy, iz);
    state.scene.add(m);
    registerPickable(m, name, { radius: 0.08 });
  });
}
