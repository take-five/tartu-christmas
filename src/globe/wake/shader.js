import * as THREE from 'three'
import { FIELD_PARS } from '../../light/LightField.js'
import { HALF, MIDDLE, SIZE } from './WakeMap.js'
import { SQUARE } from './districts.js'

const num = (v) => v.toFixed(4)
const vec2 = ([a, b]) => `vec2( ${num(a)}, ${num(b)} )`
/** A map of WakeMap.js for the graphics card. */
function pictureOf(data, size) {
  const picture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  Object.assign(picture, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true })
  return picture
}
/** One point for the whole town, for the pictures of the surroundings that the page draws before the first frame. */
const EVERYWHERE = { awake: pictureOf(new Uint8Array([255, 255, 255, 0]), 1), asleep: pictureOf(new Uint8Array([0, 0, 255, 0]), 1) }

/** One wave for all materials. */
export const wakeUniforms = {
  wkMap: { value: EVERYWHERE.asleep },
  /** [reach, hold, climb, star], see Wake.js. */
  wkWave: { value: new THREE.Vector4() },
  /** Where the wave starts: x, z, and the width of its front. */
  wkFrom: { value: new THREE.Vector3(0, 0, 1) },
  /** 1 when nothing sleeps. */
  wkOver: { value: 0 },
  /** 1 for a player who wants no flashes. */
  wkCalm: { value: 0 },
  /** The height of the ground below the tree, see wakeField(). */
  wkFoot: { value: 0 },
}

let sent = null
let shown = -1
/** Sends the state of Wake.js to the materials. */
export function showWake({ map, reach, hold, climb, star, stage, isOver }) {
  sent ??= pictureOf(map.data, SIZE)
  if (shown !== map.version) sent.needsUpdate = true
  shown = map.version
  wakeUniforms.wkMap.value = sent
  wakeUniforms.wkWave.value.set(reach, hold, climb, star)
  if (stage) wakeUniforms.wkFrom.value.set(...stage.district.from, stage.wave.wide)
  wakeUniforms.wkOver.value = isOver ? 1 : 0
}

/** Shows the whole town in one state until the next showWake(): 'awake' or 'asleep'. */
export function showAll(state) {
  wakeUniforms.wkMap.value = EVERYWHERE[state]
  wakeUniforms.wkWave.value.set(9999, 1, state === 'awake' ? 1 : 0, state === 'awake' ? 1 : 0)
  wakeUniforms.wkOver.value = state === 'awake' ? 1 : 0
}

/** `awakeAt` is the formula of Wake.shareAt(), with a soft front of the wave. */
export const WAKE_PARS = /* glsl */ `
  uniform sampler2D wkMap;
  uniform vec4 wkWave;
  uniform vec3 wkFrom;
  uniform float wkOver, wkCalm, wkFoot;
  /** The channels of WakeMap.js. All places that one pixel or one corner asks for are within 1 m, so the first answer is for all of them. */
  vec4 wkKept = vec4( - 1.0 );
  vec4 wkPoint( vec2 xz ) {
    if ( wkKept.x < 0.0 ) wkKept = texture2D( wkMap, ( xz - ${vec2(MIDDLE)} ) * ${num(0.5 / HALF)} + 0.5 );
    return wkKept;
  }
  /** x: how much a place is awake. y: how dark it is while it sleeps. z: metres behind the front of the wave. w: how much this wave changes it. \`late\` is a delay in metres. */
  vec4 wakeOf( vec2 xz, float late ) {
    if ( wkOver > 0.5 ) return vec4( 1.0, 0.0, 999.0, 0.0 );
    vec4 here = wkPoint( xz );
    float behind = ( wkWave.x - distance( xz, wkFrom.xy ) - late ) / wkFrom.z;
    return vec4( mix( here.r, here.g, wkWave.y * smoothstep( 0.0, 5.0, behind ) ), here.b, behind, max( 0.0, here.g - here.r ) );
  }
  vec4 wakeHere( vec2 xz ) { return wakeOf( xz, 0.0 ); }
  float awakeAt( vec2 xz ) { return wakeHere( xz ).x; }
  /** The light of the few lamps that burn while the square sleeps. \`tight\` is 1 for the lamp itself. */
  float guideAt( vec2 xz, float tight ) {
    float wide = wkPoint( xz ).a;
    return tight > 0.5 ? pow( wide, 19.0 ) : wide;
  }
  /** How bright a lamp is. Outside the districts quiet lamps burn while the town sleeps. */
  float litAt( vec2 xz ) {
    vec4 wake = wakeHere( xz );
    if ( wake.x > 0.999 ) return 1.0;
    return max( wake.x, max( 0.5 - 0.5 * wake.y, smoothstep( 0.2, 0.7, guideAt( xz, 1.0 ) ) ) );
  }
  /** The tree lights up from its foot to its star, after the wave. 1 at all other places. */
  float climbAt( vec3 at, float soft ) {
    float near = 1.0 - smoothstep( ${num(SQUARE.last.reach)}, ${num(SQUARE.last.reach)} + soft * 12.0 + 0.01, distance( at.xz, ${vec2(SQUARE.last.at)} ) );
    if ( near == 0.0 || wkOver > 0.5 ) return 1.0;
    float up = ( at.y - wkFoot ) / ${num(SQUARE.last.height)};
    float lit = up > 1.0 ? wkWave.w : smoothstep( up, up + 0.05 + soft, wkWave.z * ( 1.05 + soft ) );
    return mix( 1.0, lit, near );
  }
  /** A lamp or a window flares up for a moment when the wave reaches it. */
  float flareOf( vec4 wake ) { return ( 1.0 - wkCalm ) * wake.w * exp( - max( 0.0, wake.z ) * 0.13 ); }
`

/** The light field with the sleep of the town: the lamps give no light, or little and cold light, until the wave comes. */
export const WAKE_FIELD = `${WAKE_PARS}\n${FIELD_PARS.replace('FieldLight fieldAt(', 'FieldLight townAt(')}
  FieldLight fieldAt( vec3 worldPos ) {
    FieldLight here = townAt( worldPos );
    vec4 wake = wakeHere( worldPos.xz );
    if ( wake.x < 0.999 ) {
      float grey = dot( here.color, vec3( 0.3, 0.59, 0.11 ) );
      float guide = guideAt( worldPos.xz, 0.0 );
      vec3 asleep = vec3( 0.4, 0.58, 1.12 ) * grey * mix( 0.42, 0.13, wake.y ) + here.color * guide * 0.8;
      here.color = mix( asleep, here.color, wake.x );
    }
    if ( wkWave.w < 1.0 ) here.color *= climbAt( worldPos, 0.4 );
    // A band of gold on the snow and the walls runs ahead of the lamps.
    float front = ( wake.z - 1.0 ) / 5.0;
    if ( wake.w > 0.0 && abs( front ) < 3.0 ) here.color += vec3( 3.4, 1.7, 0.45 ) * wake.w * exp( - front * front ) * mix( 1.0, 0.15, wkCalm );
    return here;
  }
`

/** Makes everything that reads the light field sleep and wake. Call it before the first material is made. */
export function wakeField(field, ground) {
  wakeUniforms.wkFoot.value = ground(...SQUARE.last.at)
  Object.assign(field.uniforms, wakeUniforms)
  field.pars = WAKE_FIELD
}
