/** A bus waits this long at its first stop before it leaves, in seconds. */
export const LAYOVER = 45

/**
 * The trips of one evening. The evening repeats: a trip that starts in the last minutes goes on into the next round,
 * so no bus disappears when the clock starts again. A `clock` is in seconds after midnight, and grows without an end.
 */
export class Timetable {
  constructor({ patterns, stops, start, period }) {
    Object.assign(this, { patterns, names: stops, start, period })
    this.trips = patterns.flatMap(({ line, to, sign, stops: calls, trips }, pattern) => trips.map((legs) => {
      let clock = 0
      const [times, leaves] = [[], []]
      for (const leg of legs) {
        const [way, stay] = Array.isArray(leg) ? leg : [leg, 0]
        times.push(clock += way)
        leaves.push(clock += stay)
      }
      return { line, to, sign, pattern, ids: calls.map(([id]) => id), times, leaves }
    }))
    this.trips.forEach((trip, i) => (trip.key = i))
    this.calls = Map.groupBy(this.trips.flatMap((trip) => trip.ids.map((id, i) => ({ id, trip, i }))), (call) => call.id)
  }

  /** The rounds in which a time of day lies between two clocks: a list of seconds to add. */
  #rounds(time, from, to) {
    const out = []
    for (let n = Math.ceil((from - time) / this.period); time + n * this.period <= to; n++) out.push(n * this.period)
    return out
  }

  /** Trips that are on the way at a clock, with the seconds to add to their times: { trip, shift, key }. */
  running(clock) {
    return this.trips.flatMap((trip) => {
      const long = trip.times.at(-1) - trip.times[0]
      return this.#rounds(trip.times[0], clock - long, clock + LAYOVER).map((shift) => ({ trip, shift, key: `${trip.key}/${shift}` }))
    })
  }

  /** Calls at a stop within the next seconds, by the timetable: { trip, shift, key, i, time }. The last stop of a trip is left out. */
  callsAt(id, clock, ahead) {
    return (this.calls.get(id) ?? []).filter(({ trip, i }) => i < trip.times.length - 1)
      .flatMap(({ trip, i }) => this.#rounds(trip.times[i], clock, clock + ahead).map((shift) => ({ trip, shift, i, key: `${trip.key}/${shift}`, time: trip.times[i] + shift })))
      .sort((a, b) => a.time - b.time)
  }

  /** The next call of a line at stop number `i`, not before a clock. */
  nextAt(line, to, i, clock) {
    return this.trips.filter((trip) => trip.line === line && trip.to === to).map((trip) => {
      const [shift] = this.#rounds(trip.times[i], clock, clock + this.period)
      return { trip, shift, i, time: trip.times[i] + shift }
    }).sort((a, b) => a.time - b.time)[0]
  }

  /** The time of day of a clock, such as 16:52. */
  label(clock) {
    const day = this.start + ((((clock - this.start) % this.period) + this.period) % this.period)
    return [day / 3600, (day / 60) % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':')
  }
}
