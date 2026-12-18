// Metres, Y up. Positive yaw turns a model's +Z axis towards +X.
export const bounds = { left: -14, right: 14, back: -15, front: 15 }
export const start = { x: 2.85, z: 8.65, yaw: 0.23, pitch: -0.07 }
export const radio = { x: 3.1, z: -6.8, y: 1.17 }

export const buildings = [
  { x: -1, z: -15, angle: 0, floors: 3, bays: ['L', 'G', 'P', 'T'] },
  { x: -14, z: 6, angle: Math.PI / 2, floors: 4, bays: ['D', 'L', 'G', 'T', 'P', 'L'] },
  { x: 14, z: -6, angle: -Math.PI / 2, floors: 3, bays: ['P', 'T', 'L', 'D', 'G', 'P'] },
]

export const fences = [
  [-14, -15, 0, 7],
  [14, -15, -Math.PI / 2, 5],
  [14, 15, Math.PI, 14],
  [-14, 15, Math.PI / 2, 5],
]

// Descriptive IDs refer to independently reusable glTF files.
export const props = [
  ['covered_car', -4.7, -1, -0.48],
  ['concrete_road_barrier', -2.95, 2.8, -0.38],
  ['concrete_road_barrier', -1.46, 3.46, -0.44],
  ['concrete_road_barrier', -0.23, -3.8, 0.13],
  ['concrete_road_barrier', 1.31, -4.02, 0.17],
  ['concrete_road_barrier', 5.43, -1.82, -0.6],
  ['rusted_wheel_rim_01', -1.71, 3.95, -0.62],
  ['concrete_road_barrier_02', -5.25, 2.15, -0.12],
  ['concrete_road_barrier_02', -7.6, 2.7, 0.63],
  ['old_tyre', -3.49, 3.31, 0.36],
  ['old_tyre', -6.65, 2.5, 1.8],
  ['barrel_03', -6.1, 3, 0.5],
  ['barrel_03', -5.32, 3.09, 0.32],
  ['old_military_compressor', 4.5, -6.96, 1.11],
  ['flood_lights', 2.04, -7.32, -0.34],
  ['metal_jerrycan_green', 3.94, -6.02, 0.32],
  ['barrel_03', 5.87, -7.62, 1.72],
  ['barrel_03', 5.26, -7.96, 2.5],
  ['wooden_military_crate', radio.x, radio.z, 0],
  ['wooden_military_crate', radio.x, radio.z, -0.04, 1, 0.462],
  ['vintage_radio_transceiver', radio.x, radio.z, -0.08, 1.15, 0.924],
  ['concrete_road_barrier_02', -3.8, -11.15, 0.16],
  ['concrete_road_barrier_02', -2.05, -11.44, 0.17],
  ['old_military_compressor', -11, -10.75, 0.35],
  ['barrel_03', -12.7, -12.3, 0.19],
  ['barrel_03', -12.1, -12.77, 0.96],
  ['flood_lights', -12.34, -5.44, 0.91],
  ['barrel_03', -13.4, 3.6, 0.4],
  ['wooden_military_crate', -13, 2.23, 1.5],
  ['wooden_military_crate', 4.2, 4.4, -0.72],
  ['wooden_military_crate', 4.2, 4.4, -0.74, 1, 0.46],
  ['wooden_military_crate', 4.96, 3.93, -0.81],
  ['barrel_03', 5.49, 5.33, 1.5],
  ['barrel_03', 5.45, 6.09, 0.3],
  ['metal_jerrycan_green', 3.83, 5.04, 0.56],
  ['concrete_road_barrier_02', 8.24, 1.24, -0.14],
  ['concrete_road_barrier_02', 10.1, 1.05, 0.39],
  ['old_tyre', 11.2, 0.6, 1.07],
  ['covered_car', 10, 10.54, -1.7],
  ['flood_lights', 7.54, 11, 1.36],
  ['wooden_military_crate', -8, 11, 0.27],
  ['barrel_03', -6.88, 10.52, 0.37],
  ['barrel_03', -6.5, 11.27, 1.6],
  ['barrel_03', -5.96, 10.69, 1.73],
  ['concrete_road_barrier_02', -4.84, 12.38, 0.13],
  ['concrete_road_barrier_02', -3.05, 11.98, 0.23],
  ['concrete_road_barrier_02', 8.96, -13, 0.04],
  ['concrete_road_barrier_02', 10.74, -13, 0.04],
]

export const poles = [-18, -6, 6, 18]
