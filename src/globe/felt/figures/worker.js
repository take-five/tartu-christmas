import { partsOf, sizesOf } from './blocks.js'

/** Whether the graphics chip reads both kinds of blocks. */
const knowsBlocks = (() => {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
  const knows = ['WEBGL_compressed_texture_s3tc_srgb', 'EXT_texture_compression_rgtc'].every((name) => gl?.getExtension(name))
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return knows
})()

async function read(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`${path} is missing (${response.status})`)
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' })
  const context = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0)
  const { colours, relief } = partsOf(context.getImageData(0, 0, image.width, image.height).data, image.width)
  const all = (pixels, channels) => (knowsBlocks ? sizesOf(pixels, image.width, channels) : [{ data: pixels, width: image.width, height: image.width }])
  return { isBlocks: knowsBlocks, colour: all(colours, 4), relief: all(relief, 2) }
}

addEventListener('message', async ({ data: { id, path } }) => {
  try {
    const pictures = await read(path)
    postMessage({ id, pictures }, [...pictures.colour, ...pictures.relief].map(({ data }) => data.buffer))
  } catch (error) {
    postMessage({ id, error: error.message })
  }
})
