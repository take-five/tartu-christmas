import { advance, createMotion } from '../people/playback.js'
import { placeOn, walk } from './mall/walkers.js'

/** The recordings of people who sit are from chairs of this height, in metres. */
const USUAL_SEAT = 0.5

/**
 * The guests and the staff of a room, as PeopleRenderer.js wants them. They stay at their places and move as their recording
 * does. They keep their hats, because the heads of the characters have no hair below them. `cast` chooses the people, and
 * `floor` is the height of the floor.
 */
export function peopleOf(room, floor, cast) {
  const standing = [...room.guests, ...room.staff].map((guest, i) => {
    const { at, turn = 0, seat, act = 'idle', look } = guest
    const { n } = room.stand(at, turn, 0)
    const [x, z] = room.frame.at(...at)
    const person = cast.choose({ x, z }, { adult: true, carries: false })
    const { character, acts, scale } = person
    const clip = acts[act]
    const y = floor + room.levelOf(guest) + (seat ? seat - (character.clips[clip].seat_height ?? USUAL_SEAT) * scale : 0)
    return Object.assign(person, {
      x, y, z, act, heading: Math.atan2(n[0], n[1]), speed: 0, isGuest: true, inside: true, light: 'bright',
      look: { ...person.look, ...look },
      motion: createMotion(clip, (i * 1.7) % character.clips[clip].duration),
    })
  })
  const walking = room.walkers.map((walker) => {
    const { way, far } = walker
    const [x, z] = room.frame.at(...placeOn(way, far).at)
    const person = cast.choose({ x, z }, { adult: true, carries: false })
    return Object.assign(person, { x, y: floor + room.levelOf(walker), z, act: 'walk', heading: 0, speed: 0, way, far, isGuest: true, inside: true, light: 'bright', motion: createMotion(person.acts.walk) })
  })
  return [...standing, ...walking]
}

/** Everybody moves a little. A person who serves leans over a counter with half of the recorded pose, as the vendors of the market do. `player` is { x, z, floor }. */
export function movePeople(people, dt, frame, player) {
  for (const person of people) {
    if (person.way) {
      walk(person, frame, [...people, { ...player, y: player.floor }], dt)
      continue
    }
    const { motion, character, acts, act } = person
    advance(motion, character.clips, dt, 0)
    if (act === 'serve') Object.assign(motion, { from: acts.idle, fade: 0.5 })
  }
}

/** Where a person stands or sits, as an obstacle. */
export const peopleColliders = (room, floor = 0) => [...room.guests, ...room.staff].map((guest) => {
  const [x, z] = room.frame.at(...guest.at)
  return { x, z, r: 0.3, ...(room.hall && room.limitsOf(guest, floor)) }
})
