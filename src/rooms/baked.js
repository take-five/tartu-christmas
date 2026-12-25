import * as THREE from 'three'
import { unpacked } from '../people/characters.js'

/**
 * The light of a room as Blender computed it, with soft shadows and the light that walls throw back. tools/rooms makes the files.
 * Large flat surfaces have it in a texture, and all else at the corners of the mesh. Both keep the root of the light, because eyes
 * see small differences in the dark.
 */

/** The light of the value 1 in the files. A white surface with the light 1 is white. */
export const BRIGHTEST = 1.2
/** The fourth number of a corner says where its light is. The third kind is also what WebGL gives to a mesh without this data. */
export const KIND = { corner: 0, texture: 0.5, lamps: 1 }
/** A room is drawn without the files when they need longer than this. */
const LONGEST_WAIT = 4000

/** The light in the shader: rgb, and 1 or 0 for a surface that has it or has not. */
export const BAKED = /* glsl */ `
  uniform sampler2D roomLight;
  vec4 bakedAt( vec4 corner ) {
    if ( corner.w > 0.75 ) return vec4( 0.0 );
    vec3 root = corner.w > 0.25 ? textureLod( roomLight, corner.xy, 0.0 ).rgb : corner.rgb;
    return vec4( root * root * ${BRIGHTEST.toFixed(1)}, 1.0 );
  }
`

async function read(name) {
  const get = async (file, as) => {
    const response = await fetch(`./rooms/${file}`)
    if (!response.ok) throw new Error(`${file} is missing (${response.status})`)
    return response[as]()
  }
  const [picture, corners] = await Promise.all([get(`${name}.webp`, 'blob'), get(`${name}.bin.gz`, 'arrayBuffer').then(unpacked)])
  const image = await createImageBitmap(picture, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const texture = Object.assign(new THREE.Texture(image), { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, needsUpdate: true })
  return { texture, corners: new Uint16Array(corners) }
}

/** The files of a room as { texture, corners }, or null when they are missing or late. Then the lamps light the room. */
export async function lightOf({ name, isBaked }) {
  if (!isBaked) return null
  const late = new Promise((done) => setTimeout(done, LONGEST_WAIT, null))
  return Promise.race([read(name).catch((error) => void console.warn(`${name} has no computed light: ${error.message}`) ?? null), late])
}

/** Gives the corners of a mesh their light. Files for another form of the room do not fit, and then the lamps stay. */
export function lightCorners(geometry, { corners }) {
  if (corners.length === geometry.attributes.position.count * 4) geometry.setAttribute('light', new THREE.BufferAttribute(corners, 4, true))
}
