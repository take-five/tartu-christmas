import * as THREE from 'three'
import { rng } from '../../../random.js'
import { BRIGHT, LAMPS, REACH } from '../lamps.js'

/** What a piece is made of. The shader below knows the numbers. */
export const WOOD = 0
export const FELT = 1
export const SNOW = 2
export const TILES = 3
export const GLOSS = 4
export const GOLD = 5
/** Light from inside, for windows. */
export const GLOW = 6
/** A small lamp that becomes brighter and darker. */
export const BULB = 7

const SIZE = 128

/** A soft noise that repeats, with four different layers. */
function noiseTexture() {
  const random = rng(7)
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let layer = 0; layer < 4; layer++) {
    const sum = new Float32Array(SIZE * SIZE)
    for (const [cells, share] of [[8, 0.4], [16, 0.3], [32, 0.2], [64, 0.1]]) {
      const grid = Float32Array.from({ length: cells * cells }, random)
      const at = (i, j) => grid[(j % cells) * cells + (i % cells)]
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const [u, v] = [(x / SIZE) * cells, (y / SIZE) * cells]
        const [i, j] = [Math.floor(u), Math.floor(v)]
        const [a, b] = [u - i, v - j].map((t) => t * t * (3 - 2 * t))
        sum[y * SIZE + x] += share * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b)
      }
    }
    sum.forEach((v, k) => { data[k * 4 + layer] = v * 255 })
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/** One material for painted wood, felt, snow and the rest, so that a whole town is one draw call. */
export function createFinish(map = null) {
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.6, envMapIntensity: 0.9 })
  const uniforms = { time: { value: 0 }, noiseMap: { value: noiseTexture() }, lamps: { value: LAMPS.map((l) => new THREE.Vector4(...l.at, l.reach ?? REACH)) }, lampColours: { value: LAMPS.map((l) => new THREE.Color(l.colour).multiplyScalar(l.power * BRIGHT)) } }
  material.uniforms = uniforms
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
        attribute float finish;
        varying float vFinish;
        varying vec3 vToy, vToyNormal, vWarm;
        varying vec2 vSlope;
        #ifdef USE_SKINNING
          uniform vec4 lamps[ ${LAMPS.length} ];
          uniform vec3 lampColours[ ${LAMPS.length} ];
          // The same rule as warmAt in lamps.js.
          vec3 warmAt( vec3 p, vec3 n ) {
            vec3 sum = vec3( 0.0 );
            for ( int i = 0; i < ${LAMPS.length}; i ++ ) {
              vec3 to = lamps[ i ].xyz - p;
              float d = length( to );
              float k = max( 0.0, 1.0 - d / lamps[ i ].w );
              sum += lampColours[ i ] * k * k * ( 0.35 + 0.65 * max( 0.0, dot( n, to / d ) ) );
            }
            return sum;
          }
        #else
          attribute vec3 warm;
        #endif`)
      .replace('#include <skinning_vertex>', /* glsl */ `#include <skinning_vertex>
        vToy = position;
        vToyNormal = normal;
        vFinish = finish;
        vSlope = uv;
        #ifdef USE_SKINNING
          vWarm = warmAt( transformed, normalize( objectNormal ) );
        #else
          vWarm = warm;
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        uniform sampler2D noiseMap;
        uniform float time;
        varying float vFinish;
        varying vec3 vToy, vToyNormal, vWarm;
        varying vec2 vSlope;
        vec4 noiseAt( vec3 p ) {
          vec3 w = pow( abs( vToyNormal ), vec3( 4.0 ) );
          w /= w.x + w.y + w.z;
          return texture2D( noiseMap, p.zy ) * w.x + texture2D( noiseMap, p.xz ) * w.y + texture2D( noiseMap, p.xy ) * w.z;
        }
        float hash( vec3 p ) {
          p = fract( p * 0.3183099 + vec3( 0.71, 0.113, 0.419 ) );
          p *= 17.0;
          return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
        }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        int kind = int( vFinish + 0.5 );
        // The height of the surface in metres, for small bumps.
        float bump = 0.0;
        float rough = 0.42;
        if ( kind == ${WOOD} ) {
          // Long strokes of a brush.
          vec4 n = noiseAt( vToy * vec3( 0.75, 0.11, 0.75 ) );
          vec4 spots = noiseAt( vToy * 0.09 );
          diffuseColor.rgb *= 0.8 + 0.28 * n.r + 0.16 * spots.g;
          bump = n.r * 0.035;
          rough = 0.38 + 0.3 * n.b;
        } else if ( kind == ${FELT} ) {
          vec4 n = noiseAt( vToy * 1.7 );
          vec4 fine = noiseAt( vToy * 5.3 );
          diffuseColor.rgb *= 0.62 + 0.42 * n.r + 0.34 * fine.g;
          bump = n.g * 0.02 + fine.r * 0.012;
          rough = 1.0;
        } else if ( kind == ${SNOW} ) {
          vec4 n = noiseAt( vToy * 0.21 );
          vec4 fine = noiseAt( vToy * 1.9 );
          diffuseColor.rgb *= 0.9 + 0.12 * n.r;
          bump = n.g * 0.12 + fine.r * 0.018;
          rough = 0.85;
        } else if ( kind == ${TILES} ) {
          // Rows of round shingles. Each second row moves by half a shingle.
          float row = floor( vSlope.y / 0.55 );
          vec2 cell = vec2( fract( vSlope.x / 0.7 + 0.5 * mod( row, 2.0 ) ), fract( vSlope.y / 0.55 ) );
          float lip = 0.42 - sqrt( max( 0.0, 0.25 - pow( cell.x - 0.5, 2.0 ) ) ) * 0.8;
          float below = smoothstep( lip - 0.05, lip + 0.07, cell.y );
          vec4 n = noiseAt( vToy * 0.6 );
          diffuseColor.rgb *= ( 0.52 + 0.48 * below ) * ( 0.75 + 0.5 * n.r );
          bump = 0.07 * below * ( 1.0 - 0.6 * cell.y );
          rough = 0.55;
        } else if ( kind == ${GLOSS} ) rough = 0.12;
        else if ( kind == ${GOLD} ) rough = 0.3;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = kind == ${GOLD} ? 1.0 : 0.0;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition );
          vec3 r1 = cross( dy, normal ), r2 = cross( normal, dx );
          float det = dot( dx, r1 );
          // Far away one pixel covers many bumps, and they would flicker.
          float near = 1.0 / ( 1.0 + dot( vViewPosition, vViewPosition ) * 0.002 );
          vec3 slope = sign( det ) * ( dFdx( bump ) * r1 + dFdy( bump ) * r2 ) * near;
          normal = normalize( max( abs( det ), 1e-9 ) * normal - slope );
        }`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        vec3 toEye = normalize( vViewPosition );
        float edge = 1.0 - saturate( dot( normal, toEye ) );
        totalEmissiveRadiance += vWarm * diffuseColor.rgb;
        if ( kind == ${FELT} ) totalEmissiveRadiance += diffuseColor.rgb * pow( edge, 2.5 ) * ( vec3( 0.22, 0.26, 0.4 ) + vWarm * 0.7 );
        else if ( kind == ${SNOW} ) {
          totalEmissiveRadiance += vec3( 0.05, 0.075, 0.15 ) * edge;
          // Glitter: a grain shines only from some directions, so it sparkles when the player moves.
          vec3 grain = floor( vToy * 34.0 );
          float d = length( vViewPosition );
          float luck = hash( grain );
          float shine = fract( luck * 57.0 + dot( toEye, vec3( 5.1, 9.3, 7.7 ) ) * 2.2 );
          vec3 inGrain = fract( vToy * 34.0 ) - 0.5;
          float spark = step( 0.955, luck ) * smoothstep( 0.86, 1.0, shine ) * smoothstep( 0.5, 0.1, length( inGrain ) );
          totalEmissiveRadiance += spark * ( 1.0 - smoothstep( 7.0, 20.0, d ) ) * mix( vec3( 0.8, 1.0, 1.7 ), vec3( 1.9, 1.3, 0.8 ), step( 0.985, luck ) ) * 1.6;
        } else if ( kind == ${GLOW} ) {
          totalEmissiveRadiance = diffuseColor.rgb * ( 1.15 - 0.4 * edge );
          diffuseColor.rgb *= 0.05;
        } else if ( kind == ${BULB} ) {
          float phase = hash( floor( vToy * 2.0 ) ) * 6.28;
          // The middle is white hot and the edge has the colour of the glass.
          totalEmissiveRadiance = ( diffuseColor.rgb * 1.1 + pow( 1.0 - edge, 5.0 ) * 0.75 ) * ( 0.95 + 0.4 * sin( time * 1.7 + phase ) );
          diffuseColor.rgb *= 0.1;
        }`)
  }
  return material
}
