// One segment per star: head at time t (aEnd 0), tail at t - uTrail (aEnd 1).
attribute vec3 aColor;
attribute float aAbs;
attribute float aCi;
attribute float aEnd;
varying vec3 vColor;
varying float vA;

void main() {
  vec3 p = position + (aVel + uFrame) * (uT - aEnd * uTrail);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float a = clamp(appB(aAbs, length(mv.xyz)), 0.0, 1.0);
  a = max(a, uFloor * 0.3) * 0.55 * (1.0 - aEnd);
  if (uFocusOn > 0.5) a *= mix(0.1, 2.0, focusW(p));
  if (beyondLimit(position, aVel, uT) || (uBoxOn > 0.5 && !inHrBox(aCi, aAbs))) a = 0.0;
  vColor = aColor;
  vA = a;
}
