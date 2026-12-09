// Shared by the star, trail and lane shaders. Positions move linearly: p(t) = p0 + (v + frame) * t.
attribute vec3 aVel;
uniform float uLimit, uFloor, uMaxDist, uBoxOn, uPR, uSel, uT, uTrail, uLaneA, uFocusR, uFocusOn;
uniform vec4 uBox;
uniform vec3 uFrame, uFocus;

// 1 inside the neighbour sphere around the selected star, 0 outside (soft edge).
float focusW(vec3 p) {
  return uFocusOn < 0.5 ? 1.0 : 1.0 - smoothstep(uFocusR * 0.92, uFocusR * 1.08, distance(p, uFocus));
}
// Brightness relative to the exposure limit for a star of absolute magnitude absM seen from d pc.
float appB(float absM, float d) {
  float m = absM + 5.0 * log(max(d, 1e-4) / 10.0) / log(10.0);
  return pow(10.0, -0.4 * (m - uLimit));
}
// Distance limit, judged on the star's distance from the Sun at the current time.
bool beyondLimit(vec3 p0, vec3 v, float t) {
  return length(p0 + v * t) > uMaxDist;
}
bool inHrBox(float ci, float absM) {
  return ci >= uBox.x && ci <= uBox.y && absM >= uBox.z && absM <= uBox.w;
}
