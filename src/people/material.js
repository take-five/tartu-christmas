import * as THREE from 'three'
import { lit } from '../light/LightField.js'

// `pose` holds two rows of the bone texture and the share of the second row.
const PARS = /* glsl */ `
  attribute vec4 skinIndex;
  attribute vec4 skinWeight;
  attribute vec3 pose;
  uniform highp sampler2D boneRows;
  mat3x4 poseAt( float row ) {
    vec2 size = vec2( textureSize( boneRows, 0 ) );
    mat3x4 m = mat3x4( 0.0 );
    for ( int i = 0; i < 4; i ++ ) {
      if ( skinWeight[ i ] == 0.0 ) continue;
      vec2 at = vec2( skinIndex[ i ] * 3.0 + 0.5, row + 0.5 );
      m += skinWeight[ i ] * mat3x4(
        textureLod( boneRows, at / size, 0.0 ),
        textureLod( boneRows, ( at + vec2( 1.0, 0.0 ) ) / size, 0.0 ),
        textureLod( boneRows, ( at + vec2( 2.0, 0.0 ) ) / size, 0.0 ) );
    }
    return m;
  }
`

/** Adds skinning from the bone texture to any built-in material, after its own shader changes. */
function posed(material, bones) {
  const before = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.uniforms.boneRows = { value: bones }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <skinbase_vertex>', `
        mat3x4 posedBy = poseAt( pose.y );
        if ( pose.z < 1.0 ) posedBy = poseAt( pose.x ) * ( 1.0 - pose.z ) + posedBy * pose.z;`)
      .replace('#include <skinnormal_vertex>', 'objectNormal = normalize( vec4( objectNormal, 0.0 ) * posedBy );')
      .replace('#include <skinning_vertex>', 'transformed = vec4( transformed, 1.0 ) * posedBy;')
  }
  material.customProgramCacheKey = () => `posed|${key}`
  return material
}

const SHADE = 'occlusion = mix( 0.55, 1.0, smoothstep( 0.0, 0.9, vHeight ) );'
const SNOW = /* glsl */ `
  float up = inverseTransformDirection( normal, viewMatrix ).y;
  float dusted = smoothstep( 0.62, 0.95, up ) * smoothstep( 1.0, 1.3, vHeight ) * smoothstep( 0.4, 0.8, vnoise( vRest.xz * 420.0 ) * 0.6 + vnoise( vRest.xz * 60.0 ) * 0.4 );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.84, 0.92 ), dusted * 0.5 );
`

/** Lit material for one part of a character. Tinted parts are clothes and collect snow. */
export function partMaterials(source, bones, field, tinted) {
  const { map, normalMap, normalScale, roughness, side, alphaTest, transparent } = source
  const material = new THREE.MeshStandardMaterial({ map, normalMap, normalScale, roughness, side, alphaTest })
  // The tint of the instance replaces the colour from the file.
  if (!tinted) material.color.copy(source.color)
  // Sorted blending does not work inside one instanced draw, so hair edges use coverage.
  if (transparent) Object.assign(material, { alphaTest: 0.35, alphaToCoverage: true })
  lit(material, field, {
    vertexPars: 'varying vec3 vRest;\nvarying float vHeight;',
    vertex: 'vRest = position; vHeight = transformed.y;',
    pars: 'varying vec3 vRest;\nvarying float vHeight;',
    surface: tinted ? SHADE + SNOW : SHADE,
  })
  return { material: posed(material, bones) }
}

export const contactMaterial = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }',
  fragmentShader: 'varying vec2 vUv; void main() { float d = length( vUv - 0.5 ) * 2.0; gl_FragColor = vec4( 0.004, 0.006, 0.012, 0.62 * pow( clamp( 1.0 - d, 0.0, 1.0 ), 1.6 ) ); }',
})
