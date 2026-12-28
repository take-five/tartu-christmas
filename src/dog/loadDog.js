import * as THREE from 'three'
import { readAnimal } from '../fourLegs/model.js'
import { unpacked } from '../people/characters.js'
import { compile, pause, warmUp } from '../render/loading.js'
import { DogDrawing } from './DogDrawing.js'

/** Loads the dog in small steps, and draws both of its models once with bones of zero size. `animals(kind, model)` changes the dog in another world and returns its picture. */
export async function loadDog({ renderer, scene, camera, field, quality, animals }) {
  const [data, picture] = await Promise.all([read(), new THREE.TextureLoader().loadAsync('./tex/dog.webp')])
  await pause()
  const { levels } = readAnimal(data)
  const map = animals?.('dog', { levels, map: picture }) ?? picture
  // The model has its texture coordinates from the top, as in a glTF file.
  Object.assign(map, { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: quality.anisotropy })
  await pause()
  renderer.initTexture(map)
  await pause()
  const drawing = new DogDrawing({ levels, map, field, ...(quality.plain && { simple: 6 }) })
  await compile(renderer, drawing.mesh, camera, scene)
  scene.add(drawing.mesh)
  for (const bone of drawing.bones) bone.matrixWorld.makeScale(0, 0, 0)
  for (const level of Object.values(levels)) {
    drawing.mesh.geometry = level
    await warmUp([drawing.mesh])
  }
  return drawing
}

async function read() {
  const response = await fetch('./dog.bin.gz')
  if (!response.ok) throw new Error(`dog.bin.gz is missing (${response.status})`)
  return unpacked(await response.arrayBuffer())
}
