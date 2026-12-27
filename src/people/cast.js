import { ACTS } from './characters.js'
import { rng } from '../random.js'
import { dress } from './look.js'
import { createMotion } from './playback.js'

/** Two people with one face must not stand nearer than this. */
export const APART = 25
const AWARE = 60
const CHILDREN = 0.16
/** The long coat of this child hangs through a sled. */
const LONG_COATS = ['c3']
/** A change of a person this close would be noticed when the player turns back. */
const UNNOTICED = 12
const CHECKED_PER_FRAME = 16

/** How far the upper body leans forward, as the slope of the back. Old people stoop more. */
const STOOP = { child: [-0.02, 0.05], adult: [-0.03, 0.09], older: [0.05, 0.17] }
const stoops = rng(31)

const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
/** Some children share a face, but differ in size and clothes. */
const FACE_ONLY = 0.4

const roleOf = ({ act, skates }) => (act === 'serve' ? 'serve' : skates === undefined ? null : 'skate')

/** Gives characters and clothes to people so that copies of one character stay apart. */
export class Cast {
  /** Everybody in the town now, with x and z. */
  people = []
  #next = 0

  /** At most `faces` adults and a third as many children are used, because each character is a draw call. Scenes choose theirs by name.
   * Somebody who `isAlone`, like Santa, is only in scenes. A character with `roles` is the first choice for a place with one of them, see roleOf(). */
  constructor(all, random, faces = Infinity) {
    Object.assign(this, { all, random })
    const common = all.filter((c) => !c.isAlone)
    const some = (list, most) => list.filter((_, i) => i % Math.max(1, Math.ceil(list.length / most)) === 0)
    const characters = [...some(common.filter((c) => c.age !== 'child'), faces), ...some(common.filter((c) => c.age === 'child'), faces / 3)]
    const child = characters.filter((c) => c.age === 'child')
    this.groups = { child, rider: child.filter((c) => !LONG_COATS.includes(c.id)), adult: characters.filter((c) => c.age !== 'child') }
  }

  /** A new person for a place { x, z }. A child who `rides` can sit on a sled. `ids` are the characters to choose from. */
  choose(place, { adult = false, child = false, rides = false, carries = true, ids = null } = {}) {
    const isChild = this.groups.child.length > 0 && (child || (!adult && this.random() < CHILDREN))
    const group = !isChild ? 'adult' : rides ? 'rider' : 'child'
    const from = ids ? this.all.filter(({ id }) => ids.includes(id)) : this.#fitting(place, group)
    const person = { group, carries, ...this.#look(place, group, carries, null, from) }
    this.people.push({ ...person, x: place.x, z: place.z })
    return person
  }

  #fitting(place, group) {
    const role = roleOf(place)
    return role && this.groups[group].filter(({ roles }) => roles?.includes(role))
  }

  #look(place, group, carries, self, from) {
    const { random } = this
    const crowding = new Map((from?.length ? from : this.groups[group]).map((c) => [c, random() * 0.05]))
    const worn = new Map()
    for (const q of this.people) {
      if (q === self) continue
      const distance = between(q, place)
      if (!worn.has(q.character)) worn.set(q.character, new Map())
      const coats = worn.get(q.character)
      coats.set(q.look.coat, Math.min(distance, coats.get(q.look.coat) ?? Infinity))
      const near = AWARE - distance
      if (near <= 0) continue
      const weight = (near / AWARE) ** 2 + (near > AWARE - APART ? 10 : 0)
      for (const [c, sum] of crowding) {
        if (c === q.character) crowding.set(c, sum + weight)
        else if (c.face && c.face === q.character.face) crowding.set(c, sum + weight * FACE_ONLY)
      }
    }
    const [character] = [...crowding].reduce((best, entry) => (entry[1] < best[1] ? entry : best))
    // Each person keeps one variant of every act. An act without a clip falls back to standing.
    const { idle, walk, ...rest } = character.acts
    const slow = character.age === 'older' ? walk?.filter((name) => name.endsWith('slow')) : null
    const acts = { idle: random.pick(idle), walk: random.pick(slow?.length ? slow : walk ?? idle) }
    for (const act of ACTS) acts[act] ??= rest[act] ? random.pick(rest[act]) : acts.idle
    return {
      character,
      acts,
      scale: (character.size ?? 1) * random.range(0.94, 1.05),
      width: random.range(0.94, 1.08),
      stoop: stoops.range(...STOOP[character.age] ?? STOOP.adult),
      look: dress(character, random, { worn: worn.get(character), carries }),
    }
  }

  /** Whether somebody with the same character is too close. */
  #crowded(p) {
    return this.people.some((q) => q !== p && q.character === p.character && between(p, q) < APART)
  }

  /** People walk, so copies meet. Those that the player does not see become somebody else. */
  update(player, sees, checks = CHECKED_PER_FRAME) {
    const { people } = this
    for (let i = 0; i < Math.min(checks, people.length); i++) {
      const p = people[this.#next++ % people.length]
      if (p.isGuest || between(p, player) < UNNOTICED || sees(p.x, p.y, p.z) || !this.#crowded(p)) continue
      const { scale } = p
      const known = p.character.acts
      Object.assign(p, this.#look(p, p.group, p.carries, p, this.#fitting(p, p.group)), { lingers: null })
      // Not every character has all recordings, so the person starts the same act again.
      if (p.motion) p.motion = createMotion(p.acts[Object.keys(known).find((act) => known[act].includes(p.motion.clip))] ?? p.acts.idle)
      if (p.pace) p.pace *= p.scale / scale
    }
  }

  /** Checks everybody at once. For moments when the player has not seen the place yet. */
  settle() {
    this.update({ x: Infinity, z: Infinity }, () => false, this.people.length * 2)
  }
}
