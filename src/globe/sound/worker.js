import { SAMPLES } from './samples.js'

/** Makes all sounds one after the other, because together they take longer than a picture may wait. */
self.onmessage = ({ data: rate }) => {
  for (const { name, make } of SAMPLES) {
    const sides = make(rate)
    self.postMessage({ name, sides }, [...new Set(sides.map(({ buffer }) => buffer))])
  }
  self.postMessage(null)
}
