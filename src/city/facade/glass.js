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

/**
 * `opened` is the box { low, high } around one window whose glass is not drawn, because a real room is behind it.
 * The corners of that glass fall on one point.
 */
export function windowMaterial(field, { shop_fronts, shop_rooms }) {
  const opened = { low: { value: new THREE.Vector3(1, 1, 1) }, high: { value: new THREE.Vector3(-1, -1, -1) } }
  const material = lit(new THREE.MeshStandardMaterial({ color: '#05070b', roughness: 0.05, envMapIntensity: 1.8 }), field, {
    vertexPars: 'attribute vec4 win;\nuniform vec3 openedLow, openedHigh;\nvarying vec4 vWin;\nvarying vec2 vPane;\nvarying vec3 vWN;',
    vertex: `vWin = win; vPane = uv; vWN = normalize( mat3( modelMatrix ) * normal );
      if ( all( greaterThan( vWPos, openedLow ) ) && all( lessThan( vWPos, openedHigh ) ) ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );`,
    pars: PARS,
    surface: TILT,
    emissive: ROOM,
    uniforms: { openedLow: opened.low, openedHigh: opened.high, shopFronts: shop_fronts, shopRooms: shop_rooms },
  })
  material.userData.opened = opened
  return material
}
