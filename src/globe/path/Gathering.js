import { GREAT_BELL } from '../wake/districts.js'
import { act, createFigure, face } from './figures.js'

/** How many come, the radius of their ring around the frame of the bell, and how fast they walk to it and dance, in metres and seconds. */
const [COUNT, RADIUS, WALKS, DANCES] = [12, 3.85, 1.25, 1.05]
/** The ring goes round one way, stands and claps, and goes round the other way. In seconds. */
const [ROUND, REST] = [16, 3.5]
const SIGHT = 110

/** Where the figures wait in the frozen nave: beside the frame, and off the way of the player to the rope. `k` counts them. */
export function waitingAt(k) {
  const side = k % 2 ? 1 : -1
  const row = Math.floor(k / 2)
  return [GREAT_BELL[0] + side * (5.4 + (row % 3) * 1.7), GREAT_BELL[1] + (row < 3 ? -1.9 : 1.3) + 0.35 * Math.sin(k * 5)]
}

/** A place of the ring at an angle. */
export const onRing = (a) => [GREAT_BELL[0] + Math.sin(a) * RADIUS, GREAT_BELL[1] + Math.cos(a) * RADIUS]

/** The figures that came for the bell. They are frozen first, then they wait for the finale, and then they dance in a ring around the bell. */
export class Gathering {
  people = []
  bodies = []
  #clock = 0

  constructor({ city, people }, wake) {
    Object.assign(this, { walk: city.terrain.walk, everybody: people, wake })
  }

  update(dt, player) {
    const cast = this.everybody()?.cast
    const [x, z] = GREAT_BELL
    if (!cast || Math.hypot(player.x - x, player.z - z) > SIGHT) return void (this.people = [])
    const isAwake = this.wake.isAwake(x, z)
    const isFinale = isAwake && this.wake.hasFinale
    this.crowd ??= Array.from({ length: COUNT }, (_, k) => {
      const [px, pz] = isFinale ? this.#slot(k, COUNT) : waitingAt(k)
      return createFigure(cast, { x: px, z: pz, y: this.walk(px, pz, 50) }, { child: k % 4 === 3, slot: k, isThere: isFinale, heading: Math.atan2(x - px, z - pz) })
    })
    this.people = this.crowd
    if (!isFinale) {
      this.#wait()
      if (isAwake) this.crowd.forEach((p, k) => act(p, k % 3 ? 'idle' : 'talk', dt))
      return
    }
    if (!this.places) this.#choosePlaces()
    this.crowd.every(({ isThere }) => isThere) ? this.#dance(dt) : this.#gather(dt)
  }

  /** The town was frozen again, so they go back. */
  #wait() {
    if (!this.places) return
    this.places = null
    this.#clock = 0
    this.crowd.forEach((p, k) => {
      const [x, z] = waitingAt(k)
      Object.assign(p, { x, z, y: this.walk(x, z, 50), isThere: false, heading: Math.atan2(GREAT_BELL[0] - x, GREAT_BELL[1] - z) })
    })
  }

  #slot = (k, turn = 0) => onRing((k / COUNT) * Math.PI * 2 + turn)

  /** Each one takes the free place in the ring that is nearest, so that nobody crosses the frame. */
  #choosePlaces() {
    this.places = new Set()
    for (const p of this.crowd) {
      if (p.isThere) { this.places.add(p.slot); continue }
      const away = (k) => { const [x, z] = this.#slot(k); return Math.hypot(x - p.x, z - p.z) }
      p.slot = Array.from({ length: COUNT }, (_, k) => k).filter((k) => !this.places.has(k)).reduce((best, k) => (away(k) < away(best) ? k : best))
      this.places.add(p.slot)
    }
  }

  #gather(dt) {
    for (const p of this.crowd) {
      const [x, z] = this.#slot(p.slot)
      const [dx, dz] = [x - p.x, z - p.z]
      const far = Math.hypot(dx, dz)
      if (far < 0.05 || p.isThere) {
        p.isThere = true
        this.#look(p, dt)
        act(p, 'idle', dt)
        continue
      }
      const step = Math.min(far, WALKS * dt)
      Object.assign(p, { x: p.x + (dx / far) * step, z: p.z + (dz / far) * step, speed: WALKS })
      p.y = this.walk(p.x, p.z, p.y + 0.5)
      face(p, Math.atan2(dx, dz), dt)
      act(p, 'walk', dt, step)
    }
  }

  #look(p, dt) {
    face(p, Math.atan2(GREAT_BELL[0] - p.x, GREAT_BELL[1] - p.z), dt)
  }

  #dance(dt) {
    this.#clock += dt
    const round = Math.floor(this.#clock / (ROUND + REST))
    const time = this.#clock % (ROUND + REST)
    const way = round % 2 ? -1 : 1
    const isResting = time > ROUND
    const pace = isResting ? 0 : DANCES * Math.min(1, time / 1.2, (ROUND - time) / 1.2)
    this.turn = (this.turn ?? 0) + (way * pace * dt) / RADIUS
    for (const p of this.crowd) {
      const [x, z] = this.#slot(p.slot, this.turn)
      Object.assign(p, { x, z, y: this.walk(x, z, p.y + 0.5), speed: pace })
      if (isResting) {
        this.#look(p, dt)
        act(p, 'talk', dt)
        continue
      }
      // Half to the bell and half along the ring.
      const a = Math.atan2(x - GREAT_BELL[0], z - GREAT_BELL[1])
      face(p, a + way * (Math.PI / 2 + 0.25), dt)
      act(p, 'walk', dt, pace * dt)
    }
  }
}
