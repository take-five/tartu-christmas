import * as THREE from 'three'
import { Step } from './Step.js'

/** The player gets the offer inside this distance, and the dog looks at them from the second one, in metres. */
const [REACH, NOTICE] = [3, 4.5]
/** Seconds that the player pets the dog, and until the next offer. */
const [PETS, RESTS] = [7, 25]
/** Places of the player around the dog, metres to the right and ahead of its fore feet. The owner is on the right. */
const PLACES = [[-0.7, 0.42], [-0.25, 0.95], [0.3, 0.95]]
/** How far the player bends down, in metres. */
const BENDS = 0.62
const EYE = 1.68
/** Seconds of one stroke, and the share of it in which the hand touches the dog. */
const [STROKE, TOUCH] = [1.5, 0.68]
/** The stroke goes from the forehead to the neck: the bone, and a point of the model on the fur. */
const STROKES = [['head', [0, 0.66, -0.105]], ['neck2', [0, 0.622, -0.022]]]
/** The hand of the player goes away in this many seconds after the end. */
const BACK = 0.4
/** The player leaves with more than this speed, in m/s. */
const LEAVES = 0.4

const ease = (t) => t * t * (3 - 2 * t)

/** Somebody who walks a dog stops, and the player pets the dog. `group` has two members: the owner and the dog. */
export class PettingStory {
  /** 'walks', 'comes', 'pets' or 'rests'. */
  state = 'walks'
  #left = 0
  #time = 0
  #step = null
  #shown = 0
  #a = new THREE.Vector3()
  #b = new THREE.Vector3()

  constructor(group, { walker } = {}) {
    Object.assign(this, { group, walker })
    this.owner = group.members.find(({ animal }) => !animal)
    this.dog = group.members.find(({ animal }) => animal)
    /** For the mitten: { at, from, bow }, or null. */
    this.dog.hand = null
  }

  get offers() {
    const { dog, group, walker } = this
    if (this.state !== 'walks' || group.isOnStreet || !walker) return []
    return [{ x: dog.x, z: dog.z, reach: REACH, text: 'pet the dog', act: () => this.#begin() }]
  }

  #begin() {
    const { group, walker, dog } = this
    const place = this.#place()
    if (!place) return
    group.isHeld = true
    this.state = 'comes'
    walker.crouch = BENDS
    this.#step = new Step(walker, place, { x: dog.x, y: dog.floor + 0.52, z: dog.z })
  }

  /** The first place around the dog without an obstacle. */
  #place() {
    const { walker, dog: { x, z, heading, floor } } = this
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    return PLACES.map(([right, ahead]) => ({ x: x + ahead * sin - right * cos, z: z + ahead * cos + right * sin })).find((p) => {
      const [fx, fz] = walker.pushed(p.x, p.z)
      return Math.hypot(fx - p.x, fz - p.z) < 0.05 && Math.abs(walker.world.city.terrain.walk(p.x, p.z, floor + 0.3) - floor) < 0.35
    })
  }

  update(dt) {
    const { walker, owner, dog: { animal, x, z } } = this
    if (!walker) return
    const away = Math.hypot(walker.x - x, walker.z - z)
    const isNear = away < NOTICE && !walker.free && !walker.seat
    animal.watched = isNear ? { x: walker.x, y: walker.y, z: walker.z } : null
    if (this.state === 'rests' && (this.#left -= dt) < 0) this.state = 'walks'
    if (this.state === 'comes' || this.state === 'pets') {
      owner.facing = Math.atan2(walker.x - owner.x, walker.z - owner.z)
      const hasLeft = walker.free || walker.seat || away > NOTICE || (this.state === 'pets' && Math.hypot(walker.speed.x, walker.speed.z) > LEAVES)
      if (hasLeft) this.#finish()
      else if (this.state === 'pets' && (this.#left -= dt) < 0) this.#finish()
      else if (this.#step?.update(dt)) {
        this.#step = null
        this.state = 'pets'
        this.#left = PETS
        this.#time = 0
      }
    }
    animal.isPetted = this.state === 'pets'
    this.#stroke(dt)
  }

  /** The hand comes from below the view, strokes the fur, and rises on its way back to the forehead. */
  #stroke(dt) {
    const isOn = this.state === 'pets' && this.#left > BACK
    this.#shown = Math.max(0, Math.min(1, this.#shown + (isOn ? dt : -dt) / BACK))
    if (!this.#shown) return void (this.dog.hand = null)
    const { walker, dog: { animal } } = this
    this.#time += dt
    const phase = (this.#time / STROKE) % 1
    const back = Math.max(0, (phase - TOUCH) / (1 - TOUCH))
    const share = phase < TOUCH ? ease(phase / TOUCH) : 1 - ease(back)
    const [from, to] = STROKES.map(([bone, p], i) => animal.point(bone, p, i ? this.#b : this.#a))
    const at = from.lerp(to, share).clone()
    at.y += Math.sin(Math.PI * back) * 0.05
    const [sin, cos] = [Math.sin(walker.yaw), Math.cos(walker.yaw)]
    // The elbow is out of the picture, to the right and below the eyes.
    const elbow = new THREE.Vector3(walker.x + cos * 0.4 - sin * 0.12, walker.floor + EYE - BENDS - 0.42, walker.z - sin * 0.4 - cos * 0.12)
    at.lerp(elbow, 0.8 * (1 - ease(this.#shown)))
    this.dog.hand = { at, from: elbow, bow: 0.25 }
  }

  #finish() {
    this.#step = null
    this.state = 'rests'
    this.#left = RESTS
    this.group.isHeld = false
    this.walker.crouch = 0
  }

  /** The scene is over, or the player has gone somewhere else. */
  end() {
    if (this.state === 'comes' || this.state === 'pets') this.#finish()
    this.dog.hand = null
    this.dog.animal.isPetted = false
  }
}
