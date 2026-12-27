import { SAMPLES } from './samples.js'

/** One sound in the form of src/sound/pack.js. */
export function soundOf(context, { loop }, sides) {
  const [{ length }] = sides
  const buffer = context.createBuffer(sides.length, length, context.sampleRate)
  sides.forEach((side, k) => buffer.copyToChannel(side, k))
  // A sound of a row starts at once, see playOne() in src/sound/Channel.js.
  return { buffer, row: { count: 1, every: 0, lead: 0.01, length: length / context.sampleRate }, ...(loop && { loop: [0, length / context.sampleRate] }) }
}

/** Makes the sounds of the globe in a worker. Resolves to a Map by name. */
export function prepareSounds(context) {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  const sounds = new Map()
  return new Promise((done, fail) => {
    worker.onmessage = ({ data }) => {
      if (!data) return done(sounds)
      sounds.set(data.name, soundOf(context, SAMPLES.find(({ name }) => name === data.name), data.sides))
    }
    worker.onerror = (event) => fail(new Error(event.message || 'The worker of the sounds stopped'))
    worker.postMessage(context.sampleRate)
  }).finally(() => worker.terminate())
}
