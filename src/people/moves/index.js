import { DINING, LEFT_OUT } from './dining.js'
import { DRIVING } from './driving.js'
import { FISHING } from './fishing.js'
import { SHOVELLING } from './shovelling.js'
import { SKATING } from './skating.js'
import { SLEDDING } from './sledding.js'
import { SNOWBALLS } from './snowballs.js'
import { SNOWMAN } from './snowman.js'

/**
 * Motion that is calculated and not recorded. Each move starts from a recorded clip, its `base`, and `shape(rig, phase)`
 * changes the pose. The phase goes from 0 to 1. Without a `duration` the move is as long as its base and also moves with it. A move with
 * a `duration` stays at one place, or travels with its own `speed`. A move with the name of its base takes the place of the recording.
 */
const MOVES = [...SKATING, ...SLEDDING, ...DRIVING, ...FISHING, ...SHOVELLING, ...SNOWBALLS, ...SNOWMAN, ...DINING]

/** Two moves with one name are for people of another age or sex. */
const isFor = ({ age, sex }) => (move) => (!move.age || move.age === age || (move.age === 'grown' && age !== 'child')) && (!move.sex || move.sex === sex)

/** The moves of a character by name, as in manifest.json. The skating of the files is replaced. */
export function withMoves({ age, sex, clips }) {
  const known = MOVES.filter((move) => clips[move.base] && isFor({ age, sex })(move))
  const kept = Object.entries(clips).filter(([name]) => (name !== 'skate' || !known.length) && name !== LEFT_OUT)
  return Object.fromEntries([...kept, ...known.map(({ name, base, duration, speed = 0 }) => [name, duration ? { speed, duration, seat_height: clips[base].seat_height } : { ...clips[base] }])])
}

/** The moves of a character from withMoves() that `animations` can start from, for bakeClips(). */
export function movesFrom(animations, { clips, ...who }) {
  return MOVES.filter((move) => clips[move.name] && isFor(who)(move)).map((move) => {
    const base = animations.find(({ name }) => name === move.base)
    return { fps: 15, ...move, base, duration: move.duration ?? base.duration, isStill: Boolean(move.duration) }
  })
}
