import { insideOf } from '../bus/place.js'
import { SIZE } from './size.js'

/** People this far ahead notice the bells, and the carriage waits this long until it asks them to move, in metres and seconds. */
const [HEARS, ASKS] = [9, 1.2]
/** People go this far from the middle of the way: half of the carriage, a body and some room. */
const CLEAR = SIZE.width / 2 + 0.75
/** Speed of a step to the side. A person who steps away from a carriage that waits goes faster than one who only heard it, in m/s. */
const [EASY, QUICK] = [0.6, 0.9]
/** After this time a person tries the other side, in seconds. */
const OTHER_SIDE = 4

/**
 * People step aside for the carriage. `track` and `s` tell its way, and `waited` for how many seconds it has stood because of somebody.
 * `isOpen(x, z, person)` tells whether a person can stand at a place.
 */
export function askPeople(people, { track, s, waited }, dt, isOpen = () => true) {
  const [hx, hz] = track.pointAt(s)
  for (const p of people) {
    if (Math.hypot(p.x - hx, p.z - hz) > HEARS + SIZE.nose) continue
    const at = nearestAhead(track, s, p)
    if (!at || Math.abs(at.side) >= CLEAR) continue
    // Walkers and talkers go on, and a talk ends.
    if (p.partner) Object.assign(p.partner, { pause: 0, partner: null })
    if (p.pause > 0) Object.assign(p, { pause: 0, partner: null, nextLook: 30 })
    const waits = waited > ASKS && at.d < 5
    const turned = waits && Math.floor(waited / OTHER_SIDE) % 2 ? -1 : 1
    const away = (Math.sign(at.side) || 1) * turned
    const step = (waits ? QUICK : EASY) * dt
    if (p.dodge !== undefined && !waits) {
      // A walker keeps to another lane of their own path, seen in the direction of their walk.
      const same = Math.sin(p.heading) * at.dx + Math.cos(p.heading) * at.dz >= 0 ? 1 : -1
      p.dodge = Math.max(-2.4, Math.min(2.4, p.dodge + away * same * step * 3))
    }
    const [x, z] = [p.x - at.dz * away * step, p.z + at.dx * away * step]
    if (isOpen(x, z, p)) stepTo(p, x, z, isOpen)
    else if (waits) goAhead(p, at, step, isOpen)
  }
}

/** A person who made room stays beside their path for this long, in seconds. */
const ASIDE = 0.3
/** They look at these places ahead for a wall, in metres. */
const NEXT = [0.3, 0.6, 0.9]

/** A walker who makes room may leave the free room of their path for a moment, see `around` in people/strollers.js. The path knows its walls, so near a wall they stay on it. */
function stepTo(p, x, z, isOpen) {
  Object.assign(p, { x, z })
  if (p.around === undefined) return
  const [dx, dz] = [Math.sin(p.heading), Math.cos(p.heading)]
  p.around = NEXT.every((d) => isOpen(x + dx * d, z + dz * d, p)) ? Math.max(p.around, ASIDE) : 0
}

/** Somebody between the carriage and a wall has no room at the side, and goes on in front of the horse until there is some. */
function goAhead(p, { dx, dz }, step, isOpen) {
  for (const [ax, az] of [[dx, dz], [dx - dz, dz + dx], [dx + dz, dz - dx], [-dx, -dz]]) {
    const [x, z] = [p.x + ax * step, p.z + az * step]
    if (!isOpen(x, z, p) && isOpen(p.x, p.z, p)) continue
    p.heading = Math.atan2(ax, az)
    stepTo(p, x, z, isOpen)
    return
  }
}

/**
 * Where a person is, seen from the next metres of the way: { d, side, dx, dz }, with `side` in metres to the right. Null for a person
 * behind. The horse and the front axle have different ways in a bend, and the nearer one counts.
 */
function nearestAhead(track, s, { x, z }) {
  const seen = [[track.pointAt, -1], [track.axleAt, 0]].map(([line, from]) => {
    let d = from
    let least = Infinity
    for (let k = from; k <= HEARS; k += 0.5) {
      const [px, pz] = line(s + k)
      const away = Math.hypot(x - px, z - pz)
      if (away < least) [least, d] = [away, k]
    }
    const [[ax, az], [bx, bz], [px, pz]] = [line(s + d - 0.3), line(s + d + 0.3), line(s + d)]
    const size = Math.hypot(bx - ax, bz - az)
    const [dx, dz] = [(bx - ax) / size, (bz - az) / size]
    return { d, dx, dz, side: (z - pz) * dx - (x - px) * dz, isBehind: d === from && (x - px) * dx + (z - pz) * dz < -0.5 }
  }).filter(({ isBehind }) => !isBehind)
  return seen.sort((a, b) => Math.abs(a.side) - Math.abs(b.side))[0] ?? null
}

/** Nobody stands nearer to the sides than this, and people make room at this speed, in metres and m/s. */
const [BESIDE, LEAVES] = [0.46, 1.3]
/** Up to this much farther away people do not go back to their path yet, or it would lead them to the wheels, in metres. */
const PASSES = 0.6

/** People beside the horse and the wheels make room, also when others push them there. `bodies` are { place, size }. */
export function keepOff(people, bodies, dt, isOpen = () => true) {
  for (const p of people) for (const { place, size } of bodies) {
    const [right, back] = insideOf(place, p.x, p.z)
    const half = size.width / 2 + BESIDE
    if (Math.abs(right) >= half + PASSES || back < -size.wheelbase / 2 - size.front - BESIDE || back > size.wheelbase / 2 + size.rear + BESIDE) continue
    if (Math.abs(right) >= half) {
      stepTo(p, p.x, p.z, isOpen)
      continue
    }
    const step = Math.min(LEAVES * dt, half - Math.abs(right)) * (Math.sign(right) || 1)
    const [x, z] = [p.x - place.dz * step, p.z + place.dx * step]
    if (isOpen(x, z, p)) stepTo(p, x, z, isOpen)
  }
}
