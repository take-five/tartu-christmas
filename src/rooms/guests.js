import { advance, createMotion } from '../people/playback.js'

/** The recordings of people who sit are from chairs of this height, in metres. */
const USUAL_SEAT = 0.5

/**
 * The guests and the staff of a room, as PeopleRenderer.js wants them. They stay at their places and move as their recording
 * does. They keep their hats, because the heads of the characters have no hair below them. `cast` chooses the people, and
 * `floor` is the height of the floor.
 */
export function peopleOf(room, floor, cast) {
  return [...room.guests, ...room.staff].map(({ at, turn = 0, seat, act = 'idle', look }, i) => {
    const { n } = room.stand(at, turn, 0)
    const [x, z] = room.frame.at(...at)
    const person = cast.choose({ x, z }, { adult: true, carries: false })
    const { character, acts, scale } = person
    const clip = acts[act]
    const y = floor + (seat ? seat - (character.clips[clip].seat_height ?? USUAL_SEAT) * scale : 0)
    return Object.assign(person, {
      x, y, z, act, heading: Math.atan2(n[0], n[1]), speed: 0, isGuest: true, inside: true, light: 'bright',
      look: { ...person.look, ...look },
      motion: createMotion(clip, (i * 1.7) % character.clips[clip].duration),
    })
  })
}

/** Everybody moves a little. A person who serves leans over a counter with half of the recorded pose, as the vendors of the market do. */
export function movePeople(people, dt) {
  for (const { motion, character, acts, act } of people) {
    advance(motion, character.clips, dt, 0)
    if (act === 'serve') Object.assign(motion, { from: acts.idle, fade: 0.5 })
  }
}

/** Where a person stands or sits, as an obstacle. */
export const peopleColliders = (room) => [...room.guests, ...room.staff].map(({ at }) => {
  const [x, z] = room.frame.at(...at)
  return { x, z, r: 0.3 }
})
