import { stencil } from './marking.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { buildings, props, poles, fences } from './layout.js'
import { collider } from './motion.js'

const factory = 'modular_factory_facade',
  fence = 'modular_chainlink_fence'
const pole = 'modular_electricity_poles'
const landscape = ['fir_sapling_medium', 'rock_face_02', 'grass_medium_01', 'shrub_02']
export const modelIds = [
  ...new Set([
    factory,
    pole,
    fence,
    'exterior_aircon_unit',
    'industrial_caged_sconce',
    'modular_industrial_pipes_01',
    'power_box_01',
    'security_camera_01',
    'utility_box_01',
    ...props.map((p) => p[0]),
    ...landscape,
  ]),
]

export async function makeYard(scene, progress, pack) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const assets = {},
    batches = new Map(),
    solids = [],
    scatter = []
  const queue = modelIds.slice()
  async function load() {
    while (queue.length) {
      const id = queue.shift()
      const { scene: root } = await loader.loadAsync(pack + 'models/' + id + '.glb')
      root.updateMatrixWorld(true)
      root.traverse((o) => {
        if (!o.isMesh) return
        const m = o.material
        if (m.map) m.map.anisotropy = 4
        if (m.alphaTest)
          m.alphaTest = id === fence ? 0.2 : id === 'fir_sapling_medium' ? 0.092 : 0.23
        if (m.name.includes('fir_sapling_medium_twigs')) m.color.multiplyScalar(2.8)
        if (m.name.endsWith('_glass')) {
          m.transparent = false
          m.opacity = 1
          m.color.set(0x394755)
          m.roughness = 0.23
          m.metalness = 0.55
        }
      })
      assets[id] = root
      progress(id)
    }
  }
  await Promise.all([load(), load(), load()])

  // GLBs carry quantization transforms. Retain them while assembling repeated meshes.
  function place(id, x, y, z, angle = 0, scale = 1, part = '', center = false, liner = false) {
    const root = part ? assets[id].getObjectByName(part) : assets[id]
    if (!root) throw Error('Missing model part: ' + part)
    const matrix = new T.Matrix4()
      .makeRotationY(angle)
      .scale(new T.Vector3(scale, scale, scale))
      .setPosition(x, y, z)
    if (center) {
      const box = new T.Box3().setFromObject(root)
      const size = box.getSize(new T.Vector3()).multiplyScalar(scale)
      const off = box.getCenter(new T.Vector3())
      matrix.multiply(new T.Matrix4().makeTranslation(-off.x, -box.min.y, -off.z))
      if (!landscape.includes(id) && y < 0.2) solids.push(collider(x, z, size.x, size.z, angle))
    }
    root.traverse((mesh) => {
      if (!mesh.isMesh) return
      // Keep static instances in spatial cells so the frustum can reject whole clusters.
      const key = mesh.uuid + ':' + liner + ':' + Math.floor(x / 10) + ':' + Math.floor(z / 10)
      if (!batches.has(key)) batches.set(key, { mesh, id, liner, matrices: [] })
      batches.get(key).matrices.push(new T.Matrix4().multiplyMatrices(matrix, mesh.matrixWorld))
    })
  }
  function wall(x, z, angle, floors, bays) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const span = bays.reduce((length, bay) => length + (bay === 'G' ? 6 : 3), 0)
    let cursor = 0
    const piece = (name, end, y) =>
      place(factory, x + end * c, y, z - end * s, angle, 1, name + '_01')
    for (const bay of bays) {
      const width = bay === 'G' ? 6 : 3
      const end = cursor + width
      for (let row = 0; row < floors; row++) {
        const y = row * 3
        const opening = bay === 'G' ? 'garage_centered' : 'centered_large'
        const door = row === 0 && (bay === 'G' || bay === 'D')
        if (door) {
          piece('wall_door_' + opening, end, y)
          piece('door_' + opening, end, y)
          piece(bay === 'G' ? 'dado_garage_centered' : 'dado_door_centered_large', end, 0)
        }
        for (let e = cursor + 3; e <= end; e += 3) {
          if (!door) {
            const feature =
              bay === 'T'
                ? 'window_tall_large'
                : row === 0
                  ? 'window_centered_medium'
                  : 'window_centered_large'
            if (bay === 'P') piece('wall_standard_standard', e, y)
            else {
              piece('wall_' + feature, e, y)
              piece(feature, e, y)
              // Back the uneven panes with a recessed masonry surface.
              place(
                factory,
                x + e * c - 0.36 * s,
                y,
                z - e * s - 0.36 * c,
                angle,
                1,
                'wall_standard_standard_01',
                false,
                true,
              )
            }
            if (row === 0) piece('dado_standard_standard', e, y)
          }
          if (row === floors - 1) piece('crown_standard_standard', e, y + 3)
          else piece('cornice02_standard_standard', e, y + 3)
        }
        piece('wall_pier_standard', cursor, y)
        if (end === span) piece('wall_pier_standard', end, y)
      }
      cursor = end
    }
  }
  for (const b of buildings) wall(b.x, b.z, b.angle, b.floors, b.bays)
  wall(-1, -24, -Math.PI / 2, 3, ['P', 'T', 'L'])
  wall(-23, 6, 0, 2, ['L', 'T', 'P'])
  wall(23, -6, Math.PI, 3, ['L', 'P', 'T'])
  for (const b of buildings) {
    function detail(id, offset, y, distance, scale = 1) {
      const c = Math.cos(b.angle),
        s = Math.sin(b.angle)
      place(id, b.x + c * offset + s * distance, y, b.z - s * offset + c * distance, b.angle, scale)
    }
    for (const u of [0.35, 8.89, 14.71]) {
      for (let i = 0; i < b.floors * 1.5; i++)
        detail('modular_industrial_pipes_01', u, 1 + 2 * i, 0.14, 1.03)
    }
    for (const u of [3.62, 8.38, 13.25]) detail('industrial_caged_sconce', u, 2.78, 0.025, 1.26)
    detail('exterior_aircon_unit', 10.54, 1.64, 0.25, 1.21)
    detail('exterior_aircon_unit', 1.32, 3.12, 0.25)
    detail('security_camera_01', 6.52, 3.15, 0.26, 1.25)
    detail('power_box_01', 9.73, 1.38, 0.09, 1.24)
    detail('utility_box_01', 11.48, 0, 0.32)
    solids.push(
      collider(
        b.x + 11.48 * Math.cos(b.angle) + 0.32 * Math.sin(b.angle),
        b.z - 11.48 * Math.sin(b.angle) + 0.32 * Math.cos(b.angle),
        0.52,
        0.43,
        b.angle,
      ),
    )
  }
  for (const [x, z, a, count] of fences) {
    for (let i = 0; i <= count; i++) {
      const X = x + 2 * i * Math.cos(a),
        Z = z - 2 * i * Math.sin(a)
      place(fence, X, 0, Z, a, 1, 'modular_chainlink_post_middle')
      if (i) place(fence, X, 0, Z, a, 1, 'modular_chainlink_fence_double')
    }
  }
  for (const [id, x, z, a, scale = 1, y = 0] of props) place(id, x, y, z, a, scale, '', true)
  for (const z of poles) {
    place(pole, -7.4 + 6.5, 0, z)
    solids.push(collider(-7.4, z, 0.18, 0.18, 0))
  }
  // Cable spans follow the transformers, including the tension sag.
  const cable = new T.MeshStandardMaterial({ color: 0x211e17, roughness: 0.69 })
  for (const x of [-8.14, -7.72, -7.2]) {
    for (const z of poles.slice(0, -1)) {
      const curve = new T.QuadraticBezierCurve3(
        new T.Vector3(x, 5.81, z),
        new T.Vector3(x, 4.55, z + 6),
        new T.Vector3(x, 5.81, z + 12),
      )
      scene.add(new T.Mesh(new T.TubeGeometry(curve, 16, 0.015, 5, false), cable))
    }
  }
  let seed = 471
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 35; i++) {
    const a = (i / 35) * Math.PI * 2,
      r = 29 + random() * 5
    place('rock_face_02', Math.cos(a) * r, -4.5, Math.sin(a) * r, a, 3.2 + random() * 2.1, '', true)
  }
  for (const [x, z, k] of [
    [-10, -17, 1.18],
    [-8, -18, 1.5],
    [-3.6, -16.9, 1.17],
    [16, -11, 1.8],
    [17, -6, 1.31],
    [-17, 7, 1.12],
    [-16, 12, 1.75],
    [7, 17, 1.36],
  ]) {
    place('fir_sapling_medium', x, -0.15, z, x, k)
  }
  // Distant tree impostors baked from the full-resolution source in Blender.
  const treeMaps = await Promise.all(
    ['fir', 'fir_a'].map(async (id) => {
      const t = await new T.TextureLoader().loadAsync('/assets/surfaces/' + id + '.webp')
      t.colorSpace = T.SRGBColorSpace
      progress(id)
      return t
    }),
  )
  for (const [i, map] of treeMaps.entries()) {
    const material = new T.MeshBasicMaterial({
      map,
      alphaTest: 0.34,
      side: T.DoubleSide,
      color: 0xb5c9bc,
    })
    const trees = new T.InstancedMesh(new T.PlaneGeometry(i ? 0.656 : 0.5625, 1), material, 65)
    for (let k = 0; k < trees.count; k++) {
      const a = (k / trees.count) * Math.PI * 2 + i * 0.053
      const r = 22 + random() * 8,
        h = 7 + random() * 11
      const m = new T.Matrix4().makeRotationY(a)
      m.scale(new T.Vector3(h, h, 1)).setPosition(Math.sin(a) * r, h * 0.44 - 1, Math.cos(a) * r)
      trees.setMatrixAt(k, m)
    }
    scene.add(trees)
  }
  for (const [x, z] of [
    [-11, -14],
    [-9, -13],
    [-13, 4],
    [-12, 10],
    [-8, 13],
    [6, 14],
    [10, 14],
    [12, -10],
    [11, -11],
    [-8.5, -6],
    [-7.8, 5],
    [-6.7, 1],
    [5.5, -9],
    [9.8, -12],
  ]) {
    place(
      'shrub_02',
      x,
      -0.12,
      z,
      random() * 6,
      0.56 + random() * 0.8,
      'shrub_02_' + (random() < 0.45 ? 'a' : 'b'),
    )
  }
  for (let i = 0; i < 180; i++) {
    const anchor = solids[i % solids.length]
    let x = anchor.x + (random() - 0.5) * (1.7 + anchor.w * 2)
    let z = anchor.z + (random() - 0.5) * (1.5 + anchor.h * 2)
    if (i < 60) {
      x = i % 2 ? 13.5 - random() * 1.2 : -13.55 + random()
      z = random() * 30 - 15
    }
    if (i % 5 === 0) {
      x = random() * 28 - 14
      z = i % 2 ? 14.5 - random() : -14.5 + random()
    }
    place(
      'grass_medium_01',
      x,
      -0.018,
      z,
      i,
      0.6 + random() * 1.55,
      'grass_medium_01_' + ['tall_b', 'small_a', 'large_a'][i % 3] + '_LOD0',
    )
  }
  const pane = new T.MeshStandardMaterial({
    color: 0x14232c,
    roughness: 0.27,
    metalness: 0.72,
    side: T.DoubleSide,
  })
  const paints = new Map()
  for (const { mesh, id, matrices, liner } of batches.values()) {
    if (mesh.name === 'wall_standard_standard_01' && !paints.has(mesh))
      paints.set(mesh, stencil(mesh.material))
    const material = liner ? pane : paints.get(mesh) || mesh.material
    const instances = new T.InstancedMesh(mesh.geometry, material, matrices.length)
    matrices.forEach((m, i) => instances.setMatrixAt(i, m))
    instances.name = mesh.name
    instances.userData.solid = !landscape.includes(id) && id !== fence
    instances.receiveShadow = true
    instances.castShadow = id !== 'rock_face_02'
    if (landscape.includes(id)) scatter.push({ instances, total: matrices.length, id })
    scene.add(instances)
  }
  return { solids, scatter }
}
