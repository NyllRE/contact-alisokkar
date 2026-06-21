uniform sampler2D uScene;
uniform float uTime;
uniform float uIntensity;
uniform float uBoost;
uniform vec2 uResolution;

varying vec2 vUv;

void main() {
  vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
  vec2 centered = (vUv - 0.5) * aspect;
  float dist = length(centered);

  float fs = uBoost * uBoost;

  float noiseWarp = fbm(vUv * 6.0 + uTime * 0.5) * fs * uIntensity * 0.06;
  float noiseWarpY = fbm(vUv * 6.0 - uTime * 0.4 + vec2(3.0)) * fs * uIntensity * 0.06;

  float fisheyeStrength = 0.6 + fs * 0.15;
  float k = 1.0 + dist * dist * fisheyeStrength;
  vec2 warped = centered * k;
  vec2 uv = warped / aspect + 0.5 + vec2(noiseWarp, noiseWarpY);

  float edgeDark = smoothstep(0.15, 0.65, dist);

  float glitch = 0.0;
  float band = floor(vUv.y * (25.0 + uBoost * 25.0));
  float bandHash = hash(vec2(band, floor(uTime * (2.0 + uBoost * 4.0))));
  glitch = (bandHash - 0.5) * uBoost * uIntensity * 0.20 * step(0.82, bandHash);

  float chromaShift = 0.012 + uBoost * uIntensity * 0.06;
  float rShift = chromaShift * edgeDark + glitch;
  float bShift = chromaShift * edgeDark - glitch;

  float r = texture2D(uScene, uv + vec2(rShift, 0.0)).r;
  vec2 gb = texture2D(uScene, uv).gb;
  float b = texture2D(uScene, uv - vec2(bShift, 0.0)).b;

  vec3 color = vec3(r, gb);

  float vignette = 1.0 - edgeDark * (0.55 + uIntensity * 0.35);
  color *= vignette;

  float scanline = sin(vUv.y * uResolution.y * 0.5 + uTime * 8.0) * 0.02;
  color += scanline * edgeDark * uBoost * uIntensity;

  float flicker = hash(vec2(floor(uTime * 10.0), 0.0)) * 0.04 * (uBoost - 1.0);
  color += flicker * edgeDark;

  gl_FragColor = vec4(color, 1.0);
}
