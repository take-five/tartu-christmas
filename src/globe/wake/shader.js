import * as THREE from 'three'
import { LANTERNS, DIR, place } from '../../square/layout.js'
import { FIELD_PARS } from '../../light/LightField.js'
import { DISTRICTS, EDGE, SQUARE } from './districts.js'

/** The few lamps that burn in the frozen square. They lead from the arch to the town hall: [u, v, metres of light]. */
const GUIDES = [...LANTERNS.filter(({ u, v }) => (v < 0 ? [10, 42, 74, 106] : [-8, 58, 90]).includes(u)).map(({ u, v }) => [u, v, 7]), [138, 5.1, 5], [138, 12.1, 5], [-31, 0, 8]]

const num = (v) => v.toFixed(4)
const vec2 = ([a, b]) => `vec2( ${num(a)}, ${num(b)} )`
/** The square of the distance to one lamp, for its metres of light. A list in the shader would be copied for each pixel, so there is a line for each lamp. */
const toGuide = ([u, v, r]) => `d = xz - ${vec2(place(u, v))}; least = min( least, dot( d, d ) * mix( ${num(1 / r ** 2)}, ${num(1 / 1.6 ** 2)}, tight ) );`

/** One wave for all materials: [reach, hold, climb, star] of each district, the share of the rest of the town, and 1 for a player who wants no flashes. */
export const wakeUniforms = {
  wkWave: { value: DISTRICTS.map(() => new THREE.Vector4()) },
  wkRest: { value: 0 },
  wkCalm: { value: 0 },
  /** The height of the ground below the tree, see wakeField(). */
  wkFoot: { value: 0 },
}

/** Sends the state of Wake.js to the materials. */
export function showWake({ districts, rest }) {
  districts.forEach(({ reach, hold, climb, star }, i) => wakeUniforms.wkWave.value[i].set(reach, hold, climb, star))
  wakeUniforms.wkRest.value = rest
}

const [ORIGIN_X, ORIGIN_Z] = place(0, 0)

/** `awakeAt` is the formula of Wake.shareAt(), with a soft front of the wave. */
export const WAKE_PARS = /* glsl */ `
  uniform vec4 wkWave[ ${DISTRICTS.length} ];
  uniform float wkRest, wkCalm, wkFoot;
  vec2 wkSquare( vec2 xz ) {
    vec2 d = xz - vec2( ${num(ORIGIN_X)}, ${num(ORIGIN_Z)} );
    return vec2( dot( d, ${vec2(DIR)} ), dot( d, ${vec2([-DIR[1], DIR[0]])} ) );
  }
  float wkArea( vec2 uv, vec2 middle, vec2 size, float corner ) {
    vec2 q = abs( uv - middle ) - size + corner;
    float outside = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - corner;
    return smoothstep( 0.0, ${num(EDGE)}, - outside );
  }
  /** x: how much a place is awake. y: how much it belongs to a district. z: metres behind the front of the wave. \`late\` is a delay in metres. */
  vec3 wakeOf( vec2 xz, float late ) {
    if ( wkRest > 0.999 ) return vec3( 1.0, 0.0, 999.0 );
    vec3 found = vec3( wkRest, 0.0, 999.0 );
    vec2 uv = wkSquare( xz );
    ${DISTRICTS.map(({ middle, half, corner, from }, i) => /* glsl */ `{
      float area = wkArea( uv, ${vec2(middle)}, ${vec2(half)}, ${num(corner)} );
      float behind = wkWave[ ${i} ].x - distance( xz, ${vec2(from)} ) - late;
      found.x = max( found.x, area * wkWave[ ${i} ].y * smoothstep( 0.0, 5.0, behind ) );
      found.y = max( found.y, area );
      if ( area > 0.0 ) found.z = behind;
    }`).join('\n')}
    return found;
  }
  vec3 wkKept = vec3( - 1.0 );
  /** wakeOf() without a delay. All places that one pixel or one corner asks for are within 1 m, so the first answer is for all of them. */
  vec3 wakeHere( vec2 xz ) {
    if ( wkKept.x < 0.0 ) wkKept = wakeOf( xz, 0.0 );
    return wkKept;
  }
  float awakeAt( vec2 xz ) { return wakeHere( xz ).x; }
  /** The light of the few lamps that burn while the square sleeps. \`tight\` is 1 for the lamp itself. */
  float guideAt( vec2 xz, float tight ) {
    float least = 1e6;
    vec2 d;
    ${GUIDES.map(toGuide).join('\n    ')}
    return exp( - least );
  }
  /** How bright a lamp is. Outside the districts quiet lamps burn while the town sleeps. */
  float litAt( vec2 xz ) {
    vec3 wake = wakeHere( xz );
    if ( wake.x > 0.999 ) return 1.0;
    if ( wake.y == 0.0 ) return max( wake.x, 0.5 );
    return max( wake.x, max( mix( 0.5, 0.0, wake.y ), wake.y * smoothstep( 0.2, 0.7, guideAt( xz, 1.0 ) ) ) );
  }
  /** The tree lights up from its foot to its star, after the wave. 1 at all other places. */
  float climbAt( vec3 at, float soft ) {
    float near = 1.0 - smoothstep( ${num(SQUARE.last.reach)}, ${num(SQUARE.last.reach)} + soft * 12.0 + 0.01, distance( at.xz, ${vec2(SQUARE.last.at)} ) );
    if ( near == 0.0 || wkRest > 0.999 ) return 1.0;
    float up = ( at.y - wkFoot ) / ${num(SQUARE.last.height)};
    float lit = up > 1.0 ? wkWave[ 0 ].w : smoothstep( up, up + 0.05 + soft, wkWave[ 0 ].z * ( 1.05 + soft ) );
    return mix( 1.0, max( lit, wkRest ), near );
  }
  /** A lamp or a window flares up for a moment when the wave reaches it. */
  float flareOf( vec3 wake ) { return ( 1.0 - wkCalm ) * wake.y * exp( - max( 0.0, wake.z ) * 0.13 ); }
`

/** The light field with the sleep of the town: the lamps give no light, or little and cold light, until the wave comes. */
export const WAKE_FIELD = `${WAKE_PARS}\n${FIELD_PARS.replace('FieldLight fieldAt(', 'FieldLight townAt(')}
  FieldLight fieldAt( vec3 worldPos ) {
    FieldLight here = townAt( worldPos );
    vec3 wake = wakeHere( worldPos.xz );
    if ( wake.x < 0.999 ) {
      float grey = dot( here.color, vec3( 0.3, 0.59, 0.11 ) );
      float guide = wake.y > 0.0 ? wake.y * guideAt( worldPos.xz, 0.0 ) : 0.0;
      vec3 asleep = vec3( 0.4, 0.58, 1.12 ) * grey * mix( 0.42, 0.13, wake.y ) + here.color * guide * 0.8;
      here.color = mix( asleep, here.color, wake.x );
    }
    if ( wkWave[ 0 ].w < 1.0 ) here.color *= climbAt( worldPos, 0.4 );
    // A band of gold on the snow and the walls runs ahead of the lamps.
    float front = ( wake.z - 1.0 ) / 5.0;
    if ( abs( front ) < 3.0 ) here.color += vec3( 3.4, 1.7, 0.45 ) * wake.y * exp( - front * front ) * mix( 1.0, 0.15, wkCalm ) * wkWave[ 0 ].y;
    return here;
  }
`

/** Makes everything that reads the light field sleep and wake. Call it before the first material is made. */
export function wakeField(field, ground) {
  wakeUniforms.wkFoot.value = ground(...SQUARE.last.at)
  Object.assign(field.uniforms, wakeUniforms)
  field.pars = WAKE_FIELD
}
