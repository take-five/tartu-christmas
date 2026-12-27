import { advance, createMotion, play } from '../../people/playback.js'

/** A figure that a module of this folder moves by itself, see people/PeopleRenderer.js for its fields. `ids` are the characters to choose from. */
export function createFigure(cast, at, { ids = null, child = false, ...extra } = {}) {
  const person = cast.choose(at, { ids, child, adult: !child && !ids, carries: false })
  const { idle } = person.acts
  return { ...person, heading: 0, speed: 0, isGuest: true, motion: createMotion(idle, Math.random() * (person.character.clips[idle].duration ?? 1)), ...at, ...extra }
}

/** Plays an act of a figure that moved this many metres. */
export function act(figure, name, dt, moved = 0) {
  play(figure.motion, figure.acts[name])
  advance(figure.motion, figure.character.clips, dt, moved / figure.scale)
}

/** Turns a figure to a direction, over about a third of a second. */
export function face(figure, heading, dt) {
  const d = Math.atan2(Math.sin(heading - figure.heading), Math.cos(heading - figure.heading))
  figure.heading += d * Math.min(1, dt * 5)
}
