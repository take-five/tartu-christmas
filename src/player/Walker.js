import { closestOnSegment, distanceToSegment, inside, pushOut } from '../geo/polygon.js'

const EYE = 1.68
const RADIUS = 0.35
const [WALK, RUN] = [1.9, 5.2]
/** The steepest climb is 45 degrees. A fall of more than 1.2 m is a wall or a bridge edge. */
const [CLIMB, DROP] = [1, 1.2]
const PROBE = 0.5
const EDGE = 14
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

  /** `world` is { city, isOpen(x, z), collidersAround(x, z) }. */
  constructor(camera, element, world) {
    this.camera = camera
    this.world = world
    this.floor = 0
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

  /** Puts the camera at a view: { from: [x, y, z], to: [x, y, z] }. Well above the ground the camera floats. */
  show({ from, to }) {
    ;[this.x, this.y, this.z] = from
    this.floor = this.world.city.terrain.walk(this.x, this.z, this.y - EYE)
    this.free = this.y > this.floor + 2.5
    const [dx, dy, dz] = to.map((v, i) => v - from[i])
    this.yaw = Math.atan2(-dx, -dz)
    this.pitch = Math.atan2(dy, Math.hypot(dx, dz))
    this.speed = { x: 0, z: 0 }
  }

  /** Comes down from a high view to the ground at the same place. */
  land() {
    this.free = false
    this.pitch = Math.max(this.pitch, -0.1)
    this.floor = this.world.city.terrain.walk(this.x, this.z, this.y)
    ;[this.x, this.z] = this.pushed(this.x, this.z)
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
      this.move(this.speed.x * dt, this.speed.z * dt)
      this.y += (this.floor + EYE - this.y) * (1 - Math.exp(-dt * 14))
    }
    const v = Math.hypot(this.speed.x, this.speed.z)
    this.stride += (v * dt * Math.PI * 2) / 1.5
    const bob = this.free ? 0 : Math.min(1, v / WALK) * 0.022
    this.camera.position.set(this.x, this.y + Math.sin(this.stride * 2) * bob, this.z)
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.stride) * bob * 0.12)
  }

  move(dx, dz) {
    const slow = this.nearEdge(dx, dz)
    ;[dx, dz] = [dx * slow, dz * slow]
    if (Math.hypot(dx, dz) < 1e-5) return
    // Along a shore or a slope the player slides in the free direction.
    for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]]) {
      const [x, z] = this.pushed(this.x + mx, this.z + mz)
      if (!this.canStand(x, z)) continue
      ;[this.x, this.z] = [x, z]
      this.floor = this.world.city.terrain.walk(x, z, this.floor)
      return
    }
  }

  /** Below 1 when the player walks towards the edge of the area, and 0 at the edge. */
  nearEdge(dx, dz) {
    const { area } = this.world.city
    const distance = (x, z) => (inside(area, x, z) ? 1 : -1) * Math.min(...area.map((p, i) => distanceToSegment(x, z, p, area[(i + 1) % area.length])))
    const now = distance(this.x, this.z)
    if (now > EDGE || distance(this.x + dx, this.z + dz) >= now) return 1
    return Math.max(0, now / EDGE)
  }

  canStand(x, z) {
    const { isOpen, city: { terrain } } = this.world
    if (!isOpen(x, z) || terrain.water(x, z)) return false
    const to = terrain.walk(x, z, this.floor)
    // The river bank under a bridge is not water on the map, but it is not a floor either.
    if (to <= terrain.level + 0.02 && terrain.bed(x, z) < terrain.level) return false
    if (to < this.floor - DROP) return false
    // The slope over half a metre, because one frame is too short to tell a slope from a kerb.
    const d = Math.hypot(x - this.x, z - this.z) || 1
    const [px, pz] = [this.x + ((x - this.x) / d) * PROBE, this.z + ((z - this.z) / d) * PROBE]
    return terrain.walk(px, pz, this.floor) - this.floor <= CLIMB * PROBE
  }

  /** The nearest free position beside buildings, posts and fences. */
  pushed(x, z) {
    const { city, collidersAround } = this.world
    for (const b of city.buildingLookup.at(x, z, RADIUS + 0.1)) {
      // Landmarks have their own colliders, because some of them can be entered.
      if (b.landmark) continue
      const p = pushOut(b.ring, x, z, RADIUS)
      if (p) [x, z] = p
    }
    for (const c of collidersAround(x, z)) {
      // y0 and y1 limit an obstacle to people at that height, for a bridge railing or a pier below a deck.
      if (this.floor < (c.y0 ?? -Infinity) || this.floor >= (c.y1 ?? Infinity)) continue
      if (c.ring) {
        if (c.box && (x < c.box[0] || x > c.box[1] || z < c.box[2] || z > c.box[3])) continue
        ;[x, z] = pushOut(c.ring, x, z, RADIUS) ?? [x, z]
        continue
      }
      const [cx, cz] = c.from ? closestOnSegment(x, z, c.from, c.to) : [c.x, c.z]
      const [dx, dz] = [x - cx, z - cz]
      const d = Math.hypot(dx, dz)
      const min = c.r + RADIUS
      if (d < min && d > 1e-6) [x, z] = [cx + (dx / d) * min, cz + (dz / d) * min]
    }
    return [x, z]
  }
}
