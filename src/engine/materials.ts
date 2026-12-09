import * as THREE from 'three';
import common from './shaders/common.glsl?raw';
import starsVert from './shaders/stars.vert?raw';
import starsFrag from './shaders/stars.frag?raw';
import trailsVert from './shaders/trails.vert?raw';
import trailsFrag from './shaders/trails.frag?raw';
import lanesVert from './shaders/lanes.vert?raw';
import lanesFrag from './shaders/lanes.frag?raw';

/** Uniforms shared by every star-field material, so one update moves stars, trails and lanes together. */
export function createUniforms(pixelRatio: number) {
  return {
    uLimit: { value: 10 },
    uFloor: { value: 0.35 },
    uMaxDist: { value: 1e9 },
    uBox: { value: new THREE.Vector4(-9, 9, -99, 99) },
    uBoxOn: { value: 0 },
    uPR: { value: pixelRatio },
    uSel: { value: -1 },
    uT: { value: 0 },
    uFrame: { value: new THREE.Vector3() },
    uTrail: { value: 0.03 },
    uLaneA: { value: 0.3 },
    uFocus: { value: new THREE.Vector3() },
    uFocusR: { value: 7.67 },
    uFocusOn: { value: 0 },
  };
}
export type Uniforms = ReturnType<typeof createUniforms>;

const make = (uniforms: Uniforms, vert: string, frag: string) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: common + '\n' + vert,
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

export const starMaterial = (u: Uniforms) => make(u, starsVert, starsFrag);
export const trailMaterial = (u: Uniforms) => make(u, trailsVert, trailsFrag);
export const laneMaterial = (u: Uniforms) => make(u, lanesVert, lanesFrag);
