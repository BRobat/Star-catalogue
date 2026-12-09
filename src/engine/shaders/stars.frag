varying vec3 vColor;
varying float vAlpha;
varying float vCore;

void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float glow = exp(-r * r * 3.5);
  float core = smoothstep(0.35, 0.0, r) * vCore;
  vec3 c = mix(vColor, vec3(1.0), core * 0.7);
  gl_FragColor = vec4(c * vAlpha * (glow + core), 1.0);
}
