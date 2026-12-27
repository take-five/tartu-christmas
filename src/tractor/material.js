import * as THREE from 'three'
import { FIELD_PARS, lit } from '../light/LightField.js'
import { BRUSH, KIND, TURN } from './model.js'
import { TRACTOR } from './size.js'

/** The orange lamp turns once in this time, in seconds. */
export const TURNING = 1.9

/** `spin` has the angles of the big wheels, the small wheels and the brush, `steer` the angle of the small wheels, `beam` the direction of the orange lamp, and `lamps` is 0 while all lamps are out. */
export const createState = () => ({ spin: { value: new THREE.Vector3() }, steer: { value: 0 }, beam: { value: 0 }, lamps: { value: 1 } })

export function bodyMaterial(field, state) {
  const material = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), field, {
    vertexPars: 'attribute float kind;\nvarying float vKind;\nvarying vec3 vPart, vUpward;',
    vertex: 'vKind = kind; vPart = turn > 0.5 ? position : transformed; vUpward = objectNormal;',
    pars: 'uniform float beam;\nvarying float vKind;\nvarying vec3 vPart, vUpward;',
    uniforms: state,
    surface: /* glsl */ `
      int kind = int( vKind + 0.5 );
      vec3 glow = vec3( 0.0 );
      float patches = fbm( vPart.xz * 3.1 + vPart.y );
      if ( kind == ${KIND.paint} ) {
        float dirt = smoothstep( 1.0, 0.3, vPart.y ) * ( 0.3 + 0.5 * fbm( vPart.xz * 4.0 + vPart.y * 5.0 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.15, 0.14 ), dirt );
        roughnessFactor = mix( 0.38, 0.85, dirt );
        float cover = smoothstep( 0.8, 0.97, vUpward.y + 0.25 * ( patches - 0.5 ) ) * smoothstep( 0.4, 0.55, patches ) * step( 0.9, vPart.y );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.84, 0.92 ), cover );
        roughnessFactor = mix( roughnessFactor, 0.88, cover );
      } else if ( kind == ${KIND.lamp} ) {
        glow = vec3( 1.0, 0.93, 0.8 ) * 3.0;
      } else if ( kind == ${KIND.tail} ) {
        glow = vec3( 1.0, 0.02, 0.01 ) * 0.7;
      } else if ( kind == ${KIND.beacon} ) {
        // The mirror in the lamp turns, so the light becomes stronger and weaker for each viewer without a flash.
        vec2 out2 = normalize( cameraPosition.xz - vWPos.xz );
        float seen = 0.5 + 0.5 * dot( out2, vec2( sin( beam ), cos( beam ) ) );
        glow = vec3( 1.0, 0.36, 0.03 ) * ( 0.7 + 3.2 * seen * seen * seen );
      } else if ( kind == ${KIND.bristle} ) {
        float strand = vnoise( vec2( vPart.x * 160.0, atan( vPart.y, vPart.z ) * 30.0 ) );
        diffuseColor.rgb = mix( vec3( 0.02 ), vec3( 0.2, 0.17, 0.1 ), strand );
        // Snow stays between the bristles.
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.72, 0.76, 0.84 ), smoothstep( 0.52, 0.7, fbm( vec2( vPart.x * 7.0, atan( vPart.y, vPart.z ) * 3.0 ) ) ) * 0.75 );
        roughnessFactor = 0.95;
      } else if ( kind == ${KIND.tyre} ) {
        diffuseColor.rgb = mix( vec3( 0.022 ), vec3( 0.5, 0.53, 0.58 ), smoothstep( 0.5, 0.75, fbm( vPart.yz * 9.0 + vPart.x * 6.0 ) ) * 0.55 );
        roughnessFactor = 0.92;
      }
      // Inside the cab the light of the instruments is weak.
      if ( abs( vPart.x ) < 0.5 && vPart.y > 0.5 && vPart.y < 1.9 && vPart.z < 0.1 && vPart.z > -0.95 ) glow += diffuseColor.rgb * vec3( 1.0, 0.75, 0.5 ) * 0.05;
    `,
    emissive: 'totalEmissiveRadiance += glow;',
  })
  const before = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
        attribute float turn;
        attribute vec3 hub;
        uniform vec3 spin;
        uniform float steer;
        vec3 turned( vec3 v ) {
          int which = int( turn + 0.5 );
          if ( which == ${TURN.none} ) return v;
          float a = which == ${TURN.rear} ? spin.x : which == ${TURN.front} ? spin.y : spin.z;
          v.yz = vec2( cos( a ) * v.y - sin( a ) * v.z, sin( a ) * v.y + cos( a ) * v.z );
          float b = which == ${TURN.front} ? steer : which == ${TURN.brush} ? ${BRUSH.yaw} : 0.0;
          v.xz = vec2( cos( b ) * v.x + sin( b ) * v.z, cos( b ) * v.z - sin( b ) * v.x );
          return v;
        }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = turned( objectNormal );')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = turned( position ) + hub;')
  }
  const key = material.customProgramCacheKey
  material.customProgramCacheKey = () => `tractor|${key()}`
  return material
}

export const glassMaterial = (field) => lit(new THREE.MeshStandardMaterial({ color: '#0c1014', transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.06, side: THREE.DoubleSide }), field, {
  // Dry snow stays in the lower corners.
  surface: 'float ice = smoothstep( 0.62, 0.8, fbm( vWPos.xy * 2.0 + vWPos.z ) ) * 0.12;\ndiffuseColor = mix( diffuseColor, vec4( 0.75, 0.8, 0.88, 1.0 ), ice );',
})

/** The sheet of light: metres to both sides, behind and ahead. */
export const SHEET = { aside: 5.5, behind: 5.5, ahead: 11 }

/** The light of the lamps and of the orange lamp on the ground, and the dark place below the tractor. */
export function groundLight(field, state) {
  return new THREE.ShaderMaterial({
    uniforms: { ...field.uniforms, beam: state.beam, lamps: state.lamps, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } },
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
      ${FIELD_PARS}
      varying vec2 vAt, vOut;
      varying float vAway;
      void main() {
        vec4 world = modelMatrix * vec4( position, 1.0 );
        world.y = lfGround( world.xz ) + 0.045;
        vAt = position.xz;
        vOut = world.xz - modelMatrix[ 3 ].xz;
        vec4 mv = viewMatrix * world;
        vAway = - mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float fogDensity, beam, lamps;
      varying vec2 vAt, vOut;
      varying float vAway;
      void main() {
        vec2 p = vAt;
        vec2 beside = max( abs( p - vec2( 0.0, 0.3 ) ) - vec2( 0.4, 1.35 ), 0.0 );
        float dark = 0.7 * exp( - dot( beside, beside ) * 9.0 );
        float d = p.y - ${TRACTOR.front};
        float wide = 1.0 + 0.16 * max( d, 0.0 );
        vec3 light = vec3( 1.0, 0.93, 0.8 ) * exp( - p.x * p.x / ( wide * wide ) ) * smoothstep( 0.0, 1.8, d ) * smoothstep( ${SHEET.ahead - TRACTOR.front}, 2.5, d ) * 0.16;
        float away = length( vOut );
        float seen = 0.5 + 0.5 * dot( vOut / max( away, 0.01 ), vec2( sin( beam ), cos( beam ) ) );
        light += vec3( 1.0, 0.36, 0.03 ) * ( 0.012 + 0.085 * seen * seen * seen ) * smoothstep( 0.5, 1.6, away ) * smoothstep( ${SHEET.aside}, 1.2, away );
        light += vec3( 1.0, 0.05, 0.02 ) * exp( - p.x * p.x ) * smoothstep( - ${TRACTOR.rear}, - ${TRACTOR.rear + 0.4}, p.y ) * exp( ( p.y + ${TRACTOR.rear} ) * 1.2 ) * 0.05;
        float clear = exp( - fogDensity * fogDensity * vAway * vAway );
        gl_FragColor = vec4( light * lamps, dark ) * clear;
      }`,
  })
}
