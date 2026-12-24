import { floorAtDoor, isInside } from '../../landmarks/stJohnsDoorway.js'
import { planRoute } from '../planRoute.js'
import { WalkingGroup } from '../WalkingGroup.js'
import { waysToChurch } from './ways.js'

/** Seconds between two parties, and between two tries to find a street where the player does not see them come. */
const [LATER, TRY] = [7, 0.5]
/** A party that has not found a street after this many seconds stays at home. Who comes back to the church later than this finds nobody on the way. */
const LATE = 60
const NEAREST = 0.8
/** The ground at the tower, from which the heights of the steps count. */
const TOWER = [-165.2, -281]

/**
 * The visitors of Jaani kirik, as a group for Scenes. A few parties come on different streets, walk up the steps and go in through the open door.
 * `party` of a member is the number of the party. Somebody leaves the scene when the wall of the room hides them.
 */
export class Visitors {
  s = 0
  offers = []
  /** The player can not walk through people who stand, but these walk and step aside. */
  isWalking = true

  constructor({ members, pace }, _, { walk, random, paths, s = 0 }) {
    const base = walk(...TOWER, 1e3)
    const onSteps = (x, z, floor) => {
      const up = floorAtDoor(x, z)
      return up === null ? walk(x, z, floor) : base + up
    }
    Object.assign(this, { pace, random, s, paths: { ...paths, walk: onSteps } })
    const parties = s > LATE ? [] : Object.values(Object.groupBy(members, ({ party }) => party))
    this.parties = parties.map((people, i) => ({ people, ways: turned(waysToChurch(i % 2 ? 1 : -1), i), from: s + i * LATER, walkers: null, isIn: false }))
  }

  /** Everybody who is on the way. */
  get members() {
    return this.parties.flatMap(({ walkers, people }) => (walkers ? people.filter((p) => !p.isIn) : []))
  }

  get bodies() {
    return this.members
  }

  get isDone() {
    return !this.parties.length
  }

  get isStuck() {
    return this.parties.some(({ walkers }) => walkers?.isStuck)
  }

  update(dt, around) {
    this.s += dt
    for (const party of this.parties) {
      if (party.walkers) this.#walk(party, dt, around)
      else if (this.s >= party.from) this.#begin(party, around)
    }
    this.parties = this.parties.filter(({ walkers, people, from }) => (walkers ? people.some((p) => !p.isIn) : this.s < from + LATE))
  }

  #begin(party, { isHidden, near = () => [] }) {
    if (this.s < (party.next ?? 0)) return
    party.next = this.s + TRY
    const way = party.ways.shift()
    party.ways.push(way)
    const route = planRoute(way, this.paths)
    if (!route) return
    for (const p of party.people) p.isIn = false
    const walkers = new WalkingGroup({ pace: this.pace, members: party.people }, route, { walk: this.paths.walk, random: this.random })
    const isFree = (p) => isHidden(p) && !near(p).some((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < NEAREST)
    if (party.people.every(isFree)) party.walkers = walkers
  }

  #walk({ walkers, people }, dt, { near = () => [], ...around }) {
    const left = leftOf(walkers)
    // Two parties that meet before the door would wait for each other. The one that is nearer to the end goes first.
    const others = (p) => near(p).filter(({ group }) => !this.parties.some((party) => party.walkers === group && group !== walkers && leftOf(group) > left))
    walkers.update(dt, { ...around, near: others })
    for (const p of people) p.isIn ||= isInside(p.x, p.z)
  }
}

const leftOf = ({ line, s }) => line.length - s

/** The same list with another first place, so that each party tries another street first. */
const turned = (list, by) => list.map((_, i) => list[(i + by) % list.length])
