<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import faceUrl from '~/assets/textures/face/me-but-ai-transparent.png'
import noiseGlsl from '~/shaders/noise.glsl?raw'
import liquidVert from '~/shaders/liquid.vert?raw'
import liquidFrag from '~/shaders/liquid.frag?raw'
import bgFrag from '~/shaders/bg.frag?raw'
import fisheyeFrag from '~/shaders/fisheye.frag?raw'
import { contacts } from '~/data/contacts'
import type { ContactLink } from '~/data/contacts'

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()'
const RAINBOW_COLORS: Array<[number, number, number]> = [
  [0.55, 0.25, 0.30], [0.65, 0.35, 0.25], [0.45, 0.55, 0.25],
  [0.15, 0.35, 0.30], [0.25, 0.30, 0.55], [0.50, 0.25, 0.55]
]
const BASE_COLOR: [number, number, number] = [0.15, 0.35, 0.30]
const IDLE_COLOR: [number, number, number] = [0.12, 0.28, 0.22]
const FACE_Y = 0
const LAB_START_Y = -7.0
const LAB_SPACING = 6.5

interface LabPlane {
  mesh: THREE.Mesh
  contact: ContactLink
  texture: THREE.Texture
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  initialPos: THREE.Vector3
  scrambleUntil: number
  isHovered: boolean
}

const container = ref<HTMLElement | null>(null)
const isMuted = ref(true)

const isMobile = window.matchMedia('(max-width: 768px)').matches || (navigator.maxTouchPoints || 0) > 1

const dpr = isMobile ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 2)
let renderer: THREE.WebGLRenderer
let scene3D: THREE.Scene
let cam3D: THREE.PerspectiveCamera
let postScene: THREE.Scene
let postCam: THREE.OrthographicCamera
let bgMat: THREE.ShaderMaterial
let faceMat: THREE.ShaderMaterial
let postMat: THREE.ShaderMaterial
let blobMat: THREE.ShaderMaterial
let renderTarget: THREE.WebGLRenderTarget
let timer: THREE.Timer
let raycaster: THREE.Raycaster
let labGroup: THREE.Group
let labPlanes: LabPlane[] = []
let hoveredLab: LabPlane | null = null
const mouseNDC = new THREE.Vector2()
let rafId = 0

let liquidColor: [number, number, number] = [...BASE_COLOR]
let accentColor: [number, number, number] = [0.5, 0.5, 0.5]
let colorTarget: [number, number, number] = [...BASE_COLOR]
let accentTarget: [number, number, number] = [0.5, 0.5, 0.5]

let mouseX = 0, mouseY = 0, mouseVel = 0
let rawMX = 0, rawMY = 0
let lastMX = 0, lastMY = 0
let lastMMoveTs = 0

let scrollPos = 0
let prevScroll = 0
let scrollVelSmoothed = 0

let boostSmoothed = 0
let lastWheelTime = 0
let snapping = false
let snapTarget = 0

let rainbowTimer = 0, rainbowActive = false
let crystallizeTimer = 0, crystallizeActive = false
let wasIdle = false
let bubbleTimer = 0, bubbleActive = false
let inswipeTimer = 0, inswipeActive = false, inswipeBuffer = ''
let earthquakeActive = false
let lastAngle = 0, angleAccum = 0
let dirChanges = 0, dirChangeDecay = 0, lastDirX = 0, lastDirY = 0

let audioCtx: AudioContext | null = null
let masterGain: GainNode | null = null

function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new AudioContext()
    masterGain = audioCtx.createGain()
    masterGain.connect(audioCtx.destination)
  }
  if (audioCtx.state === 'suspended') audioCtx.resume()
}

function playNoiseBurst(d: number, lo: number, hi: number, type: OscillatorType, g: number) {
  if (!audioCtx || !masterGain) return
  const t = audioCtx.currentTime
  const o = audioCtx.createOscillator()
  const gn = audioCtx.createGain()
  o.type = type
  o.frequency.setValueAtTime(hi, t)
  o.frequency.exponentialRampToValueAtTime(lo, t + d)
  gn.gain.setValueAtTime(0, t)
  gn.gain.linearRampToValueAtTime(g, t + 0.02)
  gn.gain.exponentialRampToValueAtTime(0.001, t + d)
  o.connect(gn)
  gn.connect(masterGain)
  o.start(t)
  o.stop(t + d)
}

function playChime(freqs: number[], dur: number) {
  if (!audioCtx || !masterGain) return
  const t = audioCtx.currentTime
  for (let i = 0; i < freqs.length; i++) {
    const o = audioCtx.createOscillator()
    const gn = audioCtx.createGain()
    o.type = 'sine'
    o.frequency.value = freqs[i]!
    const st = t + i * 0.12
    gn.gain.setValueAtTime(0, st)
    gn.gain.linearRampToValueAtTime(0.15, st + 0.03)
    gn.gain.exponentialRampToValueAtTime(0.001, st + dur)
    o.connect(gn)
    gn.connect(masterGain)
    o.start(st)
    o.stop(st + dur)
  }
}

function playEffect(name: string) {
  if (isMuted.value) return
  ensureAudio()
  if (!audioCtx || !masterGain) return
  const t = audioCtx.currentTime
  switch (name) {
    case 'crack':
      playNoiseBurst(0.3, 400, 3000, 'square', 0.2)
      playNoiseBurst(0.15, 200, 1500, 'sawtooth', 0.15)
      break
    case 'rainbow':
      playChime([523, 659, 784, 1047, 1319, 1568], 1.5)
      break
    case 'crystallize':
      playChime([880, 1100, 1320], 2.0)
      break
    case 'bubble':
      for (let i = 0; i < 8; i++) {
        const o = audioCtx.createOscillator()
        const gn = audioCtx.createGain()
        o.type = 'sine'
        o.frequency.value = 300 + Math.random() * 400
        const st = t + i * 0.15
        gn.gain.setValueAtTime(0, st)
        gn.gain.linearRampToValueAtTime(0.08, st + 0.02)
        gn.gain.exponentialRampToValueAtTime(0.001, st + 0.3)
        o.connect(gn)
        gn.connect(masterGain!)
        o.start(st)
        o.stop(st + 0.3)
      }
      break
    case 'inswipe':
      playChime([1200, 1400, 1200], 0.4)
      break
    case 'earthquake': {
      if (!audioCtx || !masterGain) break
      const bs = audioCtx.sampleRate * 2
      const buf = audioCtx.createBuffer(1, bs, audioCtx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < bs; i++) d[i] = (Math.random() * 2 - 1) * 0.15
      const src = audioCtx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const flt = audioCtx.createBiquadFilter()
      flt.type = 'lowpass'
      flt.frequency.value = 200
      const gn = audioCtx.createGain()
      gn.gain.setValueAtTime(0, t)
      gn.gain.linearRampToValueAtTime(0.12, t + 0.1)
      gn.gain.exponentialRampToValueAtTime(0.001, t + 2.0)
      src.connect(flt)
      flt.connect(gn)
      gn.connect(masterGain)
      src.start(t)
      src.stop(t + 2.0)
      break
    }
  }
}

function toggleSound() {
  isMuted.value = !isMuted.value
  if (!isMuted.value) ensureAudio()
}

function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function createTex(c: HTMLCanvasElement): THREE.Texture {
  const t = new THREE.Texture(c)
  t.needsUpdate = true
  return t
}

function createLabTexture(contact: ContactLink, scramble: boolean): { canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 400
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.clearRect(0, 0, 1024, 400)

  const isSocial = contact.personality === 'social'
  const accentRgb = `rgb(${isSocial ? '204,136,153' : '136,153,204'})`

  const label = scramble ? contact.label.split('').map(c => c === ' ' ? ' ' : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]).join('') : contact.label
  const handle = scramble ? contact.handle.split('').map(c => c === ' ' || c === '@' || c === '.' || c === '/' ? c : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]).join('') : contact.handle

  ctx.fillStyle = accentRgb
  ctx.font = 'bold 104px Cinzel, serif'
  ctx.fillText(label, 512, 112)
  ctx.fillStyle = scramble ? '#aaaaaa' : '#999999'
  ctx.font = '48px JetBrains Mono, monospace'
  ctx.fillText(handle, 512, 220)
  ctx.fillStyle = scramble ? '#666666' : '#555555'
  ctx.font = '36px JetBrains Mono, monospace'
  ctx.fillText(`${contact.formula} \u2014 ${contact.formulaName}`, 512, 300)
  return { canvas, ctx }
}

function resize() {
  if (!container.value) return
  const w = container.value.clientWidth
  const h = container.value.clientHeight
  if (w === 0 || h === 0) return
  renderer.setSize(w, h, false)
  renderTarget.setSize(w * dpr, h * dpr)
  cam3D.aspect = w / h
  cam3D.updateProjectionMatrix()
  const pu = postMat.uniforms as Record<string, { value: unknown }>
  ;(pu.uResolution!.value as THREE.Vector2).set(w, h)
}

function onPointerMove(e: PointerEvent) {
  const w = window.innerWidth, h = window.innerHeight
  rawMX = (e.clientX / w) * 2 - 1
  rawMY = -((e.clientY / h) * 2 - 1)

  if (!container.value) return
  const rect = container.value.getBoundingClientRect()
  mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

  const dx = e.clientX - lastMX, dy = e.clientY - lastMY
  const dist = Math.hypot(dx, dy)
  const dirX = Math.sign(dx), dirY = Math.sign(dy)

  if (dirX !== 0 && dirX !== lastDirX && lastDirX !== 0) {
    dirChanges++
    dirChangeDecay = 30
  }
  if (dirY !== 0 && dirY !== lastDirY && lastDirY !== 0) {
    dirChanges++
    dirChangeDecay = 30
  }
  if (dirX !== 0) lastDirX = dirX
  if (dirY !== 0) lastDirY = dirY

  const now = performance.now()
  const dt = Math.max(1, now - lastMMoveTs)
  mouseVel = mouseVel * 0.7 + (dist / dt * 16) * 0.3
  lastMMoveTs = now
  lastMX = e.clientX
  lastMY = e.clientY

  scrollVelSmoothed = scrollVelSmoothed * 0.85 + (dist / dt * 16) * 0.15
}

function onWheel(e: WheelEvent) {
  e.preventDefault()
  lastWheelTime = performance.now()
  if (snapping) snapping = false
  const maxScroll = -LAB_START_Y + (contacts.length - 1) * LAB_SPACING
  scrollPos += e.deltaY * 0.025
  scrollPos = Math.max(-0.5, Math.min(maxScroll + 0.5, scrollPos))
}

function onClickLab(_e: MouseEvent) {
  const target = hoveredLab ?? labPlanes[0]
  if (target) {
    setTimeout(() => {
      if (target.contact.url.startsWith('mailto:') || target.contact.url.startsWith('tel:'))
        window.location.href = target.contact.url
      else
        window.open(target.contact.url, '_blank', 'noopener,noreferrer')
    }, 180)
  }
}

function tick() {
  rafId = requestAnimationFrame(tick)
  const now = performance.now()
  const elapsed = timer.getElapsed()

  mouseX += (rawMX - mouseX) * 0.18
  mouseY += (rawMY - mouseY) * 0.18

  mouseVel *= 0.92
  if (dirChangeDecay > 0) dirChangeDecay--
  else if (dirChanges > 0) dirChanges = Math.max(0, dirChanges - 1)

  scrollVelSmoothed = scrollVelSmoothed * 0.88 + Math.abs(scrollPos - prevScroll) * 6
  prevScroll = scrollPos

  const velNorm = Math.min(1, mouseVel / 60)
  const trigger = velNorm > 0.25 ? (velNorm - 0.25) / 0.75 : 0
  boostSmoothed += (trigger - boostSmoothed) * 0.10
  const boost = 1.0 + boostSmoothed * boostSmoothed * 3.0

  const intensity = 0.25 + Math.min(1, (scrollVelSmoothed + boostSmoothed) * 0.06) * 0.35

  const idle = now - lastMMoveTs > 5000
  const turb = idle ? 0 : Math.min(1, mouseVel / 60)

  if (idle) {
    colorTarget = IDLE_COLOR
    accentTarget = [0.5, 0.5, 0.5]
  } else {
    colorTarget = BASE_COLOR
    accentTarget = [0.5, 0.5, 0.5]
  }

  liquidColor = lerp3(liquidColor, colorTarget, 0.04)
  accentColor = lerp3(accentColor, accentTarget, 0.04)

  const angle = Math.atan2(mouseY, mouseX)
  let ad = angle - lastAngle
  if (ad > Math.PI) ad -= 2 * Math.PI
  if (ad < -Math.PI) ad += 2 * Math.PI
  angleAccum += ad
  lastAngle = angle

  if (Math.abs(angleAccum) > Math.PI * 6 && !rainbowActive) {
    rainbowActive = true
    rainbowTimer = now + 5000
    angleAccum = 0
    playEffect('rainbow')
  }
  if (rainbowActive && now > rainbowTimer) {
    rainbowActive = false
    rainbowTimer = 0
  }

  let liquidOverride: [number, number, number] | null = null
  let turbOverride: number | null = null

  if (rainbowActive) {
    const idx = Math.floor((now % 2000) / 2000 * RAINBOW_COLORS.length) % RAINBOW_COLORS.length
    liquidOverride = RAINBOW_COLORS[idx]!
    turbOverride = 0.7
  }

  if (now - lastMMoveTs > 10000) {
    if (!wasIdle) crystallizeTimer = now
    if (crystallizeTimer > 0 && now - crystallizeTimer > 5000 && !crystallizeActive) {
      crystallizeActive = true
      playEffect('crystallize')
    }
  } else {
    crystallizeTimer = 0
    crystallizeActive = false
  }
  wasIdle = now - lastMMoveTs > 10000

  if (bubbleActive && now > bubbleTimer) bubbleActive = false
  if (inswipeActive && now > inswipeTimer) inswipeActive = false

  if (mouseVel > 40 && dirChanges > 10 && !earthquakeActive) {
    earthquakeActive = true
    playEffect('earthquake')
  }
  if (earthquakeActive && mouseVel < 10 && dirChanges < 2) earthquakeActive = false

  if (container.value) {
    container.value.style.transform = earthquakeActive
      ? `translate3d(${(Math.random() - 0.5) * 8}px,${(Math.random() - 0.5) * 8}px,0)`
      : ''
  }
  if (earthquakeActive) {
    turbOverride = 0.9
  }

  const finalTurb = turbOverride !== null ? turbOverride : turb
  const finalLiquidColor = liquidOverride !== null ? lerp3(liquidColor, liquidOverride, 0.15) : liquidColor

  const bgu = bgMat.uniforms as any // eslint-disable-line @typescript-eslint/no-explicit-any
  bgu.uTime.value = elapsed
  bgu.uMouse.value.set(mouseX, mouseY)
  bgu.uMouseVel.value = mouseVel / 60
  bgu.uBoost.value = boost

  const fmu = faceMat.uniforms as any // eslint-disable-line @typescript-eslint/no-explicit-any
  fmu.uTime.value = elapsed
  fmu.uMouse.value.set(mouseX, mouseY)
  fmu.uMouseVel.value = finalTurb
  fmu.uTurbulence.value = finalTurb
  fmu.uBoost.value = boost
  fmu.uLiquidColor.value.set(...finalLiquidColor)
  fmu.uAccentColor.value.set(...accentColor)

  const pmu = postMat.uniforms as any // eslint-disable-line @typescript-eslint/no-explicit-any
  pmu.uTime.value = elapsed
  pmu.uIntensity.value = intensity
  pmu.uBoost.value = boost

  const blmu = blobMat.uniforms as any // eslint-disable-line @typescript-eslint/no-explicit-any
  blmu.uTime.value = elapsed
  blmu.uMouse.value.set(mouseX, mouseY)
  blmu.uBoost.value = boost

  const timeSinceWheel = performance.now() - lastWheelTime
  if (timeSinceWheel > 400 && !snapping) {
    const firstSnap = -LAB_START_Y
    const snapIdx = Math.round((scrollPos - firstSnap) / LAB_SPACING)
    const clamped = Math.max(0, Math.min(contacts.length - 1, snapIdx))
    snapTarget = firstSnap + clamped * LAB_SPACING
    snapping = true
  }
  if (snapping) {
    const diff = snapTarget - scrollPos
    if (Math.abs(diff) > 0.01) {
      scrollPos += diff * 0.08
    } else {
      scrollPos = snapTarget
      snapping = false
    }
  }

  labGroup.position.y += (scrollPos - labGroup.position.y) * 0.1
  labGroup.updateWorldMatrix(true, false)

  let closestDist = Infinity
  let newHovered: LabPlane | null = null
  for (const lp of labPlanes) {
    const wp = new THREE.Vector3()
    lp.mesh.getWorldPosition(wp)
    const d = Math.abs(wp.y)
    if (d < closestDist) { closestDist = d; newHovered = lp }
  }
  const threshold = LAB_SPACING * 0.45
  if (closestDist >= threshold) newHovered = null

  if (hoveredLab !== newHovered) {
    if (hoveredLab) {
      hoveredLab.isHovered = false
      hoveredLab.mesh.scale.set(1, 1, 1)
      const c = hoveredLab.contact
      ;(hoveredLab.mesh.material as THREE.MeshBasicMaterial).color.set(c.personality === 'social' ? 0xcc8899 : 0x8899cc)
    }
    if (newHovered) {
      newHovered.isHovered = true
      newHovered.mesh.scale.set(1.2, 1.2, 1)
      ;(newHovered.mesh.material as THREE.MeshBasicMaterial).color.set(0xffffff)
      newHovered.scrambleUntil = now + 500
      const { canvas, ctx } = createLabTexture(newHovered.contact, true)
      newHovered.canvas = canvas
      newHovered.ctx = ctx
      newHovered.texture.dispose()
      newHovered.texture = createTex(canvas)
      ;(newHovered.mesh.material as THREE.MeshBasicMaterial).map = newHovered.texture
      ;(newHovered.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true
    }
    hoveredLab = newHovered
  }

  if (hoveredLab && hoveredLab.scrambleUntil > 0) {
    if (now > hoveredLab.scrambleUntil) {
      hoveredLab.scrambleUntil = 0
      const { canvas, ctx } = createLabTexture(hoveredLab.contact, false)
      hoveredLab.canvas = canvas
      hoveredLab.ctx = ctx
      hoveredLab.texture.dispose()
      hoveredLab.texture = createTex(canvas)
      ;(hoveredLab.mesh.material as THREE.MeshBasicMaterial).map = hoveredLab.texture
      ;(hoveredLab.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true
      ;(hoveredLab.mesh.material as THREE.MeshBasicMaterial).color.set(0xffffff)
    } else {
      const { canvas, ctx } = createLabTexture(hoveredLab.contact, true)
      hoveredLab.canvas = canvas
      hoveredLab.ctx = ctx
      hoveredLab.texture.dispose()
      hoveredLab.texture = createTex(canvas)
      ;(hoveredLab.mesh.material as THREE.MeshBasicMaterial).map = hoveredLab.texture
      ;(hoveredLab.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true
    }
  }

  renderer.setRenderTarget(renderTarget)
  renderer.render(scene3D, cam3D)
  renderer.setRenderTarget(null)
  renderer.render(postScene, postCam)
}

function setupLabPlanes() {
  labGroup = new THREE.Group()
  scene3D.add(labGroup)
  const geom = new THREE.PlaneGeometry(5.2, 2.0)
  const z = 2.5
  const x = 0

  for (let i = 0; i < contacts.length; i++) {
    const y = LAB_START_Y - i * LAB_SPACING
    const pos = new THREE.Vector3(x, y, z)
    const contact = contacts[i]!
    const { canvas, ctx } = createLabTexture(contact, false)
    const tex = createTex(canvas)
    const isSocial = contact.personality === 'social'
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthTest: true, depthWrite: false,
      side: THREE.DoubleSide, color: isSocial ? 0xcc8899 : 0x8899cc
    })
    const mesh = new THREE.Mesh(geom, mat)
    mesh.position.copy(pos)
    mesh.renderOrder = 1
    labGroup.add(mesh)
    labPlanes.push({ mesh, contact, texture: tex, canvas, ctx, initialPos: pos.clone(), scrambleUntil: 0, isHovered: false })
  }
}

onMounted(() => {
  if (!container.value) return
  const w = container.value.clientWidth
  const h = container.value.clientHeight

  renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, preserveDrawingBuffer: false })
  renderer.setPixelRatio(dpr)
  renderer.setSize(w, h, false)
  container.value.appendChild(renderer.domElement)

  container.value.addEventListener('click', onClickLab)
  container.value.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('pointermove', onPointerMove)

  renderTarget = new THREE.WebGLRenderTarget(w * dpr, h * dpr, { minFilter: 1006, magFilter: 1006 })
  raycaster = new THREE.Raycaster()

  scene3D = new THREE.Scene()
  cam3D = new THREE.PerspectiveCamera(45, w / h, 0.1, 120)
  cam3D.position.set(0, 0, 14)
  cam3D.lookAt(0, 0, 0)

  const bgGeom = new THREE.PlaneGeometry(120, 120)
  bgMat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: noiseGlsl + bgFrag,
    uniforms: {
      uTime: { value: 0 }, uResolution: { value: new THREE.Vector2(w, h) },
      uMouse: { value: new THREE.Vector2() }, uMouseVel: { value: 0 }, uBoost: { value: 1.0 }
    },
    depthWrite: false, depthTest: false
  })
  const bgMesh = new THREE.Mesh(bgGeom, bgMat)
  bgMesh.position.z = -15
  scene3D.add(bgMesh)

  const segW = isMobile ? 36 : 72, segH = isMobile ? 45 : 90
  const planeGeom = new THREE.PlaneGeometry(9.0, 11.25, segW, segH)
  const faceTexture = new THREE.TextureLoader().load(faceUrl)
  faceTexture.colorSpace = THREE.SRGBColorSpace
  faceMat = new THREE.ShaderMaterial({
    vertexShader: noiseGlsl + liquidVert,
    fragmentShader: noiseGlsl + liquidFrag,
    uniforms: {
      uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() },
      uMouseVel: { value: 0 }, uTurbulence: { value: 0 }, uBoost: { value: 1.0 },
      uFaceTexture: { value: faceTexture },
      uLiquidColor: { value: new THREE.Color(...BASE_COLOR) },
      uAccentColor: { value: new THREE.Color(0.5, 0.5, 0.5) }
    },
    transparent: true, depthWrite: false
  })
  const faceMesh = new THREE.Mesh(planeGeom, faceMat)
  faceMesh.position.set(0, FACE_Y, 0)
  scene3D.add(faceMesh)

  const blobGeom = new THREE.PlaneGeometry(13.5, 16.5, 48, 48)
  blobMat = new THREE.ShaderMaterial({
    vertexShader: noiseGlsl + `
      uniform float uTime; uniform vec2 uMouse; uniform float uBoost;
      varying vec2 vUv; varying float vAlpha;
      void main() {
        vUv = uv; vec3 p = position; float d = length(p.xy);
        float w = fbm(p.xy * 2.5 + uTime * 0.4) * 0.6 + fbm(p.xy * 5.0 - uTime * 0.3 + vec2(2.0)) * 0.4;
        p.z += w * 0.10 * uBoost;
        p.x += uMouse.x * 0.6; p.y += uMouse.y * 0.6;
        vAlpha = 1.0 - smoothstep(0.0, 0.55, d);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv; varying float vAlpha;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        gl_FragColor = vec4(0.02, 0.07, 0.05, (1.0 - smoothstep(0.25, 1.0, d)) * 0.22);
      }`,
    uniforms: { uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() }, uBoost: { value: 1.0 } },
    transparent: true, depthWrite: false
  })
  const blobMesh = new THREE.Mesh(blobGeom, blobMat)
  blobMesh.position.set(0, FACE_Y, -0.5)
  scene3D.add(blobMesh)

  setupLabPlanes()

  postScene = new THREE.Scene()
  postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  postCam.position.z = 1

  postMat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: noiseGlsl + fisheyeFrag,
    uniforms: {
      uScene: { value: renderTarget.texture }, uTime: { value: 0 },
      uIntensity: { value: 0.10 }, uBoost: { value: 1.0 },
      uResolution: { value: new THREE.Vector2(w, h) }
    }
  })
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat))

  window.addEventListener('resize', resize)
  window.addEventListener('dblclick', onDblClick)
  window.addEventListener('keydown', onKeyDown)

  lastMMoveTs = performance.now()
  lastMX = w / 2
  lastMY = h / 2

  timer = new THREE.Timer()
  rafId = requestAnimationFrame(tick)
})

function onDblClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null
  if (target?.closest('.scene-composer, canvas')) {
    bubbleActive = true
    bubbleTimer = performance.now() + 3000
    playEffect('bubble')
  }
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key.length === 1) {
    inswipeBuffer += e.key.toLowerCase()
    if (inswipeBuffer.length > 10) inswipeBuffer = inswipeBuffer.slice(-10)
    if (inswipeBuffer.includes('inswipe')) {
      inswipeActive = true
      inswipeTimer = performance.now() + 3000
      inswipeBuffer = ''
      playEffect('inswipe')
    }
  }
}

onUnmounted(() => {
  cancelAnimationFrame(rafId)
  window.removeEventListener('resize', resize)
  window.removeEventListener('pointermove', onPointerMove)
  if (container.value) container.value.removeEventListener('wheel', onWheel)
  window.removeEventListener('dblclick', onDblClick)
  window.removeEventListener('keydown', onKeyDown)
  if (container.value) {
    container.value.removeEventListener('click', onClickLab)
    if (renderer?.domElement) container.value.removeChild(renderer.domElement)
  }
  for (const lp of labPlanes) {
    lp.texture.dispose()
    ;(lp.mesh.material as THREE.Material).dispose()
  }
  labPlanes = []
  faceMat?.uniforms?.uFaceTexture?.value?.dispose()
  faceMat?.dispose()
  bgMat?.dispose()
  postMat?.dispose()
  blobMat?.dispose()
  renderTarget?.dispose()
  scene3D?.traverse((o: THREE.Object3D) => {
    if (o instanceof THREE.Mesh) {
      o.geometry?.dispose()
      o.material?.dispose()
    }
  })
  postScene?.traverse((o: THREE.Object3D) => {
    if (o instanceof THREE.Mesh) o.geometry?.dispose()
  })
  renderer?.dispose()
})
</script>

<template>
  <div
    ref="container"
    class="scene-composer"
  />
  <button
    class="sound-toggle"
    :class="{ unmuted: !isMuted }"
    :aria-label="isMuted ? 'Unmute sound' : 'Mute sound'"
    @click="toggleSound"
  >
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
    >
      <path
        v-if="isMuted"
        d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
        fill="currentColor"
      />
      <path
        v-else
        d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"
        fill="currentColor"
      />
      <line
        v-if="isMuted"
        x1="2"
        y1="4"
        x2="22"
        y2="20"
        stroke="currentColor"
        stroke-width="1.5"
      />
    </svg>
  </button>
</template>

<style scoped>
.scene-composer {
  position: fixed;
  inset: 0;
  z-index: 0;
  background: rgb(3, 3, 8);
}

.sound-toggle {
  position: fixed;
  bottom: 1rem;
  right: 1rem;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: oklch(0.10 0.02 160 / 0.7);
  border: 1px solid oklch(0.32 0.04 160 / 0.4);
  border-radius: 50%;
  color: oklch(0.62 0.03 160);
  cursor: pointer;
  z-index: 100;
  opacity: 0.4;
  transition: opacity 0.3s, color 0.3s;
}
.sound-toggle:hover { opacity: 0.9; color: oklch(0.92 0.04 160); }
.sound-toggle.unmuted { opacity: 0.8; color: oklch(0.72 0.15 160); }
</style>
