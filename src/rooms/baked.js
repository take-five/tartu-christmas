import * as THREE from 'three'
import { unpacked } from '../people/characters.js'
import { cornersOf, readModels } from './models.js'

/**
 * The light of a room as Blender computed it, with soft shadows and the light that walls throw back. tools/rooms makes the files.
 * Large flat surfaces have it in a texture, and all else at the corners of the mesh. Both keep the root of the light, because eyes
 * see small differences in the dark. The pieces of models.js have their light in a second texture, one texel for each corner.
 */

/** The light of the value 1 in the files. A white surface with the light 1 is white. */
export const BRIGHTEST = 2.6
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
    // On the edge of a triangle the numbers can lie far outside those of its corners.
    root = clamp( root, 0.0, 1.0 );
    return vec4( root * root * ${BRIGHTEST.toFixed(1)}, 1.0 );
  }
`

/** Texels in a row of the texture with the light of the pieces. */
const ROW = 1024
/** The light of a corner in the shader: four numbers, and the last one is its kind. */
export const PIECES = /* glsl */ `
  #ifdef USE_INSTANCING
    uniform sampler2D roomPieces;
    attribute float lightStart;
    vec4 lightOfCorner() {
      int at = int( lightStart ) + gl_VertexID;
      return texelFetch( roomPieces, ivec2( at % ${ROW}, at / ${ROW} ), 0 );
    }
  #else
    vec4 lightOfCorner() { return light; }
  #endif
`

async function read(name) {
  const get = async (file, as) => {
    const response = await fetch(`./rooms/${file}`)
    if (!response.ok) throw new Error(`${file} is missing (${response.status})`)
    return response[as]()
  }
  const [picture, data, models] = await Promise.all([
    get(`${name}.webp`, 'blob').then((blob) => createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })),
    get(`${name}.bin.gz`, 'arrayBuffer').then(unpacked),
    get('models.glb.gz', 'arrayBuffer').then(unpacked).then(readModels),
  ])
  const texture = Object.assign(new THREE.Texture(picture), { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, needsUpdate: true })
  return { texture, data, models }
}

/** The files of a room as { texture, data, models }, or null when they are missing or late. Then the lamps light the room, and its furniture has simple forms. */
export async function lightOf({ name, isBaked }) {
  if (!isBaked) return null
  const late = new Promise((done) => setTimeout(done, LONGEST_WAIT, null))
  return Promise.race([read(name).catch((error) => void console.warn(`${name} has no computed light: ${error.message}`) ?? null), late])
}

/** Numbers of the light: 16 bits for each of the mesh, then 8 bits for each of the pieces. */
export function splitLight(data, corners) {
  return { mesh: new Uint16Array(data, 0, corners * 4), pieces: new Uint8Array(data, corners * 8) }
}

/**
 * Gives the mesh of a room its light, and returns the texture with that of its pieces. Files for another form of the room do not
 * fit, and then the lamps light both.
 */
export function lightCorners(geometry, kinds, { data }) {
  const [corners, own] = [geometry.attributes.position.count, cornersOf(kinds)]
  const texels = new Uint8Array(ROW * Math.max(1, Math.ceil(own / ROW)) * 4).fill(KIND.lamps * 255)
  if (data.byteLength === corners * 8 + own * 4) {
    const { mesh, pieces } = splitLight(data, corners)
    geometry.setAttribute('light', new THREE.BufferAttribute(mesh, 4, true))
    texels.set(pieces)
  } else console.warn('The computed light is that of another form of the room. tools/rooms makes it again')
  return Object.assign(new THREE.DataTexture(texels, ROW, texels.length / ROW / 4), { needsUpdate: true })
}
