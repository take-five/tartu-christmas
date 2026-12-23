import { rng } from '../random.js'

// A strip of ice along the low bank of Annelinn, downstream of Rahu sild. That people fish here is a guess. The Emajõgi often has
// ice along its quiet banks while the middle stays open. A place on the ice is (s, d): metres along the shore and out from it.

const [FROM, TO] = [[613.8, 10.7], [661.3, -24.1]]
const LENGTH = Math.hypot(TO[0] - FROM[0], TO[1] - FROM[1])
export const ALONG = [(TO[0] - FROM[0]) / LENGTH, (TO[1] - FROM[1]) / LENGTH]
export const OUT = [-ALONG[1], ALONG[0]]
/** The top of the ice above the river. */
export const RISE = 0.1
/** The ice goes on under the snow of the bank. */
export const UNDER = -2.6
const [START, END, WIDEST] = [5, 54, 10.5]
/** The outer part is thin and wet. Nobody walks there. */
export const RIM = 1.1

export const FISHERS = [
  { s: 22.4, d: 5.2, turn: 0.5 },
  { s: 27.2, d: 6.6, turn: 3.6 },
  { s: 31.2, d: 4.4, turn: -0.75 },
]
/** A person sits this far from the middle of the hole. */
export const TO_HOLE = 0.74
export const HOLE = 0.1

export const toMap = (s, d) => [FROM[0] + ALONG[0] * s + OUT[0] * d, FROM[1] + ALONG[1] * s + OUT[1] * d]
export const toSheet = (x, z) => [(x - FROM[0]) * ALONG[0] + (z - FROM[1]) * ALONG[1], (x - FROM[0]) * OUT[0] + (z - FROM[1]) * OUT[1]]

/** Everything about one fisher on the map. A `turn` of 0 looks out to the river. */
export const SEATS = FISHERS.map(({ s, d, turn }) => {
  const [x, z] = toMap(s, d)
  const heading = Math.atan2(OUT[0], OUT[1]) + turn
  const [dx, dz] = [Math.sin(heading), Math.cos(heading)]
  return { x, z, heading, hole: [x + dx * TO_HOLE, z + dz * TO_HOLE] }
})
/** An older hole that nobody uses now. The drill stands beside it. */
export const SPARE = toMap(25, 3.4)
export const HOLES = [...SEATS.map(({ hole }) => hole), SPARE]

/** The outer edge as broken plates: [s, width], with corners at uneven distances. */
export const EDGE = (() => {
  const random = rng(1207)
  const edge = [[START, UNDER + 0.3]]
  for (let s = START + 1.4; s < END - 1; s += 0.5 + random() * 1.5) {
    const t = (s - START) / (END - START)
    const wide = Math.min(1, Math.sin(Math.PI * t) * 1.45) ** 0.8 * WIDEST
    edge.push([s, wide * (0.86 + 0.08 * Math.sin(s * 0.45 + 1)) - random() * 1.1])
  }
  return [...edge, [END, UNDER + 0.3]]
})()

function widthAt(s) {
  const i = EDGE.findIndex(([at]) => at >= s)
  if (i < 1) return -Infinity
  const [[s0, d0], [s1, d1]] = [EDGE[i - 1], EDGE[i]]
  return d0 + ((d1 - d0) * (s - s0)) / (s1 - s0)
}

/** The part of the ice that carries people, as a floor for createTerrain(). */
export const iceFloor = (level) => ({
  covers(x, z) {
    const [s, d] = toSheet(x, z)
    return s > START && s < END && d > UNDER && d < widthAt(s) - RIM
  },
  height: () => level + RISE,
})

/** A point of the shoreline and the direction to the open water, for the shader. */
export const FROM_SHORE = [...FROM, ...OUT]
