import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { playerState, advance, move, collider, jump, crouch } from '../src/world/motion.js'
import { bounds, props } from '../src/world/layout.js'

test('a large movement cannot tunnel through a thin barrier', () => {
  const p = { x: 0, z: 4 }
  move(p, 0, -8, [collider(0, 0, 4, 0.2, 0)])
  assert.ok(Math.abs(p.z - 0.41) < 0.001)
})
test('the capsule slides along a rotated barrier and stays in bounds', () => {
  const p = { x: 0, z: 2 }
  move(p, 0, -3, [collider(0, 0, 8, 0.4, Math.PI / 4)])
  assert.ok(p.x > 0.4 && p.z > -0.5)
  move(p, -120, 120, [])
  assert.equal(p.x, bounds.left + 0.6)
  assert.equal(p.z, bounds.front - 0.6)
})
const still = { x: 0, z: 0 }
test('sprint transitions into slide, then returns to standing', () => {
  const p = playerState()
  advance(p, { ...still, z: -1, sprint: true }, [], 0.05)
  assert.equal(p.speed, 5.7)
  crouch(p)
  assert.ok(p.slide > 0)
  for (let i = 0; i < 90; i++) advance(p, still, [], 1 / 60)
  assert.equal(p.slide, 0)
  assert.equal(p.height, 1.64)
  crouch(p)
  for (let i = 0; i < 60; i++) advance(p, still, [], 1 / 60)
  assert.equal(p.height, 1.02)
})
test('jump clears crouch, ignores a mid-air jump, and lands', () => {
  const p = playerState()
  crouch(p)
  jump(p)
  advance(p, still, [], 0.05)
  assert.ok(p.airborne > 0 && !p.crouched)
  const v = p.vy
  jump(p)
  assert.equal(p.vy, v)
  for (let i = 0; i < 60; i++) advance(p, still, [], 1 / 60)
  assert.equal(p.airborne, 0)
})
test('every prop is present and all GLB files contain textured geometry', () => {
  const dir = 'public/assets/models/'
  const list = readdirSync(dir)
  for (const [id] of props) assert.ok(list.includes(id + '.glb'))
  for (const file of list) {
    const buffer = readFileSync(dir + file)
    assert.equal(buffer.toString('ascii', 0, 4), 'glTF')
    assert.equal(buffer.readUInt32LE(8), buffer.length)
    const json = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)))
    assert.ok(json.meshes.length && json.textures.length)
  }
})

test('mobile and desktop ship matching sets of models and all six surface maps', () => {
  const base = 'public/assets/'
  assert.deepEqual(readdirSync(base + 'mobile/models').sort(), readdirSync(base + 'models').sort())
  for (const tier of ['', 'mobile/']) {
    for (const id of ['asphalt_02', 'gravel_road'])
      for (const map of ['Diffuse', 'arm', 'nor_gl']) {
        const data = readFileSync(base + tier + 'surfaces/' + id + '_' + map + '.webp')
        assert.equal(data.toString('ascii', 8, 12), 'WEBP')
      }
  }
})

test('diagonal input preserves speed and movement respects orientation', () => {
  const p = playerState()
  const from = { ...p }
  advance(p, { x: 1, z: -1 }, [], 0.09)
  assert.ok(Math.abs(Math.hypot(p.x - from.x, p.z - from.z) - 0.09 * 3.25) < 1e-6)
  p.yaw = Math.PI / 2
  const before = p.x
  advance(p, { x: 0, z: -1 }, [], 0.09)
  assert.ok(p.x < before)
})
