import { rng } from '../random.js'
import { nextBout } from './dining.js'
import { play } from './playback.js'

// Nobody stands or sits in one pose for long. People change between the recordings of the same act, and sometimes touch their face or look around.
/** Seconds until somebody changes. */
const KEEPS = [5, 14]
/** The share of the changes that is a small movement of its own. People do these only while they stand and wait. */
const FIDGETS = 0.22
/** People who talk also listen. */
const LISTENS = 0.45
/** In seconds. */
const SHORT = 4
const random = rng(4711)

/** The other clips for an act of a person. Somebody with an act of their own, for example with a rope in the hand, keeps it. */
function others({ acts, character }, act) {
  const known = character.acts ?? {}
  if (!known[act]?.includes(acts[act])) return []
  if (act === 'idle' && known.fidget && random() < FIDGETS) return known.fidget
  if (act === 'talk' && known.listen && random() < LISTENS) return known.listen
  return known[act]
}

/** The seats of the recordings have different heights, and nobody goes up and down on a chair. Everybody who sits has the place for `acts.sit`. */
function lowered({ motion: { clip, from, fade }, acts, scale, character: { clips } }) {
  const heightOf = (name) => clips[name].seat_height ?? clips[acts.sit].seat_height ?? 0
  return (heightOf(acts.sit) - heightOf(from) * (1 - fade) - heightOf(clip) * fade) * scale
}

/** Plays an act for somebody who stays at one place, and changes the clip from time to time. Call it instead of play(). */
export function linger(person, act, dt) {
  const { motion, acts, character: { clips, acts: known } } = person
  const state = (person.lingers ??= {})
  if (person.meal) person.meal.rests -= dt
  if (state.act !== act && person.lift) person.lift = 0
  if (state.act !== act || state.of !== acts[act]) {
    // `of` differs when somebody gets another character.
    Object.assign(state, { act, of: acts[act], clip: acts[act], left: random.range(0, KEEPS[1]) })
  } else if ((state.left -= dt) < 0) {
    const bout = act === 'dine' && nextBout(person)
    const free = others(person, act).filter((clip) => clip !== state.clip)
    if (bout) state.clip = bout
    else if (free.length) state.clip = random.pick(free)
    // A short recording plays once, because its repeats are easy to see.
    state.isFidget = Boolean(bout) || Boolean(known?.fidget?.includes(state.clip)) || clips[state.clip].duration < SHORT
    state.left = state.isFidget ? clips[state.clip].duration - 1 : random.range(...KEEPS)
  }
  if (act === 'sit' || act === 'dine') person.lift = lowered(person)
  if (motion.clip === state.clip) return
  const isStill = !clips[motion.clip]?.speed
  play(motion, state.clip, { time: state.isFidget ? 0 : random() * clips[state.clip].duration, isCalm: isStill })
}
