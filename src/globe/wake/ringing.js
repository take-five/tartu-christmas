import { rng } from '../../random.js'

/**
 * The tones of a church bell as [share of the strike note, loudness, seconds until a tenth of a percent is left]. The deep hum stays longest,
 * and the minor third gives the sound of a real bell. The names are hum, prime, tierce, quint, nominal, and the ones above it.
 */
const BELL = [[0.5, 0.55, 9], [1, 0.75, 6.5], [1.2, 0.7, 5.2], [1.5, 0.28, 3.4], [2, 1, 4], [2.51, 0.3, 2.2], [2.66, 0.35, 2], [3.01, 0.45, 1.7], [4.17, 0.4, 1.1], [5.43, 0.28, 0.7], [6.8, 0.2, 0.45]]
/** Each tone of a cast bell is two tones that are almost equal, so the sound comes and goes slowly. */
const APART = 0.0011
/** A small bar of glass. */
const GLASS = [[1, 1, 2.4], [2.76, 0.4, 1.1], [5.4, 0.22, 0.5]]

/** Adds tones that fade, and stops after each of them, because all together take longer than a frame. Two multiplications for each sample are much faster than a sine and a power. */
function* ring(out, rate, note, tones, apart = 0) {
  const pairs = apart ? [-apart, apart] : [0]
  for (const [share, loud, lasts] of tones) for (const d of pairs) {
    const w = (2 * Math.PI * note * share * (1 + d)) / rate
    if (w > Math.PI * 0.9) continue
    const fade = 0.001 ** (1 / (lasts * rate))
    const [a, b] = [2 * fade * Math.cos(w), fade * fade]
    let [last, before] = [0, (-loud / pairs.length) * Math.sin(w) / fade]
    for (let i = 0; i < out.length; i++) {
      const next = a * last - b * before
      out[i] += next
      ;[before, last] = [last, next]
    }
    yield
  }
}

/** Makes the loudest sample 1, starts within a millisecond and ends in silence. */
function finish(out, rate) {
  const most = out.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  const [start, end] = [rate * 0.001, rate * 0.4]
  for (let i = 0; i < out.length; i++) out[i] *= (Math.min(1, i / start) * Math.min(1, (out.length - i) / end)) / most
  return out
}

/** One stroke of a bell as samples. `note` is that of the town hall. It is a generator, see inSteps() of render/loading.js. */
export function* castBell(rate, { note = 415, seconds = 7 } = {}) {
  const out = new Float32Array(Math.round(rate * seconds))
  yield* ring(out, rate, note, BELL, APART)
  // The iron of the clapper on the bronze.
  const random = rng(3)
  for (let i = 0; i < rate * 0.03; i++) out[i] += (random() - 0.5) * 2.6 * Math.exp(-i / (rate * 0.005))
  return finish(out, rate)
}

/** One note of glass, for the wave and for the icicles. */
export function* castGlass(rate, { note = 1000, seconds = 1.8 } = {}) {
  const out = new Float32Array(Math.round(rate * seconds))
  yield* ring(out, rate, note, GLASS)
  return finish(out, rate)
}
