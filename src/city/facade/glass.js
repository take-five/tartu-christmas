import * as THREE from 'three'
import { lit } from '../../light/LightField.js'

/** Light above this value, or below 0, is a shop window with goods. */
const SHOP = 1.1
/** A seed from 1 to 2 is an office with pale walls and white light. The rest of the room follows from its fraction. */
export const OFFICE = 1

// Each window traces the view ray into a box-shaped room behind it. This gives depth and
// parallax without any interior geometry. Things near the glass are flat pictures at a small depth.
const PARS = /* glsl */ `
  varying vec4 vWin;
  varying vec2 vPane;
  varying vec3 vWN;

  /** Goods on a step behind a shop window. x and y in metres from the lower corner, rgb is the colour and a the cover. */
  vec4 goods( vec2 p, float seed ) {
    float i = floor( p.x / 0.3 );
    vec2 h = vec2( hash21( vec2( i, seed * 91.0 ) ), hash21( vec2( i + 7.0, seed * 53.0 ) ) );
    vec2 q = vec2( ( fract( p.x / 0.3 ) - 0.5 - 0.2 * ( h.y - 0.5 ) ) * 0.3, p.y );
    float tall = 0.12 + 0.3 * h.x;
    float wide = 0.045 + 0.06 * fract( h.y * 5.0 );
    float up = clamp( q.y / tall, 0.0, 1.0 );
    // Half width at each height: a box, a cone, a vase or a bottle.
    float reach = h.y < 0.35 ? wide : h.y < 0.55 ? wide * mix( 1.3, 0.08, up ) : h.y < 0.78 ? wide * ( 0.62 + 0.45 * sin( up * 5.2 + 0.4 ) ) : wide * mix( 0.75, 0.24, smoothstep( 0.55, 0.72, up ) );
    float side = q.x / reach;
    float body = smoothstep( 1.0, 0.94, abs( side ) ) * step( q.y, tall );
    vec3 colour = mix( vec3( 0.5, 0.4, 0.28 ), 0.36 + 0.2 * cos( 6.283 * ( h.x * 1.7 + vec3( 0.0, 0.12, 0.24 ) ) ), 0.65 );
    colour = mix( colour, vec3( 0.42, 0.09, 0.06 ), step( 0.8, h.x ) );
    // A ribbon or a label.
    colour = mix( colour, vec3( 0.68, 0.6, 0.45 ), step( abs( up - 0.42 ), 0.12 ) * step( 0.45, fract( h.x * 9.0 ) ) );
    float shade = h.y < 0.35 ? 0.75 + 0.35 * step( 0.3, side ) : 0.45 + 0.75 * sqrt( max( 0.0, 1.0 - side * side ) );
    return vec4( colour * shade, body * step( 0.0, q.y ) * step( 0.12, h.x ) );
  }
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
    vec3 room = vec3( max( 1.7, vWin.x * 0.75 ), 1.6, ( shop ? 4.0 : 3.2 ) + 2.0 * fract( seed * 7.7 ) );
    vec2 at = ( vPane - 0.5 ) * vWin.xy;
    vec3 p = vec3( at, 0.0 );
    p.x += ( fract( seed * 3.1 ) - 0.5 ) * 0.8;
    p.y -= 0.1;
    vec3 inv = 1.0 / ( d + vec3( 1e-5 ) );
    float tx = ( sign( d.x ) * room.x - p.x ) * inv.x;
    float ty = ( sign( d.y ) * room.y - p.y ) * inv.y;
    float tz = room.z * inv.z;
    float t = min( tx, min( ty, tz ) );
    vec3 h = p + d * t;
    vec3 wall = mix( vec3( 0.75, 0.6, 0.42 ), vec3( 0.42, 0.52, 0.5 ), fract( seed * 5.3 ) );
    wall = mix( wall, vec3( 0.62, 0.3, 0.22 ), step( 0.8, fract( seed * 37.0 ) ) );
    bool office = seed >= ${OFFICE.toFixed(1)};
    if ( office ) wall = mix( vec3( 0.74, 0.76, 0.72 ), vec3( 0.6, 0.63, 0.6 ), fract( seed * 5.3 ) );
    if ( t == ty ) wall = office ? vec3( d.y > 0.0 ? 0.9 : 0.22 ) : d.y > 0.0 ? vec3( 0.85, 0.8, 0.7 ) : vec3( 0.28, 0.17, 0.1 ) * ( 0.75 + 0.5 * step( 0.5, fract( h.x * 3.0 ) ) );
    else {
      // Furniture or shelves stand against the walls. A picture hangs above them.
      vec2 w = t == tz ? h.xy : h.zy;
      float kind = fract( seed * 29.0 );
      if ( kind < ( shop ? 0.3 : 0.35 ) ) {
        vec2 g = w * vec2( 4.2, 2.6 ) + seed * 40.0;
        vec2 f = fract( g );
        float books = step( 0.14, f.y ) * step( f.y, 0.35 + 0.6 * hash21( floor( g * vec2( 3.0, 1.0 ) ) ) );
        float pick = hash21( floor( g * vec2( 3.0, 1.0 ) ) + 2.0 );
        vec3 spine = mix( vec3( 0.42, 0.3, 0.2 ), 0.32 + 0.22 * cos( 6.283 * ( pick + vec3( 0.0, 0.16, 0.3 ) ) ), 0.7 ) * ( 0.6 + 0.6 * fract( pick * 7.0 ) );
        float rack = step( w.y, 0.75 );
        wall = mix( wall, mix( vec3( 0.1, 0.055, 0.03 ), spine * vec3( 0.95, 0.7, 0.5 ), books ), rack );
      } else if ( shop && kind < 0.65 ) {
        // Clothes on a rail, with boxes on a shelf above.
        float i = floor( w.x * 9.0 ), k = hash21( vec2( i, seed * 13.0 ) );
        vec3 dye = mix( vec3( 0.5, 0.43, 0.35 ), 0.3 + 0.18 * cos( 6.283 * ( k + vec3( 0.0, 0.15, 0.35 ) ) ), 0.7 ) * ( 0.6 + 0.4 * sin( fract( w.x * 9.0 ) * 3.14 ) );
        wall = mix( wall, dye, step( w.y, 0.12 ) * step( - 0.75 - 0.4 * k, w.y ) );
        wall = mix( wall, vec3( 0.4, 0.29, 0.18 ) * ( 0.6 + 0.5 * hash21( vec2( floor( w.x * 2.6 ), 5.0 ) ) ), step( abs( w.y - 0.52 ), 0.13 ) * step( 0.1, fract( w.x * 2.6 ) ) );
      } else {
        wall = mix( wall, vec3( 0.13, 0.07, 0.04 ), step( w.y, - 0.72 + 0.3 * step( 0.3, sin( w.x * 2.1 + seed * 30.0 ) ) ) );
        vec2 f = abs( w - vec2( ( kind - 0.7 ) * 2.0, 0.32 ) ) - vec2( 0.34, 0.24 );
        float frame = max( f.x, f.y );
        wall = mix( wall, frame > - 0.04 ? vec3( 0.16, 0.1, 0.05 ) : vec3( 0.3, 0.42, 0.4 ) * ( 0.6 + 0.8 * vnoise( w * 9.0 + seed * 99.0 ) ), step( frame, 0.0 ) );
      }
    }
    vec3 lamp = vec3( ( fract( seed * 11.0 ) - 0.5 ) * 1.2, 1.05, room.z * 0.5 );
    float fall = 1.0 / ( 0.5 + dot( h - lamp, h - lamp ) * 0.55 );
    vec3 tone = mix( vec3( 1.0, 0.46, 0.14 ), vec3( 1.0, 0.72, 0.42 ), fract( seed * 17.0 ) );
    if ( office ) tone = mix( vec3( 0.86, 1.0, 0.94 ), vec3( 1.0, 0.95, 0.72 ), fract( seed * 17.0 ) );
    vec3 inner = wall * tone * fall * 1.75;
    // The lamp itself, as a round shade.
    vec3 toLamp = lamp - p;
    float miss = length( toLamp - d * dot( toLamp, d ) );
    inner += tone * 0.7 * smoothstep( 0.17, 0.13, miss ) * step( dot( toLamp, d ), t );

    // Street light that falls on things near the glass, so a dark window is not black.
    vec3 street = fieldAt( vWPos + wallN * 0.8 ).color;
    vec3 light = tone * on;
    vec3 seen = inner * on;
    vec2 q = at + d.xy * ( 0.12 / d.z );
    float low = - vWin.y * 0.5;

    if ( shop ) {
      vec2 g = at + d.xy * ( 0.5 / d.z );
      g.y -= low + 0.22;
      vec4 item = goods( g + vec2( 40.0, 0.0 ), seed );
      float spot = 0.55 + 0.6 * vnoise( vec2( g.x * 2.0, seed * 77.0 ) );
      vec3 cloth = mix( vec3( 0.5, 0.42, 0.32 ), vec3( 0.35, 0.05, 0.05 ), step( 0.5, fract( seed * 61.0 ) ) );
      vec3 lit = mix( tone, vec3( 1.0 ), 0.25 ) * on * spot + street * 0.12;
      seen = mix( seen, cloth * lit * 0.5 * ( 0.8 + 0.2 * sin( g.x * 40.0 ) ), step( g.y, 0.0 ) );
      seen = mix( seen, item.rgb * lit * 1.5, item.a );
      // A string of small lights hangs along the top.
      float sag = 0.1 * abs( sin( q.x * 2.6 ) );
      vec2 dot2 = vec2( ( fract( q.x / 0.13 ) - 0.5 ) * 0.13, q.y - vWin.y * 0.5 + 0.14 + sag );
      seen += vec3( 1.0, 0.62, 0.25 ) * 2.6 * exp( - dot( dot2, dot2 ) * 6000.0 );
    } else {
      float kind = fract( seed * 23.0 );
      float side = abs( q.x ) / ( vWin.x * 0.5 );
      float fold = 0.72 + 0.28 * sin( q.x * 48.0 + 2.0 * sin( q.y * 2.0 + seed * 40.0 ) );
      float cover = 0.0;
      float lace = 0.0;
      if ( kind < 0.34 ) cover = smoothstep( 0.0, 0.03, side - 0.56 - 0.07 * q.y ) ;
      else if ( kind < 0.52 ) { cover = smoothstep( 0.0, 0.02, q.y - vWin.y * ( 0.45 - 0.75 * fract( seed * 71.0 ) ) ); fold = 0.92; }
      else if ( kind < 0.62 ) cover = 1.0;
      else if ( kind < 0.82 ) { lace = 0.62 + 0.2 * sin( q.x * 240.0 ) * sin( q.y * 240.0 ) + 0.12 * sin( q.x * 31.0 + sin( q.y * 31.0 ) ); lace *= step( q.y, vWin.y * 0.12 ); }
      vec3 dye = mix( vec3( 0.82, 0.78, 0.7 ), 0.42 + 0.16 * cos( 6.283 * ( fract( seed * 83.0 ) + vec3( 0.0, 0.2, 0.4 ) ) ), step( 0.6, fract( seed * 67.0 ) ) );
      vec3 cloth = dye * fold * ( light * 0.55 + street * 0.16 );
      seen = mix( seen, cloth, cover );
      seen = mix( seen, vec3( 0.85 ) * fold * ( light * 0.6 + street * 0.16 ), lace );
      // Things on the sill. In December many homes have a candle arch or a paper star.
      float sill = q.y - low - 0.09;
      float deco = fract( seed * 131.0 );
      if ( deco < 0.24 ) {
        for ( int i = - 3; i <= 3; i ++ ) {
          float x = float( i ) * 0.078;
          float top = 0.17 + ( 3.0 - abs( float( i ) ) ) * 0.055;
          vec2 c = vec2( q.x - x, sill - top );
          seen = mix( seen, vec3( 0.75, 0.65, 0.5 ) * ( 0.35 + street * 0.15 ), step( abs( c.x ), 0.008 ) * step( abs( c.y + 0.045 ), 0.04 ) );
          seen += vec3( 1.0, 0.56, 0.2 ) * ( 3.2 * exp( - dot( c * vec2( 1.5, 1.0 ), c * vec2( 1.5, 1.0 ) ) * 9000.0 ) + 0.14 * exp( - dot( c, c ) * 160.0 ) );
        }
        float arch = abs( length( vec2( q.x, sill * 1.15 + 0.02 ) ) - 0.25 );
        seen = mix( seen, vec3( 0.2, 0.1, 0.05 ), step( arch, 0.014 ) * step( 0.0, sill ) );
      } else if ( deco < 0.36 ) {
        vec2 c = q - vec2( 0.0, vWin.y * 0.18 );
        float a = atan( c.x, c.y );
        float ray = abs( fract( a / 6.283 * 7.0 ) - 0.5 ) * 2.0;
        float edge = mix( 0.09, 0.21, ray );
        float inside = smoothstep( edge, edge - 0.012, length( c ) );
        vec3 paper = mix( vec3( 1.0, 0.72, 0.4 ), vec3( 0.95, 0.14, 0.07 ), step( 0.5, fract( seed * 19.0 ) ) );
        seen = mix( seen, paper * ( 0.75 + 0.45 * step( 0.5, fract( a / 6.283 * 7.0 ) ) ), inside );
      } else if ( deco < 0.6 ) {
        // A pot with a plant.
        vec2 c = q - vec2( ( fract( seed * 9.0 ) - 0.5 ) * vWin.x * 0.6, low + 0.09 );
        float leaf = step( length( ( c - vec2( 0.0, 0.27 ) ) * vec2( 1.0, 0.8 ) ), 0.09 + 0.07 * vnoise( vec2( atan( c.x, c.y - 0.27 ) * 3.0, seed * 40.0 ) ) );
        float pot = step( abs( c.x ), 0.05 + 0.15 * c.y ) * step( c.y, 0.14 );
        seen = mix( seen, vec3( 0.09, 0.15, 0.06 ) * ( light * 0.4 + street * 0.12 + 0.02 ), leaf );
        seen = mix( seen, vec3( 0.55, 0.25, 0.14 ) * ( light * 0.4 + street * 0.14 + 0.02 ), pot );
      }
    }
    float fresnel = 1.0 - 0.75 * pow( 1.0 - clamp( - dot( V, wallN ), 0.0, 1.0 ), 3.0 );
    totalEmissiveRadiance += seen * fresnel;
  }
`

/**
 * `opened` is the box { low, high } around one window whose glass is not drawn, because a real room is behind it.
 * The corners of that glass fall on one point.
 */
export function windowMaterial(field) {
  const opened = { low: { value: new THREE.Vector3(1, 1, 1) }, high: { value: new THREE.Vector3(-1, -1, -1) } }
  const material = lit(new THREE.MeshStandardMaterial({ color: '#05070b', roughness: 0.05, envMapIntensity: 1.8 }), field, {
    vertexPars: 'attribute vec4 win;\nuniform vec3 openedLow, openedHigh;\nvarying vec4 vWin;\nvarying vec2 vPane;\nvarying vec3 vWN;',
    vertex: `vWin = win; vPane = uv; vWN = normalize( mat3( modelMatrix ) * normal );
      if ( all( greaterThan( vWPos, openedLow ) ) && all( lessThan( vWPos, openedHigh ) ) ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );`,
    pars: PARS,
    surface: TILT,
    emissive: ROOM,
    uniforms: { openedLow: opened.low, openedHigh: opened.high },
  })
  material.userData.opened = opened
  return material
}
