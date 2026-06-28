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

  /* ── TEST: visible horizontal strip ── */
  float strip = 1.0 - smoothstep(0.04, 0.05, abs(vUv.y - 0.620));

  float gn = fbm(vec2(t * 0.5, floor(vUv.x * 12.0 + t * 3.0) * 0.15));
  float glitchOn = smoothstep(0.2, 0.6, gn);

  float hShift = hash(vec2(floor(vUv.y * 12.0 + t * 3.0), floor(t * 0.5)));
  hShift = (hShift * 2.0 - 1.0) * 0.6;

  vec2 suv = refractedUv + vec2(hShift * glitchOn + sin(t * 4.0 + vUv.y * 30.0) * 0.2, 0.0);

  float rOff = (hash(vec2(floor(t), floor(vUv.y * 15.0))) - 0.5) * 0.04 * glitchOn;
  float bOff = (hash(vec2(floor(t + 5.0), floor(vUv.y * 15.0))) - 0.5) * 0.04 * glitchOn;

  vec3 stripColor;
  stripColor.r = texture2D(uFaceTexture, suv + vec2(rOff, 0.0)).r;
  stripColor.g = texture2D(uFaceTexture, suv + vec2(0.0, rOff * 0.5)).g;
  stripColor.b = texture2D(uFaceTexture, suv + vec2(bOff, 0.0)).b;

  float bar = step(0.45, hash(vec2(floor(vUv.x * 20.0 + t * 4.0), floor(t * 0.5))));
  stripColor += bar * 0.5 * glitchOn;

  float invert = step(0.7, hash(vec2(floor(t), floor(vUv.y * 8.0))));
  stripColor = mix(stripColor, 1.0 - stripColor, invert * glitchOn * 0.4);

  float flash = sin(t * 4.0) * 0.5 + 0.5;
  stripColor = mix(stripColor, vec3(1.0, 0.1, 0.2), flash * glitchOn * 0.25);
  stripColor = mix(stripColor, stripColor * vec3(0.4, 0.5, 1.2), 0.5);

  tinted = mix(tinted, stripColor, strip * 0.9);

  gl_FragColor = vec4(tinted, alpha);
}
