import * as THREE from 'three'
import { furAt } from '../../dog/fur.js'
import { armTo } from './arm.js'
import { Step } from './Step.js'

/** The player gets the offer inside this distance, and the dog looks at them from the second one, in metres. */
const [REACH, NOTICE] = [3, 4.5]
/** Seconds that the player pets the dog, and until the next offer. */
const [PETS, RESTS] = [7, 25]
/**
 * Places of the player, metres to the right and ahead of the fore feet of the dog. They are on its left, because the owner is on the
 * right, and from there the right arm would hide the face of the dog. They are not ahead, because there the player would stop the walk.
 */
export const PLACES = [[-0.52, -0.03], [-0.5, -0.15], [-0.6, -0.08]]
/** A player from the other side goes around the nose of the dog. */
const FRONT = [-0.25, 1]
/** How far the player bends down, in metres. */
const BENDS = 0.8
const EYE = 1.68
/** Seconds of one stroke, and the share of it in which the hand touches the dog. */
const [STROKE, TOUCH] = [1.5, 0.68]
/** The palm lies this far above the skin of the model, and rises by so much on its way back, in metres. */
const [WOOL, RISES] = [0.0045, 0.035]
/** The hand waits below the view: to the right of the eyes, up and ahead, in metres. */
const REST = [0.24, -0.62, 0.3]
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
  /** The places on the way to the dog that are still ahead. */
  #steps = []
  #shown = 0
  #rest = new THREE.Vector3()

  constructor(group, { walker } = {}) {
    Object.assign(this, { group, walker })
    this.owner = group.members.find(({ animal }) => !animal)
    this.dog = group.members.find(({ animal }) => animal)
    /** The arm of the player from armTo(), or null. */
    this.dog.hand = null
  }

  get offers() {
    const { dog, group, walker } = this
    if (this.state !== 'walks' || group.isOnStreet || !walker) return []
    // The search for a free place is only needed near the dog.
    if (Math.hypot(dog.x - walker.x, dog.z - walker.z) < REACH && !this.#place()) return []
    return [{ x: dog.x, z: dog.z, reach: REACH, text: 'pet the dog', act: () => this.#begin() }]
  }

  #begin() {
    const { group, walker, dog } = this
    const place = this.#place()
    if (!place) return
    group.isHeld = true
    this.state = 'comes'
    walker.crouch = BENDS
    const isAcross = (walker.x - dog.x) * Math.cos(dog.heading) - (walker.z - dog.z) * Math.sin(dog.heading) < 0
    this.#steps = isAcross ? [this.#beside(FRONT), place] : [place]
    this.#next()
  }

  #next() {
    const { walker, dog: { x, z, floor } } = this
    this.#step = new Step(walker, this.#steps.shift(), { x, y: floor + 0.52, z })
  }

  #beside([right, ahead]) {
    const { x, z, heading } = this.dog
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    return { x: x + ahead * sin - right * cos, z: z + ahead * cos + right * sin }
  }

  /** The first place beside the dog without an obstacle. */
  #place() {
    const { walker, dog: { floor } } = this
    return PLACES.map((place) => this.#beside(place)).find((p) => {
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
      else if (this.#step?.update(dt) && this.#steps.length) this.#next()
      else if (this.state === 'comes' && this.#step.isDone) {
        this.#step = null
        this.state = 'pets'
        this.#left = PETS
        this.#time = 0
      }
    }
    animal.isPetted = this.state === 'pets'
    this.#stroke(dt)
  }

  /** The hand comes from below the view, strokes the fur, and rises on its way back to the ear. */
  #stroke(dt) {
    const isOn = this.state === 'pets' && this.#left > BACK
    this.#shown = Math.max(0, Math.min(1, this.#shown + (isOn ? dt : -dt) / BACK))
    if (!this.#shown) return void (this.dog.hand = null)
    const { walker, dog: { animal } } = this
    this.#time += dt
    const phase = (this.#time / STROKE) % 1
    const back = Math.max(0, (phase - TOUCH) / (1 - TOUCH))
    const fur = furAt(animal, phase < TOUCH ? ease(phase / TOUCH) : 1 - ease(back))
    fur.at.addScaledVector(fur.up, WOOL + Math.sin(Math.PI * back) * RISES)
    const eye = { x: walker.x, y: walker.floor + EYE - BENDS, z: walker.z, yaw: walker.yaw }
    const [sin, cos] = [Math.sin(eye.yaw), Math.cos(eye.yaw)]
    fur.at.lerp(this.#rest.set(eye.x + cos * REST[0] - sin * REST[2], eye.y + REST[1], eye.z - sin * REST[0] - cos * REST[2]), 1 - ease(this.#shown))
    this.dog.hand = { ...armTo(fur, eye), isOnFur: this.#shown === 1 && phase < TOUCH }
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
