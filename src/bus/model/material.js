import * as THREE from 'three'
import { FIELD_PARS, lit } from '../../light/LightField.js'
import { BUS, DOORS, FRONT, REAR } from '../size.js'
import { SHEET } from './sheet.js'

const WHEEL_Y = 0.48
const HINGE = (BUS.width / 2 - 0.05).toFixed(3)

// `part` is { kind, move, pivot, side } of the corner. `state` is { doors, wheel angle, steering, row of the sheet } of the bus,
// and `mood` is { brakes, light inside, whether the player is on board, warning lights }.
const MOVES = /* glsl */ `
  attribute vec4 part;
  attribute vec4 state;
  attribute vec4 mood;
  varying float vKind;
  varying vec3 vBus, vBusN;
  varying vec2 vShow;
  varying vec4 vMood;
  varying float vRow;
  varying vec3 vEye;
  vec3 turned( vec3 v ) {
    float a = state.y;
    v.yz = vec2( cos( a ) * v.y + sin( a ) * v.z, cos( a ) * v.z - sin( a ) * v.y );
    if ( part.z < 0.0 ) { float s = state.z; v.xz = vec2( cos( s ) * v.x - sin( s ) * v.z, sin( s ) * v.x + cos( s ) * v.z ); }
    return v;
  }
  /** A door leaf turns into the bus around its outer edge. */
  vec3 swung( vec3 v ) {
    float a = smoothstep( 0.0, 1.0, state.x ) * 1.48;
    v.xz = vec2( cos( a ) * v.x + part.w * sin( a ) * v.z, cos( a ) * v.z - part.w * sin( a ) * v.x );
    return v;
  }
  vec3 moved( vec3 p ) {
    if ( part.y > 1.5 ) { vec3 hub = vec3( part.w * 1.08, ${WHEEL_Y}, part.z ); return hub + turned( p - hub ); }
    if ( part.y > 0.5 ) { vec3 hinge = vec3( ${HINGE}, 0.0, part.z ); return hinge + swung( p - hinge ); }
    return p;
  }
`

/** Adds the moving parts to a material that already reads the light field. */
function moving(material) {
  const before = material.onBeforeCompile
  const key = material.customProgramCacheKey
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${MOVES}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif ( part.y > 1.5 ) objectNormal = turned( objectNormal ); else if ( part.y > 0.5 ) objectNormal = swung( objectNormal );')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed = moved( transformed );
        vKind = part.x; vBus = position; vBusN = objectNormal; vShow = uv; vMood = mood; vRow = state.w;
        vEye = transpose( mat3( instanceMatrix ) ) * ( cameraPosition - instanceMatrix[ 3 ].xyz );`)
  }
  material.customProgramCacheKey = () => `bus|${key()}`
  return material
}

const PARS = /* glsl */ `
  varying float vKind;
  varying vec3 vBus, vBusN;
  varying vec2 vShow;
  varying vec4 vMood;
  varying float vRow;
  varying vec3 vEye;
`

const LOOK = /* glsl */ `
  uniform sampler2D signs, news;
  /** Light of a display with round lamps. From afar the lamps melt together. */
  vec3 leds( vec2 at, vec2 count, bool mine ) {
    vec2 cell = at * count;
    float blur = max( fwidth( cell.x ), fwidth( cell.y ) );
    vec2 spot = mix( ( floor( cell ) + 0.5 ) / count, at, smoothstep( 0.25, 0.6, blur ) );
    float row = floor( vRow + 0.5 );
    vec2 sheet = vec2( ( mod( row, 2.0 ) + clamp( spot.x, 0.01, 0.99 ) ) * ${(SHEET.wide / SHEET.width).toFixed(4)}, 1.0 - ( floor( row / 2.0 ) + 1.0 - clamp( spot.y, 0.02, 0.98 ) ) * ${(SHEET.high / SHEET.height).toFixed(4)} );
    float ink = mine ? texture2D( news, spot ).r : texture2D( signs, sheet ).r;
    vec2 q = fract( cell ) - 0.5;
    float lamp = mix( smoothstep( 0.5, 0.3, length( q ) ), 0.62, smoothstep( 0.2, 0.55, blur ) );
    return vec3( 1.0, 0.42, 0.05 ) * smoothstep( 0.3, 0.65, ink ) * lamp;
  }
  /** The two rows of lamps in the ceiling as a smooth surface in the bus shows them. */
  float lampsIn( vec3 n, float soft ) {
    vec3 ray = reflect( normalize( vBus - vEye ), n );
    if ( ray.y < 0.02 ) return 0.0;
    vec3 hit = vBus + ray * ( 2.66 - vBus.y ) / ray.y;
    float wide = 0.1 + soft * distance( hit, vBus );
    return smoothstep( wide, wide * 0.3, abs( abs( hit.x ) - 0.7 ) ) * smoothstep( 6.4, 5.4, abs( hit.z - 0.5 ) ) * 0.1 / wide;
  }
`

const SURFACE = /* glsl */ `
  int kind = int( vKind + 0.5 );
  vec3 glow = vec3( 0.0 );
  if ( kind == 0 || kind == 10 ) {
    if ( kind == 10 ) {
      // White ink on a dark ground, and dark ink on a bright one.
      float bright = step( 0.45, dot( diffuseColor.rgb, vec3( 0.333 ) ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.8, 0.79, 0.77 ), vec3( 0.03 ), bright ), texture2D( signs, vShow ).r );
    }
    // Salt and dirt from the winter road on the lower half.
    float dirt = smoothstep( 1.1, 0.3, vBus.y ) * ( 0.3 + 0.35 * fbm( vBus.xz * 1.7 + vBus.y * 3.0 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.13, 0.12, 0.11 ), dirt );
    roughnessFactor = mix( 0.32, 0.85, dirt );
  } else if ( kind == 1 ) {
    // Lamps in the ceiling light the room. The lamps of the street do not reach it.
    float shade = 0.42 + 0.4 * max( vBusN.y, 0.0 ) + 0.2 * smoothstep( 0.3, 2.3, vBus.y ) + 0.1 * abs( vBusN.x );
    glow = diffuseColor.rgb * shade * vMood.y * vec3( 1.0, 0.95, 0.86 );
    diffuseColor.rgb *= 0.12;
    roughnessFactor = 0.8;
  } else if ( kind == 2 ) {
    glow = leds( vShow, vec2( 184.0, 24.0 ), false ) * 1.5;
    diffuseColor.rgb = vec3( 0.006 );
    roughnessFactor = 0.5;
  } else if ( kind == 3 ) {
    glow = diffuseColor.rgb * vec3( 1.0, 0.95, 0.85 ) * 5.0;
  } else if ( kind == 4 ) {
    glow = diffuseColor.rgb * mix( 0.35, 1.25, vMood.x );
  } else if ( kind == 5 ) {
    float up = vBusN.y;
    float cover = smoothstep( 0.45, 0.8, up + 0.35 * ( fbm( vBus.xz * 2.2 ) - 0.5 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.84, 0.92 ), cover );
    roughnessFactor = mix( 0.4, 0.88, cover );
  } else if ( kind == 6 ) {
    // The eyes of a player on board are used to the lamps. Brighter ones would put a haze over the picture.
    glow = diffuseColor.rgb * ( vMood.z > 0.5 ? 0.8 : 1.7 * vMood.y );
  } else if ( kind == 7 ) {
    glow = leds( vShow, vec2( 172.0, 43.0 ), vMood.z > 0.5 ) * 0.95;
    diffuseColor.rgb = vec3( 0.006 );
  } else if ( kind == 8 ) {
    glow = vec3( 1.0, 0.4, 0.04 ) * 2.2 * vMood.w;
  } else if ( kind > 10 ) {
    vec3 n = normalize( vBusN );
    if ( kind == 13 ) {
      // Velvet with large dark clouds, and brighter where it is seen from the side.
      vec2 at = vShow * vec2( 9.0, 13.0 ) + 20.0;
      float cloud = smoothstep( 0.22, 0.72, vnoise( at ) * 0.72 + vnoise( at * 2.6 + 4.1 ) * 0.28 );
      diffuseColor.rgb *= mix( vec3( 0.4, 0.5, 0.75 ), vec3( 1.1 ), cloud ) * ( 0.85 + 0.3 * vnoise( vShow * 420.0 ) );
      diffuseColor.rgb *= 1.0 + 0.5 * pow( 1.0 - abs( dot( n, normalize( vEye - vBus ) ) ), 3.0 );
    } else if ( kind == 14 ) diffuseColor.rgb *= 0.72 + 0.56 * fbm( ( vBus.xz + vBus.y * vec2( 1.3, 0.7 ) ) * 95.0 );
    glow = diffuseColor.rgb;
    if ( kind == 12 ) {
      float edge = pow( 1.0 - abs( dot( n, normalize( vEye - vBus ) ) ), 5.0 );
      glow += vec3( 0.05 + 0.4 * edge ) * lampsIn( n, 0.12 ) * 3.0;
    } else if ( kind == 14 ) glow += vec3( 0.02 ) * lampsIn( n, 0.4 );
    glow *= vMood.y * vec3( 1.0, 0.95, 0.86 );
    diffuseColor.rgb *= 0.12;
    roughnessFactor = 0.8;
  } else {
    diffuseColor.rgb *= 0.4;
  }
`

export function createSolidMaterial(field, signs, news) {
  return moving(lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), field, {
    pars: PARS + LOOK,
    uniforms: { signs: { value: signs }, news: { value: news } },
    surface: SURFACE,
    emissive: 'totalEmissiveRadiance += glow;',
  }))
}

/**
 * What a side window mirrors for a player on board: the ceiling with its lamps, the rails, the seats and the wall on the other side.
 * They are a few flat shapes, because drawing the cabin a second time would cost much more.
 */
const MIRROR = /* glsl */ `
  vec3 cabinIn( vec3 n, vec3 to ) {
    vec3 ray = reflect( to, n );
    ray = mix( ray, vec3( 1e-4 ), lessThan( abs( ray ), vec3( 1e-4 ) ) );
    vec3 way = ( mix( vec3( -1.2, 0.36, -5.3 ), vec3( 1.2, 2.66, 6.1 ), step( 0.0, ray ) ) - vBus ) / ray;
    vec3 hit = vBus + ray * min( way.x, min( way.y, way.z ) );
    vec3 seen = vec3( 0.0 );
    if ( hit.y > 2.64 ) seen = vec3( 0.42, 0.41, 0.38 ) + 2.2 * smoothstep( 0.13, 0.08, abs( abs( hit.x ) - 0.7 ) ) * smoothstep( 5.2, 5.0, abs( hit.z - 0.2 ) );
    else if ( hit.y < 0.38 ) seen = vec3( 0.1 );
    else seen = vec3( 0.34, 0.33, 0.31 ) * max( smoothstep( 1.25, 1.05, hit.y ), smoothstep( 2.15, 2.3, hit.y ) );
    float side = - sign( n.x );
    vec3 rail = vBus + ray * ( side * 0.55 - vBus.x ) / ray.x;
    seen = mix( seen, vec3( 0.5, 0.3, 0.02 ), smoothstep( 0.035, 0.015, abs( rail.y - 2.26 ) ) );
    float back = smoothstep( 1.55, 1.3, rail.y ) * ( 0.6 + 0.4 * sin( rail.z * 7.85 ) ) * smoothstep( 1.2, 1.7, abs( rail.z ) );
    return mix( seen, vec3( 0.12, 0.03, 0.03 ), back );
  }
`

/** Dark glass from outside, and almost clear glass for a player on board. */
export function createGlassMaterial(field) {
  const material = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.06 })
  return moving(lit(material, field, {
    pars: PARS + MIRROR,
    surface: /* glsl */ `
      diffuseColor = gl_FrontFacing ? vec4( 0.012, 0.015, 0.02, 0.42 ) : vec4( 0.02, 0.024, 0.03, 0.1 );
      vec3 to = normalize( vBus - vEye ), pane = normalize( vBusN );
      float slant = dot( to, pane );
      if ( vMood.z > 0.5 && slant > 0.0 && abs( pane.x ) > 0.9 ) {
        // The transparency of the glass is not that of the mirror image.
        totalEmissiveRadiance += cabinIn( pane, to ) * vMood.y * ( 0.07 + 0.5 * pow( 1.0 - slant, 5.0 ) ) / diffuseColor.a;
      }`,
  }))
}

/** Length of the light on the road before the bus, and the room behind and beside it. */
export const POOL = { ahead: 17, behind: 4, aside: 4.6 }

/** Light of the lamps and the windows on the road, and the dark place under the bus. One sheet lies on the ground around each bus. */
export function createRoadLight(field) {
  const doors = DOORS.map((z) => `door( p, ${z.toFixed(2)} )`).join(' + ')
  const material = new THREE.ShaderMaterial({
    uniforms: { ...field.uniforms, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } },
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      precision highp sampler3D;
      attribute vec4 state;
      attribute vec4 mood;
      attribute float deck;
      ${FIELD_PARS}
      varying vec2 vAt;
      varying float vAway;
      varying vec4 vMood;
      varying float vDoors;
      void main() {
        vec4 world = instanceMatrix * vec4( position, 1.0 );
        if ( deck < 0.5 ) world.y = lfGround( world.xz );
        world.y += 0.05;
        vAt = position.xz; vMood = mood; vDoors = state.x;
        vec4 mv = viewMatrix * world;
        vAway = - mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float fogDensity;
      varying vec2 vAt;
      varying float vAway;
      varying vec4 vMood;
      varying float vDoors;
      float door( vec2 p, float z ) { return exp( - pow( ( p.y - z ) / 0.75, 2.0 ) ); }
      void main() {
        vec2 p = vAt;
        vec2 out2 = max( abs( vec2( p.x, p.y - ${((FRONT + REAR) / 2).toFixed(2)} ) ) - vec2( 1.05, ${((REAR - FRONT) / 2 - 0.25).toFixed(2)} ), 0.0 );
        float away = length( out2 );
        float dark = 0.78 * exp( - away * away * 5.0 );
        float d = ${FRONT.toFixed(2)} - p.y;
        float wide = 0.55 + 0.11 * max( d, 0.0 );
        float beam = exp( - pow( ( p.x - 0.95 ) / wide, 2.0 ) ) + exp( - pow( ( p.x + 0.95 ) / wide, 2.0 ) );
        vec3 light = vec3( 1.0, 0.94, 0.8 ) * beam * smoothstep( 0.4, 4.0, d ) * smoothstep( ${POOL.ahead}.0, 5.0, d ) * 0.34;
        float side = abs( p.x ) - 1.3;
        float along = smoothstep( ${(REAR + 1.5).toFixed(1)}, ${(REAR - 1.5).toFixed(1)}, p.y ) * smoothstep( ${(FRONT - 1.5).toFixed(1)}, ${(FRONT + 1.5).toFixed(1)}, p.y );
        light += vec3( 1.0, 0.9, 0.72 ) * along * smoothstep( 0.0, 0.8, side ) * exp( - max( side, 0.0 ) * 0.9 ) * 0.075;
        if ( p.x > 0.0 ) light += vec3( 1.0, 0.9, 0.72 ) * vDoors * ( ${doors} ) * smoothstep( -0.05, 0.25, side ) * exp( - max( side, 0.0 ) * 1.1 ) * 0.3;
        float rear = p.y - ${REAR.toFixed(2)};
        light += vec3( 1.0, 0.06, 0.03 ) * exp( - p.x * p.x * 0.5 ) * smoothstep( 0.0, 0.6, rear ) * exp( - max( rear, 0.0 ) * 1.1 ) * mix( 0.08, 0.3, vMood.x );
        // The sheet ends without an edge.
        float edge = smoothstep( ${POOL.aside.toFixed(1)}, ${(POOL.aside - 1.4).toFixed(1)}, abs( p.x ) ) * smoothstep( ${(REAR + POOL.behind).toFixed(1)}, ${(REAR + POOL.behind - 1.2).toFixed(1)}, p.y );
        float clear = exp( - fogDensity * fogDensity * vAway * vAway );
        gl_FragColor = vec4( light * edge, dark ) * clear;
      }`,
  })
  return material
}
