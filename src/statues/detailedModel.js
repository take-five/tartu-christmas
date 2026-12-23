import { modelOf } from './model.js'

/** The arguments of postMessage for the closest level of a sculpture: small arrays, and their buffers to move. */
export function detailedModel(name) {
  const { position, normal, shade, snow, index } = modelOf(name, 'close')
  const cover = new Uint8Array(shade.length * 2)
  shade.forEach((v, i) => {
    cover[i * 2] = Math.round(Math.max(0, v) * 255)
    cover[i * 2 + 1] = Math.round(snow[i] * 255)
  })
  const arrays = { position: new Float32Array(position), normal: new Float32Array(normal), cover, index: new Uint32Array(index) }
  return [{ name, arrays }, Object.values(arrays).map((a) => a.buffer)]
}
