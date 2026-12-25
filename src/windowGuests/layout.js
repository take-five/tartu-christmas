import { rng } from '../random.js'

/** Tables stand in a row at the glass and in a second one behind it, this far from the glass. In metres. */
const [FRONT, REAR] = [1.3, 2.95]
/** Behind the second row there must be space for a chair and a person. */
const BEHIND = 1.35
/** From the middle of a table to a chair, to the end of the space that it needs, and to the next table. */
const [SEAT, REACH, APART] = [0.62, 1.02, 2.1]
/** The way from a door stays free on both sides of its middle. */
const WAY = 1.75
/** The seat of the chairs is this high. */
const HIGH = 0.47
const [FEWEST, MOST] = [2, 6]

/** What stands in the rooms. The first one is that of most places. */
const STYLES = {
  cafe: [{ table: 'table', chair: 'chair' }, { table: 'oakTable', chair: 'chair' }, { table: 'cafeTable', chair: 'shellChair' }],
  restaurant: [{ table: 'cafeTable', chair: 'velvetChair' }, { table: 'table', chair: 'chair' }],
  pub: [{ table: 'oakTable', chair: 'chair' }, { table: 'table', chair: 'chair' }],
}
const STYLE_OF = { restaurant: 'restaurant', sushi: 'restaurant', pub: 'pub', bar: 'pub' }
/** The pictures of a bar have barrels and shelves in the middle of the room. */
const NO_REAR = new Set(['bar'])
/** What people have in front of them. */
const SERVED = { cafe: ['cup', 'cup', 'cake'], restaurant: ['plate', 'plate', 'wine'], pub: ['beer', 'beer', 'plate'] }

/** Places for tables from `from` to `to`, near those in `wished` where it is possible. */
function rowOf(wished, from, to) {
  const row = []
  for (const u of wished.map((w) => Math.min(to, Math.max(from, w))).sort((a, b) => a - b)) if (!row.length || u - row.at(-1) >= APART - 0.01) row.push(u)
  return row
}

/**
 * The tables, the chairs and the guests of a place from places.js: { tables, chairs, things, guests }, each with `at` [u, v] in the frame
 * of the place and `turn` in degrees as in rooms/README.md. The same place has the same tables at each visit, and two places differ.
 */
export function layoutOf({ panes, from, to, deep, kind, seed, origin }) {
  const random = rng(Math.round(Math.abs(origin[0] * 131 + origin[1] * 977) * 10 + seed * 1e4))
  const name = STYLE_OF[kind] ?? 'cafe'
  const style = random() < 0.6 ? STYLES[name][0] : random.pick(STYLES[name])
  const [low, high] = [from + REACH, to - REACH]
  const doors = panes.filter(({ door }) => door)
  // The middle of a wide window has two tables, one at each side.
  const wished = panes.filter(({ door }) => !door).flatMap(({ u, w }) => (w > 3 ? [u - w / 4, u + w / 4] : [u + random.range(-0.15, 0.15)]))
  const front = (low > high ? [] : rowOf(wished, low, high)).filter((u) => !doors.some((door) => Math.abs(door.u - u) < WAY))
  const hasRear = deep >= REAR + BEHIND && !NO_REAR.has(kind)
  const between = front.length ? [...front.slice(1).map((u, i) => (u + front[i]) / 2), front[0] - APART / 2, front.at(-1) + APART / 2] : panes.map(({ u }) => u + 0.4)
  const [left, right] = [from + 0.6, to - 0.6]
  const rear = hasRear && left <= right ? rowOf(between, left, right) : []

  const [tables, chairs, things, seats] = [[], [], [], []]
  const add = (at, isRear) => {
    const turn = random.range(-5, 5)
    tables.push({ kind: style.table, at, turn })
    things.push({ kind: 'candle', at, turn: 0 })
    // At the glass one sees guests from the side. Behind them, one looks at the street and the other one at the first.
    const ways = isRear ? [[0, 1, 0], [0, -1, 180]] : [[-1, 0, -90], [1, 0, 90]]
    for (const [s, d, facing] of ways) {
      const place = { at: [at[0] + s * SEAT, at[1] + d * SEAT], turn: facing + random.range(-9, 9) }
      chairs.push({ kind: style.chair, ...place })
      seats.push({ ...place, table: at, way: [s, d], isRear, rank: random() + (isRear ? 0.45 : 0) + (isRear && d < 0 ? 0.5 : 0) })
    }
  }
  for (const u of front) add([u, FRONT + random.range(-0.08, 0.08)], false)
  for (const u of rear) add([u, REAR], true)

  // Some chairs stay free, but nobody sees an empty cafe.
  const count = Math.min(MOST, Math.max(FEWEST, Math.round(seats.length * random.range(0.5, 0.75))))
  const taken = seats.sort((a, b) => a.rank - b.rank).slice(0, count)
  for (const { table: [u, v], way: [s, d] } of taken) things.push({ kind: random.pick(SERVED[name]), at: [u + s * 0.2 + d * 0.06, v + d * 0.2 - s * 0.06], turn: random.range(0, 360) })
  return { tables, chairs, things, guests: taken.map(({ at, turn }) => ({ at, turn, seat: HIGH, act: 'sit', isWarm: true })) }
}
