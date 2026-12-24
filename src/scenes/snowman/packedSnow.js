import * as THREE from 'three'
import { lit } from '../../light/LightField.js'

/** The snowman in one draw call. Packed snow has lumps, small holes, and dirt and grass from the ground. */
export function packedSnow(field) {
  return lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), field, {
    vertexPars: 'attribute float dirt;\nvarying float vDirt;\nvarying vec3 vSnow;',
    // The noise belongs to the snow and turns with the ball.
    vertex: 'vDirt = dirt; vSnow = position;',
    pars: /* glsl */ `
      varying float vDirt;
      varying vec3 vSnow;
      float snowNoise( vec3 p ) { return ( vnoise( p.xy + p.z * 0.7 ) + vnoise( p.yz + 5.3 - p.x * 0.6 ) + vnoise( p.zx + 9.1 + p.y * 0.5 ) ) / 3.0; }
      /** The normal of a surface with this height, from screen derivatives. */
      vec3 snowBump( vec3 n, float height ) {
        vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition );
        vec3 r1 = cross( dy, n ), r2 = cross( n, dx );
        float det = dot( dx, r1 );
        vec3 slope = sign( det ) * ( dFdx( height ) * r1 + dFdy( height ) * r2 );
        return normalize( abs( det ) * n - slope );
      }
    `,
    surface: /* glsl */ `
      if ( vDirt >= 0.0 ) {
        // The joints are in metres, and the balls have a radius of one.
        vec3 p = vSnow * ( vDirt == 0.5 || vDirt == 0.3 ? 4.0 : 1.0 );
        float lumps = snowNoise( p * 7.0 ), grains = snowNoise( p * 26.0 );
        // Far away the grains are smaller than a pixel.
        float near = 1.0 - smoothstep( 8.0, 25.0, length( vViewPosition ) );
        normal = snowBump( normal, 0.022 * lumps + 0.007 * near * grains );
        diffuseColor.rgb = mix( vec3( 0.7, 0.75, 0.84 ), vec3( 0.88, 0.9, 0.95 ), smoothstep( 0.3, 0.65, lumps + 0.4 * ( grains - 0.5 ) ) );
        // Leaves and grass stick to the ball, and thin brown snow lies around them.
        float bits = smoothstep( 0.66, 0.72, snowNoise( p * vec3( 15.0, 34.0, 23.0 ) + 3.0 ) ) * smoothstep( 0.5, 0.62, snowNoise( p * 3.1 + 21.0 ) );
        float stain = smoothstep( 0.52, 0.72, snowNoise( p * 2.6 + 11.0 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.8, 0.76, 0.68 ), stain * vDirt * 0.7 );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.13, 0.07 ), bits * vDirt * 0.8 );
        occlusion *= 0.75 + 0.25 * smoothstep( 0.25, 0.5, lumps );
      }
    `,
  })
}
