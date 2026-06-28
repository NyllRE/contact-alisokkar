<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import { Howl } from 'howler'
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
const isMobile = window.matchMedia('(max-width: 768px)').matches || (navigator.maxTouchPoints || 0) > 1

const FACE_Y = 0
const FACE_SCALE = isMobile ? 1.875 : 3.0
const PLANE_SCALE = isMobile ? 1.875 : 2.0
const GAP_SCALE = isMobile ? 1.875 : 5.0
const LAB_START_Y = isMobile ? -6.0 : -7.0
const LAB_SPACING = 1.3 * GAP_SCALE
const CAM_Z = 14
const FACE_W = 3.0 * FACE_SCALE
const FACE_H = 3.75 * FACE_SCALE
const PLANE_W = 2.6 * PLANE_SCALE
const PLANE_H = 1.0 * PLANE_SCALE
const BLOB_W = 4.5 * FACE_SCALE
const BLOB_H = 5.5 * FACE_SCALE

const dpr = isMobile ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 2)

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
const initiated = ref(false)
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
let touchStartY = 0
let isTouchScrolling = false

let rainbowTimer = 0, rainbowActive = false
let earthquakeActive = false
let lastAngle = 0, angleAccum = 0
let dirChanges = 0, dirChangeDecay = 0, lastDirX = 0, lastDirY = 0

function initiate() {
  initiated.value = true
  isMuted.value = false
  startAmbience()
}

function toggleSound() {
  isMuted.value = !isMuted.value
  if (!isMuted.value) {
    startAmbience()
  } else {
    stopAmbience()
  }
}

/* ── Howler-based sound effects ── */

const interactionSrcs = ['/effects/interaction.mp3', '/effects/interaction-2.mp3']

let ambienceA: Howl | null = null
let ambienceB: Howl | null = null
let currentAmbience: Howl | null = null
let ambienceCrossTimer: ReturnType<typeof setTimeout> | null = null
const AMBIENCE_VOL = 0.35

function startAmbience() {
  if (isMuted.value) return
  stopAmbience()
  ambienceA = new Howl({ src: ['/effects/ambience.mp3'], loop: false, volume: 0, preload: true })
  ambienceB = new Howl({ src: ['/effects/ambience.mp3'], loop: false, volume: 0, preload: true })
  currentAmbience = ambienceA
  currentAmbience.volume(AMBIENCE_VOL)
  currentAmbience.play()
  scheduleAmbienceCrossfade()
}

function stopAmbience() {
  if (ambienceCrossTimer) { clearTimeout(ambienceCrossTimer); ambienceCrossTimer = null }
  ambienceA?.stop(); ambienceA?.unload(); ambienceA = null
  ambienceB?.stop(); ambienceB?.unload(); ambienceB = null
  currentAmbience = null
}

function scheduleAmbienceCrossfade() {
  if (!currentAmbience || isMuted.value) return
  const dur = currentAmbience.duration()
  const fadeAt = Math.max(0, dur - 5)
  ambienceCrossTimer = setTimeout(() => {
    if (!currentAmbience || isMuted.value) return
    const next = currentAmbience === ambienceA ? ambienceB! : ambienceA!
    next.volume(0)
    next.seek(0)
    next.play()
    currentAmbience.fade(AMBIENCE_VOL, 0, 5000)
    next.fade(0, AMBIENCE_VOL, 5000)
    const old = currentAmbience
    currentAmbience = next
    setTimeout(() => {
      old?.stop()
      scheduleAmbienceCrossfade()
    }, 5000)
  }, fadeAt * 1000)
}

function playInteraction() {
  if (isMuted.value) return
  const src = interactionSrcs[Math.floor(Math.random() * interactionSrcs.length)]!
  const h = new Howl({ src, volume: 0, rate: 1 })
  const count = 22
  const delay = 280
  for (let i = 0; i < count; i++) {
    const vol = i === 0 ? 0.5 : 0.2 * Math.pow(0.86, i - 1)
    const rate = 1 - i * 0.015
    setTimeout(() => {
      if (isMuted.value) return
      const id = h.play()
      h.volume(vol, id)
      h.rate(rate, id)
    }, delay * i)
  }
}

function playErrorSound() {
  if (isMuted.value) return
  const h = new Howl({ src: ['/effects/error.mp3'], volume: 0.6 })
  h.play()
}

/* ── End Howler section ── */

function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function createTex(c: HTMLCanvasElement): THREE.Texture {
  const t = new THREE.Texture(c)
  t.needsUpdate = true
  return t
}

function createLabTexture(contact: ContactLink, scramble: boolean): { canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D } {
  const cw = Math.round(512 * PLANE_SCALE)
  const ch = Math.round(200 * PLANE_SCALE)
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.clearRect(0, 0, cw, ch)

  const isSocial = contact.personality === 'social'
  const accentRgb = `rgb(${isSocial ? '204,136,153' : '136,153,204'})`

  const label = scramble ? contact.label.split('').map(c => c === ' ' ? ' ' : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]).join('') : contact.label
  const handle = scramble ? contact.handle.split('').map(c => c === ' ' || c === '@' || c === '.' || c === '/' ? c : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]).join('') : contact.handle

  ctx.fillStyle = accentRgb
  ctx.font = `bold ${52 * PLANE_SCALE}px Cinzel, serif`
  ctx.fillText(label, cw / 2, 56 * PLANE_SCALE)
  ctx.fillStyle = scramble ? '#aaaaaa' : '#999999'
  ctx.font = `${24 * PLANE_SCALE}px JetBrains Mono, monospace`
  ctx.fillText(handle, cw / 2, 110 * PLANE_SCALE)
  ctx.fillStyle = scramble ? '#666666' : '#555555'
  ctx.font = `${18 * PLANE_SCALE}px JetBrains Mono, monospace`
  ctx.fillText(`${contact.formula} \u2014 ${contact.formulaName}`, cw / 2, 150 * PLANE_SCALE)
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
  const before = scrollPos
  scrollPos += e.deltaY * 0.025
  scrollPos = Math.max(-0.5, Math.min(maxScroll + 0.5, scrollPos))
  if (scrollPos === before && e.deltaY !== 0 && (scrollPos <= -0.5 || scrollPos >= maxScroll + 0.5)) {
    playErrorSound()
  }
}

function onTouchStart(e: TouchEvent) {
  const t = e.touches[0]
  if (e.touches.length === 1 && t) {
    touchStartY = t.clientY
    isTouchScrolling = false
  }
}

function onTouchMove(e: TouchEvent) {
  const t = e.touches[0]
  if (e.touches.length !== 1 || !t) return
  const dy = touchStartY - t.clientY
  if (Math.abs(dy) > 5) {
    isTouchScrolling = true
    e.preventDefault()
    const maxScroll = -LAB_START_Y + (contacts.length - 1) * LAB_SPACING
    const before = scrollPos
    scrollPos += dy * 0.02
    scrollPos = Math.max(-0.5, Math.min(maxScroll + 0.5, scrollPos))
    if (scrollPos === before && (scrollPos <= -0.5 || scrollPos >= maxScroll + 0.5)) {
      playErrorSound()
    }
    lastWheelTime = performance.now()
    if (snapping) snapping = false
    touchStartY = t.clientY
  }
}

function onTouchEnd(_e: TouchEvent) {
  if (!isTouchScrolling) return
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

  if (mouseVel > 40 && dirChanges > 10 && !earthquakeActive) {
    earthquakeActive = true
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
      playInteraction()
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
  const geom = new THREE.PlaneGeometry(PLANE_W, PLANE_H)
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
  renderer.setSize(w, h)
  container.value.appendChild(renderer.domElement)

  container.value.addEventListener('click', onClickLab)
  container.value.addEventListener('wheel', onWheel, { passive: false })
  container.value.addEventListener('touchstart', onTouchStart, { passive: true })
  container.value.addEventListener('touchmove', onTouchMove, { passive: false })
  container.value.addEventListener('touchend', onTouchEnd, { passive: true })
  window.addEventListener('pointermove', onPointerMove)

  renderTarget = new THREE.WebGLRenderTarget(w * dpr, h * dpr, { minFilter: 1006, magFilter: 1006 })
  raycaster = new THREE.Raycaster()

  scene3D = new THREE.Scene()
  cam3D = new THREE.PerspectiveCamera(45, w / h, 0.1, 120)
  cam3D.position.set(0, 0, CAM_Z)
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

  const segW = isMobile ? 24 : 72, segH = isMobile ? 30 : 90
  const planeGeom = new THREE.PlaneGeometry(FACE_W, FACE_H, segW, segH)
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

  const blobSeg = isMobile ? 32 : 48
  const blobGeom = new THREE.PlaneGeometry(BLOB_W, BLOB_H, blobSeg, blobSeg)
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

  lastMMoveTs = performance.now()
  lastMX = w / 2
  lastMY = h / 2

  timer = new THREE.Timer()
  rafId = requestAnimationFrame(tick)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
  window.removeEventListener('resize', resize)
  window.removeEventListener('pointermove', onPointerMove)
  if (container.value) {
    container.value.removeEventListener('wheel', onWheel)
    container.value.removeEventListener('touchstart', onTouchStart)
    container.value.removeEventListener('touchmove', onTouchMove)
    container.value.removeEventListener('touchend', onTouchEnd)
  }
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
  stopAmbience()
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
  <div
    v-if="!initiated"
    class="init-overlay"
    @click="initiate"
    @touchstart.prevent="initiate"
  >
    <div class="init-content">
      <p class="init-label">click to initiate</p>
      <span class="init-pointer">&#x25E2;</span>
    </div>
  </div>
</template>

<style scoped>
.scene-composer {
  position: fixed;
  inset: 0;
  z-index: 0;
  background: rgb(3, 3, 8);
  touch-action: none;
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

.init-overlay {
  position: fixed; inset: 0; z-index: 200;
  display: flex; align-items: center; justify-content: center;
  background: rgb(3, 3, 8);
  cursor: pointer;
  user-select: none;
}

.init-content {
  display: flex; flex-direction: column; align-items: center; gap: 0.75rem;
}

.init-label {
  font: 500 1rem JetBrains Mono, monospace;
  color: oklch(0.55 0.02 160 / 0.7);
  letter-spacing: 0.35em;
  text-transform: uppercase;
  margin: 0;
  animation: initPulse 2.2s ease-in-out infinite;
}

.init-pointer {
  color: oklch(0.45 0.03 160 / 0.5);
  font-size: 1.8rem;
  line-height: 1;
  animation: initBob 2.2s ease-in-out infinite;
}

@keyframes initPulse {
  0%, 100% { opacity: 0.35; }
  50% { opacity: 0.85; }
}

@keyframes initBob {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(6px) scale(1.15); }
}
</style>
