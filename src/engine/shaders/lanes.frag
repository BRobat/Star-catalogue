varying float vA;
varying float vHi;
void main() {
  vec3 c = mix(vec3(0.45, 0.58, 0.85), vec3(0.85, 0.71, 0.42), vHi);
  gl_FragColor = vec4(c * vA, 1.0);
}
