import { rng } from '../../random.js'
import { five, hertz } from './scale.js'

const TURN = Math.PI * 2
const empty = (rate, seconds) => new Float32Array(Math.round(rate * seconds))

/** Adds tones that fade. Two multiplications for each sample are much faster than a sine and a power. */
export function ring(out, rate, note, tones, apart = 0) {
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
  }
}

/** Makes the loudest sample 1, starts within a millisecond and ends in silence. */
export function finish(out, rate) {
  const most = out.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  const [start, end] = [rate * 0.001, rate * 0.4]
  for (let i = 0; i < out.length; i++) out[i] *= (Math.min(1, i / start) * Math.min(1, (out.length - i) / end)) / most
  return out
}

/** Makes the loudest sample as loud as `most`. */
export function level(out, most = 1) {
  const top = out.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  for (let i = 0; i < out.length; i++) out[i] *= most / top
  return out
}

/** The two ends go to silence within some seconds, so nobody hears a click. */
function soften(out, rate, start, end) {
  for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, (i + 1) / (rate * start + 1)) * Math.min(1, (out.length - 1 - i) / (rate * end))
  return out
}

/** A note that is struck and fades. `tones` are [share of the note, loudness, seconds until a tenth of a percent is left]. */
export function struck(rate, { note, seconds, tones, apart = 0, knock = 0 }) {
  const out = empty(rate, seconds)
  ring(out, rate, hertz(note), tones, apart)
  const random = rng(note)
  let low = 0
  for (let i = 0; i < rate * 0.02; i++) {
    low += (random() * 2 - 1 - low) * 0.25
    out[i] += low * knock * Math.exp(-i / (rate * 0.004))
  }
  return finish(out, rate)
}

/** A soft string that somebody plucks: a short noise goes round in a loop as long as one wave and loses its high tones. */
export function plucked(rate, { note, seconds }) {
  const out = empty(rate, seconds)
  const random = rng(note)
  // The filter of the loop delays by half a sample.
  const wave = rate / hertz(note) - 0.5
  const size = Math.floor(wave)
  const between = wave - size
  // A soft finger makes no high tones.
  let [low, lower] = [0, 0]
  for (let i = 0; i <= size; i++) {
    low += (random() * 2 - 1 - low) * 0.16
    out[i] = lower += (low - lower) * 0.16
  }
  const keeps = 0.001 ** (1 / (seconds * 0.9 * hertz(note)))
  const at = (i) => (i < 0 ? 0 : out[i])
  const back = (i) => at(i - size) * (1 - between) + at(i - size - 1) * between
  for (let i = size + 1; i < out.length; i++) out[i] = keeps * 0.5 * (back(i) + back(i - 1))
  return finish(out, rate)
}

/** A tone that can go round for any time. All its waves fit into the loop, also the slow beat between two almost equal ones. `tones` are [share, loudness]. */
export function steady(rate, { note, tones, beat = 0, seconds = 2 }) {
  const out = empty(rate, seconds)
  const fit = (f) => Math.round(f * seconds) / seconds
  for (const [k, [share, loud]] of tones.entries()) for (const side of beat ? [0, 1] : [0]) {
    const w = (TURN * (fit(hertz(note) * share) + side * fit(beat))) / rate
    const [turn, start] = [2 * Math.cos(w), k * 1.7 + side]
    let [before, last] = [Math.sin(start - w), Math.sin(start)]
    for (let i = 0; i < out.length; i++) {
      out[i] += last * loud
      ;[before, last] = [last, turn * last - before]
    }
  }
  return level(out)
}

/** The echo under a dome of glass, with other times for each ear. Returns two sides. */
export function underGlass(dry, rate, { wet, seconds }) {
  return [0, 1].map((side) => {
    const echo = new Float32Array(dry.length)
    for (const [k, ms] of [31.3, 37.9, 43.1, 47.7].entries()) {
      const size = Math.round((rate * (ms + side * (1.7 + k * 0.6))) / 1000)
      const keeps = 0.001 ** (size / rate / seconds)
      const line = new Float32Array(size)
      let low = 0
      for (let i = 0, at = 0; i < dry.length; i++, at = at + 1 === size ? 0 : at + 1) {
        const old = line[at]
        low += (old - low) * 0.42
        echo[i] += old * 0.25
        line[at] = dry[i] + low * keeps
      }
    }
    for (const [k, ms] of [5.1, 1.7].entries()) {
      const size = Math.round((rate * (ms + side * 0.3 * (k + 1))) / 1000)
      const line = new Float32Array(size)
      for (let i = 0, at = 0; i < dry.length; i++, at = at + 1 === size ? 0 : at + 1) {
        const old = line[at]
        const now = echo[i] + old * 0.6
        line[at] = now
        echo[i] = old - now * 0.6
      }
    }
    for (let i = 0; i < dry.length; i++) echo[i] = dry[i] + wet * echo[i]
    return soften(echo, rate, 0, 0.4)
  })
}

/** Noise through one band, as a function from sample to sample. */
function band(rate, hz, q) {
  const w = (TURN * hz) / rate
  const a = Math.sin(w) / (2 * q)
  const [b0, a1, a2] = [a / (1 + a), (-2 * Math.cos(w)) / (1 + a), (1 - a) / (1 + a)]
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  return (x) => {
    const y = b0 * (x - x2) - a1 * y1 - a2 * y2
    ;[x2, x1, y2, y1] = [x1, x, y1, y]
    return y
  }
}

/** Air that moves in a closed ball: low noise, and two soft tones of the glass around it. It can go round, because the noise and the filters repeat. */
export function coldAir(rate, { seconds = 8, seed = 5 } = {}) {
  const random = rng(seed)
  const noise = empty(rate, seconds).map(() => random() * 2 - 1)
  const out = empty(rate, seconds)
  for (const [hz, q, loud] of [[190, 0.6, 1], [hertz(five(0)), 24, 1.1], [hertz(five(3)), 30, 0.75]]) {
    const pass = band(rate, hz, q)
    // The first round only fills the filter.
    for (const v of noise) pass(v)
    for (let i = 0; i < out.length; i++) out[i] += pass(noise[i]) * loud
  }
  return level(out)
}

/** Ice or wood under tension: it slips in small steps, slower and then quicker, and each step rings in the material. */
export function creak(rate, { seed, seconds, tones, steps: [from, to], q = 9 }) {
  const random = rng(seed)
  const out = empty(rate, seconds)
  const bands = tones.map((hz) => band(rate, hz * random.range(0.93, 1.07), q))
  let next = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length
    let push = 0
    if (i >= next) {
      push = random.range(0.4, 1)
      next = i + (rate / (from + (to - from) * t * t)) * random.range(0.8, 1.25)
    }
    for (const pass of bands) out[i] += pass(push)
    out[i] *= Math.sin(Math.PI * t) ** 0.7
  }
  return soften(level(out), rate, 0.01, 0.1)
}

/** A fire of small wood, as a loop: a low breath, and single cracks that go round over the end. */
export function crackle(rate, { seconds = 6, seed = 8 } = {}) {
  const random = rng(seed)
  const out = empty(rate, seconds)
  const noise = out.map(() => random() * 2 - 1)
  const breath = band(rate, 240, 0.7)
  for (const v of noise) breath(v)
  for (let i = 0; i < out.length; i++) out[i] = breath(noise[i]) * 0.22 * (1 + 0.4 * Math.sin((TURN * 3 * i) / out.length))
  for (let k = 0; k < seconds * 9; k++) {
    const [at, loud, lasts, hz] = [Math.floor(random() * out.length), random() ** 3 * 0.9 + 0.05, random.range(0.002, 0.009), random.range(900, 4200)]
    const pass = band(rate, hz, 2)
    for (let i = 0; i < lasts * 8 * rate; i++) out[(at + i) % out.length] += pass(i === 0 ? 4 : (random() - 0.5) * 0.8) * loud * Math.min(1, i / 12) * Math.exp(-i / (lasts * rate))
  }
  return level(out)
}

/** One stroke of a skate: the blade bites, slides and leaves the ice. */
export function stroke(rate, { seed }) {
  const random = rng(seed)
  const seconds = random.range(0.42, 0.56)
  const out = empty(rate, seconds)
  const [low, high] = [band(rate, random.range(1700, 2100), 0.9), band(rate, random.range(3600, 4400), 1.6)]
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length
    const v = random() * 2 - 1
    out[i] = (low(v) + high(v) * 0.5 * (1 - t)) * Math.sin(Math.PI * t ** 0.6) ** 1.5
  }
  return soften(level(out), rate, 0.01, 0.05)
}

/** Somebody winds the music box: clicks of a small wheel, two turns of the hand. */
export function winding(rate) {
  const random = rng(12)
  const out = empty(rate, 1.5)
  for (const start of [0, 0.75]) for (let k = 0; k < 7; k++) {
    const pass = band(rate, random.range(2100, 2600), 5)
    const at = Math.round((start + 0.02 + k * 0.062 + random() * 0.006) * rate)
    for (let i = 0; i < rate * 0.03; i++) out[at + i] += pass(i === 0 ? 1 : 0) * (0.6 + k * 0.06)
  }
  return soften(level(out), rate, 0.001, 0.05)
}

/**
 * A figure of wool says something without words. Each syllable is a small bow of the tone, and the mouth opens and closes once in it, which
 * changes only how bright the tone is. There are no consonants, so nobody hears a language. `note` is the middle of the voice in steps of the scale.
 */
export function babble(rate, { seed, note, long: [least, most], bright }) {
  const random = rng(seed)
  const count = 1 + Math.floor(random() * 3.4)
  const parts = Array.from({ length: count }, (_, k) => ({
    seconds: random.range(least, most) * (k === count - 1 ? 1.5 : 1),
    hz: hertz(five(note + Math.floor(random.range(-1, 3)))), bend: random.range(-0.5, 1.6), open: random.range(0.35, 1),
  }))
  const gap = 0.035
  const out = empty(rate, parts.reduce((sum, { seconds }) => sum + seconds + gap, 0.05))
  let from = 0
  for (const { seconds, hz, bend, open } of parts) {
    const length = Math.round(seconds * rate)
    let phase = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      const f = hz * 2 ** ((bend * Math.sin(Math.PI * t) + 0.12 * Math.sin(TURN * 5.5 * (i / rate))) / 12)
      phase += (TURN * f) / rate
      const mouth = open * Math.sin(Math.PI * t) ** 1.3
      // Between 'mm' and 'oo': one hill of tones that moves up a little when the mouth opens.
      const hill = 260 + bright * mouth
      let v = 0
      for (let h = 1; h <= 6; h++) v += (Math.sin(phase * h) / h) * Math.exp(-(((f * h - hill) / (240 + 260 * mouth)) ** 2) / 2)
      out[from + i] += v * Math.sin(Math.PI * t) ** 0.8 * (0.45 + 0.55 * mouth)
    }
    from += length + Math.round(gap * rate)
  }
  return soften(level(out), rate, 0.01, 0.03)
}

/**
 * A wind-up tractor of tin and wood that sweeps snow, as a loop at its full speed: a soft tick and tock of the spring, small wheels that whirr,
 * loose wood that rattles now and then, and the brush. Each tick is a little different, because an exact one is tiring after some seconds.
 */
export function clockwork(rate, { seconds = 6, seed = 91 } = {}) {
  const random = rng(seed)
  const out = empty(rate, seconds)
  const noise = out.map(() => random() * 2 - 1)
  const [brush, wheels] = [band(rate, 2300, 0.8), band(rate, 640, 3)]
  // The first round only fills the filters.
  for (const v of noise) [brush(v), wheels(v)]
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    out[i] = brush(noise[i]) * 0.17 * (0.55 + 0.45 * Math.sin(TURN * 1.5 * t) ** 2) + wheels(noise[i]) * 0.2 * (0.6 + 0.4 * Math.sin(TURN * 12 * t))
  }
  const knock = (at, hz, q, loud) => {
    const pass = band(rate, hz, q)
    const start = Math.round(at * rate)
    for (let i = 0; i < rate * 0.04; i++) out[(start + i) % out.length] += pass(i < rate * 0.0006 ? 1 : 0) * loud
  }
  for (let k = 0; k < seconds * 6; k++) knock(k / 6 + random() * 0.012, (k % 2 ? 1050 : 1400) * random.range(0.96, 1.04), 6, random.range(1.1, 1.6))
  for (let k = 0; k < seconds * 1.5; k++) {
    const [at, hz] = [random() * seconds, random.range(380, 620)]
    for (let i = 0; i < 3; i++) knock(at + i * random.range(0.035, 0.06), hz, 5, random.range(0.9, 1.6) * (1 - i * 0.25))
  }
  return level(out)
}

/** A value of a list of [second, value] at a time, with straight lines between its points. */
function lineAt(points, t) {
  const k = points.findLastIndex(([at]) => at <= t)
  if (k < 0) return points[0][1]
  const [[from, a], [to, b]] = [points[k], points[k + 1] ?? points[k]]
  return to > from ? a + ((b - a) * (t - from)) / (to - from) : a
}

/** A voice that glides without words, as a yawn or a hoot. `hertz` and `loud` are lists of [second, value], `mouth` are two tones in Hz that the mouth makes louder, and `air` is the share of breath. */
export function glide(rate, { seconds, hertz: tones, loud, mouth, air = 0.1, rough = 0, seed = 1 }) {
  const random = rng(seed)
  const out = empty(rate, seconds)
  const bands = mouth.map((hz) => band(rate, hz, 4))
  let turn = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    turn += lineAt(tones, t) / rate
    const wave = 2 * (turn % 1) - 1
    const v = wave * (1 - rough * (0.5 + 0.5 * Math.sin(t * TURN * 27))) + (random() * 2 - 1) * air
    out[i] = bands.reduce((sum, pass, k) => sum + pass(v) * (k ? 0.45 : 1), 0) * lineAt(loud, t)
  }
  return soften(level(out), rate, 0.004, 0.03)
}

/** A short soft hit: a low tone that falls, and noise around `hz`. */
export function thud(rate, { seconds, tone, hz, noise = 0.5, seed = 1 }) {
  const random = rng(seed)
  const out = empty(rate, seconds)
  const pass = band(rate, hz, 1.1)
  let turn = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    turn += (tone * (1 + 0.8 * Math.exp(-t * 60))) / rate
    const fades = Math.exp((-t * 5.5) / seconds)
    out[i] = Math.sin(turn * TURN) * (1 - noise) * fades * fades + pass(random() * 2 - 1) * noise * 2 * fades
  }
  return soften(level(out), rate, 0.001, 0.02)
}
