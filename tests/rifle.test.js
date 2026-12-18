import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene, PerspectiveCamera, DirectionalLight } from 'three'
import { equip } from '../src/rifle.js'
import { playerState } from '../src/world/motion.js'

// Exercise the real weapon and GLB loading code without a GPU. The browser
// suite checks actual texture decoding, pointer input and rendering.
test('rifle locks during bolt travel, empties, reloads and resets after aiming', async (t) => {
  const elements = { ammo: {}, fire: {}, reticle: {} }
  const hooks = {
    self: globalThis,
    document: {
      getElementById: (id) => elements[id],
      createElement: () => ({
        getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
      }),
    },
    createImageBitmap: async () => ({ width: 1, height: 1, close() {} }),
    ProgressEvent: class {
      constructor(name, data) {
        Object.assign(this, { type: name }, data)
      }
    },
    fetch: async (request) => {
      const uri = new URL(request.url ?? request)
      if (uri.protocol === 'blob:') return originalFetch(request)
      assert.equal(uri.origin, 'https://assets.invalid')
      assert.match(uri.pathname, /^\/models\/(garden_gloves_01|bolt_action_rifle_7_62)\.glb$/)
      return new Response(await readFile('public/assets' + uri.pathname))
    },
  }
  const originalFetch = globalThis.fetch
  for (const [key, value] of Object.entries(hooks)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else delete globalThis[key]
    })
    globalThis[key] = value
  }
  const weapon = await equip(
    new Scene(),
    new PerspectiveCamera(),
    new DirectionalLight(),
    () => {},
    'https://assets.invalid/',
    null,
  )
  const player = playerState()
  function advance(n, aim = false, near = false) {
    for (let i = 0; i < n; i++) weapon.step(1 / 60, { aim }, player, near)
  }
  advance(1)
  for (let n = 4; n >= 0; n--) {
    weapon.fire()
    weapon.fire()
    advance(5)
    weapon.fire()
    assert.equal(elements.ammo.textContent, '0' + n + ' / 05')
    advance(60)
  }
  assert.equal(elements.fire.textContent, 'Load')
  weapon.fire()
  advance(20)
  assert.equal(elements.ammo.textContent, 'RELOADING')
  weapon.fire()
  advance(80)
  assert.equal(elements.ammo.textContent, '05 / 05')
  advance(20, true)
  assert.equal(weapon.zoom, 1)
  advance(22, true, true)
  assert.equal(weapon.zoom, 0)
  weapon.fire()
  assert.equal(elements.ammo.textContent, '05 / 05')
  advance(1)
  weapon.fire()
  assert.equal(elements.ammo.textContent, '04 / 05')
  weapon.reset()
  assert.equal(elements.ammo.textContent, '05 / 05')
  assert.equal(elements.reticle.hidden, false)
})
