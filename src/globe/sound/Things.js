import { rng } from '../../random.js'
import { Channel, another, playOne, startLoop } from '../../sound/Channel.js'
import { hear } from '../../sound/ear.js'
import { GLASS_HOUSES, LANTERNS, TREE, place } from '../../square/layout.js'
import { BOOTHS, BRAZIERS } from '../square/plan.js'
import { rowOf } from './samples.js'
import { five, hertz } from './scale.js'

const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

/** Lamps that twinkle and wood that creaks: how far each is heard in metres, the seconds between two sounds, and the loudness. */
const KINDS = {
  twinkle: { near: 3, reach: 16, every: [2.5, 8], loud: 0.045 },
  timber: { near: 1.6, reach: 9, every: [8, 22], loud: 0.055 },
}
/** Ice and glass under tension, around a player in the frozen town. */
const COLD = { every: [7, 20], loud: { ice: 0.03, pane: 0.006 }, away: [6, 18] }
const FIRE = { near: 1.3, reach: 11, loud: 0.15 }
/** The strokes of the nearest skaters. */
const SKATES = { near: 2, reach: 20, loud: 0.075, most: 2 }

/** The small sounds of things on the square. A thing that sleeps is silent. */
export class Things {
  #next = { twinkle: 2, timber: 4, cold: 3 }
  #last = {}
  #feet = new WeakMap()

  constructor({ context, sounds, world }, ground, random = rng(Date.now())) {
    Object.assign(this, { context, sounds, world, random })
    const at = (up) => ({ u, v }) => {
      const [x, z] = place(u, v)
      return { x, y: ground(x, z) + up, z }
    }
    this.places = {
      twinkle: [...LANTERNS.map(at(3.3)), ...[2, 5, 8, 12].map((up) => at(up)(TREE))],
      timber: [...BOOTHS, ...GLASS_HOUSES].map(at(2)),
    }
    this.fires = BRAZIERS.map(at(0.8))
    this.fire = new Channel(context, world)
    startLoop(context, sounds.get('crackle'), this.fire.input)
  }

  update({ t, ear, people, isStill }) {
    const awake = ({ x, z }) => !isStill?.(x, z)
    for (const [kind, { near, reach, every, loud }] of Object.entries(KINDS)) {
      if (t < this.#next[kind]) continue
      const at = this.random.pick(this.places[kind].filter((one) => between(one, ear) < reach && awake(one)))
      if (!at) continue
      this.#next[kind] = t + this.random.range(...every)
      const heard = hear(ear, { ...at, near, reach })
      if (kind === 'twinkle') this.#twinkle(heard, loud)
      else this.#one(kind, heard.gain * loud, heard.pan)
    }
    if (t >= this.#next.cold && !awake(ear)) {
      this.#next.cold = t + this.random.range(...COLD.every)
      const kind = this.random() < 0.7 ? 'ice' : 'pane'
      this.#one(kind, COLD.loud[kind] * this.random.range(0.4, 1), this.random.range(-0.8, 0.8))
    }
    this.#burn(ear, awake)
    this.#skate(ear, people)
  }

  #one(row, gain, pan, rate = this.random.range(0.9, 1.1), when = 0) {
    const names = rowOf(row)
    this.#last[row] = another(this.#last[row] ?? -1, names.length, this.random)
    if (gain > 0.0005) playOne(this.context, this.sounds.get(names[this.#last[row]]), 0, this.world, { gain, pan, rate, when })
  }

  /** Two or three very small bells, one after the other. */
  #twinkle({ gain, pan }, loud) {
    const step = 5 + Math.floor(this.random() * 5)
    const count = 2 + Math.floor(this.random() * 2)
    for (let k = 0; k < count; k++) playOne(this.context, this.sounds.get('smallBell92'), 0, this.world, { gain: gain * loud * (1 - k * 0.25), pan, rate: hertz(five(step + k * 2)) / hertz(92), when: this.context.currentTime + k * this.random.range(0.09, 0.16) })
  }

  #burn(ear, awake) {
    const [nearest] = this.fires.filter(awake).sort((a, b) => between(a, ear) - between(b, ear))
    const { gain, pan, cutoff } = nearest ? hear(ear, { ...nearest, near: FIRE.near, reach: FIRE.reach }) : { gain: 0 }
    this.fire.set({ gain: gain * FIRE.loud, pan, cutoff }, 0.2)
  }

  /** A foot pushes two times in the movement of a skater, see src/people/moves/skating.js. */
  #skate(ear, people) {
    const near = people.filter((p) => p.kind === 'skate' && between(p, ear) < SKATES.reach).sort((a, b) => between(a, ear) - between(b, ear)).slice(0, SKATES.most)
    for (const p of near) {
      const { motion, acts, character } = p
      const half = motion.clip === acts.skate ? Math.floor((motion.time / character.clips[motion.clip].duration) * 2) : null
      const last = this.#feet.get(p)
      this.#feet.set(p, half)
      if (half === null || last === undefined || last === null || half === last) continue
      const { gain, pan } = hear(ear, { ...p, near: SKATES.near, reach: SKATES.reach })
      this.#one('stroke', gain * SKATES.loud * Math.min(1, p.speed / 2.5), pan)
    }
  }
}
