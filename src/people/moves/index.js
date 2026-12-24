import { DRIVING } from './driving.js'
import { FISHING } from './fishing.js'
import { SHOVELLING } from './shovelling.js'
import { SKATING } from './skating.js'
import { SLEDDING } from './sledding.js'
import { SNOWBALLS } from './snowballs.js'

/**
 * Motion that is calculated and not recorded. Each move starts from a recorded clip, its `base`, and `shape(rig, phase)`
 * changes the pose. The phase goes from 0 to 1. Without a `duration` the move is as long as its base and also moves with it.
 */
const MOVES = [...SKATING, ...SLEDDING, ...DRIVING, ...FISHING, ...SHOVELLING, ...SNOWBALLS]

/** The moves of a character by name, as in manifest.json. The skating of the files is replaced. */
export function withMoves({ age, sex, clips }) {
  const known = MOVES.filter((move) => clips[move.base] && (!move.age || move.age === age || (move.age === 'grown' && age !== 'child')) && (!move.sex || move.sex === sex))
  const kept = Object.entries(clips).filter(([name]) => name !== 'skate' || !known.length)
  return Object.fromEntries([...kept, ...known.map(({ name, base, duration }) => [name, duration ? { speed: 0, duration } : { ...clips[base] }])])
}

/** The moves among `clips` that `animations` can start from, for bakeClips(). */
export function movesFrom(animations, clips) {
  return MOVES.filter(({ name }) => clips[name]).map((move) => {
    const base = animations.find(({ name }) => name === move.base)
    return { fps: 15, ...move, base, duration: move.duration ?? base.duration, isStill: Boolean(move.duration) }
  })
}
