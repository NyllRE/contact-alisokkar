uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uMouse;
uniform float uMouseVel;
uniform float uBoost;

varying vec2 vUv;

void main() {
  vec2 uv = vUv;
  vec2 centered = uv - 0.5;

  float flow = 0.0;
  vec2 p1 = uv * 3.0 + vec2(uTime * 0.08, uTime * 0.06);
  vec2 p2 = uv * 6.0 - vec2(uTime * 0.05, uTime * 0.09);
  vec2 p3 = uv * 2.5 + vec2(uTime * 0.12, -uTime * 0.07);
  flow += fbm(p1) * 0.45;
  flow += fbm(p2) * 0.30;
  flow += fbm(p3) * 0.25;
  flow = clamp(flow, 0.0, 1.0);

  float distToMouse = length(centered - uMouse * 0.35);
  float ripple = sin(distToMouse * 25.0 - uTime * 3.0) * exp(-distToMouse * 2.5) * uMouseVel * uBoost;
  flow += ripple * 0.4;

  float caustic = 0.0;
  vec2 q = uv * 10.0;
  caustic += abs(sin(q.x * 1.3 + uTime * 0.6) * sin(q.y * 2.1 - uTime * 0.5));
  caustic += abs(sin(q.x * 2.7 - q.y * 1.2 + uTime * 0.8) * cos(q.y * 1.8 + uTime * 0.7));
  caustic += abs(sin(q.y * 3.3 + q.x * 1.5 + uTime * 0.9) * sin(q.x * 1.9 - uTime * 0.6));
  caustic = caustic * 0.33 * uBoost;

  vec3 base    = vec3(0.01, 0.01, 0.02);
  vec3 pool    = vec3(0.02, 0.06, 0.04) * uBoost;
  vec3 rippleC = vec3(0.03, 0.08, 0.06) * uBoost;
  vec3 causticC = vec3(0.04, 0.10, 0.08) * uBoost;

  float fLow  = smoothstep(0.25, 0.50, flow);
  float fMid  = smoothstep(0.40, 0.65, flow) * (1.0 - smoothstep(0.60, 0.85, flow));
  float fHigh = smoothstep(0.70, 0.90, flow);

  vec3 color = base;
  color += pool * fLow * (0.12 + uBoost * 0.06);
  color += rippleC * fMid * (0.18 + uBoost * 0.10);
  color += causticC * fHigh * (0.08 + uBoost * 0.04);
  color += causticC * caustic * fMid * 0.06;

  float jump = sin(uTime * 20.0) * 0.5 + 0.5;
  color += causticC * jump * fMid * (uBoost - 1.0) * 0.05;

  float vignette = 1.0 - smoothstep(0.25, 1.2, length(centered * vec2(uResolution.x / uResolution.y, 1.0)));
  color *= mix(0.10, 1.0, vignette);

  gl_FragColor = vec4(color, 1.0);
}
