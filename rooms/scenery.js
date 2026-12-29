import { THREE, state, addUpdater } from '../engine.js';

function createMeadowTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#4e7c3d'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(40,75,30,0.18)' : (i % 3 === 1 ? 'rgba(130,175,85,0.14)' : 'rgba(90,130,60,0.15)');
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 14, 4 + Math.random() * 10);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#334155'; ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#94a3b8'; ctx.fillRect(4, 0, 4, 256); ctx.fillRect(120, 0, 4, 256);
  ctx.fillStyle = '#facc15';
  for (let y = 12; y < 256; y += 56) ctx.fillRect(61, y, 6, 30);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildScenery() {
  const scene = state.scene;
  const world = new THREE.Group();
  scene.add(world);

  // חומרים משותפים (חסכוני בביצועים למובייל)
  const meadowFallback = createMeadowTex();
  const meadowMat = new THREE.MeshStandardMaterial({ map: meadowFallback, roughness: 0.96 });
  new THREE.TextureLoader().load('./assets/tex/grass.jpg', (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (state.renderer?.capabilities) {
      tex.anisotropy = Math.min(4, state.renderer.capabilities.getMaxAnisotropy());
    }
    meadowMat.map = tex;
    meadowMat.needsUpdate = true;
    meadowFallback.dispose();
  });

  const hillGreen1 = new THREE.MeshStandardMaterial({ color: 0x3f6e34, roughness: 0.94 });
  const hillGreen2 = new THREE.MeshStandardMaterial({ color: 0x4f7f3e, roughness: 0.94 });
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x526072, roughness: 0.92 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9c298, roughness: 0.92 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 });
  const pineMat1 = new THREE.MeshStandardMaterial({ color: 0x22543d, roughness: 0.9 });
  const pineMat2 = new THREE.MeshStandardMaterial({ color: 0x2f6b43, roughness: 0.9 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb44c2e, roughness: 0.78 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  // ==========================================
  // 1. קרקע רציפה ב-360° מסביב לחצר (ב-4 מלבנים כדי לא לחתוך את המרתף!)
  // ==========================================
  const addGroundRect = (x1, x2, z1, z2) => {
    const w = x2 - x1, d = z2 - z1;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), meadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x1 + x2) / 2, -0.08, (z1 + z2) / 2);
    m.receiveShadow = true;
    world.add(m);
  };
  addGroundRect(-165, 165, 16.8, 165);
  addGroundRect(-165, 165, -165, -16.8);
  addGroundRect(-165, -16.8, -16.8, 16.8);
  addGroundRect(16.8, 165, -16.8, 16.8);

  // כביש כפרי יוצא משער החצר הדרומי לכיוון הגבעות
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 82),
    new THREE.MeshStandardMaterial({ map: createRoadTex(), roughness: 0.9 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(2.0, 0.01, 57.5);
  world.add(road);

  // ==========================================
  // 2. מפרץ כחול, קו חוף חולי, מגדלור וסירת מפרש (דרום-מזרח)
  // ==========================================
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7, roughness: 0.18, metalness: 0.22, transparent: true, opacity: 0.90
  });
  const bay = new THREE.Mesh(new THREE.CircleGeometry(68, 36), waterMat);
  bay.rotation.x = -Math.PI / 2;
  bay.position.set(82, 0.04, 72);
  world.add(bay);

  // רצועת חול חופית מתחת למים שיוצרת קו חוף טבעי
  const beach = new THREE.Mesh(new THREE.CircleGeometry(72, 36), sandMat);
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(82, -0.02, 72);
  world.add(beach);

  // סלעי חוף לאורך קו המים
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  [[32, 36, 2.2], [24, 52, 2.8], [40, 26, 2.4], [52, 18, 2.0], [18, 72, 3.0], [48, 52, 2.6]].forEach(([rx, rz, sc]) => {
    const r = new THREE.Mesh(rockGeo, rockMat);
    r.position.set(rx, sc * 0.32, rz);
    r.scale.set(sc * 1.2, sc * 0.65, sc);
    r.rotation.set(0.2, rx, 0.1);
    world.add(r);
  });

  // 🗼 המגדלור האדום-לבן על צוק קטן במפרץ (מטרה 1 בטלסקופ!)
  const lhGrp = new THREE.Group();
  lhGrp.position.set(58, 0, 56);
  world.add(lhGrp);

  const lhRock = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 8.2, 3.6, 9), rockMat);
  lhRock.position.y = 1.6; lhGrp.add(lhRock);

  // 5 מקטעים מתחלפים של לבן-אדום
  for (let i = 0; i < 5; i++) {
    const rBot = 2.0 - i * 0.18, rTop = 1.82 - i * 0.18;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 2.4, 16), i % 2 === 0 ? creamMat : redMat);
    seg.position.y = 4.4 + i * 2.4;
    lhGrp.add(seg);
  }
  const lhGallery = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.4, 0.45, 16), darkMat);
  lhGallery.position.y = 15.4; lhGrp.add(lhGallery);

  const lhLantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 1.9, 14),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  lhLantern.position.y = 16.5; lhGrp.add(lhLantern);

  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.7, 14), redMat);
  lhRoof.position.y = 18.2; lhGrp.add(lhRoof);

  // אלומת אור מסתובבת מהמגדלור (ללא PointLight!)
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 16.5;
  lhGrp.add(beamPivot);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a, transparent: true, opacity: 0.22,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
  });
  for (const dir of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 26, 12, 1, true), beamMat);
    cone.rotation.z = dir * (Math.PI / 2);
    cone.position.x = dir * 13.5;
    beamPivot.add(cone);
  }

  // ⛵ סירת מפרש שטה בנחת במפרץ
  const boatGrp = new THREE.Group();
  boatGrp.position.set(42, 0.12, 68);
  world.add(boatGrp);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 3.8), creamMat);
  hull.position.y = 0.28; boatGrp.add(hull);
  const hullStripe = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.16, 3.84), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
  hullStripe.position.y = 0.48; boatGrp.add(hullStripe);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.8, 8), darkMat);
  mast.position.y = 2.8; boatGrp.add(mast);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0); sailShape.lineTo(0, 4.1); sailShape.lineTo(2.1, 0.3); sailShape.closePath();
  const sail = new THREE.Mesh(
    new THREE.ShapeGeometry(sailShape),
    new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.7 })
  );
  sail.rotation.y = Math.PI / 2; sail.position.set(0, 0.9, 0.1);
  boatGrp.add(sail);

  // ==========================================
  // 3. גבעות ירוקות, טחנת רוח וכפר קטן (דרום-מערב וצפון-מזרח)
  // ==========================================
  const addHill = (x, z, r, h, mat = hillGreen1) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    hill.scale.set(1, h / r, 1);
    hill.position.set(x, -0.2, z);
    world.add(hill);
  };
  addHill(-46, 66, 26, 9.5, hillGreen1);   // גבעת טחנת הרוח
  addHill(-78, 42, 32, 13, hillGreen2);
  addHill(-22, 92, 30, 11, hillGreen2);
  addHill(28, -68, 30, 10, hillGreen1);
  addHill(72, -52, 36, 14, hillGreen2);
  addHill(-66, -48, 34, 15, hillGreen1);

  // 🌬️ טחנת רוח קלאסית על הגבעה (מטרה 2 בטלסקופ!)
  const millGrp = new THREE.Group();
  millGrp.position.set(-44, 8.8, 64);
  millGrp.rotation.y = 0.65;
  world.add(millGrp);

  const millTower = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.7, 9.2, 14), creamMat);
  millTower.position.y = 4.6; millGrp.add(millTower);
  const millRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 2.8, 14), roofMat);
  millRoof.position.y = 10.5; millGrp.add(millRoof);
  const millDoor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.3), darkMat);
  millDoor.position.set(0, 1.0, 2.55); millGrp.add(millDoor);
  const millWin = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.25), winGlowMat);
  millWin.position.set(0, 5.4, 2.15); millGrp.add(millWin);

  const bladesPivot = new THREE.Group();
  bladesPivot.position.set(0, 8.0, 2.05);
  millGrp.add(bladesPivot);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.8, 10), darkMat);
  hub.rotation.x = Math.PI / 2; bladesPivot.add(hub);
  const bladeWood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const bladeCloth = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.4, 0.14), bladeWood);
    spar.position.y = 2.7; arm.add(spar);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.05, 4.1, 0.05), bladeCloth);
    cloth.position.set(0.56, 3.1, 0.02); arm.add(cloth);
    bladesPivot.add(arm);
  }

  // כפר קטן חמים (בתים עם גגות רעפים וחלונות זוהרים)
  const addVillageHouse = (x, y, z, rotY, sc = 1) => {
    const h = new THREE.Group();
    h.position.set(x, y, z); h.rotation.y = rotY; h.scale.setScalar(sc);
    world.add(h);
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.0, 3.6), creamMat);
    body.position.y = 1.5; h.add(body);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.2, 4), roofMat);
    rf.rotation.y = Math.PI / 4; rf.position.y = 4.1; h.add(rf);
    for (const wx of [-1.1, 1.1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.85), winGlowMat);
      w.position.set(wx, 1.75, 1.82); h.add(w);
    }
  };
  addVillageHouse(-24, 0.2, 46, 0.4, 1.0);
  addVillageHouse(-32, 1.8, 52, 0.8, 0.9);
  addVillageHouse(-18, 0.2, 54, -0.3, 0.85);
  addVillageHouse(-35, 0.8, 40, 1.1, 0.95);
  addVillageHouse(22, 0.4, -46, 2.6, 1.05);
  addVillageHouse(32, 1.6, -52, 3.1, 0.9);
  addVillageHouse(16, 0.2, -55, 2.2, 0.88);

  // ==========================================
  // 4. רכס הרים מושלגים ברקע (צפון, מערב ודרום רחוק)
  // ==========================================
  const addMountain = (x, z, r, h, hasSnow = true) => {
    const mt = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mountainMat);
    mt.position.set(x, h / 2 - 0.5, z);
    mt.rotation.y = x * 0.1;
    world.add(mt);
    if (hasSnow) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.34, 7), snowMat);
      cap.position.set(x, h * 0.83 - 0.4, z);
      cap.rotation.y = x * 0.1;
      world.add(cap);
    }
  };
  addMountain(-95, -95, 42, 46, true);
  addMountain(-45, -112, 48, 54, true);
  addMountain(18, -118, 52, 58, true);
  addMountain(82, -102, 44, 48, true);
  addMountain(-115, -35, 44, 44, true);
  addMountain(-118, 28, 42, 40, false);
  addMountain(-98, 95, 46, 46, true);
  addMountain(-36, 122, 48, 42, false);

  // ==========================================
  // 5. חורשות אורנים פזורות מסביב לחצר
  // ==========================================
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2.2, 6);
  const cone1Geo = new THREE.ConeGeometry(1.5, 3.8, 7);
  const cone2Geo = new THREE.ConeGeometry(1.15, 3.0, 7);
  const pineCoords = [
    [-24, -22], [-30, -14], [-22, 24], [-28, 30], [-36, -6], [-42, 16],
    [24, -24], [32, -18], [26, -34], [42, -26], [36, -8], [22, 24],
    [-12, -28], [4, -32], [14, -26], [-10, 26], [-18, 36], [12, 30],
    [-48, -26], [-56, 4], [48, -32], [58, -12], [-14, -46], [8, -48]
  ];
  pineCoords.forEach(([px, pz], i) => {
    const sc = 0.85 + (i % 4) * 0.22;
    const t = new THREE.Group();
    t.position.set(px, 0, pz); t.scale.setScalar(sc);
    const tr = new THREE.Mesh(trunkGeo, trunkMat); tr.position.y = 1.1; t.add(tr);
    const c1 = new THREE.Mesh(cone1Geo, i % 2 === 0 ? pineMat1 : pineMat2); c1.position.y = 3.2; t.add(c1);
    const c2 = new THREE.Mesh(cone2Geo, i % 2 === 0 ? pineMat2 : pineMat1); c2.position.y = 5.0; t.add(c2);
    world.add(t);
  });

  // ==========================================
  // 6. שמיים חיים: עננים שטים + כדור פורח + תחנת חלל
  // ==========================================
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 });
  const clouds = [];
  const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
  [[-55, 38, 65], [45, 42, -55], [88, 36, 15], [-75, 44, -45], [10, 46, 95], [-20, 40, -85]].forEach(([cx, cy, cz], i) => {
    const cl = new THREE.Group();
    cl.position.set(cx, cy, cz);
    [[0, 0, 0, 5.5], [-4.2, -0.6, 0.5, 4.0], [4.5, -0.5, -0.4, 4.2], [1.4, 1.4, 0.2, 3.6]].forEach(([ox, oy, oz, r]) => {
      const p = new THREE.Mesh(cloudGeo, cloudMat);
      p.position.set(ox, oy, oz); p.scale.set(r, r * 0.65, r * 0.8);
      cl.add(p);
    });
    world.add(cl);
    clouds.push({ grp: cl, baseX: cx, spd: 0.4 + (i % 3) * 0.18, phase: i * 1.3 });
  });

  // 🎈 כדור פורח צבעוני מעל המפרץ (מטרה 3 בטלסקופ!)
  const balGrp = new THREE.Group();
  balGrp.position.set(24, 24, 74);
  world.add(balGrp);
  const balEnv = new THREE.Mesh(new THREE.SphereGeometry(3.2, 18, 14), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  balEnv.scale.set(1, 1.24, 1); balEnv.position.y = 2.0; balGrp.add(balEnv);
  const balBand1 = new THREE.Mesh(new THREE.CylinderGeometry(3.18, 3.18, 1.3, 18), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  balBand1.position.y = 2.1; balGrp.add(balBand1);
  const balBand2 = new THREE.Mesh(new THREE.CylinderGeometry(2.72, 2.2, 1.1, 18), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
  balBand2.position.y = 0.2; balGrp.add(balBand2);
  const balBurner = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  balBurner.position.y = -1.2; balGrp.add(balBurner);
  const balBasket = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.3), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
  balBasket.position.y = -2.6; balGrp.add(balBasket);

  // 🛰️ תחנת חלל גבוהה בשמיים עם פאנלים סולאריים ונורת ניווט (מטרה 4 בטלסקופ!)
  const issGrp = new THREE.Group();
  issGrp.position.set(20, 48, 88);
  world.add(issGrp);
  const issCore = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 5.2, 10), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  issCore.rotation.z = Math.PI / 2; issGrp.add(issCore);
  const panelMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
  for (const px of [-2.8, -1.4, 1.4, 2.8]) {
    const pan = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 6.2), panelMat);
    pan.position.set(px, 0, 0); issGrp.add(pan);
  }
  const issBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  issBeacon.position.y = 1.0; issGrp.add(issBeacon);

  // רישום 4 המטרות הברורות לטלסקופ
  state.refs.sceneryTargets = [
    { id: 'lighthouse', icon: '🗼', name: 'המגדלור במפרץ', mesh: lhLantern, msg: '🗼 תיעדת את המגדלור! האלומה שלו שומרת על הסירות במפרץ' },
    { id: 'windmill',   icon: '🌬️', name: 'טחנת הרוח',     mesh: bladesPivot, msg: '🌬️ תיעדת את טחנת הרוח על הגבעה! מסתובבת בקצב רגוע' },
    { id: 'balloon',    icon: '🎈', name: 'הכדור הפורח',    mesh: balEnv, msg: '🎈 תיעדת את הכדור הפורח מעל המפרץ! אחלה זווית צילום' },
    { id: 'iss',        icon: '🛰️', name: 'תחנת החלל',     mesh: issCore, msg: '🛰️ תיעדת את תחנת החלל! האסטרונאוטים מוסרים ד״ש' }
  ];

  // אנימציה חיה של הנוף
  addUpdater((dt, t) => {
    beamPivot.rotation.y += dt * 0.75;
    bladesPivot.rotation.z -= dt * 0.85;

    // סירת מפרש שטה במסלול עגול עדין במפרץ
    const ba = t * 0.08;
    const bx = 46 + Math.cos(ba) * 12;
    const bz = 72 + Math.sin(ba) * 9;
    boatGrp.position.set(bx, 0.10 + Math.sin(t * 2.2) * 0.06, bz);
    boatGrp.rotation.y = -ba;
    boatGrp.rotation.z = Math.sin(t * 1.9) * 0.04;

    // כדור פורח ותחנת חלל
    balGrp.position.y = 24 + Math.sin(t * 0.35) * 2.6;
    balGrp.position.x = 24 + Math.cos(t * 0.12) * 7;
    issGrp.position.x = 20 + Math.sin(t * 0.09) * 22;
    issGrp.position.y = 48 + Math.cos(t * 0.09) * 4;
    issBeacon.visible = Math.floor(t * 2.5) % 2 === 0;

    // עננים שטים לאט
    clouds.forEach(c => {
      c.grp.position.x = c.baseX + Math.sin(t * 0.03 * c.spd + c.phase) * 18;
    });
  });
}
