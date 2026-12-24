import * as THREE from 'three'
import { FULL, HAND, PRESSED, RELEASE } from '../../people/moves/snowballs.js'
import { Flight } from './Flight.js'

/** The children notice a player at this distance, and forget a player who is farther away than the second one, in metres. */
const [NOTICE, FORGETS] = [13, 24]
/** They throw at a player between these distances, in metres. */
const [NEAREST, FARTHEST] = [2.5, 12]
/** Seconds between the coming of the player and the first ball, between two balls at the player, and until the answer to a ball of the player. */
const [FIRST, AGAIN, ANSWER] = [3, [18, 30], [4, 6]]
/** Seconds that a child waves to the player, and that a child waits after a throw. */
const [WAVES, RESTS] = [2.4, [1.2, 4]]
/** This many children scoop or throw at a time. */
const BUSY = 2
/** The share of the balls that go beside the other child. */
const MISSES = 0.4
/** Seconds between two balls of the player, and the farthest child whom the player can throw at, in metres. */
const [RELOADS, REACH] = [1.4, 11]
/** The height of the models of children in the pose for which HAND was measured, in metres. */
const TALL = 1.45

const headingTo = (p, q) => Math.atan2(q.x - p.x, q.z - p.z)
const between = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)

/**
 * Children in two teams throw snowballs at each other, sometimes one at the player, and the player can throw some too. The first half of the
 * members is one team. `snow` shows and plays what the balls do: mark(side) for a ball that meets the player, and sound({ x, y, z }).
 * A child with `ball` has a Flight in the air, `got` is a ball of the player on its way to that child, and `holds` is snow in the hands.
 */
export class SnowballStory {
  #untilPlayer = FIRST
  #reload = 0
  #isKnown = false
  /** Balls of children that met the player, for the tests. */
  met = 0

  constructor(group, { walker, snow } = {}) {
    Object.assign(this, { group, walker, snow, children: group.members })
    for (const child of this.children) Object.assign(child, { act: 'rests', left: group.random.range(0.3, 3), target: null, holds: false, ball: null, got: null })
  }

  /** One offer for each child, so that the player throws at the one in the middle of the view. */
  get offers() {
    if (!this.walker || this.#reload > 0) return []
    return this.children.filter(({ got }) => !got).map((child) => ({ x: child.x, z: child.z, reach: REACH, text: 'throw a snowball', act: () => this.#throwAt(child) }))
  }

  update(dt) {
    const { walker, children } = this
    this.#reload -= dt
    if (walker) this.#notice(dt)
    for (const child of children) {
      child.left -= dt
      this.#act(child)
      if (child.ball?.update(dt)) this.snow?.sound(child.ball.at)
      if (child.got?.update(dt)) this.snow?.sound(child.got.at)
      for (const name of ['ball', 'got']) if (child[name]?.state === 'gone') child[name] = null
    }
  }

  /** The scene is over, or the player has gone somewhere else. */
  end() {
    for (const child of this.children) Object.assign(child, { ball: null, got: null, holds: false })
  }

  get #isNear() {
    const { walker, group: { spot } } = this
    return Boolean(walker) && !walker.free && !walker.seat && between(walker, spot) < NOTICE
  }

  #notice(dt) {
    if (between(this.walker, this.group.spot) > FORGETS) this.#isKnown = false
    if (!this.#isNear) return
    this.#untilPlayer -= dt
    if (this.#isKnown) return
    this.#isKnown = true
    this.#untilPlayer = Math.max(this.#untilPlayer, FIRST)
    const child = this.children.find(({ act }) => act === 'rests')
    if (child) Object.assign(child, { act: 'waves', left: WAVES, facing: headingTo(child, this.walker) })
  }

  #act(child) {
    const { motion, character: { clips } } = child
    const share = (clip) => (motion.clip === clip ? motion.time / clips[clip].duration : 0)
    child.pose = { scoops: 'scoop', throws: 'throw', ducks: 'duck', waves: 'pose-wave' }[child.act] ?? child.acts.idle
    if (child.target) child.facing = headingTo(child, child.target)
    if (child.act === 'scoops') {
      child.holds = share('scoop') > FULL
      if (child.left < 0) Object.assign(child, { act: 'throws', left: clips.throw.duration + 0.3 })
    } else if (child.act === 'throws') {
      if (child.holds && share('throw') > RELEASE) this.#release(child)
      if (!child.holds && share('throw') > 0.85) this.#rest(child)
    } else if (this.#isInDanger(child)) Object.assign(child, { act: 'ducks', left: clips.duck.duration - 0.3 })
    else if (child.left < 0) {
      if (child.act !== 'rests') this.#rest(child)
      else if (this.children.filter(({ act }) => act === 'scoops' || act === 'throws').length < BUSY) this.#begin(child)
    }
  }

  #rest(child) {
    Object.assign(child, { act: 'rests', left: this.group.random.range(...RESTS), target: null })
  }

  /** A ball will arrive in a moment. */
  #isInDanger(child) {
    if (child.act !== 'rests') return false
    const balls = [child.got, ...this.children.map(({ ball, target }) => (target === child ? ball : null))]
    return balls.some((ball) => ball?.state === 'flies' && ball.seconds - ball.age < 0.35)
  }

  #begin(child) {
    const { random } = this.group
    const half = this.children.length / 2
    const isFirst = this.children.indexOf(child) < half
    const others = this.children.filter((_, i) => i < half !== isFirst)
    const isForPlayer = this.#untilPlayer < 0 && this.#canReach(child)
    if (isForPlayer) this.#untilPlayer = random.range(...AGAIN)
    Object.assign(child, { act: 'scoops', left: child.character.clips.scoop.duration * PRESSED, target: isForPlayer ? this.walker : random.pick(others) })
  }

  #canReach(child) {
    const away = this.walker ? between(child, this.walker) : 0
    return this.#isNear && away > NEAREST && away < FARTHEST
  }

  #release(child) {
    const { group, walker } = this
    const { random } = group
    const [right, up, ahead] = HAND.map((v) => (v * child.scale * child.character.height) / TALL)
    const [sin, cos] = [Math.sin(child.heading), Math.cos(child.heading)]
    const from = new THREE.Vector3(child.x + ahead * sin - right * cos, child.y + up, child.z + ahead * cos + right * sin)
    child.holds = false
    // The player has gone away with the ball already in the hand.
    if (child.target === walker && !this.#canReach(child)) return
    const aside = child.target === walker ? random.range(-0.2, 0.2) : random() < MISSES ? random.range(0.45, 0.8) * (random() < 0.5 ? -1 : 1) : 0
    const { target } = child
    const height = target === walker ? walker.y - 0.12 : target.y + 0.62 * target.scale * target.character.height
    const to = new THREE.Vector3(target.x - cos * aside, height, target.z + sin * aside)
    child.ball = new Flight(from, to, { floor: (x, z) => group.walk(x, z, child.y + 0.5), hits: (p) => (target === walker ? this.#meetsPlayer(p, child) : meets(p, target)) })
  }

  #meetsPlayer(p, child) {
    const { walker } = this
    if (walker.free || walker.seat || Math.hypot(p.x - walker.x, p.y - walker.y + 0.15, p.z - walker.z) > 0.5) return false
    this.met++
    child.ball.size = 0.3
    const from = headingTo(child, walker) - walker.yaw
    // Above zero the ball comes from the left.
    this.snow?.mark(Math.sin(from) >= 0 ? 'left' : 'right')
    return true
  }

  #throwAt(child) {
    const { walker, group } = this
    this.#reload = RELOADS
    const [sin, cos] = [Math.sin(walker.yaw), Math.cos(walker.yaw)]
    const from = new THREE.Vector3(walker.x + cos * 0.28 - sin * 0.45, walker.y - 0.2, walker.z - sin * 0.28 - cos * 0.45)
    const to = new THREE.Vector3(child.x, child.y + 0.62 * child.scale * child.character.height, child.z)
    child.got = new Flight(from, to, { floor: (x, z) => group.walk(x, z, child.y + 0.5), hits: (p) => meets(p, child) })
    this.#untilPlayer = Math.min(this.#untilPlayer, group.random.range(...ANSWER))
  }
}

const meets = (p, { x, y, z, scale, character }) => Math.hypot(p.x - x, p.z - z) < 0.24 && p.y < y + scale * character.height
