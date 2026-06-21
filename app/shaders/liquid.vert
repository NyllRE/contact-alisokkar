uniform float uTime;
uniform vec2  uMouse;
uniform float uMouseVel;
uniform float uTurbulence;
uniform float uBoost;

varying vec2 vUv;
varying float vDisplacement;
varying vec3 vNormal;

void main() {
  vUv = uv;
  vec3 pos = position;
  float t = uTime;

  float idle = fbm(pos.xy * 2.0 + t * 0.3) * 0.06;
  idle += fbm(pos.xy * 4.0 - t * 0.25) * 0.04;

  float distToMouse = distance(pos.xy, vec2(uMouse.x * 1.5, uMouse.y * 1.5));
  float ripple = sin(distToMouse * 15.0 - t * 4.0) * exp(-distToMouse * 1.8) * uMouseVel * 0.008 * uBoost;

  float turb = fbm(pos.xy * 5.0 + t * 2.0) * uTurbulence * 0.20 * uBoost;

  float displacement = idle * uBoost + ripple + turb;
  pos.z += displacement;

  vDisplacement = displacement;
  vNormal = normal;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
