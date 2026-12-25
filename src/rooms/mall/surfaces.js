import * as THREE from 'three'
import { lit } from '../../light/LightField.js'
import { LATTICE } from './lamps.js'

/** Kinds of surface in a hall. `screen` is a picture with its own light. The steps of an escalator move up or down. */
export const COVER = { plain: 0, marble: 1, ceiling: 2, brass: 3, stucco: 4, screen: 5, stepsUp: 6, stepsDown: 7, planks: 8, folds: 9, mesh: 10, fluted: 11, slabs: 12, bands: 13, concrete: 14, tiles: 15, plates: 16 }

const vec2 = (v) => `vec2( ${v.map((n) => n.toFixed(2)).join(', ')} )`

const PARS = /* glsl */ `
  varying vec2 vM;
  varying float vCover;
  /** 1 on a lamp of the ceiling and 0 beside it. */
  float ceilingLamp( vec2 at, float blur ) {
    vec2 c = abs( fract( at / ${vec2(LATTICE.step)} ) - 0.5 ) * ${vec2(LATTICE.step)} - ${vec2(LATTICE.half)};
    return 1.0 - smoothstep( - blur, blur, max( c.x, c.y ) );
  }
  /** A ceiling of long tilted panels, with a lamp hidden behind one edge of each. The result is the light in the gap, the light that falls on the panel and the shade of the panel. */
  vec3 foldedCeiling( vec2 at, float blur ) {
    vec2 q = vec2( 0.9 * at.x + 0.436 * at.y, 0.9 * at.y - 0.436 * at.x ) / vec2( 6.8, 2.7 );
    q.x += 0.39 * floor( q.y );
    vec2 cell = floor( q ), f = fract( q );
    float open = mix( f.x, 1.0 - f.x, step( 0.5, hash21( cell ) ) );
    float gap = 0.32 * open - 0.03, far = f.y * 2.7;
    float light = 1.0 - smoothstep( gap - blur, gap + blur + 0.001, far );
    return vec3( light, open * exp( - max( far - gap, 0.0 ) / 0.5 ), hash21( cell + 7.0 ) );
  }
  /** A white ceiling with curved grooves: the depth in a groove, and the distance to the nearest small round lamp. */
  vec2 bandedCeiling( vec2 at, float blur ) {
    float f = fract( length( at - vec2( 14.0, -34.0 ) ) / 3.4 ) * 3.4;
    float groove = smoothstep( - blur, blur, f - 0.1 ) * ( 1.0 - smoothstep( - blur, blur, f - 1.0 ) );
    vec2 c = ( fract( at / ${vec2(LATTICE.step)} ) - 0.5 ) * ${vec2(LATTICE.step)};
    return vec2( groove, length( c ) );
  }
  /** Eeden has a new part with wood on the ceiling, and an older one. The upper floor is like the older one. */
  bool isNewPart( vec2 at, float y ) {
    return at.x > -9.0 && y < hallHeights.x + hallStorey;
  }
  /** A square lamp at the places of the other lamps, or beside them by a share of the distance between two lamps. */
  float squareLamp( vec2 at, vec2 size, vec2 beside, float blur ) {
    vec2 c = abs( fract( at / ${vec2(LATTICE.step)} + beside ) - 0.5 ) * ${vec2(LATTICE.step)} - size;
    return 1.0 - smoothstep( - blur, blur, max( c.x, c.y ) );
  }
  /** 1 on a dark line of the floor from a to b. */
  float inlay( vec2 at, vec2 a, vec2 b, float px ) {
    vec2 way = normalize( b - a );
    float far = abs( dot( at - a, vec2( way.y, - way.x ) ) );
    return ( 1.0 - smoothstep( 0.05 - px * 0.5, 0.05 + px * 0.5, far ) ) * min( 1.0, 0.1 / px );
  }
`

// The floor and the brass do not mirror the real picture. They mirror the lamps of the ceiling, whose places are known.
const SURFACE = /* glsl */ `
  int cover = int( vCover + 0.5 );
  vec2 hallAt = hallPlace( vWPos );
  vec3 hallWay = normalize( vWPos - cameraPosition );
  if ( cover == ${COVER.planks} ) {
    // Pairs of stone tiles that turn by a quarter from one pair to the next.
    vec2 pair = floor( hallAt / 1.2 );
    vec2 inPair = hallAt - pair * 1.2;
    vec2 along = mod( pair.x + pair.y, 2.0 ) < 0.5 ? inPair : inPair.yx;
    vec2 tile = vec2( along.x / 1.2, along.y / 0.6 );
    float px = fwidth( hallAt.x ) + fwidth( hallAt.y );
    vec2 edge = vec2( 0.6 - abs( along.x - 0.6 ), 0.3 - abs( fract( tile.y ) * 0.6 - 0.3 ) );
    float seam = ( 1.0 - smoothstep( 0.002, 0.004 + px, min( edge.x, edge.y ) ) ) * ( 1.0 - smoothstep( 0.02, 0.12, px ) );
    float tone = hash21( pair * 2.0 + floor( tile.y ) + 3.0 );
    float veins = fbm( vec2( along.x * 0.9, along.y * 7.0 ) + tone * 60.0 );
    diffuseColor.rgb *= mix( vec3( 0.86, 0.86, 0.88 ), vec3( 1.08, 1.03, 0.97 ), tone ) * ( 0.72 + 0.52 * veins ) * ( 1.0 - 0.18 * seam );
    roughnessFactor = 0.5;
    vec3 back = vec3( hallWay.x, abs( hallWay.y ), hallWay.z );
    float ceiling = hallHeights.z + hallStorey * floor( ( vWPos.y - hallHeights.x ) / hallStorey );
    float far = ( ceiling - vWPos.y ) / max( back.y, 0.03 );
    vec2 hit = hallPlace( vWPos + back * far );
    float open = step( hallOpening.x, hit.x ) * step( hit.x, hallOpening.z ) * step( hallOpening.y, hit.y ) * step( hit.y, hallOpening.w );
    float mirror = 0.035 + 0.45 * pow( 1.0 - back.y, 4.0 );
    float lamp = foldedCeiling( hit, 0.5 + 0.12 * far ).x * ( 1.0 - open ) * ( 1.0 - smoothstep( 14.0, 40.0, far ) );
    totalEmissiveRadiance += vec3( 1.0, 0.98, 0.94 ) * mirror * ( 0.5 * lamp + 0.25 ) * ( 1.0 - seam );
  } else if ( cover == ${COVER.folds} ) {
    float px = fwidth( hallAt.x ) + fwidth( hallAt.y );
    vec3 fold = foldedCeiling( hallAt, 0.012 + 0.6 * px );
    diffuseColor.rgb *= 0.8 + 0.2 * fold.z;
    totalEmissiveRadiance += fold.x * vec3( 1.0, 0.97, 0.9 ) + ( 1.0 - fold.x ) * diffuseColor.rgb * ( 0.06 + 0.4 * fold.y );
  } else if ( cover == ${COVER.mesh} ) {
    // White metal with small holes and light behind it.
    vec2 hole = fract( vM / 0.035 ) - 0.5;
    float px = fwidth( vM.x ) + fwidth( vM.y );
    float dots = ( 1.0 - smoothstep( 0.22, 0.3, length( hole ) ) ) * ( 1.0 - smoothstep( 0.01, 0.03, px ) );
    diffuseColor.rgb *= 1.0 - 0.25 * dots;
    totalEmissiveRadiance += diffuseColor.rgb * 0.1;
  } else if ( cover == ${COVER.slabs} ) {
    // Large white tiles with thin grey veins, and long dark lines across them.
    float px = fwidth( hallAt.x ) + fwidth( hallAt.y ) + 0.001;
    vec2 tile = hallAt / vec2( 1.2, 0.6 );
    vec2 edge = ( 0.5 - abs( fract( tile ) - 0.5 ) ) * vec2( 1.2, 0.6 );
    float seam = ( 1.0 - smoothstep( 0.002, 0.004 + px, min( edge.x, edge.y ) ) ) * ( 1.0 - smoothstep( 0.02, 0.12, px ) );
    float tone = hash21( floor( tile ) + 5.0 );
    float vein = abs( fbm( hallAt * 1.7 + tone * 30.0 ) - 0.5 );
    float dark = max( inlay( hallAt, vec2( -14.0, 13.0 ), vec2( 39.0, 31.0 ), px ), inlay( hallAt, vec2( -8.0, 33.0 ), vec2( 30.0, 16.0 ), px ) );
    dark = max( dark, max( inlay( hallAt, vec2( 14.0, 15.0 ), vec2( 39.0, 27.5 ), px ), inlay( hallAt, vec2( -14.0, 32.0 ), vec2( -8.0, 62.0 ), px ) ) );
    diffuseColor.rgb *= ( 0.95 + 0.07 * tone ) * ( 1.0 - 0.1 * ( 1.0 - smoothstep( 0.0, 0.035, vein ) ) ) * ( 1.0 - 0.13 * seam ) * ( 1.0 - 0.88 * dark );
    roughnessFactor = 0.5;
    vec3 back = vec3( hallWay.x, abs( hallWay.y ), hallWay.z );
    // The floors have different distances, and each one has a ceiling at the same height above it.
    float far = ( hallHeights.z - hallHeights.x - 0.2 ) / max( back.y, 0.03 );
    vec2 hit = bandedCeiling( hallPlace( vWPos + back * far ), 0.1 + 0.08 * far );
    float spread = 0.03 + 0.0015 * far * far;
    float lamp = exp( - hit.y * hit.y / spread ) * min( 1.0, 0.08 / spread ) * ( 1.0 - smoothstep( 14.0, 40.0, far ) );
    float mirror = 0.03 + 0.4 * pow( 1.0 - back.y, 4.0 );
    totalEmissiveRadiance += vec3( 1.0, 0.97, 0.92 ) * mirror * ( 2.4 * lamp + 0.36 - 0.12 * hit.x ) * ( 1.0 - 0.5 * seam );
  } else if ( cover == ${COVER.tiles} ) {
    // Light tiles in the new part, wide beige ones in the old part and small ones on the upper floor.
    float px = fwidth( hallAt.x ) + fwidth( hallAt.y ) + 0.001;
    bool isNew = isNewPart( hallAt, vWPos.y ), isUp = vWPos.y > hallHeights.x + hallStorey;
    float size = isUp ? 0.3 : 0.6;
    vec2 tile = hallAt / size;
    vec2 edge = ( 0.5 - abs( fract( tile ) - 0.5 ) ) * size;
    float seam = ( 1.0 - smoothstep( 0.003, 0.005 + px, min( edge.x, edge.y ) ) ) * ( 1.0 - smoothstep( 0.02, 0.12, px ) );
    float tone = mix( hash21( floor( tile ) + 9.0 ), 0.5, smoothstep( 0.1, 0.5, px ) );
    diffuseColor.rgb *= isNew ? vec3( 0.95, 0.95, 0.94 ) : isUp ? vec3( 0.92, 0.85, 0.74 ) : vec3( 0.82, 0.69, 0.54 );
    diffuseColor.rgb *= ( 0.94 + 0.09 * tone ) * ( isNew ? 1.0 : 0.92 + 0.16 * fbm( hallAt * 2.3 + tone * 20.0 ) ) * ( 1.0 - 0.17 * seam );
    roughnessFactor = 0.5;
    vec3 back = vec3( hallWay.x, abs( hallWay.y ), hallWay.z );
    float far = ( hallHeights.z - hallHeights.x - 0.2 ) / max( back.y, 0.03 );
    float lamp = squareLamp( hallPlace( vWPos + back * far ), vec2( 0.3 ), vec2( 0.0 ), 0.3 + 0.08 * far ) * ( 1.0 - smoothstep( 14.0, 40.0, far ) );
    float mirror = 0.03 + 0.38 * pow( 1.0 - back.y, 4.0 );
    totalEmissiveRadiance += vec3( 1.0, 0.96, 0.9 ) * mirror * ( 0.6 * lamp + ( isNew ? 0.16 : 0.3 ) ) * ( 1.0 - 0.5 * seam );
  } else if ( cover == ${COVER.plates} ) {
    float px = fwidth( hallAt.x ) + fwidth( hallAt.y );
    float lamp = squareLamp( hallAt, vec2( 0.3 ), vec2( 0.0 ), 0.01 + px * 0.5 );
    if ( isNewPart( hallAt, vWPos.y ) ) {
      // Slats of dark wood with gaps between them.
      float slat = abs( fract( hallAt.x / 0.14 ) - 0.5 );
      float gap = mix( smoothstep( 0.3, 0.36, slat ), 0.32, smoothstep( 0.02, 0.1, px ) );
      float grain = fbm( vec2( floor( hallAt.x / 0.14 ) * 3.7, hallAt.y * 0.8 ) );
      diffuseColor.rgb = vec3( 0.2, 0.085, 0.045 ) * ( 0.7 + 0.6 * grain ) * ( 1.0 - 0.8 * gap );
      totalEmissiveRadiance += ( 1.0 - lamp ) * diffuseColor.rgb * 0.25;
    } else {
      vec2 edge = abs( fract( hallAt / 0.6 ) - 0.5 );
      float vent = squareLamp( hallAt, vec2( 0.3 ), vec2( 0.5, 0.25 ), 0.01 + px * 0.5 );
      float tube = squareLamp( hallAt, vec2( 0.6, 0.04 ), vec2( 0.5, 0.65 ), 0.005 + px * 0.5 );
      diffuseColor.rgb *= ( 1.0 - 0.25 * smoothstep( 0.48, 0.49, max( edge.x, edge.y ) ) * ( 1.0 - smoothstep( 0.02, 0.2, px ) ) ) * ( 1.0 - 0.72 * vent );
      lamp = max( lamp, tube );
      totalEmissiveRadiance += ( 1.0 - lamp ) * diffuseColor.rgb * 0.12;
    }
    totalEmissiveRadiance += lamp * vec3( 1.3, 1.24, 1.12 );
  } else if ( cover == ${COVER.bands} ) {
    float px = fwidth( hallAt.x ) + fwidth( hallAt.y );
    vec2 band = bandedCeiling( hallAt, 0.01 + 0.5 * px );
    float lamp = 1.0 - smoothstep( 0.1 - px * 0.5, 0.1 + px * 0.5, band.y );
    diffuseColor.rgb *= 1.0 - ( 0.34 + 0.1 * vnoise( hallAt * 22.0 ) * ( 1.0 - smoothstep( 0.02, 0.08, px ) ) ) * band.x;
    totalEmissiveRadiance += lamp * vec3( 2.2, 2.1, 1.9 ) + diffuseColor.rgb * ( 0.16 + 0.25 * exp( - band.y * 3.0 ) );
  } else if ( cover == ${COVER.concrete} ) {
    vec2 at = vec2( vWPos.x + vWPos.z, vWPos.y );
    float joint = abs( fract( vWPos.y / 2.45 ) - 0.5 ) * 2.45;
    diffuseColor.rgb *= ( 0.6 + 0.72 * fbm( at * vec2( 3.4, 1.3 ) ) ) * ( 0.9 + 0.2 * vnoise( at * 19.0 ) ) * ( 1.0 - 0.3 * ( 1.0 - smoothstep( 0.004, 0.02, joint ) ) );
  } else if ( cover == ${COVER.fluted} ) {
    float px = fwidth( vM.x );
    float groove = 0.5 + 0.5 * cos( vM.x * 78.5 );
    diffuseColor.rgb *= ( 0.8 + 0.4 * fbm( vM * vec2( 3.0, 1.2 ) ) ) * ( 1.0 - 0.38 * smoothstep( 0.55, 1.0, groove ) * ( 1.0 - smoothstep( 0.02, 0.06, px ) ) );
  } else if ( cover == ${COVER.marble} ) {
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
