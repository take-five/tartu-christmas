import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { readAnimal } from '../fourLegs/model.js'
import { unpacked } from '../people/characters.js'
import { pause } from '../render/loading.js'
import { carriageMaterial } from './drawing/material.js'
import { buildCoach } from './model/coach.js'

/** The simpler model is used from this distance, in metres. */
const SIMPLE = 32

async function fetchHorse() {
  const response = await fetch('./horse.bin.gz')
  if (!response.ok) throw new Error(`horse.bin.gz is missing (${response.status})`)
  return readAnimal(await unpacked(await response.arrayBuffer()))
}

/**
 * The look of the horse and the carriage in the city. Another world can give loadCarriage() a function with the same result: { bones, dress }.
 * `bones` are those of the horse for model/Rig.js. dress(rig) returns { mesh, lanterns, show }: `lanterns` are the places of the flames, which
 * CarriageDrawing moves, and show({ away, driven }) runs in each frame in which the camera sees the carriage.
 */
export async function realCarriage({ field, renderer }) {
  const [model, map] = await Promise.all([fetchHorse(), new THREE.TextureLoader().loadAsync('./tex/horse.webp')])
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 })
  await pause()
  return {
    bones: model.bones,
    dress(rig) {
      const [near, far] = ['near', 'far'].map((name) => mergeGeometries([model.levels[name], buildCoach(name).geometry(rig.first)]))
      const { material, lanterns } = carriageMaterial(field, map)
      const mesh = new THREE.SkinnedMesh(near, material)
      mesh.bind(rig.skeleton, new THREE.Matrix4())
      Object.assign(mesh, { receiveShadow: true, frustumCulled: false })
      renderer.initTexture(map)
      return { mesh, lanterns, show: ({ away }) => { mesh.geometry = away < SIMPLE ? near : far } }
    },
  }
}
