import { vegetation } from './wind.js'
import { stencil, ageFactory } from './marking.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { buildings, props, poles, fences } from './layout.js'
import { finish } from './surfaces.js'
import { collider } from './motion.js'

const factory = 'modular_factory_facade',
  fence = 'modular_chainlink_fence'
const pole = 'modular_electricity_poles'
const fragments = ['namaqualand_stones_01', 'bark_debris_01']
const landscape = [
  ...fragments,
  'fir_sapling_medium',
  'rock_face_02',
  'grass_medium_01',
  'shrub_02',
]
export const modelIds = [
  ...new Set([
    factory,
    'modular_fire_escape',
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

export async function makeYard(scene, progress, pack, noise, surfaces) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const wind = vegetation()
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
        // Bake the rim's authored dent before instancing. It has no animation track.
        if (o.geometry.morphAttributes.position) {
          const attr = o.geometry.attributes.position
          const vertex = new T.Vector3()
          for (let i = 0; i < attr.count; i++) {
            o.getVertexPosition(i, vertex)
            attr.setXYZ(i, vertex.x, vertex.y, vertex.z)
          }
          o.geometry.morphAttributes = {}
          o.geometry.computeVertexNormals()
          o.geometry.computeBoundingBox()
          o.geometry.computeBoundingSphere()
        }
        const m = o.material
        if (id === fragments[0]) m.color.set(0x71685e)
        if (id === fragments[1]) m.color.set(0x867566)
        if (id === 'concrete_road_barrier') m.color.set(0xe4bb75)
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
      const key = fragments.includes(id)
        ? mesh.uuid
        : mesh.uuid + ':' + liner + ':' + Math.floor(x / 10) + ':' + Math.floor(z / 10)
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
              bay === 'T' && row !== floors - 1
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
          if (row === floors - 1) {
            piece('crown_standard_standard', e, y + 3)
            piece('cornice02_standard_standard', e, y + 2.89)
          } else piece('cornice02_standard_standard', e, y + 3)
        }
        piece('wall_pier_standard', cursor, y)
        if (end === span) piece('wall_pier_standard', end, y)
      }
      cursor = end
    }
  }
  for (const b of buildings) wall(b.x, b.z, b.angle, b.floors, b.bays)
  wall(-1, -24, -Math.PI / 2, 3, ['P', 'T', 'L'])
  wall(-23, 6, 0, 4, ['L', 'T', 'P'])
  wall(23, -6, Math.PI, 3, ['L', 'P', 'T'])
  // A second block beyond the perimeter gives the open end of the yard some depth.
  wall(-21, -29, 0, 5, ['L', 'L', 'T', 'P', 'L', 'T', 'L'])
  wall(-12, -39, 0, 6, ['T', 'P', 'L', 'T', 'L'])
  wall(-21, -29, Math.PI / 2, 5, ['T', 'L', 'P'])
  // Mechanical equipment, cable chases and a guardrail break up the skyline.
  for (const [x, y, z] of [
    [-19, 15, -29],
    [-15.7, 15, -29],
    [-8, 15, -29],
    [0.7, 9, -15],
    [2.1, 9, -15],
    [11.8, 9, -15],
  ]) {
    place('exterior_aircon_unit', x, y, z - 0.57, 0, 1.55, '', true)
    for (let k = 0; k < 2; k++)
      place('modular_industrial_pipes_01', x + k * 0.26, y + 0.85, z - 1.2, 0, 1.45 + k * 0.37)
  }
  for (const x of [-18, -14.5, -11.1, -7.7, -4.3])
    place('modular_fire_escape', x, 15, -29, 0, 0.72, 'modular_fire_escape_railing_bottom', true)

  for (const x of [4.3, 7.7, 11.1])
    place('modular_fire_escape', x, 9, -15, 0, 0.72, 'modular_fire_escape_railing_bottom', true)
  const escape = 'modular_fire_escape'
  function stairs(x, z, angle, stories) {
    const s = Math.sin(angle),
      c = Math.cos(angle)
    const part = (name, dx, y, offset) =>
      place(
        escape,
        x + c * dx + s * offset,
        y,
        z - s * dx + c * offset,
        angle,
        0.76,
        escape + '_' + name,
        true,
      )
    for (let floor = 1; floor <= stories; floor++) {
      const y = 3 * floor
      part('platform_' + (floor === 1 ? 'bottom' : 'middle'), 0, y - 0.54, 0.65)
      part('railing_' + (floor === 1 ? 'bottom' : 'middle'), 0, y, 0.65)
      if (floor < stories) part('stairs', 0, y, 0.65)
    }
  }
  stairs(1.3, -15, 0, 3)
  stairs(-14, -5, Math.PI / 2, 4)
  stairs(14, 7, -Math.PI / 2, 3)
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
    if (z < -14 && x > -13) continue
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
      let r = 22 + random() * 8,
        h = 7 + random() * 11
      if (Math.cos(a) < -0.55 && Math.sin(a) < 0.15) h *= 0.19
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
  // Denser clumps of volunteer plants at the base of the perimeter fence.
  for (const [x, z] of [
    [-10, -13],
    [-9.3, -13.4],
    [-6.7, -14],
    [-4, -13.8],
    [-1.5, -14],
    [12.3, -8.6],
    [13.1, -9.2],
    [10.8, -13.8],
    [-12, 13.5],
    [9.3, 13.3],
    [-11.2, 9.5],
  ]) {
    place(
      'shrub_02',
      x,
      -0.11,
      z,
      x + z,
      0.61 + random() * 0.46,
      'shrub_02_' + (random() < 0.55 ? 'a' : 'b'),
    )
  }
  for (let i = 0; i < 236; i++) {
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
  // Collapse debris around damaged walls and barriers, leaving the radio route open.
  const dust = []
  function debris(x, z, size, wood) {
    const id = fragments[wood ? 1 : 0]
    const suffix = 'abcde'[Math.floor(random() * (wood ? 4 : 5))]
    place(id, x, -size * (wood ? 0.023 : 0.009), z, random() * 6.28, size, id + '_' + suffix, true)
    dust.push({ x, z, size: size * (wood ? 0.163 : 0.065) })
  }
  for (const [x, z, extent, n] of [
    [-1.65, 4.2, 1.8, 94],
    [-3.1, 1.8, 2, 44],
    [0.2, -2.94, 1.4, 48],
    [0.4, 5.8, 1.9, 38],
    [2.8, 4.3, 1.75, 27],
    [4.5, 5.1, 1.2, 47],
    [0.1, -12.8, 3.5, 93],
    [-12, -3, 3, 75],
    [6, -2.6, 2.1, 46],
    [11.9, 4.3, 2, 49],
    [-8, 12.4, 2.5, 53],
    [9, -12, 1.8, 38],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = random() * 6.28,
        d = random() ** 0.82 * extent
      const wood = random() < 0.08
      const size =
        0.22 + Math.pow(random(), 2.7) * (wood ? 1.17 : 2.9) * (1.14 - (0.65 * d) / extent)
      debris(x + Math.cos(a) * d, z + Math.sin(a) * d, size, wood)
    }
  }
  for (let i = 0; i < 175; i++) {
    const x = (random() - 0.52) * 5.9
    debris(x, 5 + x * 0.45 + random() * 2.1, 0.105 + random() ** 2 * 0.63, random() < 0.06)
  }
  for (let i = 0; i < 500; i++)
    debris(random() * 25 - 12.5, random() * 26 - 13, 0.16 + random() * 0.65, false)
  const pane = new T.MeshStandardMaterial({
    color: 0x14232c,
    roughness: 0.27,
    metalness: 0.72,
    side: T.DoubleSide,
  })
  const scans = await surfaces
  const paints = new Map()
  const treated = new Set()
  for (const { mesh, id, matrices, liner } of batches.values()) {
    if (mesh.name === 'wall_standard_standard_01' && !paints.has(mesh))
      paints.set(mesh, stencil(mesh.material))
    const material = liner ? pane : paints.get(mesh) || mesh.material
    if (id === factory && !liner && !treated.has(material)) {
      ageFactory(material, noise, material.name.endsWith('_glass'), scans)
      treated.add(material)
    }
    const steel =
      id === 'barrel_03' ||
      id === 'modular_fire_escape' ||
      id === 'modular_industrial_pipes_01' ||
      id === 'rusted_wheel_rim_01'
    if ((steel || id.startsWith('concrete_road_barrier')) && !treated.has(material)) {
      finish(material, scans, steel)
      treated.add(material)
    }
    const instances = new T.InstancedMesh(mesh.geometry, material, matrices.length)
    matrices.forEach((m, i) => instances.setMatrixAt(i, m))
    instances.name = mesh.name
    if (fragments.includes(id)) instances.userData.debris = true
    instances.userData.solid = !landscape.includes(id) && id !== fence
    instances.receiveShadow = true
    // Small litter has its own contact mask on the ground.
    instances.castShadow = id !== 'rock_face_02' && !fragments.includes(id)
    if (id === 'grass_medium_01' || id === 'shrub_02' || id === 'fir_sapling_medium')
      wind.attach(instances)
    if (landscape.includes(id)) scatter.push({ instances, total: matrices.length, id })
    scene.add(instances)
  }
  return { solids, scatter, dust, wind }
}
