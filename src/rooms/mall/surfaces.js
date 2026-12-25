import * as THREE from 'three'
import { lit } from '../../light/LightField.js'
import { LATTICE } from './lamps.js'

/** Kinds of surface in a hall. `screen` is a picture with its own light. The steps of an escalator move up or down. */
export const COVER = { plain: 0, marble: 1, ceiling: 2, brass: 3, stucco: 4, screen: 5, stepsUp: 6, stepsDown: 7 }

const vec2 = (v) => `vec2( ${v.map((n) => n.toFixed(2)).join(', ')} )`

const PARS = /* glsl */ `
  varying vec2 vM;
  varying float vCover;
  /** 1 on a lamp of the ceiling and 0 beside it. */
  float ceilingLamp( vec2 at, float blur ) {
    vec2 c = abs( fract( at / ${vec2(LATTICE.step)} ) - 0.5 ) * ${vec2(LATTICE.step)} - ${vec2(LATTICE.half)};
    return 1.0 - smoothstep( - blur, blur, max( c.x, c.y ) );
  }
`

// The floor and the brass do not mirror the real picture. They mirror the lamps of the ceiling, whose places are known.
const SURFACE = /* glsl */ `
  int cover = int( vCover + 0.5 );
  vec2 hallAt = hallPlace( vWPos );
  vec3 hallWay = normalize( vWPos - cameraPosition );
  if ( cover == ${COVER.marble} ) {
    vec2 tile = hallAt / 0.45;
    float px = fwidth( tile.x ) + fwidth( tile.y );
    vec2 edge = abs( fract( tile ) - 0.5 );
    float seam = smoothstep( 0.485, 0.495, max( edge.x, edge.y ) ) * ( 1.0 - smoothstep( 0.02, 0.2, px ) );
    float tone = mix( hash21( floor( tile ) ), 0.5, smoothstep( 0.4, 1.5, px ) );
    diffuseColor.rgb *= mix( vec3( 0.78, 0.7, 0.58 ), vec3( 1.06, 1.04, 1.0 ), tone ) * ( 0.88 + 0.24 * fbm( hallAt * 3.0 + tone * 40.0 ) );
    diffuseColor.rgb *= 1.0 - 0.4 * seam;
    roughnessFactor = 0.5;
    vec3 back = vec3( hallWay.x, abs( hallWay.y ), hallWay.z );
    float ceiling = hallHeights.z + hallStorey * floor( ( vWPos.y - hallHeights.x ) / hallStorey );
    float far = ( ceiling - vWPos.y ) / max( back.y, 0.03 );
    vec2 hit = hallPlace( vWPos + back * far );
    float open = step( hallOpening.x, hit.x ) * step( hit.x, hallOpening.z ) * step( hallOpening.y, hit.y ) * step( hit.y, hallOpening.w );
    float mirror = 0.05 + 0.5 * pow( 1.0 - back.y, 4.0 );
    float lamp = ceilingLamp( hit, 0.2 + 0.05 * far ) * ( 1.0 - open ) * ( 1.0 - smoothstep( 14.0, 40.0, far ) );
    totalEmissiveRadiance += vec3( 1.0, 0.95, 0.86 ) * mirror * ( 0.9 * lamp + 0.16 ) * ( 1.0 - seam );
  } else if ( cover == ${COVER.ceiling} ) {
    vec2 edge = abs( fract( hallAt / 0.6 ) - 0.5 );
    float px = fwidth( hallAt.x ) + fwidth( hallAt.y );
    diffuseColor.rgb *= 1.0 - 0.3 * smoothstep( 0.48, 0.49, max( edge.x, edge.y ) ) * ( 1.0 - smoothstep( 0.02, 0.2, px ) );
    float lamp = ceilingLamp( hallAt, 0.01 + px * 0.5 );
    totalEmissiveRadiance += lamp * vec3( 1.25, 1.18, 1.05 ) + ( 1.0 - lamp ) * diffuseColor.rgb * 0.1;
  } else if ( cover == ${COVER.brass} ) {
    vec3 back = reflect( hallWay, inverseTransformDirection( normal, viewMatrix ) );
    float seen = 0.3 + 0.5 * smoothstep( - 0.2, 0.7, back.y ) + 0.7 * pow( vnoise( vec2( atan( back.x, back.z ) * 4.0, back.y * 5.0 + vWPos.y ) ), 3.0 );
    totalEmissiveRadiance += diffuseColor.rgb * seen;
    diffuseColor.rgb *= 0.35;
    roughnessFactor = 0.4;
  } else if ( cover == ${COVER.stucco} ) {
    diffuseColor.rgb *= 0.8 + 0.4 * fbm( vM * 2.2 );
  } else if ( cover == ${COVER.screen} ) {
    totalEmissiveRadiance += diffuseColor.rgb;
    diffuseColor.rgb = vec3( 0.0 );
  } else if ( cover >= ${COVER.stepsUp} ) {
    float tread = fract( vM.y / 0.4 + ( cover == ${COVER.stepsUp} ? - 1.0 : 1.0 ) * hallHeights.w * 1.25 );
    float groove = 0.75 + 0.25 * step( 0.5, fract( vM.x / 0.03 ) );
    diffuseColor.rgb *= ( tread < 0.5 ? groove : 0.35 ) * ( 1.0 - 0.6 * smoothstep( 0.94, 0.98, tread ) );
    roughnessFactor = 0.5;
  }
`

/** Everything in a hall but the glass and the goods in the shops, in one material. */
export const hallMaterial = (field) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), field, {
  vertexPars: 'attribute vec2 surf;\nvarying vec2 vM;\nvarying float vCover;',
  vertex: 'vM = uv; vCover = surf.x;',
  pars: PARS,
  surface: SURFACE,
  // As in small rooms, a colour above 1 is light.
  emissive: 'totalEmissiveRadiance += max( vColor.rgb - 1.0, 0.0 );\ndiffuseColor.rgb = min( diffuseColor.rgb, 1.0 );',
})
