import * as THREE from 'three'
import { lit } from '../light/LightField.js'

/**
 * Medieval brick with lime joints. The pattern is computed and needs no texture.
 * The joints fade out where they would be thinner than a pixel, so far walls do not flicker.
 */
export const createBrickMaterial = (field, { tex, samplers }) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), field, {
  vertexPars: 'varying vec2 vM;',
  vertex: 'vM = uv;',
  uniforms: { plaster_n: tex.plaster_n },
  pars: `varying vec2 vM;\n${samplers('plaster_n')}`,
  surface: /* glsl */ `
    vec2 size = vec2( 0.3, 0.105 );
    vec2 q = vM / size;
    vec2 px = fwidth( q );
    q.x += 0.5 * mod( floor( q.y ), 2.0 );
    vec2 id = floor( q ), f = fract( q );
    vec2 gap = min( f, 1.0 - f ) * size;
    float joint = 1.0 - smoothstep( 0.004, 0.011 + 0.05 * px.y, min( gap.x, gap.y ) );
    float sharp = 1.0 - smoothstep( 0.25, 0.8, px.y );
    float tone = mix( 0.96, 0.62 + 0.62 * hash21( id ), sharp );
    float worn = fbm( vM * 0.45 );
    float lime = smoothstep( 0.56, 0.74, fbm( vM * vec2( 0.8, 1.7 ) + 11.0 ) ) * 0.3;
    vec3 mortar = vec3( 0.42, 0.36, 0.3 );
    diffuseColor.rgb *= tone * mix( 0.72, 1.18, worn );
    diffuseColor.rgb = mix( diffuseColor.rgb, mortar, mix( 0.16, joint * 0.85, sharp ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, mortar * 1.15, lime );
    // Square holes that the medieval scaffolding left behind.
    vec2 g = vM / vec2( 1.9, 1.26 ), c = floor( g );
    vec2 h = abs( fract( g ) - 0.5 ) * vec2( 1.9, 1.26 );
    diffuseColor.rgb *= 1.0 - 0.8 * step( max( h.x, h.y ), 0.075 ) * step( 0.6, hash21( c + 3.0 ) );
    normal = bump( normal, texture2D( plaster_n, vM * 0.6 ).xyz, vM, 0.8 );
  `,
})
