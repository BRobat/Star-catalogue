import * as THREE from 'three';
import { GALACTIC_CENTRE_PC } from '../lib/astro';

/** Ring radii in the galactic plane, pc. */
export const RING_RADII = [10, 100, 1000, 5000];

const ACCENT = 0xd8b46a;

/** Distance rings around the Sun in the galactic plane, and a line toward the galactic centre. */
export function createGrid(): THREE.Group {
  const grid = new THREE.Group();
  const ringMat = new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.16, depthWrite: false });
  for (const r of RING_RADII) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
  }
  const axisMat = new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.35, depthWrite: false });
  grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(GALACTIC_CENTRE_PC * 0.73, 0, 0)]), axisMat));
  return grid;
}

/** Circle facing the camera that marks the neighbour radius around the selected star. */
export function createFocusRing(): THREE.Line {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
  }
  const l = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  l.visible = false;
  l.frustumCulled = false;
  return l;
}
