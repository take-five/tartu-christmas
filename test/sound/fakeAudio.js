/**
 * Web Audio does not exist in Node. These nodes make no sound: they keep what is connected to them, and `context.started` lists each buffer
 * that somebody plays, with its time.
 */
class Param {
  constructor(value = 0) { this.value = value }
  setTargetAtTime(value) { this.value = value }
  setValueAtTime(value) { this.value = value }
  linearRampToValueAtTime(value) { this.value = value }
  exponentialRampToValueAtTime(value) { this.value = value }
  cancelScheduledValues() {}
}
class Node {
  constructor(context, options = {}) {
    Object.assign(this, { context })
    for (const name of ['gain', 'pan', 'frequency', 'Q', 'playbackRate', 'detune']) this[name] = new Param(options[name] ?? (name === 'gain' || name === 'playbackRate' ? 1 : 0))
    this.buffer = options.buffer
    context.nodes++
  }
  connect(to) { return to }
  disconnect() {}
  start(when = 0) { if (this.buffer) this.context.started.push({ when: Math.max(when, this.context.currentTime), buffer: this.buffer, rate: this.playbackRate.value }) }
  stop() {}
}
for (const name of ['GainNode', 'BiquadFilterNode', 'StereoPannerNode', 'AudioBufferSourceNode', 'OscillatorNode']) globalThis[name] ??= class extends Node {}

export const fakeContext = () => ({
  currentTime: 0, sampleRate: 8000, state: 'running', destination: {}, started: [], nodes: 0,
  createBuffer: (sides, length, rate) => ({ length, duration: length / rate, copyToChannel() {} }),
})
/** Sounds by name. The buffer of each knows its name, and `asked` has the names that somebody took. */
export function fakeSounds() {
  const asked = new Set()
  const sounds = { asked, get: (name) => { asked.add(name); return { buffer: { name }, loop: /murmur|noise|water|engine|coldAir|crackle|clockwork|pad|pipe|rubbed/.test(name) ? [0, 1] : undefined, row: { count: 7, every: 0, lead: 0.01, length: 1 } } } }
  return sounds
}
