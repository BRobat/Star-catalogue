attribute vec3 aColor;
attribute float aAbs;
attribute float aCi;
attribute float aIdx;
varying vec3 vColor;
varying float vAlpha;
varying float vCore;

void main() {
  vec3 p = position + (aVel + uFrame) * uT;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  if (beyondLimit(position, aVel, uT)) { gl_PointSize = 0.0; vAlpha = 0.0; vCore = 0.0; vColor = vec3(0.0); return; }
  float b = appB(aAbs, length(mv.xyz));
  float s = clamp(1.6 * pow(b, 0.38), 0.0, 22.0);
  float a = max(clamp(b, 0.0, 1.0), uFloor * 0.55);
  s = max(s, 1.0 + uFloor * 1.2);
  if (uBoxOn > 0.5 && !inHrBox(aCi, aAbs)) { a *= 0.07; s = min(s, 1.5); }
  if (uFocusOn > 0.5) {
    float w = focusW(p);
    a = mix(a * 0.12, max(a, 0.92), w);
    s = mix(min(s, 1.4), max(s, 3.2), w);
  }
  if (abs(aIdx - uSel) < 0.5) { s = max(s, 9.0); a = 1.0; }
  vCore = clamp(b * 0.6, 0.0, 1.0);
  gl_PointSize = s * uPR;
  vColor = aColor;
  vAlpha = a;
}
