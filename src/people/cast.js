import { rgb } from '../geo/MeshBuilder.js'
import { COATS, KNITS } from './body.js'

const CHILD_COATS = ['#b3262c', '#2f6f8a', '#c98a24', '#6a3f7a', '#2f6a4a', '#c4587a']

/** Returns a function that picks a character and its colours for a new person. */
export function casting(characters, random) {
  const adults = characters.filter((c) => c.age !== 'child')
  let turn = 0
  return ({ adult = false } = {}) => {
    // Taking turns keeps two people with one face from standing side by side.
    const list = adult ? adults : characters
    const character = list[turn++ % list.length]
    const coat = random.pick(character.age === 'child' ? CHILD_COATS : COATS)
    // Each person keeps one variant of every act. An act without a clip falls back to standing.
    const { idle, ...rest } = character.acts
    const acts = { idle: random.pick(idle) }
    for (const act of ['walk', 'talk', 'drink', 'serve', 'skate']) acts[act] = rest[act] ? random.pick(rest[act]) : acts.idle
    return {
      character,
      acts,
      scale: random.range(0.95, 1.05),
      tint: { coat: rgb(coat), hat: rgb(random.pick(KNITS)), scarf: rgb(random.pick(KNITS)) },
    }
  }
}
