import { advance, createMotion, play } from '../../people/playback.js'

/** A figure that a module of this folder moves by itself, see people/PeopleRenderer.js for its fields. `ids` are the characters to choose from. */
export function createFigure(cast, at, { ids = null, child = false, ...extra } = {}) {
  const person = cast.choose(at, { ids, child, adult: !child && !ids, carries: false })
  const { idle } = person.acts
  return { ...person, heading: 0, speed: 0, isGuest: true, motion: createMotion(idle, Math.random() * (person.character.clips[idle].duration ?? 1)), ...at, ...extra }
}

/** Plays an act or a clip of a figure that moved this many metres. */
export function act(figure, name, dt, moved = 0) {
  play(figure.motion, figure.acts[name] ?? name)
  advance(figure.motion, figure.character.clips, dt, moved / figure.scale)
}

/** Turns a figure to a direction, over about a third of a second. */
export function face(figure, heading, dt) {
  const d = Math.atan2(Math.sin(heading - figure.heading), Math.cos(heading - figure.heading))
  figure.heading += d * Math.min(1, dt * 5)
}

/** Walks one step towards a place [x, z] with `pace` metres in a second. Returns true at the place. `walk` is terrain.walk. */
export function goTo(figure, [x, z], pace, dt, walk) {
  const [dx, dz] = [x - figure.x, z - figure.z]
  const far = Math.hypot(dx, dz)
  if (far < 0.05) return true
  const step = Math.min(far, pace * dt)
  Object.assign(figure, { x: figure.x + (dx / far) * step, z: figure.z + (dz / far) * step, speed: pace })
  figure.y = walk(figure.x, figure.z, figure.y + 0.5)
  face(figure, Math.atan2(dx, dz), dt)
  act(figure, 'walk', dt, step)
  return false
}
