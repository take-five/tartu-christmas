import * as THREE from 'three'
import { axesOf, within } from '../bus/pose.js'
import { closestOnSegment, distanceToSegment, inside, pushOut } from '../geo/polygon.js'
import { Cursor } from './Cursor.js'
import { EYE } from './eye.js'
import { Fingers } from './touch/Fingers.js'

export { EYE }
const RADIUS = 0.35
const [WALK, RUN] = [1.9, 5.2]
const [FLY, FLY_FAST] = [11, 24]
/** Free height below the camera in a flight, and the height at which a flight ends. */
const CLEARANCE = 1.5
/**
 * A flight does not come nearer to the walls of a house than this. The camera does not draw what is nearer than 0.12 m, and 0.22 m at
 * the corners of a wide picture, so the player would see through the wall. Many fronts stand up to 0.35 m in front of the outline.
 */
const BESIDE_WALL = 0.6
const CEILING = 120
/** A short press of the key rises to this height above the ground. */
const TAKE_OFF = 8
export const RISE = 'Space'
/** Not a key. The button Down of a touch screen holds it. */
export const SINK = 'Sink'
/** The steepest climb is 45 degrees. A fall of more than 1.2 m is a wall or a bridge edge. */
const [CLIMB, DROP] = [1, 1.2]
const PROBE = 0.5
const EDGE = 14
const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }

/** Keys that turn the view without a cursor. The arrows already walk. The speed is in radians per second. */
const TURNS = { KeyQ: 1, KeyR: -1 }
const TURN = 1.6

const tilt = new THREE.Quaternion()
const side = new THREE.Vector3()

/** Metres from a place to the nearest wall of an outline. */
const awayFrom = (ring, x, z) => Math.min(...ring.map((a, i) => distanceToSegment(x, z, a, ring[(i + 1) % ring.length])))

/** First-person walking with mouse, touch and keyboard. */
export class Walker {
  x = 0
  z = 0
  y = EYE
  yaw = 0
  pitch = 0
  free = false
  atEdge = false
  /** The height of a climb that is still going on. */
  goal = null
  held = new Set()
  fingers = new Fingers()
  /** Returns the middle of the wheel on a touch screen, or null while it is hidden. */
  wheel = () => null
  /** The steps of a finger on the stick, or null, and whether they are fast. */
  push = null
  runs = false
  speed = { x: 0, z: 0 }
  stride = 0
  spin = 0
  /** How far the player bends down, in metres. */
  crouch = 0
  /** On board: the place of the eyes in a vehicle, and the vehicle { place, pose }. */
  seat = null
  carrier = null

  /** `world` is { city, isOpen(x, z), collidersAround(x, z), isIndoors() }. Without `isIndoors` there are no rooms. */
  constructor(camera, element, world) {
    this.camera = camera
    this.world = world
    this.floor = 0
    camera.rotation.order = 'YXZ'
    addEventListener('keydown', (e) => {
      // The browser uses R together with these keys to load the page again.
      if (TURNS[e.code] && !e.metaKey && !e.ctrlKey && !e.altKey) this.held.add(e.code)
      if (!KEYS[e.code] && e.code !== RISE && !e.code.startsWith('Shift')) return
      this.held.add(e.code)
      // Space would also press the view button that was clicked last.
      if (e.code.startsWith('Arrow') || e.code === RISE) e.preventDefault()
    })
    addEventListener('keyup', (e) => {
      this.held.delete(e.code)
      if (e.code === RISE) e.preventDefault()
    })
    // The record of the cursor comes first, so that it has the keys of the moment.
    this.cursor = new Cursor(element, this.held)
    addEventListener('blur', () => this.held.clear())
    this.listenToPointer(element)
  }

  listenToPointer(element) {
    let last = null
    const turn = (dx, dy, k) => {
      this.yaw -= dx * k
      this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * k))
    }
    const { fingers } = this
    const steer = () => Object.assign(this, { push: fingers.push, runs: fingers.runs })
    element.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        fingers.down(e.pointerId, e.clientX, e.clientY, this.seat ? null : this.wheel())
        return steer()
      }
      last = [e.clientX, e.clientY]
      if (e.pointerType === 'mouse') this.cursor.press()
    })
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        const moved = fingers.move(e.pointerId, e.clientX, e.clientY)
        if (moved) turn(...moved, 0.004)
        return steer()
      }
      if (this.cursor.isLocked) {
        this.cursor.moved(e.movementX, e.movementY)
        return turn(e.movementX, e.movementY, 0.0021)
      }
      if (!last) return
      turn(e.clientX - last[0], e.clientY - last[1], 0.004)
      last = [e.clientX, e.clientY]
    })
    for (const type of ['pointerup', 'pointercancel']) {
      addEventListener(type, (e) => {
        if (e.pointerType !== 'touch') return void (last = null)
        fingers.up(e.pointerId)
        steer()
      })
    }
    // Two fingers on a touchpad that move to the side would leave the page. Together with Ctrl they change its size.
    element.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.preventDefault() }, { passive: false })
    addEventListener('blur', () => {
      fingers.clear()
      steer()
    })
  }

  /** Puts the camera at a view: { from: [x, y, z], to: [x, y, z] }. Well above the ground the camera floats. */
  show({ from, to }) {
    this.seat = null
    ;[this.x, this.y, this.z] = from
    this.floor = this.world.city.terrain.walk(this.x, this.z, this.y - EYE)
    this.free = this.y > this.floor + EYE + CLEARANCE
    const [dx, dy, dz] = to.map((v, i) => v - from[i])
    this.yaw = Math.atan2(-dx, -dz)
    this.pitch = Math.atan2(dy, Math.hypot(dx, dz))
    this.speed = { x: 0, z: 0 }
    this.goal = null
  }

  /** Takes a seat { x, y, z } in a vehicle, and looks along `yaw`. */
  sit(seat, yaw, carrier) {
    Object.assign(this, { seat, yaw, carrier, pitch: -0.04, free: false, goal: null, heading: null, push: null, speed: { x: 0, z: 0 } })
  }

  /** Leaves the vehicle and stands at a place { x, z, yaw }. */
  stand({ x, z, yaw }) {
    Object.assign(this, { seat: null, carrier: null, x, z, yaw, pitch: 0 })
    this.floor = this.world.city.terrain.walk(x, z, this.floor)
    this.y = this.floor + EYE
  }

  /** The eyes stay at the seat and turn with the vehicle. A lean to the side is left out, because it makes people sick. */
  ride() {
    const { place, pose } = this.carrier
    const heading = Math.atan2(-place.dx, -place.dz)
    if (this.heading !== null) this.yaw += Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading))
    this.heading = heading
    const axes = axesOf(place, pose)
    ;[this.x, this.y, this.z] = within(axes, this.seat)
    this.floor = pose.y
    this.camera.position.set(this.x, this.y, this.z)
    this.camera.rotation.set(this.pitch, this.yaw, 0)
    this.camera.quaternion.premultiply(tilt.setFromAxisAngle(side.set(-place.dz, 0, place.dx), pose.pitch))
  }

  /** The turn starts and ends softly. */
  turnByKeys(dt) {
    let goal = 0
    for (const code of this.held) goal += (TURNS[code] ?? 0) * TURN
    this.spin += (goal - this.spin) * (1 - Math.exp(-dt * 12))
    if (goal === 0 && Math.abs(this.spin) < 1e-3) this.spin = 0
    this.yaw += this.spin * dt
  }

  update(dt) {
    this.atEdge = false
    this.turnByKeys(dt)
    if (this.seat) return this.ride()
    let [sx, sz] = this.push ?? [0, 0]
    for (const code of this.held) if (KEYS[code]) [sx, sz] = [sx + KEYS[code][0], sz + KEYS[code][1]]
    const size = Math.hypot(sx, sz)
    const fast = this.held.has('ShiftLeft') || this.held.has('ShiftRight') || this.runs
    const pace = this.free ? (fast ? FLY_FAST : FLY) : fast ? RUN : WALK
    const k = size > 0 ? (pace * Math.min(1, size)) / size : 0
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)]
    const ease = 1 - Math.exp(-dt * 9)
    this.speed.x += ((sx * cos - sz * sin) * k - this.speed.x) * ease
    this.speed.z += ((-sx * sin - sz * cos) * k - this.speed.z) * ease
    if (this.held.has(RISE) && !this.world.isIndoors?.()) {
      this.free = true
      this.goal = Math.max(this.floor + EYE + TAKE_OFF, this.y + FLY * dt)
    }
    if (this.held.has(SINK)) this.goal = null
    if (this.free) this.fly(dt)
    else {
      this.move(this.speed.x * dt, this.speed.z * dt)
      this.y += (this.floor + EYE - this.crouch - this.y) * (1 - Math.exp(-dt * (this.crouch ? 5 : 14)))
    }
    const v = Math.hypot(this.speed.x, this.speed.z)
    this.stride += (v * dt * Math.PI * 2) / 1.5
    const bob = this.free ? 0 : Math.min(1, v / WALK) * 0.022
    this.camera.position.set(this.x, this.y + Math.sin(this.stride * 2) * bob, this.z)
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.stride) * bob * 0.12)
  }

  /** Moves the camera where it looks. The flight becomes a walk near ground that a person can stand on. */
  fly(dt) {
    if (this.goal !== null) {
      this.y = Math.min(this.goal, CEILING, this.y + FLY * dt)
      if (this.y >= Math.min(this.goal, CEILING)) this.goal = null
    }
    // Speed is horizontal, so only its part along the view changes the height.
    const ahead = -this.speed.x * Math.sin(this.yaw) - this.speed.z * Math.cos(this.yaw)
    const slow = this.nearEdge(this.speed.x * dt, this.speed.z * dt) * Math.cos(this.pitch)
    const [x, z] = [this.x + this.speed.x * dt * slow, this.z + this.speed.z * dt * slow]
    const rise = ahead * Math.sin(this.pitch) * dt - (this.held.has(SINK) ? FLY * dt : 0)
    // In front of a house the camera first climbs above the roof.
    if (this.lowest(x, z) - 1 > this.y || this.comesTooNear(x, z)) {
      this.y += Math.hypot(this.speed.x, this.speed.z) * dt
      return
    }
    ;[this.x, this.z] = [x, z]
    this.floor = this.world.city.terrain.walk(x, z, this.y)
    this.y = Math.min(CEILING, Math.max(this.y + rise, Math.min(this.lowest(x, z), this.y + FLY * dt)))
    if (rise < 0 && this.goal === null && this.y < this.floor + EYE + CLEARANCE) this.land()
  }

  /** The lowest height of a flight at a place: above the ground, the water and the roofs. From above, a roof goes on to BESIDE_WALL. */
  lowest(x, z) {
    const { city } = this.world
    const roofs = city.buildingLookup.at(x, z, BESIDE_WALL).map((b) => ({ ring: b.ring, top: city.roofTop(b) }))
      .filter(({ ring, top }) => inside(ring, x, z) || (top <= this.y && awayFrom(ring, x, z) < BESIDE_WALL)).map(({ top }) => top)
    return Math.max(city.terrain.walk(x, z, this.y) + EYE, ...roofs) + 1
  }

  /** True for a step of a flight towards a wall beside the player. A step away from it is free, because a player beside a wall can take off. */
  comesTooNear(x, z) {
    const { city } = this.world
    return city.buildingLookup.at(x, z, BESIDE_WALL).some((b) => {
      const d = awayFrom(b.ring, x, z)
      return d < BESIDE_WALL && d < awayFrom(b.ring, this.x, this.z) - 1e-6 && city.roofTop(b) > this.y
    })
  }

  land() {
    const [x, z] = this.pushed(this.x, this.z)
    if (!this.isGround(x, z)) return
    ;[this.x, this.z] = [x, z]
    this.free = false
    this.speed = { x: 0, z: 0 }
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
    const distance = (x, z) => (inside(area, x, z) ? 1 : -1) * awayFrom(area, x, z)
    const now = distance(this.x, this.z)
    if (now > EDGE || distance(this.x + dx, this.z + dz) >= now) return 1
    this.atEdge = true
    return Math.max(0, now / EDGE)
  }

  /** True where the place is loaded and is not the river. */
  isGround(x, z) {
    const { isOpen, city: { terrain } } = this.world
    if (!isOpen(x, z) || terrain.water(x, z)) return false
    // The river bank under a bridge is not water on the map, but it is not a floor either.
    return terrain.walk(x, z, this.floor) > terrain.level + 0.02 || terrain.bed(x, z) >= terrain.level
  }

  isInArea(x, z) {
    return inside(this.world.city.area, x, z)
  }

  canStand(x, z) {
    const { terrain } = this.world.city
    if (!this.isGround(x, z) || terrain.walk(x, z, this.floor) < this.floor - DROP) return false
    // The slope over half a metre, because one frame is too short to tell a slope from a kerb.
    const d = Math.hypot(x - this.x, z - this.z) || 1
    const [px, pz] = [this.x + ((x - this.x) / d) * PROBE, this.z + ((z - this.z) / d) * PROBE]
    return terrain.walk(px, pz, this.floor) - this.floor <= CLIMB * PROBE
  }

  /**
   * The nearest free position beside buildings, posts and fences. In a room a wall can be beside a chair or another wall. A second
   * round and the walls at the end keep the eyes away from every wall, or they would see through it.
   */
  pushed(x, z) {
    if (!this.world.isIndoors?.()) return this.besideThings(...this.besideWalls(x, z))
    for (let i = 0; i < 2; i++) [x, z] = this.besideWalls(...this.besideThings(...this.besideWalls(x, z)))
    return this.besideWalls(x, z)
  }

  besideWalls(x, z) {
    for (const b of this.world.city.buildingLookup.at(x, z, RADIUS + 0.1)) {
      // Landmarks have their own colliders, because some of them can be entered.
      if (b.landmark) continue
      for (const ring of b.hollow ?? b.solid ?? [b.ring]) [x, z] = pushOut(ring, x, z, RADIUS) ?? [x, z]
    }
    return [x, z]
  }

  besideThings(x, z) {
    for (const c of this.world.collidersAround(x, z)) {
      // y0 and y1 limit an obstacle to people at that height, for a bridge railing or a pier below a deck.
      if (this.floor < (c.y0 ?? -Infinity) || this.floor >= (c.y1 ?? Infinity)) continue
      if (c.ring) {
        if (c.box && (x < c.box[0] || x > c.box[1] || z < c.box[2] || z > c.box[3])) continue
        for (const ring of c.hollow ?? [c.ring]) [x, z] = pushOut(ring, x, z, RADIUS) ?? [x, z]
        continue
      }
      const [cx, cz] = c.from ? closestOnSegment(x, z, c.from, c.to) : [c.x, c.z]
      const [dx, dz] = [x - cx, z - cz]
      const d = Math.hypot(dx, dz)
      const min = c.r + RADIUS
      // Between the front of a house and its outline the player comes out in front, and not deeper into the wall.
      const before = c.faces ? dx * c.faces[0] + dz * c.faces[1] : 0
      if (before < 0 && before > -c.deep && d + before < 1e-6) {
        ;[x, z] = [cx + c.faces[0] * min, cz + c.faces[1] * min]
        continue
      }
      if (d < min && d > 1e-6) [x, z] = [cx + (dx / d) * min, cz + (dz / d) * min]
    }
    return [x, z]
  }
}
