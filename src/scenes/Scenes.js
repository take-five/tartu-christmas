import { neighbours } from '../people/strollers.js'
import { FAR } from '../people/levels.js'
import { WalkingGroup } from './WalkingGroup.js'
import { createMembers } from './members.js'
import { extend, planRoute, reversed, routeFrom } from './planRoute.js'

/** No more scenes than this at a time, and at least one less. */
export const MOST = 4
/** Seconds between the end of a scene and the choice of the next one. */
const PAUSE = [20, 60]
/** Seconds between two tries to choose a scene, or to let one appear. */
const TRY = 0.5
/** A scene gets its clothes at this distance, and gives them back at the second one, in metres. */
const [PREPARE, FORGET] = [205, 230]
/** Nobody appears in sight nearer than this, where people are almost transparent. Behind the player it can be nearer. In metres. */
const [IN_SIGHT, UNSEEN] = [153, 28]
/** People who are farther away than this are not drawn, and leave. */
const LEAVE = FAR + 12
/** The player goes to a place of the menu. The pool of the other people uses the same distance. */
const JUMP = 40
/** The scenes are for the centre, which is this far around the square. */
const CENTRE = 900

const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

/**
 * Chooses the street scenes that take place now, and moves them. Far from the player a scene is only a place on its route.
 * `groups` lists the possible scenes, `paths` has the network, the floor and the streets, and `characters` the loaded characters by id.
 * `wardrobe.start(group, members)` makes the clothes, and `hour()` is the time of the day.
 */
export class Scenes {
  /** { group, route, length, s, members, clothes, walkers } */
  active = []
  #wanted
  #pause = 0
  #last = null
  #recent = null
  #ways = new Map()
  #isFirst = true

  constructor({ groups, paths, characters, wardrobe, random, hour = () => 16.83 }) {
    Object.assign(this, { groups, paths, characters, wardrobe, random, hour })
    this.#wanted = this.#count()
  }

  /** Everybody who is there now, as the renderer needs them. */
  get people() {
    return this.active.flatMap(({ walkers }) => walkers?.members ?? [])
  }

  /** What others have to walk around. */
  get bodies() {
    return this.active.flatMap(({ walkers }) => walkers?.bodies ?? [])
  }

  /** `others` are the other people, `sees(x, y, z)` tells whether the player could see a person, and `covered(x, z)` returns the vehicle at a place. */
  update(dt, player, { sees, others = [], road, covered }) {
    const isAway = Math.hypot(player.x, player.z) > CENTRE
    if (isAway || (this.#last && between(player, this.#last) > JUMP)) for (const scene of this.active) this.#leave(scene)
    this.#last = { x: player.x, z: player.z }
    if (isAway) return
    this.#choose(dt)
    const isHidden = (p) => between(p, player) > IN_SIGHT || (between(p, player) > UNSEEN && !sees(p.x, p.y, p.z))
    const near = this.active.some(({ walkers }) => walkers) ? neighbours([...others, ...this.bodies]) : undefined
    for (const scene of [...this.active]) {
      if (scene.walkers) this.#move(scene, dt, player, { near, road, covered }, isHidden)
      else this.#approach(scene, dt, player, others, isHidden)
    }
  }

  /** Moves the clothes of the people who are drawn. Call after the renderer has chosen them. */
  draw(dt) {
    for (const { clothes, walkers } of this.active) clothes?.draw(dt, Boolean(walkers?.members.some(({ level }) => level >= 0)))
  }

  /**
   * For tests and pictures: starts a scene at once, also in sight of the player. `at` is [x, z], or nothing for the nearest place on its ways.
   * The result is the scene, or null when the paths of the place are not loaded.
   */
  start(id, at = [this.#last?.x ?? 0, this.#last?.z ?? 0]) {
    const group = this.groups.find((g) => g.id === id)
    if (!group) throw new Error(`There is no scene "${id}". The scenes are ${this.groups.map((g) => g.id).join(', ')}.`)
    for (const old of this.active.filter((scene) => scene.group === group)) this.#end(old)
    if (this.active.length >= MOST) this.#end(this.active[0])
    const place = { x: at[0], z: at[1] }
    const planned = group.ways.map((way) => planRoute(way, this.paths)).filter(Boolean)
    const found = planned.flatMap((route) => route.points.map((p, i) => ({ route, s: i * 0.5, away: between(p, place) }))).sort((a, b) => a.away - b.away)[0]
    const { route, s } = found?.away < 25 ? found : { route: routeFrom(at, this.paths, this.random), s: 0 }
    if (!route) return null
    const scene = this.#add(group, route, s)
    this.#dress(scene)
    while (!scene.clothes.step());
    scene.walkers = this.#walkers(scene)
    return scene
  }

  /** Ends all scenes, for a picture without them. */
  clear() {
    for (const scene of [...this.active]) this.#end(scene)
  }

  #count() {
    return MOST - Math.floor(this.random() * 2)
  }

  #choose(dt) {
    if ((this.#pause -= dt) > 0) return
    if (this.active.length >= this.#wanted) {
      this.#isFirst = false
      return
    }
    this.#pause = TRY
    const isPossible = ({ id, until = 24 }) => this.hour() < until && !this.active.some(({ group }) => group.id === id)
    const possible = this.groups.filter(isPossible)
    // The scene that has just ended waits for its turn, when there are others.
    const others = possible.filter(({ id }) => id !== this.#recent)
    const group = this.random.pick(others.length ? others : possible)
    if (!group) return
    const used = this.#ways.get(group)
    const ways = group.ways.length > 1 ? group.ways.filter((way) => way !== used) : group.ways
    const way = this.random.pick(ways)
    const route = planRoute(!group.isOneWay && this.random() < 0.5 ? reversed(way) : way, this.paths)
    // A part of the paths is not there yet.
    if (!route) return
    this.#ways.set(group, way)
    // At the start of a visit the groups are on their way already.
    this.#add(group, route, this.#isFirst ? this.random.range(0, 0.7) * route.length : 0)
  }

  #add(group, route, s) {
    const scene = { group, route, line: route.forGroup(0), s, members: null, clothes: null, walkers: null, nextTry: 0 }
    this.active.push(scene)
    return scene
  }

  /** A scene that the player can not see yet walks on as a number. */
  #approach(scene, dt, player, others, isHidden) {
    scene.s += scene.group.pace * dt
    if (scene.s >= scene.line.length) {
      this.#end(scene)
      return
    }
    const away = between(scene.line.at(scene.s), player)
    if (away > FORGET) this.#undress(scene)
    if (away > PREPARE) return
    if (!scene.clothes) this.#dress(scene)
    if (!scene.clothes.step() || away > FAR || (scene.nextTry -= dt) > 0) return
    scene.nextTry = TRY
    const walkers = this.#walkers(scene)
    const isFree = walkers.members.every((p) => isHidden(p) && !others.some((q) => between(p, q) < 0.8))
    if (isFree) scene.walkers = walkers
  }

  #move(scene, dt, player, around, isHidden) {
    const { walkers, route } = scene
    walkers.update(dt, { player, ...around })
    scene.s = walkers.s
    if (walkers.isDone) {
      if (walkers.members.every(isHidden)) this.#end(scene)
      else if (extend(route, this.paths, this.random)) walkers.goOn()
      scene.line = route.forGroup(0)
    } else if (walkers.members.every((p) => between(p, player) > LEAVE)) this.#leave(scene)
  }

  #walkers({ group, members, route, s }) {
    return new WalkingGroup({ ...group, members }, route, { walk: this.paths.walk, random: this.random, s })
  }

  #dress(scene) {
    scene.members = createMembers(scene.group, this.characters, this.random)
    scene.clothes = this.wardrobe.start(scene.group, scene.members)
  }

  #leave(scene) {
    scene.walkers = null
  }

  #undress(scene) {
    scene.clothes?.remove()
    Object.assign(scene, { clothes: null, members: null })
  }

  #end(scene) {
    this.#leave(scene)
    this.#undress(scene)
    this.active = this.active.filter((other) => other !== scene)
    this.#recent = scene.group.id
    this.#wanted = this.#count()
    this.#pause = this.random.range(...PAUSE)
  }
}
