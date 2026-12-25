import * as THREE from 'three'
import { LAYERS, SURFACE } from './wallSurfaces.js'

/** The pixels of a picture with the layers below each other. `most` limits the side of a layer in texels. */
async function read(name, most) {
  const response = await fetch(`./tex/${name}.avif`)
  if (!response.ok) throw new Error(`tex/${name}.avif is missing (${response.status})`)
  const picture = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' })
  const width = Math.min(most, picture.width)
  const height = (picture.height / picture.width) * width
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
  context.drawImage(picture, 0, 0, width, height)
  picture.close()
  return { width, data: context.getImageData(0, 0, width, height).data }
}

/** Colours with the roughness in the fourth channel, and the relief in two channels. Two pictures with four channels take 25 MB more. */
export function packWalls(colour, detail) {
  const tone = new Uint8Array(colour)
  const relief = new Uint8Array(detail.length / 2)
  for (let i = 0; i < detail.length; i += 4) {
    tone[i + 3] = detail[i + 2]
    relief[i / 2] = detail[i]
    relief[i / 2 + 1] = detail[i + 1]
  }
  return { tone, relief }
}

/** All layers in one texture, so all walls share a draw call. */
function layers(data, width, format, anisotropy) {
  const texture = new THREE.DataArrayTexture(data, width, width, LAYERS.length)
  texture.format = format
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = anisotropy
  // The graphics card has its own copy after the first frame.
  texture.onUpdate = () => { texture.image.data = null }
  texture.needsUpdate = true
  return texture
}

const PARS = /* glsl */ `
  uniform highp sampler2DArray walls_c, walls_d;
  #define ROUGHCAST ${SURFACE.roughcast}.0
  #define PEELING ${SURFACE.peeling}.0
  const float WALL_SIZE[ ${LAYERS.length} ] = float[]( ${LAYERS.map((l) => l.size.toFixed(2)).join(', ')} );
  const bool WALL_MIX[ ${LAYERS.length} ] = bool[]( ${LAYERS.map((l) => l.mix).join(', ')} );
  struct Skin { vec3 tone; vec3 relief; float rough; };

  // Picture rows start at the top and the height of a wall starts at the bottom, so v is turned.
  vec3 wallUv( vec3 at ) { return vec3( at.x, - at.y, at.z ); }
  vec3 wallRelief( vec3 at ) { return reliefOf( texture( walls_d, wallUv( at ) ).xy ); }

  // The caller passes the change per pixel, because it is not defined inside a branch.
  Skin skinAt( vec2 metres, int id, float seed, vec2 px, vec2 py ) {
    vec3 at = wallUv( vec3( metres / WALL_SIZE[ id ] + vec2( seed * 7.3, 0.0 ), float( id ) ) );
    vec2 dx = px / WALL_SIZE[ id ], dy = py / WALL_SIZE[ id ];
    vec4 c;
    vec2 d;
    if ( WALL_MIX[ id ] ) {
      // Two copies with different shifts, chosen by slow noise. No place shows the same picture again in a row.
      float k = vnoise( metres * 0.37 + seed * 40.0 ) * 8.0;
      float i = floor( k );
      vec3 a = at + vec3( sin( vec2( 3.0, 7.0 ) * i ), 0.0 ), b = at + vec3( sin( vec2( 3.0, 7.0 ) * ( i + 1.0 ) ), 0.0 );
      float f = smoothstep( 0.25, 0.75, k - i );
      c = mix( textureGrad( walls_c, a, dx, dy ), textureGrad( walls_c, b, dx, dy ), f );
      d = mix( textureGrad( walls_d, a, dx, dy ).xy, textureGrad( walls_d, b, dx, dy ).xy, f );
    } else {
      c = textureGrad( walls_c, at, dx, dy );
      d = textureGrad( walls_d, at, dx, dy ).xy;
    }
    return Skin( c.rgb * 2.0, reliefOf( d ), c.a );
  }
`

export async function loadWalls(anisotropy, most = 1024) {
  const [colour, detail] = await Promise.all([read('walls_c', most), read('walls_d', most)])
  const { tone, relief } = packWalls(colour.data, detail.data)
  const c = layers(tone, colour.width, THREE.RGBAFormat, anisotropy)
  c.colorSpace = THREE.SRGBColorSpace
  const d = layers(relief, detail.width, THREE.RGFormat, anisotropy)
  return { uniforms: { walls_c: { value: c }, walls_d: { value: d } }, pars: PARS }
}

/** The surface of all walls. `vSurf` is the layer with the seed of the house, and how much water runs over this place. */
export const WALL = {
  // Eyes get used to the orange lamps and still see the paint of a house. Without this, green, pink and white walls are all brown.
  neutral: 0.5,
  // A tile has the water in `wet`, see tiles/pack.js, and a room in `surf`. The missing one is 0.
  vertexPars: 'attribute vec2 surf;\nattribute float wet;\nvarying vec2 vM;\nvarying vec2 vSurf;',
  vertex: 'vM = uv; vSurf = surf + vec2( 0.0, wet );',
  pars: 'varying vec2 vM;\nvarying vec2 vSurf;',
  surface: /* glsl */ `
    int layer = int( vSurf.x );
    float seed = clamp( ( fract( vSurf.x ) - 0.05 ) / 0.9, 0.0, 1.0 );
    bool plastered = layer < 3;
    vec2 px = dFdx( vM ), py = dFdy( vM );
    Skin skin = skinAt( vM, layer, seed, px, py );
    float above = vWPos.y - lfGround( vWPos.xz );
    float slow = fbm( vM * 0.21 + seed * 31.0 );
    float cloud = fbm( vM * vec2( 0.9, 0.5 ) + seed * 17.0 );

    // Old plaster comes off first where splashed water freezes.
    if ( plastered && layer != 2 && seed > 0.45 && above < 2.6 ) {
      float bare = smoothstep( 0.0, 0.1, cloud * 0.75 + ( seed - 0.45 ) * 0.42 - above * 0.17 - 0.34 );
      if ( bare > 0.0 ) {
        Skin old = skinAt( vM, 2, seed, px, py );
        skin = Skin( mix( skin.tone, old.tone * vec3( 0.88, 0.84, 0.78 ), bare ), mix( skin.relief, old.relief, bare ), mix( skin.rough, old.rough, bare ) );
      }
    }

    diffuseColor.rgb *= skin.tone;
    // Paint fades unevenly over a large wall.
    float grey = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
    diffuseColor.rgb = mix( vec3( grey ), diffuseColor.rgb, 0.78 + 0.26 * slow );
    diffuseColor.rgb *= mix( 0.72, 1.2, slow ) * mix( 0.88, 1.1, cloud );
    if ( plastered && seed > 0.001 ) {
      // Repairs have a sharp outline and another shade.
      float patchwork = smoothstep( 0.7, 0.72, vnoise( vM * vec2( 0.5, 0.75 ) + seed * 57.0 ) );
      diffuseColor.rgb *= 1.0 + patchwork * ( fract( seed * 13.0 ) - 0.62 ) * 0.34;
    }
    // Water runs down in narrow lines below sills, gutters and ledges.
    float line = vnoise( vec2( vM.x * 11.0 + seed * 9.0, vM.y * 0.45 ) ) * 0.65 + vnoise( vec2( vM.x * 31.0, vM.y * 0.8 ) ) * 0.35;
    float wet = vSurf.y * smoothstep( 0.62 - 0.34 * vSurf.y, 0.86, line + 0.12 );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.5, 0.5, 0.48 ), wet * 0.8 );
    // Damp and splashed dirt near the ground.
    float low = 1.0 - smoothstep( 0.1, 0.9 + 1.5 * cloud, above );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.62, 0.58, 0.53 ), low * ( 0.55 + 0.45 * line ) );
    occlusion = mix( 1.0, 0.62, 1.0 - smoothstep( 0.0, 0.8, above ) );
    roughnessFactor = clamp( mix( 0.55, 1.0, skin.rough ) - wet * 0.2, 0.3, 1.0 );

    vec3 relief = skin.relief;
    // Grain for a viewer who stands next to the wall.
    float close = 1.0 - smoothstep( 2.5, 7.0, length( vViewPosition ) );
    if ( close > 0.0 ) {
      vec3 at = wallUv( vec3( vM * 1.9, ROUGHCAST ) );
      relief.xy += ( textureGrad( walls_d, at, px * 1.9, py * 1.9 ).xy - 0.5 ) * 0.5 * close;
      diffuseColor.rgb *= mix( vec3( 1.0 ), 0.35 + 1.3 * textureGrad( walls_c, at, px * 1.9, py * 1.9 ).ggg, close * 0.4 );
    }
    normal = bump( normal, relief, vM, 1.0 );
  `,
}
