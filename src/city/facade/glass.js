import * as THREE from 'three'
import { lit } from '../../light/LightField.js'
import { HOME_VIEW } from './homeView.js'
import { SHOP_VIEW } from './shopView.js'

/** Light above this value, or below 0, is a shop window with goods. */
const SHOP = 1.1
/** A seed from 1 to 2 is an office. The rest of the room follows from its fraction. See shopKinds.js for the seeds of shops. */
export const OFFICE = 1

// Each window traces the view ray into a box-shaped room behind it. This gives depth and
// parallax without any interior geometry. Things near the glass are flat pictures at a small depth.
const PARS = /* glsl */ `
  varying vec4 vWin;
  varying vec2 vPane;
  varying vec3 vWN;
  ${HOME_VIEW}
  ${SHOP_VIEW}
`

const TILT = /* glsl */ `
  vec3 wallN = normalize( vWN );
  vec3 wallT = normalize( cross( vec3( 0, 1, 0 ), wallN ) );
  {
    // Old panes are not flat, and each sash hangs a little differently. The reflections break at the bars.
    vec2 q = vPane * vWin.xy;
    vec2 sash = vec2( hash21( vec2( vWin.z * 97.0, floor( vPane.x * 2.0 ) ) ), hash21( vec2( vWin.z * 41.0, floor( vPane.x * 2.0 ) + 3.0 ) ) ) - 0.5;
    vec2 wave = vec2( vnoise( q * 2.6 + vWin.z * 60.0 ), vnoise( q * 2.2 + vWin.z * 35.0 + 9.0 ) ) - 0.5;
    vec2 tilt = sash * 0.05 + wave * 0.05;
    normal = normalize( normal + ( viewMatrix * vec4( wallT * tilt.x + vec3( 0, 1, 0 ) * tilt.y, 0.0 ) ).xyz );
  }
`

const ROOM = /* glsl */ `
  {
    float seed = vWin.z, on = abs( vWin.w );
    bool shop = vWin.w < 0.0 || on > ${SHOP.toFixed(1)};
    vec3 V = normalize( vWPos - cameraPosition );
    vec3 d = vec3( dot( V, wallT ), V.y, - dot( V, wallN ) );
    d.z = max( d.z, 0.02 );
    vec2 at = ( vPane - 0.5 ) * vWin.xy;
    // Street light that falls on things near the glass, so a dark window is not black.
    vec3 street = fieldAt( vWPos + wallN * 0.8 ).color;
    float foot = sqrt( length( dFdx( at ) ) * length( dFdy( at ) ) );
    // A shop of an unknown kind sells gifts.
    vec3 seen = shop || seed >= ${OFFICE.toFixed(1)}
      ? shopView( at, d, distance( vWPos, cameraPosition ) * d.z, foot, vWin.xy, seed < ${OFFICE.toFixed(1)} ? 2.0 + seed : seed, on, street )
      : homeView( at, d, vWin.xy, seed, on, street );
    float fresnel = 1.0 - 0.75 * pow( 1.0 - clamp( - dot( V, wallN ), 0.0, 1.0 ), 3.0 );
    totalEmissiveRadiance += seen * fresnel;
  }
`

/** The most rows of windows that are open at one time, see src/windowGuests. */
export const MOST_OPEN = 4
const [VARYINGS, PLACE] = ['varying vec4 vWin;\nvarying vec2 vPane;\nvarying vec3 vWN;', 'vWin = win; vPane = uv; vWN = normalize( mat3( modelMatrix ) * normal );']
const GLASS = { color: '#05070b', roughness: 0.05, envMapIntensity: 1.8 }

/**
 * `opened` is the box { low, high } around one window whose glass is not drawn, because a real room is behind it.
 * `rows` are the same for rows of windows: the middle of a row and the direction along it, both as x and z, and half of its
 * length, its lower and its upper end and the number of its kind of shop, because a window beside or above it can belong to
 * somebody else. A row of length 0 is closed. The corners of such glass fall on one point.
 */
export function windowMaterial(field, { shop_fronts, shop_rooms }) {
  const opened = { low: { value: new THREE.Vector3(1, 1, 1) }, high: { value: new THREE.Vector3(-1, -1, -1) } }
  const rows = { places: { value: Array.from({ length: MOST_OPEN }, () => new THREE.Vector4()) }, sizes: { value: Array.from({ length: MOST_OPEN }, () => new THREE.Vector4()) } }
  const material = lit(new THREE.MeshStandardMaterial(GLASS), field, {
    vertexPars: `attribute vec4 win;\nuniform vec3 openedLow, openedHigh;\nuniform vec4 rowPlaces[ ${MOST_OPEN} ];\nuniform vec4 rowSizes[ ${MOST_OPEN} ];\n${VARYINGS}`,
    vertex: `${PLACE}
      if ( all( greaterThan( vWPos, openedLow ) ) && all( lessThan( vWPos, openedHigh ) ) ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
      for ( int i = 0; i < ${MOST_OPEN}; i ++ ) {
        vec2 off = vWPos.xz - rowPlaces[ i ].xy, along = rowPlaces[ i ].zw;
        vec4 size = rowSizes[ i ];
        if ( win.w > ${SHOP.toFixed(1)} && floor( mod( win.z, 32.0 ) ) == size.w &&  abs( dot( off, along ) ) < size.x && abs( off.x * along.y - off.y * along.x ) < 0.15 && vWPos.y > size.y && vWPos.y < size.z ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
      }`,
    pars: PARS,
    surface: TILT,
    emissive: ROOM,
    uniforms: { openedLow: opened.low, openedHigh: opened.high, rowPlaces: rows.places, rowSizes: rows.sizes, shopFronts: shop_fronts, shopRooms: shop_rooms },
  })
  Object.assign(material.userData, { opened, rows })
  return material
}

/** The depth of what shopView shows. Without it, people in the room would be behind the picture of its far wall. */
const DEPTH = /* glsl */ `
  float grows = 1.0 + seenAt / distance( vWPos, cameraPosition );
  #ifdef USE_REVERSED_DEPTH_BUFFER
    gl_FragDepth = ( gl_FragCoord.z + projectionMatrix[ 2 ][ 2 ] ) / grows - projectionMatrix[ 2 ][ 2 ];
  #else
    gl_FragDepth = 0.5 + 0.5 * ( ( 2.0 * gl_FragCoord.z - 1.0 + projectionMatrix[ 2 ][ 2 ] ) / grows - projectionMatrix[ 2 ][ 2 ] );
  #endif
`

/**
 * The same windows in three layers, for a place with real people behind the glass: the `room` without its pictures of guests, with
 * the depth of each thing in it, the `glass` in front of the people with its reflections, and the `cover`, which is the usual window
 * and disappears slowly. All three together look like the usual window. `vBox` and `vInner` are described in windowGuests/places.js.
 */
export function openWindowMaterials(field, { shop_fronts, shop_rooms }) {
  const layer = (options, { pars = PARS, emissive = ROOM, box = false }) => {
    const more = box ? '\nvarying vec4 vBox;\nvarying vec2 vInner;' : ''
    return lit(new THREE.MeshStandardMaterial({ ...GLASS, ...options }), field, {
      vertexPars: `attribute vec4 win;\n${VARYINGS}${box ? `\nattribute vec4 box;\nattribute vec2 inner;${more}` : ''}`,
      vertex: PLACE + (box ? ' vBox = box; vInner = inner;' : ''),
      pars: (box ? `#define GUESTS_ROOM\nuniform mat4 projectionMatrix;${more}` : '') + pars,
      surface: TILT,
      emissive,
      uniforms: { shopFronts: shop_fronts, shopRooms: shop_rooms },
    })
  }
  const room = layer({}, { box: true, emissive: ROOM + DEPTH })
  const { onBeforeCompile, customProgramCacheKey } = room
  room.onBeforeCompile = (shader) => {
    onBeforeCompile(shader)
    // The glass in front has all reflections and the light that is lost in it.
    shader.fragmentShader = shader.fragmentShader.replace('* fresnel;', ';').replace('#include <opaque_fragment>', 'outgoingLight = totalEmissiveRadiance;\n#include <opaque_fragment>')
  }
  room.customProgramCacheKey = () => `room|${customProgramCacheKey()}`
  const glass = layer({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, { emissive: `{ vec3 V = normalize( vWPos - cameraPosition ); diffuseColor.a = 0.75 * pow( 1.0 - clamp( - dot( V, wallN ), 0.0, 1.0 ), 3.0 ); }` })
  /** Each row disappears at its own time. */
  const cover = () => layer({ transparent: true, depthWrite: false }, {})
  return { room, glass, cover }
}
