import { SHOP_KINDS } from '../city/facade/shopKinds.js'
import { inside } from '../geo/polygon.js'
import { ROOMS } from '../rooms/list.js'
import { firstHit } from '../rooms/Room.js'
import { outlinesOf, ringOf, riseAt } from '../rooms/mall/storeys.js'

/** The kinds of shops where people sit. */
const SEATED = new Set(['cafe', 'restaurant', 'pub', 'bar', 'sushi', 'fast'])
/** The first kind of shop has this seed, and a glass door has the second number added, see shopKinds.js. */
const [FIRST, DOOR] = [2, 32]
/** A lit shop window has more light than this. */
const LIT = 1.1
/** Windows with more wall than this between them belong to two rooms, and so do windows farther apart than the second one. In metres. */
const [WALL, LONGEST] = [3, 11]
/** From the street one sees only the ceiling behind a window that begins this high. */
const UPSTAIRS = 1.6
/** The glass is this far behind the front wall. The other walls of the house are this thick. */
const [GLASS, THICK] = [0.2, 0.3]
/** A room goes this far beyond its windows, and is at least and at most this deep. */
const [BESIDE, SHALLOW, DEEP] = [1.4, 2.3, 5]
/** The floor is this much above the ground in front, and the sill at most this much above the floor. */
const [STEP, SILL] = [0.12, 0.85]
/** The ground below the house must not come through the floor. */
const ABOVE_GROUND = 0.05
/** The floor can be this much above the lower edge of the glass, as behind a doorstep or where the ground rises under the house. */
const RISER = 0.55
const LOWEST_CEILING = 2.7

const range = (from, to, step) => Array.from({ length: Math.ceil((to - from) / step) + 1 }, (_, k) => Math.min(to, from + k * step))

/** The openings of a window mesh. The square part of an arched window and its round top have two seeds and one place, and count as one. */
function openingsOf({ win, position, normal, uv, index }) {
  const found = new Map()
  for (let i = 0; i < index.length; i += 3) {
    const v = index[i]
    const [w, h, seed, on] = win.subarray(v * 4, v * 4 + 4)
    if (seed < FIRST) continue
    const [n, x, y, z] = [[normal[v * 3], normal[v * 3 + 2]], ...position.subarray(v * 3, v * 3 + 3)]
    const right = [n[1], -n[0]]
    const [s, up] = [(0.5 - uv[v * 2]) * w, (0.5 - uv[v * 2 + 1]) * h]
    const middle = [x + right[0] * s, y + up, z + right[1] * s]
    const key = middle.map((c) => c.toFixed(1)).join()
    if (!found.has(key)) found.set(key, { middle, n, right, w, h, seed, on, corners: [] })
    found.get(key).corners.push(...index.subarray(i, i + 3))
  }
  return [...found.values()].map((o) => ({ ...o, door: o.seed >= DOOR, kind: SHOP_KINDS[Math.floor(o.seed % DOOR) - FIRST], low: o.middle[1] - o.h / 2, high: o.middle[1] + o.h / 2 }))
}

/** Windows beside each other in one wall: rows of openings from the left to the right, as a person on the street sees them. `beside` is the space to the next rows on both sides. */
function rowsOf(openings) {
  const walls = []
  for (const o of openings) {
    const off = o.middle[0] * o.n[0] + o.middle[2] * o.n[1]
    const wall = walls.find((w) => w.n[0] * o.n[0] + w.n[1] * o.n[1] > 0.999 && Math.abs(w.off - off) < 0.25)
    if (wall) wall.all.push(o)
    else walls.push({ n: o.n, off, all: [o] })
  }
  return walls.flatMap(({ all }) => {
    const [{ right }] = all
    for (const o of all) o.s = o.middle[0] * right[0] + o.middle[2] * right[1]
    const rows = []
    for (const o of all.sort((a, b) => a.s - b.s)) {
      const row = rows.at(-1)
      const last = row?.at(-1)
      const fits = last && last.kind === o.kind && o.s - o.w / 2 - last.s - last.w / 2 < WALL && o.s + o.w / 2 - row[0].s + row[0].w / 2 < LONGEST && o.low < last.high && last.low < o.high
      if (fits) row.push(o)
      else rows.push([o])
    }
    const ends = rows.map((row) => [row[0].s - row[0].w / 2, row.at(-1).s + row.at(-1).w / 2])
    return rows.map((row, i) => ({ row, beside: [ends[i][0] - (ends[i - 1]?.[1] ?? -Infinity), (ends[i + 1]?.[0] ?? Infinity) - ends[i][1]].map((gap) => Math.max(0, gap / 2 - 0.05)) }))
  })
}

/** The room behind a row of windows, or null when the house has no space for it. */
function placeOf({ row, beside }, { wallsAt, ground }) {
  const [first, last] = [row[0], row.at(-1)]
  const { n, right } = first
  const into = n.map((v) => -v)
  const length = last.s + last.w / 2 - first.s + first.w / 2
  const origin = [0, 2].map((k, i) => first.middle[k] - (right[i] * first.w) / 2)
  const at = (u, v) => origin.map((c, i) => c + right[i] * u + into[i] * v)
  const walls = wallsAt(...at(length / 2, 0.5))
  if (!walls) return null
  const free = (from, dir) => Math.min(...walls.map((ring) => firstHit(ring, from, dir)?.far ?? Infinity)) - THICK
  const low = Math.min(...(row.some((o) => !o.door) ? row.filter((o) => !o.door) : row).map((o) => o.low))
  // Where the ground rises behind the wall, the room ends before it.
  const under = (v) => Math.max(...range(-BESIDE, length + BESIDE, 1).map((u) => ground(...at(u, v)))) + ABOVE_GROUND
  const hill = range(0, DEEP, 0.5).find((v) => under(v) > low + RISER) ?? Infinity
  // Near a corner of the house its next wall can be close behind the end of the row. No table stands there.
  const spots = range(0.1, length - 0.1, 0.5).map((u) => [u, free(at(u, 0.05), into)])
  const wide = spots.filter(([, far]) => far >= SHALLOW)
  const deep = Math.min(DEEP, hill - 0.5, ...wide.map(([, far]) => far))
  if (deep < SHALLOW || wide.length < spots.length / 2) return null
  const more = (dir, k) => Math.min(BESIDE, beside[k], ...range(0.4, deep, 0.6).map((v) => free(at(length / 2, v), dir) - length / 2))
  const sides = [-more(right.map((v) => -v), 0), length + more(right, 1)]
  const [from, to] = [Math.min(-0.05, sides[0]), Math.max(length + 0.05, sides[1])]
  const clear = [wide[0] === spots[0] ? sides[0] : wide[0][0], wide.at(-1) === spots.at(-1) ? sides[1] : wide.at(-1)[0]]
  const street = ground(...at(length / 2, -GLASS - 0.4))
  const floor = Math.max(...range(0, deep, 0.5).map(under), Math.min(low, Math.max(street + STEP, low - SILL)))
  const top = Math.max(floor + LOWEST_CEILING, ...row.map((o) => o.high + 0.15))
  const panes = row.map((o) => ({ u: o.s - first.s + first.w / 2, w: o.w, door: o.door }))
  return { row, panes, origin, right, into, length, from, to, clear, deep, floor, top, low, kind: first.kind, seed: first.seed % 1 }
}

/** How far a place [x, y, z] is along the glass. */
const alongOf = ({ origin, right }, [x, , z]) => (x - origin[0]) * right[0] + (z - origin[1]) * right[1]

/** The panes that begin high above the street but still belong to the front, as the one above a shop door. */
function panesAbove(row, place, high) {
  const top = Math.max(...row.map((o) => o.high))
  const { origin, into, length } = place
  return high.filter(({ low, middle: [x, y, z] }) => {
    const u = alongOf(place, [x, y, z])
    return low < top && u > 0 && u < length && Math.abs((x - origin[0]) * into[0] + (z - origin[1]) * into[1]) < 0.15
  })
}

/** The glass of a place as the arrays of a mesh of its own. `box` is the room, seen from the middle of each window: left, right, floor, ceiling, and `inner` its depth and the place of the window along it. */
function glassOf(panes, place, { win, position, normal, uv }) {
  const glass = { position: [], normal: [], uv: [], win: [], box: [], inner: [] }
  for (const { corners, middle } of panes) {
    const u = alongOf(place, middle)
    for (const v of corners) {
      for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['win', win, 4]]) glass[name].push(...data.subarray(v * size, v * size + size))
      glass.box.push(place.from - u, place.to - u, place.floor - middle[1], place.top - middle[1])
      glass.inner.push(place.deep, u)
    }
  }
  return Object.fromEntries(Object.entries(glass).map(([name, list]) => [name, new Float32Array(list)]))
}

/** True when two rooms have a part of the floor in common, as behind the two walls of a corner. */
export function overlap(a, b) {
  const cornersOf = ({ origin, right, into, from, to, deep }) => [[from, 0], [to, 0], [to, deep], [from, deep]].map(([u, v]) => origin.map((c, i) => c + right[i] * u + into[i] * v))
  const [p, q] = [cornersOf(a), cornersOf(b)]
  return [a.right, a.into, b.right, b.into].every((axis) => {
    const [first, second] = [p, q].map((ring) => ring.map(([x, z]) => x * axis[0] + z * axis[1]))
    return Math.max(...first) > Math.min(...second) + 0.01 && Math.max(...second) > Math.min(...first) + 0.01
  })
}

/** Makes rooms behind a corner smaller until each has its own floor. The shorter of two that still overlap is left out. */
function apart(places) {
  const small = ({ from, to, clear: [a, b], deep, length, ...place }, share) => {
    const [left, right] = [from * (1 - share), to + (length - to) * share]
    return { ...place, length, from: left, to: right, clear: [Math.max(a, left), Math.min(b, right)], deep: deep + (SHALLOW - deep) * share }
  }
  const kept = []
  for (const place of places.toSorted((a, b) => b.length - a.length)) {
    const fits = [0, 0.25, 0.5, 0.75, 1].map((share) => [small(place, share), kept.map((other) => (overlap(place, other) ? small(other, share) : other))]).find(([own, others]) => !others.some((other) => overlap(own, other)))
    if (fits) kept.splice(0, Infinity, ...fits[1], fits[0])
  }
  return kept
}

/** Rooms with their own model have their own guests. */
const isEntered = ({ middle }) => ROOMS.some((room) => room.openings.some(({ middle: [x, z] }) => Math.hypot(x - middle[0], z - middle[2]) < 1))

/**
 * The cafes, pubs and restaurants with a window to the street, from the window mesh of a tile. `wallsAt(x, z)` gives the rings
 * of the walls around a place in a house, or null outside, and `ground(x, z)` is the height of the ground. A place has a frame along its glass: `origin` is the left end, `right` goes along it and
 * `into` into the house. The room is `from` to `to` along the glass and `deep` behind it, and tables stand in the `clear` part of that. `panes` are the windows and glass doors along it.
 */
export function guestPlaces(arrays, { wallsAt, ground }) {
  const all = openingsOf(arrays).filter((o) => o.on > LIT)
  const isLow = (o) => o.low - ground(o.middle[0] + o.n[0] * 0.6, o.middle[2] + o.n[1] * 0.6) < UPSTAIRS
  const [openings, high] = [all.filter(isLow), all.filter((o) => !isLow(o))]
  const places = rowsOf(openings).filter(({ row }) => SEATED.has(row[0].kind) && !row.some(isEntered)).flatMap((found) => placeOf(found, { wallsAt, ground }) ?? [])
  return apart(places).map(({ row, ...place }) => ({ ...place, glass: glassOf([...row, ...panesAbove(row, place, high)], place, arrays) }))
}

/** The same for the shop fronts of a hall. `goods` are the panes of the storey `k`, and `floor` is the height of the first floor. */
export function hallPlaces(goods, { room, k, floor, buildings }) {
  const storey = room.hall.storeys[k]
  const rings = [...outlinesOf(storey), ...(storey.islands ?? [])].map((sides) => ringOf(sides).map(([u, v]) => room.frame.at(u, v)))
  // The space behind a front ends at the next part of the hall and at the walls of the house.
  const wallsAt = (x, z) => {
    const houses = buildings.at(x, z).map(({ ring }) => ring).filter((ring) => inside(ring, x, z))
    return houses.length ? [...rings, ...houses] : null
  }
  const ground = (x, z) => floor + storey.y + riseAt(room.hall, k, room.frame.local(x, z))
  return guestPlaces(goods.arrays(), { wallsAt, ground }).map((place) => ({ ...place, isBright: true }))
}
