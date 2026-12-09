varying vec3 vColor;
varying float vA;
void main() { gl_FragColor = vec4(vColor * vA, 1.0); }
