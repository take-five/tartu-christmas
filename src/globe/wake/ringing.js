import { rng } from '../../random.js'
import { finish, ring } from '../sound/tones.js'

/**
 * The tones of a church bell as [share of the strike note, loudness, seconds until a tenth of a percent is left]. The deep hum stays longest,
 * and the minor third gives the sound of a real bell. The names are hum, prime, tierce, quint, nominal, and the ones above it.
 */
const BELL = [[0.5, 0.55, 9], [1, 0.75, 6.5], [1.2, 0.7, 5.2], [1.5, 0.28, 3.4], [2, 1, 4], [2.51, 0.3, 2.2], [2.66, 0.35, 2], [3.01, 0.45, 1.7], [4.17, 0.4, 1.1], [5.43, 0.28, 0.7], [6.8, 0.2, 0.45]]
/** Each tone of a cast bell is two tones that are almost equal, so the sound comes and goes slowly. */
const APART = 0.0011
/** A small bar of glass. */
const GLASS = [[1, 1, 2.4], [2.76, 0.4, 1.1], [5.4, 0.22, 0.5]]

/** One stroke of a bell as samples. `note` is that of the town hall. */
export function bellSamples(rate, { note = 415, seconds = 7 } = {}) {
  const out = new Float32Array(Math.round(rate * seconds))
  ring(out, rate, note, BELL, APART)
  // The iron of the clapper on the bronze.
  const random = rng(3)
  for (let i = 0; i < rate * 0.03; i++) out[i] += (random() - 0.5) * 2.6 * Math.exp(-i / (rate * 0.005))
  return finish(out, rate)
}

/** One note of glass, for the wave and for the icicles. */
export function glassSamples(rate, { note = 1000, seconds = 1.8 } = {}) {
  const out = new Float32Array(Math.round(rate * seconds))
  ring(out, rate, note, GLASS)
  return finish(out, rate)
}
