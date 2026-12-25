import { advance, play } from '../../people/playback.js'

/** A person stops when somebody stands this near in front of them, in metres. */
const [ROOM, ASIDE] = [1.3, 0.6]
/** Radians in a second. */
const TURN = 3

/** The place `far` metres along a closed way of [u, v], and the direction there. */
export function placeOn(way, far) {
  const parts = way.map((a, i) => {
    const b = way[(i + 1) % way.length]
    return { a, b, long: Math.hypot(b[0] - a[0], b[1] - a[1]) }
  })
  let rest = far % parts.reduce((sum, { long }) => sum + long, 0)
  for (const { a, b, long } of parts) {
    if (rest <= long) return { at: a.map((v, k) => v + ((b[k] - v) * rest) / long), dir: b.map((v, k) => (v - a[k]) / long) }
    rest -= long
  }
}

/** Moves the people of a hall who walk on their `way`. They stop for the player and for each other. `others` are { x, y, z }. */
export function walk(person, frame, others, dt) {
  const { character, acts, motion, scale } = person
  const { dir } = placeOn(person.way, person.far)
  const [x, z] = [0, 1].map((k) => frame.right[k] * dir[0] + frame.into[k] * dir[1])
  const isFree = !others.some((o) => {
    if (o === person || Math.abs(o.y - person.y) > 2) return false
    const [dx, dz] = [o.x - person.x, o.z - person.z]
    const ahead = dx * x + dz * z
    return ahead > 0 && ahead < ROOM && Math.abs(dx * z - dz * x) < ASIDE
  })
  play(motion, isFree ? acts.walk : acts.idle)
  const moved = isFree && motion.clip === acts.walk ? character.clips[acts.walk].speed * motion.fade * dt : 0
  person.far += moved * scale
  person.speed = moved ? character.clips[acts.walk].speed * scale : 0
  const { at } = placeOn(person.way, person.far)
  const [px, pz] = frame.at(...at)
  if (person.levelAt) {
    person.y = person.levelAt(at)
    person.slope.y = person.y
  }
  const turn = Math.atan2(x, z) - person.heading
  const near = Math.atan2(Math.sin(turn), Math.cos(turn))
  Object.assign(person, { x: px, z: pz, heading: person.heading + Math.max(-TURN * dt, Math.min(TURN * dt, near)) })
  advance(motion, character.clips, dt, moved)
}
