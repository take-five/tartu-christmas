import * as THREE from 'three'

let worker
let count = 0
const waiting = new Map()

function answer({ data: { id, pictures, error } }) {
  const { done, fail } = waiting.get(id)
  waiting.delete(id)
  if (!waiting.size) {
    worker.terminate()
    worker = null
  }
  if (error) fail(new Error(error))
  else done(pictures)
}

/** Reads a picture in a worker, because the work for one figure takes longer than a frame. */
function ask(path) {
  if (!worker) {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    worker.addEventListener('message', answer)
  }
  return new Promise((done, fail) => {
    waiting.set(++count, { done, fail })
    worker.postMessage({ id: count, path: new URL(path, document.baseURI).href })
  })
}

function texture(sizes, isBlocks, [blocks, plain], colorSpace = THREE.NoColorSpace) {
  const { data, width, height } = sizes[0]
  const made = isBlocks ? new THREE.CompressedTexture(sizes, width, height, blocks) : new THREE.DataTexture(data, width, height, plain)
  return Object.assign(made, { colorSpace, anisotropy: 4, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: !isBlocks, needsUpdate: true })
}

/** { colour, relief } of a figure as textures. The alpha of the colour is the share of the dye. */
export async function loadPictures(path) {
  // Node has no pictures, and its tests need only the shapes.
  if (!globalThis.Worker) return { colour: null, relief: null }
  const { isBlocks, colour, relief } = await ask(path)
  return {
    colour: texture(colour, isBlocks, [THREE.RGBA_S3TC_DXT5_Format, THREE.RGBAFormat], THREE.SRGBColorSpace),
    relief: texture(relief, isBlocks, [THREE.RED_GREEN_RGTC2_Format, THREE.RGFormat]),
  }
}
