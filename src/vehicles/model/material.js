import * as THREE from 'three'
import { FIELD_PARS, lit } from '../../light/LightField.js'
import { KIND } from './kinds.js'
import { LIFTS } from './loft.js'
import { PLATE_SHADER } from './plates.js'

// `part` is { kind, movement, place, side } of the corner. `paint` is the colour of the vehicle. `state` is { wheel angle, steering, brakes,
// blinker: -1 left, 1 right }, and `mood` is { lamps on, snow, digits and letters of the plate }.
const MOVES = /* glsl */ `
  attribute vec4 part;
  attribute vec3 paint;
  attribute vec4 state;
  attribute vec4 mood;
  varying float vKind;
  varying vec3 vPaint, vCar, vCarN;
  varying vec2 vShow;
  varying vec4 vState, vMood;
  vec3 rolled( vec3 v ) {
    float a = state.x;
    v.yz = vec2( cos( a ) * v.y + sin( a ) * v.z, cos( a ) * v.z - sin( a ) * v.y );
    if ( part.z < 0.0 ) { float s = state.y; v.xz = vec2( cos( s ) * v.x - sin( s ) * v.z, sin( s ) * v.x + cos( s ) * v.z ); }
    return v;
  }
`

const VARYINGS = /* glsl */ `
  varying float vKind;
  varying vec3 vPaint, vCar, vCarN;
  varying vec2 vShow;
  varying vec4 vState, vMood;
`

/** Adds the turning wheels, the snow on top and the hidden driver to a material that reads the light field. */
function moving(material, name) {
  const before = material.onBeforeCompile
  const key = material.customProgramCacheKey
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${MOVES}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif ( part.y > 0.5 ) objectNormal = rolled( objectNormal );')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        if ( part.y > 0.5 ) { vec3 hub = vec3( part.w, part.y - 1.0, part.z ); transformed = hub + rolled( position - hub ); }
        if ( part.x > ${KIND.driver - 0.5} && part.x < ${KIND.driver + 0.5} && mood.x < 0.5 ) transformed = vec3( 0.0, 0.6, part.z );
        if ( part.x < 2.5 && uv.x > ${LIFTS - 0.5} ) transformed += normal * mood.y * 0.045 * ( uv.x - ${LIFTS}.0 );
        vKind = part.x; vPaint = paint; vCar = position; vCarN = objectNormal; vShow = uv; vState = state; vMood = mood;`)
  }
  material.customProgramCacheKey = () => `${name}|${key()}`
  return material
}

const SNOW = /* glsl */ `
  /** Share of snow on a face. It lies on everything that looks up, and slides off steep faces. */
  float snowOn( float low, float high ) {
    float patches = fbm( vCar.xz * 2.6 + vMood.zw * 0.37 );
    return smoothstep( low, high, vCarN.y + 0.3 * ( patches - 0.5 ) ) * smoothstep( 0.62, 0.38, patches - ( vMood.y - 0.5 ) * 0.9 );
  }
`

const SURFACE = /* glsl */ `
  int kind = int( vKind + 0.5 );
  vec3 glow = vec3( 0.0 );
  float cover = 0.0;
  if ( ! gl_FrontFacing ) {
    diffuseColor.rgb = vec3( 0.012 );
    roughnessFactor = 0.9;
  } else if ( kind == ${KIND.paint} ) {
    diffuseColor.rgb = vPaint;
    // Salt and dirt from the winter road on the lower half.
    float dirt = smoothstep( 0.85, 0.2, vCar.y ) * ( 0.25 + 0.5 * fbm( vCar.xz * 2.1 + vCar.y * 3.0 + vMood.z ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.15, 0.14, 0.13 ), dirt );
    roughnessFactor = mix( 0.3, 0.85, dirt );
    cover = snowOn( 0.45, 0.8 );
  } else if ( kind == ${KIND.trim} ) {
    roughnessFactor = 0.62;
    cover = snowOn( 0.6, 0.9 );
  } else if ( kind == ${KIND.glass} ) {
    diffuseColor.rgb = vec3( 0.012, 0.015, 0.02 );
    roughnessFactor = 0.08;
    cover = max( snowOn( 0.3, 0.6 ), 0.5 * smoothstep( 0.35, 0.8, vMood.y ) );
  } else if ( kind == ${KIND.head} ) {
    // The lamp itself is bright, and the glass around it only glows.
    float bright = smoothstep( 0.62, 0.7, abs( vCar.x ) );
    glow = vec3( 1.0, 0.93, 0.8 ) * mix( 1.6, 3.6, bright ) * vMood.x;
    // Without light one sees two round reflectors in a dark lamp.
    vec2 cup = vec2( fract( vShow.x * 2.0 ) - 0.5, ( vShow.y - 0.5 ) * 0.9 );
    float ring = smoothstep( 0.42, 0.36, length( cup ) ) * ( 0.35 + 0.65 * smoothstep( 0.1, 0.34, length( cup ) ) );
    diffuseColor.rgb = mix( vec3( 0.05, 0.055, 0.06 ), vec3( 0.55, 0.57, 0.6 ), ring );
    roughnessFactor = 0.12;
  } else if ( kind == ${KIND.tail} ) {
    // The glass has fine ribs.
    diffuseColor.rgb *= 0.75 + 0.5 * step( 0.5, fract( vCar.y * 45.0 ) );
    glow = vec3( 1.0, 0.012, 0.006 ) * mix( 0.38, 1.35, vState.z ) * vMood.x;
    roughnessFactor = 0.25;
  } else if ( kind == ${KIND.blinker} ) {
    glow = vec3( 1.0, 0.4, 0.04 ) * 2.4 * step( 0.5, vState.w * sign( vCar.x ) );
  } else if ( kind == ${KIND.plate} ) {
    diffuseColor.rgb = plateAt( vShow, vMood.zw );
    // A lamp lights the plate at the rear.
    glow = diffuseColor.rgb * 0.16 * vMood.x * step( 0.0, vCar.z );
    roughnessFactor = 0.5;
  } else if ( kind == ${KIND.inside} || kind == ${KIND.driver} ) {
    diffuseColor.rgb *= 0.55;
    glow = diffuseColor.rgb * vec3( 0.7, 0.85, 1.0 ) * 0.1 * vMood.x;
    roughnessFactor = 0.9;
  } else if ( kind == ${KIND.chrome} ) {
    roughnessFactor = 0.32;
    metalnessFactor = 0.35;
  } else {
    diffuseColor.rgb *= 0.35;
  }
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.84, 0.92 ), cover );
  roughnessFactor = mix( roughnessFactor, 0.88, cover );
`

export function createSolidMaterial(field, glyphs) {
  return moving(lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide }), field, {
    pars: VARYINGS + PLATE_SHADER + SNOW,
    uniforms: { glyphs: { value: glyphs } },
    surface: SURFACE,
    emissive: 'totalEmissiveRadiance += glow;',
  }), 'car')
}

export function createGlassMaterial(field) {
  const material = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.06 })
  return moving(lit(material, field, {
    pars: VARYINGS + SNOW,
    surface: /* glsl */ `
      diffuseColor = vec4( 0.012, 0.015, 0.02, 0.5 );
      float cover = max( snowOn( 0.3, 0.6 ), 0.55 * smoothstep( 0.35, 0.8, vMood.y ) );
      diffuseColor = mix( diffuseColor, vec4( 0.8, 0.84, 0.92, 1.0 ), cover );
      roughnessFactor = mix( roughnessFactor, 0.88, cover );`,
  }), 'pane')
}

/** Length of the light on the road before a vehicle, and the room behind and beside it. */
export const POOL = { ahead: 15, behind: 3, aside: 1.9 }

/**
 * Light of the lamps on the road, and the dark place under a vehicle. The sheet has x from -1 to 1 and z from 0 to 1,
 * and the shader stretches it to the size of the vehicle.
 */
export function createRoadLight(field) {
  return new THREE.ShaderMaterial({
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
      /** Half width, front, rear, and 1 on a bridge. */
      attribute vec4 body;
      attribute vec4 state;
      attribute vec4 mood;
      ${FIELD_PARS}
      varying vec2 vAt;
      varying vec3 vBody;
      varying float vAway;
      varying vec4 vState, vMood;
      void main() {
        float ahead = mix( 0.7, ${POOL.ahead}.0, step( 0.5, mood.x ) );
        float behind = mix( 0.7, ${POOL.behind}.0, step( 0.5, mood.x ) );
        float aside = body.x + mix( 0.6, ${POOL.aside}, step( 0.5, mood.x ) );
        vec3 p = vec3( position.x * aside, 0.0, mix( body.y - ahead, body.z + behind, position.z ) );
        vec4 world = instanceMatrix * vec4( p, 1.0 );
        if ( body.w < 0.5 ) world.y = lfGround( world.xz );
        world.y += 0.045;
        vAt = p.xz; vBody = body.xyz; vState = state; vMood = mood;
        vec4 mv = viewMatrix * world;
        vAway = - mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float fogDensity;
      varying vec2 vAt;
      varying vec3 vBody;
      varying float vAway;
      varying vec4 vState, vMood;
      void main() {
        vec2 p = vAt;
        vec2 out2 = max( abs( vec2( p.x, p.y - ( vBody.y + vBody.z ) * 0.5 ) ) - vec2( vBody.x - 0.18, ( vBody.z - vBody.y ) * 0.5 - 0.2 ), 0.0 );
        float dark = 0.76 * exp( - dot( out2, out2 ) * 9.0 );
        float d = vBody.y - p.y;
        float wide = 0.45 + 0.12 * max( d, 0.0 );
        float lamp = vBody.x * 0.72;
        float beam = exp( - pow( ( p.x - lamp ) / wide, 2.0 ) ) + exp( - pow( ( p.x + lamp ) / wide, 2.0 ) );
        vec3 light = vec3( 1.0, 0.94, 0.8 ) * beam * smoothstep( 0.3, 3.5, d ) * smoothstep( ${POOL.ahead}.0, 4.5, d ) * 0.3;
        float rear = p.y - vBody.z;
        light += vec3( 1.0, 0.06, 0.03 ) * exp( - p.x * p.x * 0.8 ) * smoothstep( 0.0, 0.5, rear ) * exp( - max( rear, 0.0 ) * 1.3 ) * mix( 0.06, 0.28, vState.z );
        float edge = smoothstep( 0.0, 0.5, vBody.x + ${POOL.aside} - abs( p.x ) ) * smoothstep( ${POOL.behind}.0, ${(POOL.behind - 1).toFixed(1)}, rear );
        float clear = exp( - fogDensity * fogDensity * vAway * vAway );
        gl_FragColor = vec4( light * edge * vMood.x, dark ) * clear;
      }`,
  })
}
