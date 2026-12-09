// Lane segments move with both endpoints. aHi marks segments on the current route.
attribute float aHi;
varying float vA;
varying float vHi;

void main() {
  vec3 p = position + (aVel + uFrame) * uT;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vHi = aHi;
  vA = aHi > 0.5 ? 1.0 : uLaneA * (uFocusOn > 0.5 ? mix(0.15, 2.2, focusW(p)) : 1.0);
}
