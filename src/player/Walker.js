import { pushOut } from '../geo/polygon.js'

const EYE = 1.68
const RADIUS = 0.35
const [WALK, RUN] = [1.9, 5.2]
const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }

/** First-person walking with mouse, touch and keyboard. */
export class Walker {
  x = 0
  z = 0
  y = EYE
  yaw = 0
  pitch = 0
  free = false
  held = new Set()
  speed = { x: 0, z: 0 }
  stride = 0

  constructor(camera, element, obstacles) {
    this.camera = camera
    this.rings = obstacles.rings.map((ring) => {
      const xs = ring.map((p) => p[0])
      const zs = ring.map((p) => p[1])
      return { ring, box: [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...zs) - 1, Math.max(...zs) + 1] }
    })
    this.circles = obstacles.circles
    camera.rotation.order = 'YXZ'
    addEventListener('keydown', (e) => {
      if (!KEYS[e.code] && !e.code.startsWith('Shift')) return
      this.held.add(e.code)
      if (this.free && KEYS[e.code]) this.land()
      if (e.code.startsWith('Arrow')) e.preventDefault()
    })
    addEventListener('keyup', (e) => this.held.delete(e.code))
    addEventListener('blur', () => this.held.clear())
    this.listenToPointer(element)
  }

  listenToPointer(element) {
    // Pointer lock can be refused inside an embedded page, so dragging always works too.
    let last = null
    const turn = (dx, dy, k) => {
      this.yaw -= dx * k
      this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * k))
    }
    element.addEventListener('pointerdown', (e) => {
      last = [e.clientX, e.clientY]
      this.touchWalk = e.pointerType === 'touch' && e.clientX < innerWidth * 0.35 ? [e.clientX, e.clientY] : null
      if (e.pointerType === 'mouse') Promise.resolve(element.requestPointerLock?.()).catch(() => {})
    })
    addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === element) return turn(e.movementX, e.movementY, 0.0021)
      if (!last) return
      if (this.touchWalk) this.push = [(e.clientX - this.touchWalk[0]) / 60, (this.touchWalk[1] - e.clientY) / 60]
      else turn(e.clientX - last[0], e.clientY - last[1], 0.004)
      last = [e.clientX, e.clientY]
    })
    for (const type of ['pointerup', 'pointercancel']) {
      addEventListener(type, () => {
        last = this.push = this.touchWalk = null
      })
    }
  }

  /** Puts the camera at a view: { from: [x, y, z], to: [x, y, z] }. Above eye level the camera floats. */
  show({ from, to }) {
    ;[this.x, this.y, this.z] = from
    this.free = from[1] > 2.5
    const [dx, dy, dz] = to.map((v, i) => v - from[i])
    this.yaw = Math.atan2(-dx, -dz)
    this.pitch = Math.atan2(dy, Math.hypot(dx, dz))
    this.speed = { x: 0, z: 0 }
  }

  /** Comes down from a high view to the ground at the same place. */
  land() {
    this.free = false
    this.pitch = Math.max(this.pitch, -0.1)
    this.resolve()
  }

  update(dt) {
    let [sx, sz] = this.push ?? [0, 0]
    for (const code of this.held) if (KEYS[code]) [sx, sz] = [sx + KEYS[code][0], sz + KEYS[code][1]]
    const size = Math.hypot(sx, sz)
    const pace = this.held.has('ShiftLeft') || this.held.has('ShiftRight') ? RUN : WALK
    const k = size > 0 ? (pace * Math.min(1, size)) / size : 0
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)]
    const ease = 1 - Math.exp(-dt * 9)
    this.speed.x += ((sx * cos - sz * sin) * k - this.speed.x) * ease
    this.speed.z += ((-sx * sin - sz * cos) * k - this.speed.z) * ease
    if (!this.free) {
      this.x += this.speed.x * dt
      this.z += this.speed.z * dt
      this.resolve()
      this.y += (EYE - this.y) * ease
    }
    const v = Math.hypot(this.speed.x, this.speed.z)
    this.stride += (v * dt * Math.PI * 2) / 1.5
    const bob = this.free ? 0 : Math.min(1, v / WALK) * 0.022
    this.camera.position.set(this.x, this.y + Math.sin(this.stride * 2) * bob, this.z)
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.stride) * bob * 0.12)
  }

  resolve() {
    for (const { ring, box } of this.rings) {
      if (this.x < box[0] || this.x > box[1] || this.z < box[2] || this.z > box[3]) continue
      const p = pushOut(ring, this.x, this.z, RADIUS)
      if (p) [this.x, this.z] = p
    }
    for (const c of this.circles) {
      const [dx, dz] = [this.x - c.x, this.z - c.z]
      const d = Math.hypot(dx, dz)
      const min = c.r + RADIUS
      if (d < min && d > 1e-6) {
        this.x = c.x + (dx / d) * min
        this.z = c.z + (dz / d) * min
      }
    }
  }
}
