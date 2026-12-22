/** Two ways through a junction meet where their middles are nearer than this, in metres. */
const MEET = 2.15
const EVERY = 1.5
/** Seconds between one car that leaves the crossing point and the next one that gets there. */
const MARGIN = 1.2
/** Cars farther away than this do not count, in metres. */
const SIGHT = 75
/** A car that waits this long is not waited for, and after a longer time a car takes smaller gaps, in seconds. */
const [WAITS, IMPATIENT] = [2.5, 9]

const samples = ({ x, z, at }) => {
  const out = []
  for (let i = 0; i < x.length; i++) if (!out.length || at[i] - out.at(-1).s >= EVERY || i === x.length - 1) out.push({ x: x[i], z: z[i], s: at[i] })
  return out
}

/** The ways that cross or join a way: [{ way, from, until, mine }], with distances along the other way and along this one. */
export function foesOf(way, junction) {
  if (way.foes) return way.foes
  way.foes = []
  way.points ??= samples(way.line)
  for (const other of junction.ways) {
    if (other === way) continue
    other.points ??= samples(other.line)
    let [from, until, mine, last] = [Infinity, -1, Infinity, -1]
    for (const p of way.points) for (const q of other.points) {
      if (Math.abs(p.x - q.x) > MEET || Math.abs(p.z - q.z) > MEET || Math.hypot(p.x - q.x, p.z - q.z) > MEET) continue
      from = Math.min(from, q.s)
      until = Math.max(until, q.s)
      mine = Math.min(mine, p.s)
      last = Math.max(last, p.s)
    }
    if (until >= 0) way.foes.push({ way: other, from, until, mine, last, sibling: other.from === way.from })
  }
  return way.foes
}

/** The signal at the end of a lane, if there is one. */
export const signalOf = (lane) => lane.gates.at(-1)?.s > lane.line.length - 45 ? lane.gates.at(-1) : null

/** Whether a car on one way lets a car on another way go first. */
export function yields(way, other) {
  const [a, b] = [way.dir, other.dir]
  const along = a[0] * b[0] + a[1] * b[1]
  const signals = signalOf(way.from) && signalOf(other.from)
  if (!signals && way.rank !== other.rank) return way.rank < other.rank
  // Who turns left waits for the traffic that comes from the front.
  if (along < -0.6) return way.side < 0 && (other.side >= 0 || way.angle < other.angle)
  // Two lanes of one street become one: the car on the right goes first.
  if (along > 0.6) return way.from.street === other.from.street ? way.from.index > other.from.index : way.from.id > other.from.id
  // Without signs the car from the right goes first.
  return -a[1] * b[0] + a[0] * b[1] < 0
}

/** True when a car may drive onto a way now. `distance` is the way to the stop line. */
export function isFree(car, way, junction, distance, isStopped) {
  const pace = Math.max(car.v, 4.5)
  for (const { way: other, until, last, sibling } of foesOf(way, junction)) {
    if (sibling) continue
    for (const c of other.granted ?? []) if (c !== car && c.on(other) - c.back < until) return false
    if (!yields(way, other)) continue
    const clear = (distance + last + car.back) / pace + MARGIN
    for (const c of other.from.cars) {
      if (c === car || c.next(other.from) !== other) continue
      const away = other.from.line.length - c.on(other.from)
      if (away < -1 || away > SIGHT || (c.blocked > WAITS && !other.granted?.has(c))) continue
      if (isStopped(other.from, c)) continue
      if (away / Math.max(c.v, 2.5) < (car.blocked > IMPATIENT ? clear * 0.6 : clear)) return false
    }
  }
  return true
}
