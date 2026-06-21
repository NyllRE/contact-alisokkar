uniform float uTime;
uniform vec2  uMouse;
uniform sampler2D uFaceTexture;
uniform vec3  uLiquidColor;
uniform vec3  uAccentColor;
uniform float uTurbulence;
uniform float uBoost;

varying vec2 vUv;
varying float vDisplacement;

void main() {
  float t = uTime;

  float rx = fbm(vUv * 6.0 + t * 0.6) * 0.02 * uBoost;
  float ry = fbm(vUv * 6.0 - t * 0.5 + vec2(3.0)) * 0.02 * uBoost;
  vec2 refractedUv = vUv + vec2(rx, ry);

  float distToMouse = distance(vUv, uMouse * 0.5 + 0.5);
  float ripple = sin(distToMouse * 30.0 - t * 5.0) * 0.012 * uTurbulence * uBoost;
  refractedUv += ripple;

  float waveFlow = fbm(vUv * 8.0 + t * 0.4) * 0.008 * uTurbulence * uBoost;
  refractedUv += waveFlow;

  vec4 faceTex = texture2D(uFaceTexture, refractedUv);
  float alpha = faceTex.a;

  float lum = dot(faceTex.rgb, vec3(0.299, 0.587, 0.114));
  vec3 normalized = faceTex.rgb / max(lum, 0.3) * 0.6;

  vec3 tinted = normalized * uLiquidColor * 2.0;

  float edgeGlow = smoothstep(0.3, 0.5, vDisplacement + 0.4) * uBoost;
  tinted = mix(tinted, tinted * uAccentColor * 1.5, edgeGlow * 0.3);

  float caustic = sin(vUv.x * 15.0 + t * 2.5) * cos(vUv.y * 18.0 - t * 2.0);
  caustic += sin(vUv.x * 22.0 - t * 3.0) * cos(vUv.y * 13.0 + t * 2.2);
  caustic = caustic * 0.15 * uBoost + 0.85;
  tinted *= caustic;

  gl_FragColor = vec4(tinted, alpha);
}
