import * as THREE from 'three'
import { ACROSS } from './Markings.js'

/** The strokes of a tile for the ground shader. The shader reads single texels, so the texture has no filter and no smaller levels. */
export function marksTexture(marks) {
  const data = marks ?? new Float32Array(ACROSS * 4)
  const texture = new THREE.DataTexture(data, ACROSS, data.length / ACROSS / 4, THREE.RGBAFormat, THREE.FloatType)
  texture.needsUpdate = true
  texture.onUpdate = () => {
    texture.image.data = null
  }
  return texture
}
