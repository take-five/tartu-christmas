import { mealOf, seatTogether } from '../people/dining.js'
import { linger } from '../people/linger.js'
import { advance, createMotion } from '../people/playback.js'
import { TABLE } from '../people/tableware/holding.js'
import { placeOn, walk } from './mall/walkers.js'

/** The recordings of people who sit are from chairs of this height, in metres. */
const USUAL_SEAT = 0.5
export const BAR = 0.6
/** The height of most tables. */
export const TOP = 0.76
/** Somebody on a chair goes up or down by at most this much, so that the hands lie on the table. In metres. */
const FITS = 0.02

/** How high somebody is who sits on a seat of the height `seat`, at a table of the height `table` or at none. */
export function sittingAt({ character: { clips }, acts, scale }, floor, seat, table) {
  const fit = table ? Math.max(-FITS, Math.min(FITS, table - seat - TABLE * scale)) : 0
  return floor + seat + fit - (clips[acts.sit].seat_height ?? USUAL_SEAT) * scale
}

/** The clothes of a twin have their own colours. */
const OWN = { hair: '#ffffff', carried: null, check: false }
const APRON = { apron: true, scarf: '#a58f69' }

/** Somebody takes off the coat and the hat. `twin` is the character indoors, see people/Wardrobe.js. */
export function undress(person, twin) {
  const { character, look } = person
  Object.assign(person, { character: twin, look: { ...look, ...OWN }, outdoors: { character, look } })
}

/** The coat and the hat again. */
export const wrapUp = (person) => Object.assign(person, person.outdoors, { outdoors: null })

/** The floor below somebody. PeopleRenderer.js draws their shadow there. */
const flat = (y) => ({ y, pitch: 0, roll: 0 })

/**
 * The guests and the staff of a room, as PeopleRenderer.js wants them. They stay at their places and move as their recording
 * does. A guest who `isWarm` has no coat and no hat, and the others keep theirs. `who` is the character of somebody of the staff.
 * `cast` chooses the people, `wardrobe` has their clothes, and `floor` is the height of the floor.
 */
export function peopleOf(room, floor, cast, wardrobe) {
  const taken = new Set(room.staff.map(({ who }) => who))
  const those = (isWanted) => cast.all.filter((c) => c.indoors && isWanted(c) && !taken.has(c.id)).map(({ id }) => id)
  const light = room.hall || room.isBright ? 'bright' : 'room'
  const standing = [...room.staff, ...room.guests].map((guest, i) => {
    const { at, turn = 0, seat, look, who, isWarm, meal, table = TOP } = guest
    const isStaff = i < room.staff.length
    const { n } = room.stand(at, turn, 0)
    const [x, z] = room.frame.at(...at)
    const ids = isStaff && who ? [who] : isStaff ? those((c) => c.apron) : isWarm ? those(() => true) : null
    const person = cast.choose({ x, z }, { adult: true, carries: false, ids })
    if (ids) taken.add(person.character.id)
    const { character, acts } = person
    // Hands on the table and not in the lap. The stool at a bar is higher, and the table too.
    const act = guest.act === 'sit' && (isWarm || meal) && seat < BAR && character.acts?.dine ? 'dine' : guest.act ?? 'idle'
    const twin = ids && wardrobe.take(character)
    if (twin) undress(person, twin)
    const clip = acts[act]
    const level = floor + room.levelOf(guest)
    const y = seat ? sittingAt(person, level, seat, act === 'dine' && table) : level
    return Object.assign(person, {
      x, y, z, act, heading: Math.atan2(n[0], n[1]), speed: 0, isGuest: true, inside: true, light, slope: flat(level),
      meal: meal && act === 'dine' ? mealOf(meal, level + table) : null,
      look: { ...person.look, ...(isStaff && APRON), ...look },
      motion: createMotion(clip, (i * 1.7) % character.clips[clip].duration),
    })
  })
  seatTogether(standing)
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
    linger(person, act, dt)
    advance(motion, character.clips, dt, 0)
    if (act === 'serve') Object.assign(motion, { from: acts.idle, fade: 0.5 })
  }
}

/** Where a person stands or sits, as an obstacle. */
export const peopleColliders = (room, floor = 0) => [...room.guests, ...room.staff].map((guest) => {
  const [x, z] = room.frame.at(...guest.at)
  return { x, z, r: 0.3, ...(room.hall && room.limitsOf(guest, floor)) }
})
