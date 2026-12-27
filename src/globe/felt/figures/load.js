import * as THREE from 'three'
import { unpacked } from '../../../people/characters.js'

/** The lists of a level in their order in the file: name, kind, numbers for each point, and whether they are shares. tools/globe/figures/export.py writes them. */
const LISTS = [['points', Int16Array, 4], ['normal', Int8Array, 4, true], ['uv', Uint16Array, 2, true], ['skinIndex', Uint8Array, 4], ['skinWeight', Uint8Array, 4, true], ['ink', Uint8Array, 4]]

/** The three levels of a figure from a file of tools/globe/figures. */
export function readLevels(buffer) {
  const length = new DataView(buffer).getUint32(0, true)
  const { levels } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)))
  let at = 4 + length
  const take = (Kind, count) => {
    const list = new Kind(buffer.slice(at, at + count * Kind.BYTES_PER_ELEMENT))
    at += Math.ceil(list.byteLength / 4) * 4
    return list
  }
  return levels.map(({ points, triangles }) => {
    const geometry = new THREE.BufferGeometry()
    for (const [name, Kind, size, isShare = false] of LISTS) {
      const list = take(Kind, points * size)
      if (name === 'points') {
        // The fourth number is the part of the figure, which only the code that fits skates reads.
        const shared = new THREE.InterleavedBuffer(list, 4)
        geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(shared, 3, 0, true))
        geometry.setAttribute('part', new THREE.InterleavedBufferAttribute(shared, 1, 3))
      } else geometry.setAttribute(name, new THREE.BufferAttribute(list, size, isShare))
    }
    return geometry.setIndex(new THREE.BufferAttribute(take(Uint16Array, triangles * 3), 1))
  })
}

async function fetchFile(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`${path} is missing (${response.status})`)
  return response
}

async function picture(path, options) {
  // Node has no pictures, and its tests need only the shapes.
  if (!globalThis.createImageBitmap) return null
  const image = await createImageBitmap(await (await fetchFile(path)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  return Object.assign(new THREE.Texture(image), { flipY: false, anisotropy: 4, needsUpdate: true, ...options })
}

/** { levels, colour, relief } of a figure of felt from Blender. */
export async function loadFigure(id, folder = './globe/figures/') {
  const [levels, colour, relief] = await Promise.all([
    fetchFile(`${folder}${id}.bin.gz`).then(async (response) => readLevels(await unpacked(await response.arrayBuffer()))),
    picture(`${folder}${id}.webp`, { colorSpace: THREE.SRGBColorSpace }),
    picture(`${folder}${id}-relief.webp`, { format: THREE.RGFormat }),
  ])
  return { levels, colour, relief }
}
