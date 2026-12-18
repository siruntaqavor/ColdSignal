// Offline only. Bake a shadow mask from a local copy of the Three.js Mixamo
// soldier example. Keep the source character and animation clips out of dist.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

async function geometryOnly(file, hash) {
  const data = fs.readFileSync(file)
  if (hash && createHash('sha256').update(data).digest('hex') !== hash)
    throw Error('Unexpected input rig')
  const size = data.readUInt32LE(12)
  const doc = JSON.parse(data.toString('utf8', 20, 20 + size))
  delete doc.images
  delete doc.materials
  delete doc.textures
  for (const m of doc.meshes) for (const p of m.primitives) delete p.material
  data.fill(32, 20, 20 + size)
  data.write(JSON.stringify(doc), 20)
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '')
}
const { scene, animations } = await geometryOnly(
  process.argv[2],
  'dfb230fc1f942f259dd00281a1186953ad602fc5d69067ce63e24b2aa439736b',
)
const { scene: weapon } = await geometryOnly('public/assets/models/bolt_action_rifle_7_62.glb')
const mixer = new T.AnimationMixer(scene)
const vertex = new T.Vector3()
const bone = (name) => scene.getObjectByName('mixamorig' + name)
const dirs = 16,
  phases = 16,
  tile = 256,
  width = tile * dirs
const rgb = Buffer.alloc(width * width * 3)
const point = (name) => bone(name).getWorldPosition(new T.Vector3())
function direct(name, child, target) {
  const b = bone(name)
  const current = point(child).sub(point(name)).normalize()
  const delta = new T.Quaternion().setFromUnitVectors(
    current,
    target.clone().sub(point(name)).normalize(),
  )
  const q = b.getWorldQuaternion(new T.Quaternion()).premultiply(delta)
  b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q))
  b.updateMatrixWorld(true)
}
function project(o, frame, channel) {
  const count = o.geometry.attributes.position.count
  const coords = new Float32Array(3 * count)
  for (let i = 0; i < count; i++)
    o.getVertexPosition(i, vertex)
      .applyMatrix4(o.matrixWorld)
      .toArray(coords, 3 * i)
  const idx = o.geometry.index.array
  const u = new Float32Array(count),
    v = new Float32Array(count)
  for (let d = 0; d < dirs; d++) {
    const c = Math.cos((2 * Math.PI * d) / dirs),
      s = Math.sin((2 * Math.PI * d) / dirs)
    for (let i = 0; i < count; i++) {
      const x = coords[i * 3],
        y = coords[i * 3 + 1],
        z = coords[i * 3 + 2]
      // Orthographic projection parallel to the yard's directional light.
      u[i] = tile * ((x * c + z * s + y - 0.88) / 4.4 + 0.5)
      v[i] = tile * ((z * c - x * s + (y * 19) / 23 - 0.72) / 4.4 + 0.5)
    }
    const offset = 3 * (width * tile * frame + d * tile) + channel
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i],
        b = idx[i + 1],
        k = idx[i + 2]
      const x0 = u[a],
        x1 = u[b],
        x2 = u[k],
        y0 = v[a],
        y1 = v[b],
        y2 = v[k]
      const ymax = Math.min(tile - 1, Math.floor(Math.max(y0, y1, y2)))
      const xmin = Math.max(0, Math.ceil(Math.min(x0, x1, x2))),
        xmax = Math.min(tile - 1, Math.floor(Math.max(x0, x1, x2)))
      for (let y = Math.max(0, Math.ceil(Math.min(y0, y1, y2))); y <= ymax; y++) {
        for (let x = xmin; x <= xmax; x++) {
          const l = (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)
          const m = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)
          const n = (x0 - x2) * (y - y2) - (y0 - y2) * (x - x2)
          if ((l >= 0 && m >= 0 && n >= 0) || (l <= 0 && m <= 0 && n <= 0))
            rgb[offset + 3 * (width * y + x)] = 255
        }
      }
    }
  }
}
for (const [channel, name] of ['Idle', 'Walk', 'Run'].entries()) {
  mixer.stopAllAction()
  const clip = animations.find((c) => c.name === name)
  mixer.clipAction(clip).play()
  for (let frame = 0; frame < phases; frame++) {
    mixer.setTime((clip.duration * frame) / phases)
    scene.updateMatrixWorld(true)
    // Pose the existing shoulder and elbow joints around the in-game rifle.
    const anchor = point('Spine2')
    direct('LeftArm', 'LeftForeArm', anchor.clone().add(new T.Vector3(-0.14, -0.26, -0.31)))
    direct('RightArm', 'RightForeArm', anchor.clone().add(new T.Vector3(0.28, -0.25, -0.09)))
    for (const side of ['Right', 'Left']) {
      const aim = anchor.clone().add(new T.Vector3(0.09, 0.045, side === 'Right' ? -0.28 : -0.55))
      direct(side + 'ForeArm', side + 'Hand', aim)
      direct(side + 'Hand', side + 'HandMiddle1', aim.add(new T.Vector3(0.04, 0.06, -0.09)))
    }
    weapon.rotation.set(name === 'Run' ? -0.22 : -0.04, Math.PI / 2, 0, 'XYZ')
    weapon.position.copy(anchor).add(new T.Vector3(0.1, 0.055, -0.57))
    weapon.updateMatrixWorld(true)
    for (const group of [scene, weapon])
      group.traverse((o) => {
        if (o.isMesh) project(o, frame, channel)
      })
  }
  console.log(name, phases * dirs)
}
for (const [path, edge] of [
  ['', 2048],
  ['mobile/', 1024],
]) {
  await sharp(rgb, { raw: { width, height: width, channels: 3 } })
    .resize(edge, edge)
    .blur(0.57)
    .webp({ lossless: true })
    .toFile('public/assets/' + path + 'surfaces/stride.webp')
}
