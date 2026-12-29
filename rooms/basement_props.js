import {
  THREE, state, addCollider, registerInteractable, registerPickable,
  addUpdater, showToast, sitPlayer, consumeHeldItem
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube, toggleRoomLight
} from './base.js';
import { playSimpleTone } from './basement_games.js';

function loadArtTexture(loader, url, fallbackTex, planeW, planeH, targetMat) {
  loader.load(
    url,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      if (state.renderer?.capabilities) {
        tex.anisotropy = Math.min(4, state.renderer.capabilities.getMaxAnisotropy());
      }
      const img = tex.image;
      if (img && img.width && img.height) {
        const imgAspect = img.width / img.height;
        const planeAspect = planeW / planeH;
        if (imgAspect > planeAspect) {
          const rx = planeAspect / imgAspect;
          tex.repeat.set(rx, 1);
          tex.offset.set((1 - rx) / 2, 0);
        } else {
          const ry = imgAspect / planeAspect;
          tex.repeat.set(1, ry);
          tex.offset.set(0, (1 - ry) / 2);
        }
      }
      targetMat.map = tex;
      targetMat.color.setHex(0xffffff);
      targetMat.needsUpdate = true;
      if (fallbackTex && fallbackTex !== tex) fallbackTex.dispose();
    },
    undefined,
    () => {
      if (fallbackTex) {
        targetMat.map = fallbackTex;
        targetMat.needsUpdate = true;
      }
    }
  );
}

function addStrut(parent, p1, p2, r1, r2, mat) {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, dir.length(), 8), mat);
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// ==========================================
// טקסטורות לאזורי המרתף (מקרר, כביסה, ארגזים, פוסטרים, לוח כלים)
// ==========================================

function createMiniFridgeTempTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 48;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#090d16'; ctx.fillRect(0, 0, 128, 48);
  ctx.fillStyle = '#38bdf
