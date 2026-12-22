import { STEP } from '../bus/Track.js'

/** A gate counts for a track that passes it at most this far aside, in metres, and in its direction. */
const [ASIDE, SAME] = [6, 0.75]
const CELL = 16

/** Places and directions of all gates: { x, z, dx, dz, plan, stage }. */
export function gatePlaces(streets) {
  return streets.list.flatMap(({ id, gates }) => gates.flatMap(({ way, plan, stage, s }) => streets.lanes(id * way).slice(0, 1).flatMap((lane) => {
    const gate = lane.gates.find((g) => g.plan === plan && Math.abs(g.from - s) < 0.01)
    const [[x, z], [ax, az]] = [lane.line.pointAt(gate.s), lane.line.pointAt(Math.max(0, gate.s - 1))]
    const size = Math.hypot(x - ax, z - az) || 1
    return [{ x, z, dx: (x - ax) / size, dz: (z - az) / size, plan, stage, street: id, side: lane.street.width }]
  })))
}

/** Finds the gates along the tracks of the buses: [{ s, plan, stage }] in their order. */
export class GateFinder {
  cells = new Map()

  constructor(places) {
    for (const gate of places) for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      const key = (Math.floor(gate.x / CELL) + i) * 65536 + Math.floor(gate.z / CELL) + k
      this.cells.set(key, [...(this.cells.get(key) ?? []), gate])
    }
  }

  along({ x, z }) {
    const found = []
    const last = new Map()
    for (let i = 1; i < x.length; i++) for (const gate of this.cells.get(Math.floor(x[i] / CELL) * 65536 + Math.floor(z[i] / CELL)) ?? []) {
      const [before, now] = [i - 1, i].map((k) => (x[k] - gate.x) * gate.dx + (z[k] - gate.z) * gate.dz)
      if (before >= 0 || now < 0) continue
      const size = Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]) || 1
      const aside = Math.abs((z[i] - gate.z) * gate.dx - (x[i] - gate.x) * gate.dz)
      if (aside > ASIDE || ((x[i] - x[i - 1]) * gate.dx + (z[i] - z[i - 1]) * gate.dz) / size < SAME || last.get(gate) > i - 30) continue
      last.set(gate, i)
      found.push({ s: i * STEP, plan: gate.plan, stage: gate.stage })
    }
    // Two gates of one plan close to each other are one stop line on parallel streets.
    return found.filter((g, i) => !i || g.plan !== found[i - 1].plan || g.s - found[i - 1].s > 12)
  }
}
