import * as THREE from 'three'
import { lit } from '../../light/LightField.js'
import { FAR_SHARE } from '../treeLevels.js'
import { ROWS } from './shape.js'
import { createSpruceTexture } from './texture.js'

/**
 * The upper side of a frond has snow, the lower side has dark needles. The
 * alpha edge is one pixel wide at every distance, so the crown keeps its density.
 */
const SAMPLE = /* glsl */ `
  const vec3 SNOW = vec3( 0.62, 0.68, 0.78 );
  float row = floor( vMapUv.y * ${ROWS}.0 );
  bool isFrond = row < 0.5;
  vec4 leaf = vec4( 0.004, 0.008, 0.006, 1.0 );
  if ( row > 2.5 ) {
    if ( vMapUv.x < 0.5 ) {
      vec2 at = vec2( vMapUv.x * 90.0, vWPos.y * 5.0 );
      float bark = fbm( at );
      leaf.rgb = mix( vec3( 0.012, 0.01, 0.009 ), vec3( 0.085, 0.07, 0.06 ), smoothstep( 0.25, 0.75, bark ) );
      // Blown snow sticks to one side of the trunk and lies around its foot.
      float foot = 1.0 - smoothstep( 0.0, 0.22, vWPos.y - lfGround( vWPos.xz ) - 0.16 * bark );
      float side = smoothstep( 1.3, 1.55, dot( normalize( vNormal ), viewMatrix[ 0 ].xyz ) + bark );
      leaf.rgb = mix( leaf.rgb, SNOW, max( foot, 0.55 * side ) );
    }
  } else {
    leaf = texture2D( map, vMapUv );
    // Hoar frost on all needles.
    leaf.rgb = mix( leaf.rgb, SNOW, 0.1 );
    if ( isFrond && gl_FrontFacing ) {
      float patches = vnoise( vWPos.xz * 1.3 + vWPos.y * vec2( 0.9, -0.7 ) ) * 0.65 + vnoise( vWPos.zx * 0.31 + vWPos.y * 0.23 ) * 0.35;
      // The fine noise gives a patch without snow an edge of single lumps.
      float load = smoothstep( 0.24, 0.32, patches + 0.3 * ( vnoise( vMapUv * vec2( 48.0, 84.0 ) ) - 0.5 ) );
      leaf = mix( leaf, texture2D( map, vMapUv + vec2( 0.0, 1.0 / ${ROWS}.0 ) ), load );
    }
    leaf.a = clamp( ( leaf.a - 0.5 ) / max( fwidth( leaf.a ), 0.001 ) + 0.5, 0.0, 1.0 );
    if ( leaf.a < 0.02 ) discard;
  }
  diffuseColor *= leaf;
`

export async function createSpruceMaterial(field) {
  const material = lit(new THREE.MeshStandardMaterial({
    map: await createSpruceTexture(), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, alphaToCoverage: true,
  }), field, {
    vertexPars: 'attribute vec3 toFar;',
    vertex: /* glsl */ `
      transformed += toFar * ${FAR_SHARE('batchingMatrix')};
      vWPos = ( modelMatrix * batchingMatrix * vec4( transformed, 1.0 ) ).xyz;
      mvPosition = viewMatrix * vec4( vWPos, 1.0 );
      gl_Position = projectionMatrix * mvPosition;
    `,
    surface: /* glsl */ `
      // The normals describe the round crown, not the flat cards, so both sides of a card use the same one.
      normal = normalize( vNormal );
      if ( isFrond && ! gl_FrontFacing ) {
        normal = normalize( normal - 1.5 * dot( normal, viewMatrix[ 1 ].xyz ) * viewMatrix[ 1 ].xyz );
        occlusion = 0.75;
      }
    `,
  })
  const compile = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', SAMPLE)
  }
  return material
}
