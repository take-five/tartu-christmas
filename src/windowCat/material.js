import * as THREE from 'three'
import { lit } from '../light/LightField.js'

export const FLAMES = 3

/** The light of the candles and of the room. The light field has only the lamps of the street. */
const INNER = /* glsl */ `
  uniform vec4 flames[ ${FLAMES} ];
  uniform vec3 inwards;
  vec3 innerLight( vec3 p, vec3 n, float wrap ) {
    vec3 sum = vec3( 1.0, 0.72, 0.44 ) * ( 0.1 + 0.3 * max( 0.0, dot( n, inwards ) * 0.6 + 0.4 ) + 0.1 * max( 0.0, n.y ) );
    for ( int i = 0; i < ${FLAMES}; i ++ ) {
      vec3 to = flames[ i ].xyz - p;
      float d2 = dot( to, to );
      sum += vec3( 1.0, 0.52, 0.2 ) * flames[ i ].w * max( 0.0, ( dot( n, to / sqrt( d2 ) ) + wrap ) / ( 1.0 + wrap ) ) / ( 0.012 + d2 ) * 0.03;
    }
    return sum;
  }
`

/** Uniforms that the cat, the board and the candles share. The fourth number of a flame is its strength. */
export const innerUniforms = () => ({ flames: { value: Array.from({ length: FLAMES }, () => new THREE.Vector4()) }, inwards: { value: new THREE.Vector3() } })

export function nicheMaterial(field, inner) {
  return lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), field, {
    pars: INNER,
    // Wax lets some light through.
    emissive: 'totalEmissiveRadiance += diffuseColor.rgb * innerLight( vWPos, inverseTransformDirection( normal, viewMatrix ), 0.25 );',
    uniforms: inner,
  })
}

const EYES = /* glsl */ `
  /** x to the outer corner of the eye, y up. Returns the colour, and in alpha how much it shines. */
  vec4 eyeAt( vec3 n, float s, vec3 fur ) {
    vec2 q = n.xy;
    // The outer corner is higher, and the lids are arcs between the two corners.
    q.y -= q.x * 0.28;
    float side = 1.0 - pow( abs( q.x ) / 0.94, 2.2 );
    float upper = mix( 0.74, -0.42, lids ) * side + 0.04;
    float lower = - 0.62 * side + 0.02;
    float open = min( upper - q.y, q.y - lower );
    vec2 iris = n.xy - vec2( gaze.x * s, - gaze.y ) * 0.75;
    float r = length( iris );
    float slit = length( iris / vec2( mix( 0.16, 0.42, wide ), 0.6 ) );
    vec3 colour = mix( iris1, iris2, smoothstep( 0.35, 0.95, r ) );
    colour *= 0.8 + 0.35 * vnoise( vec2( atan( iris.y, iris.x ) * 9.0, r * 5.0 ) );
    colour = mix( colour, vec3( 0.006 ), smoothstep( 1.06, 0.94, slit ) );
    colour = mix( colour, vec3( 0.02, 0.014, 0.01 ), smoothstep( 0.88, 0.98, r ) );
    // The upper lid throws a shadow on the eye.
    colour *= smoothstep( -0.05, 0.4, upper - q.y ) * 0.7 + 0.3;
    vec3 rim = vec3( 0.018, 0.013, 0.011 );
    float seen = smoothstep( 0.0, 0.05, open );
    vec3 skin = mix( rim, fur, smoothstep( 0.07, 0.2, - open ) );
    return vec4( mix( skin, colour, seen ), seen );
  }
`

/** `look` is { base, dark, iris: [inside, edge] } with linear colours. */
export function catMaterial(field, inner, look) {
  const uniforms = {
    ...inner,
    base: { value: new THREE.Color(look.base) }, dark: { value: new THREE.Color(look.dark) },
    iris1: { value: new THREE.Color(look.iris[0]) }, iris2: { value: new THREE.Color(look.iris[1]) },
    lids: { value: 0 }, wide: { value: 0.5 }, gaze: { value: new THREE.Vector2() },
  }
  const material = lit(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), field, {
    vertexPars: 'attribute vec4 coat;\nattribute float kind;\nvarying vec4 vCoat;\nvarying float vKind;\nvarying vec3 vRest;',
    vertex: 'vCoat = coat; vKind = kind; vRest = position;',
    pars: `${INNER}\nuniform vec3 base, dark, iris1, iris2;\nuniform float lids, wide;\nuniform vec2 gaze;\nvarying vec4 vCoat;\nvarying float vKind;\nvarying vec3 vRest;\n${EYES}`,
    surface: /* glsl */ `
      float glint = 0.0;
      vec3 outside = inverseTransformDirection( normal, viewMatrix );
      if ( vKind > 0.5 && vKind < 1.5 ) {
        vec4 eye = eyeAt( normalize( vCoat.xyz ), vCoat.w, base * 0.62 );
        diffuseColor.rgb = eye.rgb;
        roughnessFactor = mix( 0.8, 0.12, eye.a );
        // Two reflections: the lamps of the street and the nearest candle.
        vec3 back = normalize( cameraPosition - vWPos );
        vec3 lamp = normalize( - inwards + vec3( 0.0, 0.75, 0.0 ) + cross( inwards, vec3( 0.0, 1.0, 0.0 ) ) * 0.35 );
        vec3 flame = normalize( flames[ 1 ].xyz - vWPos );
        glint = eye.a * ( smoothstep( 0.982, 0.992, dot( outside, normalize( back + lamp ) ) ) + 0.7 * smoothstep( 0.99, 0.996, dot( outside, normalize( back + flame ) ) ) );
      } else {
        // Fine hair in the direction in which most of it lies.
        float strands = vnoise( vec2( vRest.x * 900.0 + vRest.z * 500.0, vRest.y * 170.0 ) ) * 0.6 + vnoise( vRest.xy * 300.0 + vRest.z * 260.0 ) * 0.4;
        vec3 fur = mix( base * ( 0.72 + 0.56 * strands ), dark * ( 0.7 + 0.6 * strands ), 0.9 * smoothstep( 0.1, 0.85, vCoat.x + ( strands - 0.5 ) * 0.5 ) );
        fur = mix( fur, vec3( 0.74, 0.69, 0.62 ) * ( 0.82 + 0.3 * strands ), smoothstep( 0.3, 0.7, vCoat.y + ( strands - 0.5 ) * 0.35 ) );
        fur = mix( fur, vec3( 0.5, 0.21, 0.18 ), vCoat.z );
        if ( vKind > 1.5 ) fur = vec3( 0.75 );
        diffuseColor.rgb = fur * vCoat.w;
        // The strands of the hair must not turn away from the light with their thin faces.
        occlusion = clamp( vCoat.w, 0.0, 1.0 );
      }
    `,
    emissive: /* glsl */ `
      totalEmissiveRadiance += diffuseColor.rgb * innerLight( vWPos, outside, 0.45 ) * occlusion + vec3( 1.0, 0.88, 0.7 ) * glint * 1.1;
    `,
    uniforms,
  })
  // Hair is lit like the skin below it on both of its sides.
  const withLight = material.onBeforeCompile
  material.onBeforeCompile = (shader) => {
    withLight(shader)
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );')
  }
  material.customProgramCacheKey = () => 'window cat'
  return Object.assign(material, { uniforms })
}
