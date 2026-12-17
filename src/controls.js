const el = (id) => document.getElementById(id)
const touch = matchMedia('(pointer:coarse),(max-width:760px)').matches
export const settings = { quality: touch ? 'Low' : 'High', sensitivity: 1, size: 1, swap: false }
try {
  Object.assign(settings, JSON.parse(localStorage.getItem('relay.controls')))
} catch {}

export function bindInputs({ look, jump, duck, interact, restart, configure, fire, refill }) {
  const canvas = el('view'),
    panel = el('panel')
  const axes = { walk: [0, 0], turn: [0, 0] }
  const keys = new Set()
  const sticks = new Map()
  const drags = new Map()
  let locked = false,
    aim = false
  function aiming(on) {
    aim = on
    el('aim').classList.toggle('active', aim)
  }
  function clear() {
    aiming(false)
    keys.clear()
    drags.clear()
    sticks.clear()
    for (const id of ['turn', 'walk']) {
      axes[id] = [0, 0]
      el(id).firstElementChild.style.transform = ''
    }
  }
  function pause() {
    if (panel.open) return
    clear()
    panel.showModal()
    if (document.pointerLockElement) document.exitPointerLock()
  }
  el('settings').onclick = pause
  el('reset').onclick = () => {
    restart()
    panel.close()
  }
  el('use').onclick = interact
  el('duck').onclick = duck
  el('jump').onclick = jump
  el('fire').onclick = fire
  el('aim').onclick = () => aiming(!aim)
  for (const name of Object.keys(settings)) {
    const control = el(name)
    if (name === 'swap') control.checked = settings[name]
    else control.value = settings[name]
    control.oninput = () => {
      settings[name] =
        name === 'swap' ? control.checked : name === 'quality' ? control.value : +control.value
      document.body.classList.toggle('swap', settings.swap)
      document.documentElement.style.setProperty('--size', settings.size)
      try {
        localStorage.setItem('relay.controls', JSON.stringify(settings))
      } catch {}
    }
  }
  el('size').oninput()
  panel.onclose = () => {
    clear()
    configure()
  }
  window.addEventListener('blur', () => {
    if (document.body.dataset.ready) pause()
  })
  document.addEventListener('pointerlockchange', () => {
    const wasLocked = locked
    locked = document.pointerLockElement === canvas
    el('look').textContent = locked ? 'Mouse' : 'Click'
    if (wasLocked && !locked) pause()
  })
  addEventListener('keydown', (e) => {
    if (panel.open || e.repeat) return
    if (e.code === 'Escape') {
      pause()
      e.preventDefault()
      return
    }
    if (e.code === 'KeyR') refill()
    if (e.code === 'KeyF') fire()
    if (e.code === 'KeyE') interact()
    if (e.code === 'KeyC') duck()
    if (e.code === 'Space') {
      jump()
      e.preventDefault()
    }
    keys.add(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  canvas.onpointerdown = (e) => {
    if (panel.open) return
    if (e.button === 2) {
      aiming(true)
      return
    }
    if (locked) {
      if (e.button === 0) fire()
      return
    }
    canvas.setPointerCapture(e.pointerId)
    drags.set(e.pointerId, [e.clientX, e.clientY])
  }
  canvas.onpointermove = (e) => {
    if (panel.open) return
    if (locked) look(e.movementX, e.movementY)
    else if (drags.has(e.pointerId)) {
      const [x, y] = drags.get(e.pointerId)
      look(e.clientX - x, e.clientY - y)
      drags.set(e.pointerId, [e.clientX, e.clientY])
    }
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerup = (e) => {
    if (e.button === 2) {
      aiming(false)
      return
    }
    drags.delete(e.pointerId)
    if (e.pointerType === 'mouse' && !locked && !panel.open) {
      try {
        canvas.requestPointerLock?.()?.catch(() => {})
      } catch {}
    }
  }
  canvas.onpointercancel = (e) => drags.delete(e.pointerId)
  for (const id of ['walk', 'turn']) {
    const pad = el(id)
    function update(e) {
      if (sticks.get(id) !== e.pointerId) return
      const box = pad.getBoundingClientRect(),
        radius = box.width * 0.31
      let x = (e.clientX - box.left - box.width / 2) / radius
      let y = (e.clientY - box.top - box.height / 2) / radius
      const len = Math.max(1, Math.hypot(x, y))
      x /= len
      y /= len
      axes[id] = [x, y]
      pad.firstElementChild.style.transform = 'translate(' + x * radius + 'px,' + y * radius + 'px)'
    }
    pad.onpointerdown = (e) => {
      if (sticks.has(id)) return
      pad.setPointerCapture(e.pointerId)
      sticks.set(id, e.pointerId)
      update(e)
    }
    pad.onpointermove = update
    pad.onlostpointercapture = pad.onpointercancel = (e) => {
      if (sticks.get(id) !== e.pointerId) return
      sticks.delete(id)
      axes[id] = [0, 0]
      pad.firstElementChild.style.transform = ''
    }
  }
  return () => {
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
    return {
      x: axes.walk[0] + axis('KeyD', 'KeyA'),
      z: axes.walk[1] + axis('KeyS', 'KeyW'),
      yaw: axes.turn[0] + axis('ArrowRight', 'ArrowLeft'),
      pitch: axes.turn[1] + axis('ArrowDown', 'ArrowUp'),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(...axes.walk) > 0.94,
      paused: panel.open,
      aim,
    }
  }
}
