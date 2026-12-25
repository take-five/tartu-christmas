import { advance, createMotion } from '../people/playback.js'
import { placeOn, walk } from './mall/walkers.js'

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

/** The floor below somebody. PeopleRenderer.js draws their shadow there. */
const flat = (y) => ({ y, pitch: 0, roll: 0 })

/**
 * The guests and the staff of a room, as PeopleRenderer.js wants them. They stay at their places and move as their recording
 * does. A guest who `isWarm` has no coat and no hat, and the others keep theirs. `who` is the character of somebody of the staff.
 * `cast` chooses the people, and `floor` is the height of the floor.
 */
export function peopleOf(room, floor, cast) {
  const taken = new Set(room.staff.map(({ who }) => who))
  const light = room.hall ? 'bright' : 'room'
  const standing = [...room.staff, ...room.guests].map((guest, i) => {
    const { at, turn = 0, seat, act = 'idle', look, who, isWarm } = guest
    const isStaff = i < room.staff.length
    const { n } = room.stand(at, turn, 0)
    const [x, z] = room.frame.at(...at)
    const ids = isStaff && who ? [who] : isStaff || isWarm ? Object.keys(BAREHEADED).filter((id) => !taken.has(id)) : null
    const person = cast.choose({ x, z }, { adult: true, carries: false, ids })
    if (ids) taken.add(person.character.id)
    const { character, acts } = person
    const clip = acts[act]
    const level = floor + room.levelOf(guest)
    const y = seat ? sittingAt(person, level, seat) : level
    return Object.assign(person, {
      x, y, z, act, heading: Math.atan2(n[0], n[1]), speed: 0, isGuest: true, inside: true, light, slope: flat(level),
      look: { ...person.look, ...(ids && person.character.id in BAREHEADED && indoors(person, i, isStaff)), ...look },
      motion: createMotion(clip, (i * 1.7) % character.clips[clip].duration),
    })
  })
  const walking = room.walkers.map((walker) => {
    const { way, far } = walker
    const { at } = placeOn(way, far)
    const [x, z] = room.frame.at(...at)
    const person = cast.choose({ x, z }, { adult: true, carries: false })
    const levelAt = (place) => floor + room.levelOf({ ...walker, at: place })
    const y = levelAt(at)
    return Object.assign(person, { x, y, z, ...(room.hall.storeys[walker.storey ?? 0].slopes && { levelAt }), act: 'walk', heading: 0, speed: 0, way, far, isGuest: true, inside: true, light, slope: flat(y), motion: createMotion(person.acts.walk) })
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
