import { bounds, start } from './layout.js'

export function collider(x, z, width, depth, angle) {
  return { x, z, w: width / 2, h: depth / 2, c: Math.cos(angle), s: Math.sin(angle) }
}
const radius = 0.31
export function move(player, dx, dz, solids) {
  // Subdivide sprints, then push the capsule away from the closest point on each footprint.
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius / 2)))
  for (let i = 0; i < count; i++) {
    player.x += dx / count
    player.z += dz / count
    for (const { x, z, w, h, c, s } of solids) {
      const u = (player.x - x) * c - (player.z - z) * s
      const v = (player.x - x) * s + (player.z - z) * c
      const a = u - Math.max(-w, Math.min(w, u))
      const b = v - Math.max(-h, Math.min(h, v))
      const r = Math.hypot(a, b)
      if (r > 0 && r < radius) {
        player.x += (a * c + b * s) * (radius / r - 1)
        player.z += (b * c - a * s) * (radius / r - 1)
      }
    }
    player.x = Math.max(bounds.left + 0.6, Math.min(bounds.right - 0.6, player.x))
    player.z = Math.max(bounds.back + 0.6, Math.min(bounds.front - 0.6, player.z))
  }
}

export function playerState() {
  return {
    ...start,
    height: 1.64,
    stride: 0,
    speed: 0,
    airborne: 0,
    vy: 0,
    slide: 0,
    crouched: false,
    dx: 0,
    dz: 0,
  }
}

export function crouch(p) {
  if (p.airborne > 0 || p.slide > 0) return
  if (p.speed > 4.3) {
    p.slide = 0.54
    p.crouched = false
  } else p.crouched = !p.crouched
}
export function jump(p) {
  if (p.airborne > 0 || p.slide > 0) return
  p.crouched = false
  p.vy = 4.35
}
export function advance(p, input, solids, dt) {
  const len = Math.hypot(input.x, input.z)
  const sliding = p.slide > 0
  if (!sliding) {
    const speed = p.crouched ? 1.5 : input.sprint ? 5.7 : 3.25
    const ratio = speed / Math.max(1, len)
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    p.dx = (input.x * c + input.z * s) * ratio
    p.dz = (input.z * c - input.x * s) * ratio
    p.speed = Math.hypot(p.dx, p.dz)
  }
  const distance = dt * (sliding ? p.slide * 2.45 : 1)
  move(p, p.dx * distance, p.dz * distance, solids)
  p.slide = Math.max(0, p.slide - dt)
  p.vy -= 12 * dt
  p.airborne = Math.max(0, p.airborne + p.vy * dt)
  if (!p.airborne) p.vy = 0
  p.stride += p.speed * dt * 3.4
  const eye = sliding ? 0.84 : p.crouched ? 1.02 : 1.64
  const bob = p.speed > 0 && !p.airborne && !sliding ? Math.sin(p.stride) * 0.028 : 0
  p.height += (eye + bob - p.height) * Math.min(1, dt * 16)
  if (Math.abs(p.height - eye) < 0.001 && !p.speed) p.height = eye
}
