import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export async function equip(world, camera, sun, progress, pack) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene: rifle } = await loader.loadAsync(pack + 'models/bolt_action_rifle_7_62.glb')
  progress()
  const bolt = rifle.getObjectByName('bolt_action_rifle_7_62_bolt_a')
  const body = rifle.getObjectByName('bolt_action_rifle_7_62_bolt_b')
  const home = [bolt.position.clone(), body.position.clone()]
  const view = new T.Scene()
  view.environment = world.environment
  view.environmentRotation.copy(world.environmentRotation)
  view.environmentIntensity = 1.45
  const gunCamera = new T.PerspectiveCamera(57, 1, 0.028, 3)
  const pivot = new T.Group()
  rifle.rotation.y = Math.PI / 2
  pivot.add(rifle)
  const key = new T.DirectionalLight(sun.color, sun.intensity)
  const flash = new T.PointLight(0xff953b, 0, 1.6)
  flash.position.set(0.61, 0.05, 0)
  rifle.add(flash)
  view.add(pivot, key)
  const ray = new T.Raycaster()
  const impacts = []
  const ink = document.createElement('canvas')
  ink.width = ink.height = 64
  const ctx = ink.getContext('2d')
  const ring = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  ring.addColorStop(0, '#14110eff')
  ring.addColorStop(0.38, '#29201cf0')
  ring.addColorStop(0.5, '#8a766497')
  ring.addColorStop(1, '#c9a98400')
  ctx.fillStyle = ring
  ctx.fillRect(0, 0, 64, 64)
  const mark = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(ink),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  })
  const decal = new T.PlaneGeometry(0.105, 0.105)
  function impact() {
    ray.setFromCamera(new T.Vector2(), camera)
    const hit = ray.intersectObjects(
      world.children.filter((o) => o.userData.solid),
      false,
    )[0]
    if (!hit) return
    const hole = impacts.length === 16 ? impacts.shift() : new T.Mesh(decal, mark)
    const matrix = hit.object.matrixWorld.clone()
    if (hit.instanceId !== undefined) {
      const transform = new T.Matrix4()
      hit.object.getMatrixAt(hit.instanceId, transform)
      matrix.multiply(transform)
    }
    const normal = hit.face.normal.clone().transformDirection(matrix)
    if (normal.dot(ray.ray.direction) > 0) normal.negate()
    hole.position.copy(hit.point).addScaledVector(normal, 0.002)
    hole.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
    world.add(hole)
    impacts.push(hole)
  }
  let audio,
    shot = 0,
    reload = 0,
    aim = 0,
    rounds = 5,
    raised = true,
    poseDirty = true
  const ammo = document.getElementById('ammo')
  const display = () => {
    ammo.textContent = reload ? 'RELOADING' : String(rounds).padStart(2, '0') + ' / 05'
    document.getElementById('reticle').hidden = aim > 0.88
    document.getElementById('fire').textContent = rounds ? 'Fire' : 'Load'
  }
  function report() {
    try {
      audio ??= new AudioContext()
      audio.resume()
      const t = audio.currentTime
      const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.85), audio.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        const s = i / audio.sampleRate
        data[i] = (Math.random() * 2 - 1) * (Math.exp(-s * 29) + 0.12 * Math.exp(-s * 4))
      }
      const noise = audio.createBufferSource(),
        filter = audio.createBiquadFilter()
      noise.buffer = buffer
      filter.frequency.setValueAtTime(8200, t)
      filter.frequency.exponentialRampToValueAtTime(190, t + 0.17)
      noise.connect(filter).connect(audio.destination)
      noise.start()
      const base = audio.createOscillator(),
        vol = audio.createGain()
      base.frequency.setValueAtTime(163, t)
      base.frequency.exponentialRampToValueAtTime(42, t + 0.18)
      vol.gain.setValueAtTime(0.5, t)
      vol.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
      base.connect(vol).connect(audio.destination)
      base.start()
      base.stop(t + 0.31)
    } catch {}
  }
  function refill() {
    if (raised && !shot && !reload && rounds < 5) reload = 1.45
  }
  function fire() {
    if (!raised || shot || reload) return
    if (!rounds) return refill()
    impact()
    shot = 0.91
    rounds--
    report()
    display()
  }
  display()
  return {
    fire,
    refill,
    reset() {
      for (const hole of impacts.splice(0)) world.remove(hole)
      shot = reload = aim = 0
      rounds = 5
      raised = true
      poseDirty = true
      display()
    },
    step(dt, input, p, near) {
      const old = raised
      raised = !near
      const goal = input.aim && raised && !reload && !p.slide ? 1 : 0
      const active = old !== raised || shot > 0 || reload > 0 || aim !== goal
      // Set a resting pose at spawn, after a reset and on the last frame of motion.
      const moving = !!(p.speed || p.airborne || p.slide)
      if (!poseDirty && !active && !moving) return false
      poseDirty = moving
      if (reload > 0 && reload <= dt) rounds = 5
      reload = Math.max(0, reload - dt)
      shot = Math.max(0, shot - dt)
      aim = T.MathUtils.clamp(goal, Math.max(0, aim - dt * 5.8), Math.min(1, aim + dt * 5.8))
      const elapsed = 0.91 - shot
      const kick = Math.exp(-elapsed * 17) * Math.min(1, shot * 30)
      const motion = shot > 0 ? Math.max(0, Math.sin(((elapsed - 0.14) * Math.PI) / 0.68)) : 0
      const cycle = Math.sin((reload / 1.45) * Math.PI)
      const walk = p.speed && !p.airborne ? 1 - aim : 0
      const sway = walk * Math.sin(p.stride * 0.5)
      const dip = (input.sprint && p.speed > 0 ? 1 : 0) * (1 - aim)
      const offset = (1 - aim) * 0.125 * Math.min(1, camera.aspect * 1.05)
      pivot.position.set(
        offset + 0.007 * sway,
        -0.081 - 0.078 * (1 - aim) - cycle * 0.12 - 0.052 * dip + 0.004 * Math.cos(p.stride) * walk,
        -0.46 + 0.046 * kick - 0.012 * aim,
      )
      pivot.rotation.set(
        0.038 * (1 - aim) + kick * 0.1 - 0.15 * dip - 0.34 * cycle,
        0.12 * (1 - aim) + 0.01 * sway,
        0.34 * cycle - 0.18 * motion - 0.17 * dip,
        'YXZ',
      )
      bolt.position.x = home[0].x - motion * 0.055
      body.position.x = home[1].x - motion * 0.055
      flash.intensity = kick * 1.2
      display()
      return true
    },
    render(renderer) {
      if (!raised) return
      key.position.copy(sun.position).applyQuaternion(camera.quaternion.clone().invert())
      gunCamera.aspect = camera.aspect
      gunCamera.fov = 57 - 13 * aim
      gunCamera.updateProjectionMatrix()
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(view, gunCamera)
      renderer.autoClear = true
    },
    get zoom() {
      return aim
    },
  }
}
