import { advance, createMotion } from '../people/playback.js'

/** The recordings of people who sit are from chairs of this height, in metres. */
const USUAL_SEAT = 0.5

/** How high somebody is who sits on a seat of the height `seat`. */
export const sittingAt = ({ character: { clips }, acts, scale }, floor, seat) => floor + seat - (clips[acts.sit].seat_height ?? USUAL_SEAT) * scale

/** The characters with hair all over their heads and a coat that looks like a pullover, and the colour of their hands. Most others have no hair below their hats. */
const BAREHEADED = { w2: '#a06d4c', w5: '#d8a58c', w10: '#d9a48a', w11: '#dcaa90', m4: '#c99467', m10: '#dba88d', m11: '#cf9a7e' }
const PULLOVERS = ['#5b6b78', '#7a4038', '#8c8373', '#44574a', '#b09468', '#4a4658']
const APRON = { apron: true, coat: '#ddd6c8', scarf: '#a58f69', trousers: '#2b2b30', shoes: '#22242a' }

/** The clothes of somebody who has hung up the coat, or of the staff. */
const indoors = ({ character: { id } }, i, isStaff) => ({ indoors: true, noHat: true, noScarf: true, carried: null, check: false, bag: BAREHEADED[id], coat: PULLOVERS[i % PULLOVERS.length], ...(isStaff && APRON) })

/**
 * The guests and the staff of a room, as PeopleRenderer.js wants them. They stay at their places and move as their recording
 * does. A guest who `isWarm` has no coat and no hat, and the others keep theirs. `who` is the character of somebody of the staff.
 * `cast` chooses the people, and `floor` is the height of the floor.
 */
export function peopleOf(room, floor, cast) {
  const taken = new Set(room.staff.map(({ who }) => who))
  return [...room.staff, ...room.guests].map(({ at, turn = 0, seat, act = 'idle', look, who, isWarm }, i) => {
    const isStaff = i < room.staff.length
    const { n } = room.stand(at, turn, 0)
    const [x, z] = room.frame.at(...at)
    const ids = isStaff && who ? [who] : isStaff || isWarm ? Object.keys(BAREHEADED).filter((id) => !taken.has(id)) : null
    const person = cast.choose({ x, z }, { adult: true, carries: false, ids })
    if (ids) taken.add(person.character.id)
    const { character, acts } = person
    const clip = acts[act]
    const y = seat ? sittingAt(person, floor, seat) : floor
    return Object.assign(person, {
      x, y, z, act, heading: Math.atan2(n[0], n[1]), speed: 0, isGuest: true, inside: true, light: 'room', slope: { y: floor, pitch: 0, roll: 0 },
      look: { ...person.look, ...(ids && person.character.id in BAREHEADED && indoors(person, i, isStaff)), ...look },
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
