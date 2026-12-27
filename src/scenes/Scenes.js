import { neighbours } from '../people/strollers.js'
import { FAR } from '../people/levels.js'
import { isBehindCover } from '../render/loading.js'
import { StandingGroup, stay } from './StandingGroup.js'
import { WalkingGroup } from './WalkingGroup.js'
import { createMembers } from './members.js'
import { extend, planRoute, reversed, routeFrom } from './planRoute.js'

/** On a computer no more scenes than this take turns at a time, and at least one less. */
export const MOST = 4
/** Seconds between the end of a scene and the choice of the next one. */
const PAUSE = [20, 60]
/**
 * A player who has no scene within ALONE metres gets one that stands, between CLOSE and NEAR metres away.
 * People do not appear before the eyes of the player, so a scene that is closer would stay hidden.
 */
const [ALONE, NEAR, CLOSE] = [230, 200, 40]
/** Seconds between two tries to choose a scene, or to let one appear. */
const TRY = 0.5
/** Milliseconds of a frame for the clothes of all scenes. After a jump several scenes get them at the same time. */
const TAILOR = 3
/** A scene gets its clothes at this distance, and gives them back at the second one, in metres. */
const [PREPARE, FORGET] = [205, 230]
/** Nobody appears in sight nearer than this, where people are almost transparent. Behind the player it can be nearer. In metres. */
const [IN_SIGHT, UNSEEN] = [153, 28]
/** People who are farther away than this are not drawn, and leave. */
const LEAVE = FAR + 12
/** The player goes to a place of the menu. The pool of the other people uses the same distance. */
const JUMP = 40
/** Seconds after the player has come to a place at once, in which people can appear in sight. */
const NEW = 0.8
/** Two standing scenes are at least this far apart, in metres. */
const APART = 12
/** The scenes are for the centre, which is this far around the square. */
const CENTRE = 900

const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

/**
 * Chooses the street scenes that take place now, and moves them. Far from the player a scene is only a place on its route.
 * `groups` lists the possible scenes. A group with `ways` walks, and one with `spots` stands. `Actors` of a group is a class of its own for people who do something else. `paths` has the network, the floor and the streets, and `characters` the loaded characters by id.
 * `wardrobe.start(group, members)` makes the clothes, `hour()` is the time of the day, and `world` is for the
 * stories of standing scenes. No scene begins where `isStill(x, z)` is true, and those that are there stand still.
 */
export class Scenes {
  /** { group, route, length, s, members, clothes, isDressed, walkers } */
  active = []
  #wanted
  #pause = 0
  #last = null
  #recent = null
  #ways = new Map()
  /** How often each group has come. */
  #times = new Map()
  #isFirst = true
  #unseen = 0
  /** The time when the work at the clothes ends in this frame. */
  #tailorUntil = 0

  constructor({ groups, paths, characters, wardrobe, random, hour = () => 16.83, world = {}, most = MOST, isStill = () => false }) {
    Object.assign(this, { groups, paths, characters, wardrobe, random, hour, world, most, isStill })
    this.#wanted = this.#count()
  }

  /** Everybody who is there now, as the renderer needs them. */
  get people() {
    return this.active.flatMap(({ walkers }) => walkers?.members.filter(({ animal }) => !animal) ?? [])
  }

  /** The dogs of all scenes, see src/dog/Dog.js. */
  get animals() {
    return this.active.flatMap(({ walkers }) => walkers?.members.flatMap(({ animal }) => animal ?? []) ?? [])
  }

  /** What others have to walk around. */
  get bodies() {
    return this.active.flatMap(({ walkers }) => walkers?.bodies ?? [])
  }

  /** The player can not walk through people who stand. Groups that walk step aside instead. */
  get colliders() {
    return this.active.flatMap(({ route, walkers }) => (route.spot && walkers && !walkers.isWalking ? [...walkers.members.map(({ x, y, z }) => ({ x, z, r: 0.2, y0: y - 1, y1: y + 2 })), ...(walkers.story?.things ?? [])] : []))
  }

  /** What the player can do in the scenes, see Interactions. */
  get offers() {
    return this.active.flatMap(({ walkers }) => walkers?.offers ?? [])
  }

  /** The music of the scenes, for src/sound/Concerts.js. */
  get concerts() {
    return this.active.flatMap(({ walkers }) => walkers?.story?.concert ?? [])
  }

  /** `others` are the other people, `sees(x, y, z)` tells whether the player could see a person, and `covered(x, z)` returns the vehicle at a place.
   * `isNew` is true at the moment when the player has come to a place at once and has not seen it yet, and `isBusy` while its people and cars still come. */
  update(dt, player, { sees, others = [], road, covered, isNew = false, isBusy = false }) {
    const isAway = Math.hypot(player.x, player.z) > CENTRE
    const isJump = this.#last && between(player, this.#last) > JUMP
    if (isAway || isJump) for (const scene of this.active) this.#leave(scene)
    this.#last = { x: player.x, z: player.z }
    if (isAway) return
    this.#unseen = isNew || (isBusy && this.#unseen > 0) ? NEW : this.#unseen - dt
    this.#choose(dt, player)
    // Clothes that are not ready when the cover goes make the first pictures late. The first frames at a new place have enough other work.
    this.#tailorUntil = isBehindCover() ? Infinity : isJump || isBusy ? 0 : performance.now() + TAILOR
    const isHidden = (p) => this.#unseen > 0 || between(p, player) > IN_SIGHT || (between(p, player) > UNSEEN && !sees(p.x, p.y, p.z))
    const near = this.active.some(({ walkers }) => walkers) ? neighbours([...others, ...this.bodies]) : undefined
    for (const scene of [...this.active]) {
      if (scene.walkers?.members.some(({ x, z }) => this.isStill(x, z))) continue
      if (scene.walkers) this.#move(scene, dt, player, { near, road, covered }, isHidden)
      else this.#approach(scene, dt, player, others, isHidden)
    }
  }

  /** Moves the clothes of the people who are drawn. Call after the renderer has chosen them, and after the dogs. */
  draw(dt) {
    for (const { clothes, walkers } of this.active) clothes?.draw(dt, Boolean(walkers?.members.some(({ level, animal }) => level >= 0 || animal?.isSeen)))
  }

  /**
   * For tests and pictures: starts a scene at once, also in sight of the player. `at` is [x, z], or nothing for the nearest place on its ways.
   * The result is the scene, or null when the paths of the place are not loaded.
   */
  start(id, at = [this.#last?.x ?? 0, this.#last?.z ?? 0]) {
    const group = this.groups.find((g) => g.id === id)
    if (!group) throw new Error(`There is no scene "${id}". The scenes are ${this.groups.map((g) => g.id).join(', ')}.`)
    for (const old of this.active.filter((scene) => scene.group === group)) this.#end(old)
    if (this.#turns.length >= this.most) this.#end(this.#turns[0])
    const place = { x: at[0], z: at[1] }
    const planned = (group.spots ?? group.ways).map((way) => this.#plan(group, way)).filter(Boolean)
    const found = planned.flatMap((route) => route.points.map((p, i) => ({ route, s: i * 0.5, away: between(p, place) }))).sort((a, b) => a.away - b.away)[0]
    const anywhere = () => (group.spots ? stay({ at, heading: group.spots[0].heading }, this.random) : routeFrom(at, this.paths, this.random))
    const { route, s } = found?.away < 25 ? found : { route: anywhere(), s: 0 }
    if (!route) return null
    const scene = this.#add(group, route, s)
    this.#dress(scene)
    while (!scene.clothes.step());
    scene.isDressed = true
    scene.walkers = this.#walkers(scene)
    return scene
  }

  /** Begins a scene that does not take turns, when the player is near its place. False when that is not possible now. */
  call(id) {
    const group = this.groups.find((g) => g.id === id)
    if (!group || !this.#last || this.active.some((scene) => scene.group === group)) return false
    const [at] = group.spots
    if (between({ x: at.at[0], z: at.at[1] }, this.#last) > PREPARE) return false
    if (this.#turns.length >= this.most) {
      // A scene that nobody can see makes room.
      const unseen = this.#turns.find(({ walkers }) => !walkers)
      if (!unseen) return false
      this.#end(unseen)
    }
    this.#add(group, this.#plan(group, at), 0)
    return true
  }

  /** Ends all scenes, for a picture without them. */
  clear() {
    for (const scene of [...this.active]) this.#end(scene)
  }

  /** The scenes that come and go. */
  get #turns() {
    return this.active.filter(({ group }) => !group.isAlways)
  }

  #count() {
    return this.most - Math.floor(this.random() * 2)
  }

  #choose(dt, player) {
    const isActive = (group) => this.active.some((scene) => scene.group === group)
    for (const group of this.groups) if (group.isAlways && !isActive(group) && !this.isStill(...group.spots[0].at)) this.#add(group, stay(group.spots[0], this.random, Infinity), 0)
    if ((this.#pause -= dt) > 0) return
    const isAlone = !this.#isFirst && this.#turns.every(({ line, s }) => between(line.at(s), player) > ALONE)
    const near = isAlone ? this.#spotsAround(player) : []
    if (this.#turns.length >= this.#wanted) {
      this.#isFirst = false
      if (!near.length) {
        this.#pause = TRY
        return
      }
      // Nobody sees the scene that ends, because all of them are far away.
      this.#end(this.#turns[0])
    }
    this.#pause = this.#isFirst ? 0 : TRY
    if (near.length) {
      const { group, spot } = this.random.pick(near)
      this.#note(group, spot)
      this.#add(group, this.#plan(group, spot), 0)
      return
    }
    const isPossible = (group) => !group.isCalled && this.hour() < (group.until ?? 24) && !isActive(group)
    const possible = this.groups.filter((group) => isPossible(group) && (!group.spots || this.#freeSpots(group).length))
    // The scene that has just ended waits for its turn, when there are others.
    const others = possible.filter(({ id }) => id !== this.#recent)
    const waiting = others.length ? others : possible
    const times = (group) => this.#times.get(group) ?? 0
    // The scenes that came least often are first, so a long walk shows all of them.
    const least = Math.min(...waiting.map(times))
    const group = this.random.pick(waiting.filter((one) => times(one) === least))
    if (!group) return
    const used = this.#ways.get(group)
    const all = group.spots ? this.#freeSpots(group) : group.ways
    const way = this.random.pick(all.length > 1 ? all.filter((one) => one !== used) : all)
    const route = this.#plan(group, !group.spots && !group.isOneWay && this.random() < 0.5 ? reversed(way) : way)
    // A part of the paths is not there yet, or a part of the way is still.
    if (!route || route.points.some(({ x, z }) => this.isStill(x, z))) return
    this.#note(group, way)
    // At the start of a visit the groups are on their way already.
    this.#add(group, route, this.#isFirst ? this.random.range(0, 0.7) * route.length : 0)
  }

  #note(group, way) {
    this.#ways.set(group, way)
    this.#times.set(group, (this.#times.get(group) ?? 0) + 1)
  }

  /** The free spots around the player, where a scene can begin now. */
  #spotsAround(player) {
    const groups = this.groups.filter((group) => group.spots && !group.isAlways && !group.isCalled && this.hour() < (group.until ?? 24) && !this.active.some((scene) => scene.group === group))
    return groups.flatMap((group) => this.#freeSpots(group).filter(({ at: [x, z] }) => between({ x, z }, player) < NEAR && between({ x, z }, player) > CLOSE).map((spot) => ({ group, spot })))
  }

  #freeSpots({ spots }) {
    const taken = this.active.flatMap(({ route }) => route.spot ?? [])
    return spots.filter(({ at: [x, z] }) => !this.isStill(x, z) && taken.every((spot) => between(spot, { x, z }) >= APART) && !this.world.snowmen?.isUsed({ x, z }))
  }

  #plan(group, way) {
    return group.spots ? stay(way, this.random) : planRoute(way, this.paths)
  }

  #add(group, route, s) {
    const scene = { group, route, line: route.forGroup(0), s, members: null, clothes: null, isDressed: false, walkers: null, nextTry: 0 }
    this.active.push(scene)
    return scene
  }

  /** A scene that the player can not see yet walks on as a number. */
  #approach(scene, dt, player, others, isHidden) {
    scene.s += (scene.group.pace ?? 1) * dt
    if (scene.s >= scene.line.length) {
      this.#end(scene)
      return
    }
    const away = between(scene.line.at(scene.s), player)
    if (away > FORGET) this.#undress(scene)
    if (away > PREPARE) return
    if (!scene.clothes) this.#dress(scene)
    while (!scene.isDressed && performance.now() < this.#tailorUntil) scene.isDressed = scene.clothes.step()
    if (!scene.isDressed || away > FAR || (scene.nextTry -= dt) > 0) return
    scene.nextTry = TRY
    const walkers = this.#walkers(scene)
    const isFree = walkers.members.every((p) => isHidden(p) && !others.some((q) => between(p, q) < 0.8))
    if (isFree) scene.walkers = walkers
  }

  #move(scene, dt, player, around, isHidden) {
    const { walkers, route } = scene
    walkers.update(dt, { player, isHidden, ...around })
    scene.s = walkers.s
    if ((walkers.isDone || walkers.isStuck) && walkers.members.every(isHidden)) this.#end(scene)
    else if (walkers.isDone) {
      if (!route.spot && extend(route, this.paths, this.random)) walkers.goOn()
      scene.line = route.forGroup(0)
    } else if (walkers.members.length && walkers.members.every((p) => between(p, player) > LEAVE)) this.#leave(scene)
  }

  #walkers({ group, members, route, s }) {
    const Group = group.Actors ?? (route.spot ? StandingGroup : WalkingGroup)
    return new Group({ ...group, members }, route, { walk: this.paths.walk, paths: this.paths, random: this.random, s, world: this.world })
  }

  #dress(scene) {
    scene.members = createMembers(scene.group, this.characters, this.random)
    scene.clothes = this.wardrobe.start(scene.group, scene.members)
  }

  #leave(scene) {
    scene.walkers?.story?.end?.()
    scene.walkers = null
  }

  #undress(scene) {
    scene.clothes?.remove()
    Object.assign(scene, { clothes: null, members: null, isDressed: false })
  }

  #end(scene) {
    this.#leave(scene)
    scene.group.Actors?.end?.(scene.route, this.world)
    this.#undress(scene)
    this.active = this.active.filter((other) => other !== scene)
    this.#recent = scene.group.id
    this.#wanted = this.#count()
    this.#pause = this.random.range(...PAUSE)
  }
}
