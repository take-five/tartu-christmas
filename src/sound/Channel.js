/** Playing starts this many seconds before the sound. A decoder can shift the sound to a later time, but not to an earlier one. */
const EARLY = 0.01

/** The way of one sound to the output: a filter, a side and a loudness. It starts silent. */
export class Channel {
  /** A silent channel takes its first side and tone at once. A glide from the brightest tone would be heard as a hiss. */
  jumps = true

  constructor(context, output) {
    this.context = context
    this.filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 16000, Q: 0.5 })
    this.side = new StereoPannerNode(context)
    this.level = new GainNode(context, { gain: 0 })
    this.filter.connect(this.side).connect(this.level).connect(output)
    this.input = this.filter
  }

  /** Goes to new values over about three times `seconds`, because a jump would be heard as a click. */
  set({ gain, pan = 0, cutoff = 16000 }, seconds = 0.12) {
    approach(this.context, this.level.gain, gain, seconds)
    const glide = this.jumps ? 0 : seconds
    this.jumps = false
    approach(this.context, this.side.pan, Math.max(-1, Math.min(1, pan)), glide)
    approach(this.context, this.filter.frequency, cutoff, glide)
  }
}

export function approach(context, param, value, seconds) {
  param.setTargetAtTime(value, context.currentTime, seconds)
}

/** Starts a loop somewhere inside, `share` from 0 to 1. The file has more of the loop on both sides, so the join is exact. */
export function startLoop(context, { buffer, loop: [from, to] }, output, share = 0) {
  const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: from, loopEnd: to })
  source.connect(output)
  source.start(0, from + (to - from) * share)
  return source
}

/** Another sound of a row than the last one, because the same recording twice in a row sounds like a machine. */
export const another = (last, count, random = Math.random) => (last + 1 + Math.floor(random() * (count - 1))) % count

/** Plays one sound of a row at a time of the context. */
export function playOne(context, { buffer, row }, k, output, { gain = 1, rate = 1, pan = 0, when = 0 } = {}) {
  const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate })
  const level = new GainNode(context, { gain })
  source.connect(level)
  if (pan) level.connect(new StereoPannerNode(context, { pan })).connect(output)
  else level.connect(output)
  source.start(when, k * row.every + row.lead - EARLY, row.length + row.lead)
}
