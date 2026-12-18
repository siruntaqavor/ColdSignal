import './style.css'
import { readSurfaces } from './world/surfaces.js'
import { atmosphere, turbulence } from './world/atmosphere.js'
import { equip } from './rifle.js'
import * as T from 'three'
import { lighting } from './world/light.js'
import { pavement } from './world/pavement.js'
import { makeYard, modelIds } from './world/yard.js'
import { playerState, advance, crouch, jump } from './world/motion.js'
import { radio } from './world/layout.js'
import { settings, bindInputs } from './controls.js'

const get = (id) => document.getElementById(id)
const presets = {
  Low: { resolution: 0.78, maxPixels: 800000, shadow: 1024, reflection: 0, grass: 0.32 },
  Medium: { resolution: 1, maxPixels: 1250000, shadow: 1536, reflection: 0, grass: 0.65 },
  High: { resolution: 1.2, maxPixels: 2300000, shadow: 2048, reflection: 0.46, grass: 1 },
  Ultra: { resolution: 2, maxPixels: 4800000, shadow: 4096, reflection: 0.83, grass: 1 },
}
async function run() {
  const bar = document.querySelector('progress')
  bar.max = modelIds.length + 14
  const progress = () => {
    if (++bar.value === bar.max)
      document.querySelector('#load p').textContent = 'Preparing first frame'
  }
  const renderer = new T.WebGLRenderer({
    canvas: get('view'),
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(62, 1, 0.045, 150)
  const player = playerState()
  let dirty = true,
    quality,
    complete = false
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('/sw.js')
      // A disabled or blocked worker must never prevent online play.
      if (!navigator.serviceWorker.controller)
        await Promise.race([
          new Promise((resolve) =>
            navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }),
          ),
          new Promise((resolve) => setTimeout(resolve, 5000)),
        ])
    } catch (e) {
      console.warn('Caching unavailable', e)
    }
  }
  const fonts = Promise.all(
    [700, 900].map((w) => document.fonts.load(w + ' 50px "Barlow Condensed"')),
  )
  const pack = matchMedia('(pointer:coarse)').matches ? '/assets/mobile/' : '/assets/'
  const noise = turbulence()
  const surfaces = readSurfaces(pack, progress)
  const [sun, yard, scans] = await Promise.all([
    lighting(scene, progress),
    makeYard(scene, progress, pack, noise, surfaces),
    surfaces,
    fonts,
  ])
  const [ground, rifle] = await Promise.all([
    pavement(scene, yard.solids, progress, pack, yard.dust, scans),
    equip(scene, camera, sun, progress, pack, noise),
  ])
  const animateAir = atmosphere(scene, noise)
  const resize = () => {
    const ratio = Math.min(
      devicePixelRatio,
      quality.resolution,
      Math.sqrt(quality.maxPixels / (innerWidth * innerHeight)),
    )
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.fov = camera.aspect < 1 ? 79 : 62
    camera.updateProjectionMatrix()
    dirty = true
  }
  function configure() {
    const next = presets[settings.quality] || presets.High
    if (quality === next) return
    quality = next
    for (const { id, instances, total } of yard.scatter) {
      if (instances.userData.debris)
        instances.count = Math.ceil(total * (quality === presets.Low ? 0.48 : 1))
      if (id === 'grass_medium_01') instances.count = Math.ceil(total * quality.grass)
      if (id === 'fir_sapling_medium') instances.visible = quality !== presets.Low
    }
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize, quality.shadow))
    sun.shadow.autoUpdate = false
    sun.shadow.needsUpdate = true
    resize()
  }
  configure()
  addEventListener('resize', resize)
  const destination = new T.Vector3(radio.x, radio.y + 0.65, radio.z)
  const point = new T.Vector3()
  function distance() {
    return Math.hypot(player.x - radio.x, player.z - radio.z)
  }
  function reachable() {
    return distance() < 2.05 && player.z > radio.z - 0.4
  }
  function interact() {
    if (complete || !reachable()) return
    complete = true
    get('objective').querySelector('small').textContent = 'TASK COMPLETE'
    get('objective').querySelector('div').textContent = 'Uplink restored'
    dirty = true
    try {
      const audio = new AudioContext()
      for (const [i, f] of [440, 660, 880].entries()) {
        const o = audio.createOscillator(),
          g = audio.createGain()
        const t = audio.currentTime + i * 0.11
        o.frequency.value = f
        g.gain.setValueAtTime(0.08, t)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.29)
        o.connect(g).connect(audio.destination)
        o.start(t)
        o.stop(t + 0.3)
        if (i === 2) o.onended = () => audio.close()
      }
    } catch {}
  }
  function restart() {
    rifle.reset()
    complete = false
    get('objective').querySelector('small').textContent = 'FIELD TASK'
    get('objective').querySelector('div').textContent = 'Restore the uplink'
    Object.assign(player, playerState())
    dirty = true
  }
  function look(x, y) {
    const gain = 0.0027 * settings.sensitivity
    player.yaw -= gain * x
    player.pitch = T.MathUtils.clamp(player.pitch - y * gain, -1.41, 1.41)
  }
  const readInput = bindInputs({
    fire: rifle.fire,
    refill: rifle.refill,
    configure,
    restart,
    look,
    interact,
    jump: () => jump(player),
    duck: () => crouch(player),
  })
  const ticks = get('ticks')
  for (let i = -36; i <= 108; i++) {
    const bearing = (i * 5 + 360) % 360
    const tick = document.createElement('span')
    if (i % 3 === 0) {
      tick.className = 'major'
      tick.textContent = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][bearing / 45] || bearing
    }
    ticks.appendChild(tick)
  }
  function hud() {
    const heading = T.MathUtils.euclideanModulo(-T.MathUtils.radToDeg(player.yaw), 360)
    ticks.style.transform = 'translateX(' + (-584 - heading * 3.2) + 'px)'
    document.querySelector('#compass strong').textContent =
      String(Math.round(heading) % 360).padStart(3, '0') + '°'
    const marker = get('marker')
    point.copy(destination).project(camera)
    marker.hidden =
      complete || point.z > 1 || Math.abs(point.x) > 0.94 || Math.abs(point.y) > 0.85 || reachable()
    marker.style.left = (point.x + 1) * 50 + '%'
    marker.style.top = (1 - point.y) * 50 + '%'
    marker.querySelector('span').textContent = Math.ceil(distance()) + ' m'
    get('use').hidden = complete || !reachable()
    for (const id of ['rounds', 'fire', 'aim']) get(id).hidden = reachable() && !complete
    get('use').textContent = document.pointerLockElement ? '[E] Connect radio' : 'Connect radio'
    get('duck').classList.toggle('active', player.crouched)
  }
  let prev = performance.now()
  let airTime = 0
  let lastAir = 0
  let lastShadow = 0
  let visualBudget = 0
  let measuredFrame = 0
  function frame(time) {
    const elapsed = Math.max(0, time - prev)
    const dt = Math.min(elapsed / 1000, 0.09)
    // Under load, give movement priority over redrawing a stationary view.
    if (elapsed > 0) measuredFrame = Math.max(measuredFrame * 0.98, elapsed)
    prev = time
    const input = readInput()
    if (!input.paused) {
      look(input.yaw * dt * 840, input.pitch * dt * 675)
      advance(player, input, yard.solids, dt)
      airTime += dt
      visualBudget = quality === presets.Low ? 100 : 50
      if (measuredFrame < 80 && time - lastAir > visualBudget && !document.hidden) dirty = true
      if (rifle.step(dt, input, player, reachable() && !complete)) dirty = true
    }
    const y = player.height + player.airborne
    if (
      dirty ||
      camera.position.x !== player.x ||
      camera.position.z !== player.z ||
      camera.position.y !== y ||
      camera.rotation.x !== player.pitch ||
      camera.rotation.y !== player.yaw
    ) {
      camera.fov = (camera.aspect < 1 ? 79 : 62) - rifle.zoom * 20
      camera.updateProjectionMatrix()
      camera.position.set(player.x, y, player.z)
      camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ')
      camera.updateMatrixWorld()
      animateAir(airTime)
      yard.wind.update(airTime)
      if (quality.reflection && measuredFrame < 42 && time - lastShadow > 370) {
        sun.shadow.needsUpdate = true
        lastShadow = time
      }
      lastAir = time
      ground.prepare(renderer, camera, quality.reflection, player, airTime, measuredFrame < 42)
      renderer.render(scene, camera)
      const count = renderer.info.render.triangles
      rifle.render(renderer)
      hud()
      dirty = false
      if (import.meta.env.DEV) get('view').dataset.triangles = count
    }
    requestAnimationFrame(frame)
  }
  document.addEventListener('pointerlockchange', hud)
  frame(prev)
  get('load').hidden = true
  document.body.dataset.ready = 'true'
}
run().catch((err) => {
  console.error(err)
  document.querySelector('#load p').textContent =
    'Unable to start. Check WebGL 2 support and the asset downloads, then try again.'
  get('retry').hidden = false
  get('retry').onclick = () => location.reload()
})
