import { around } from './Wearer.js'
import { coatOutline } from './coat.js'

const mix = (a, b, t) => a + (b - a) * t

/** Metres between two rings, and metres that the beard comes nearer to the body from one ring to the next below a wide collar. */
const [SHELF, FALLS] = [0.03, 0.02]
const [RINGS, COUNT] = [12, 64]
/** The strip of fur on the coat of Santa: its thickness and half of its width, and the width over which the beard comes down beside it, in metres. */
const [THICK, HALF, SLOPE] = [0.034, 0.044, 0.014]

/**
 * The surface on which a long beard lies: the scarf, the coat, and the fur along the front of the coat. The result is a function (angle, y, edge) that gives the
 * distance from an upright axis `z` metres before that of the person. The middle of the beard hangs over the hollow below the collar, and where `edge` is 1
 * it lies in the hollow, so nobody looks between the beard and the coat from the side. `first` is the height of the chin, and the fur begins at `fur`.
 * It takes too long for one frame, so it is made in parts.
 */
export function* underBeard(wearer, { first, z, fur }) {
  const outer = coatOutline(wearer, { isClose: true, low: first - RINGS * SHELF - 0.05, high: first + 0.05, count: COUNT })
  /** `strip` is the thickness of the fur at this height. */
  const cloth = (angle, y, strip) => {
    const [side, ahead] = [Math.sin(angle), Math.cos(angle)]
    let r = 0.15
    // The outline goes around another axis, so the direction is found in some steps.
    for (let step = 0; step < 4; step++) {
      const wide = around(outer(y), Math.atan2(side * r, z + ahead * r))
      r = Math.sqrt(Math.max(0, wide ** 2 - (z * side) ** 2)) - z * ahead
    }
    const beside = Math.max(0, Math.min(1, (Math.abs(side * r) - HALF) / SLOPE))
    return r + strip * (1 - beside)
  }
  const [rings, under] = [[], []]
  for (let i = 0; i < RINGS; i++) {
    yield
    const y = first - i * SHELF
    // Above the edge of the collar the beard has the width of the collar, because the head moves and the collar does not.
    const heights = i < 4 ? [y, y - SHELF] : [y]
    const strip = y < fur ? THICK : 0
    under.push(Float32Array.from({ length: COUNT }, (_, k) => Math.max(...heights.map((h) => cloth((k / COUNT) * Math.PI * 2, h, strip)))))
    rings.push(under[i].map((v, k) => Math.max(v, i ? rings[i - 1][k] - FALLS : 0)))
  }
  // The edge of the collar would make a sharp bend in the beard, so it lies in a soft line over it.
  for (let i = 1; i < RINGS - 1; i++) rings[i] = rings[i].map((v, k) => Math.max(v, (rings[i - 1][k] + rings[i + 1][k]) / 2))
  return (angle, y, edge) => {
    const f = Math.max(0, Math.min(RINGS - 1.001, (first - y) / SHELF))
    const i = Math.floor(f)
    const at = (list) => mix(around(list[i], angle), around(list[i + 1], angle), f - i)
    return mix(at(rings), at(under), edge)
  }
}
