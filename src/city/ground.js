import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { TILE } from '../tiles/grid.js'
import { WEAR_BORDER, WEAR_SPAN } from './wear.js'

/** Ground of one tile. `wear` is the map from wear.js. */
export function createGroundMaterial(field, { tex, samplers }, wear, tx, tz) {
  const origin = new THREE.Vector2(tx * TILE - WEAR_BORDER, tz * TILE - WEAR_BORDER)
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9 })
  // The owner of the material disposes of the map with it.
  material.userData.wear = wear
  return lit(material, field, {
    uniforms: { wear: { value: wear }, wearOrigin: { value: origin }, snow_c: tex.snow_c, snow_n: tex.snow_n, cobble_c: tex.cobble_c, cobble_n: tex.cobble_n, cobble_h: tex.cobble_h },
    pars: `uniform sampler2D wear;\nuniform vec2 wearOrigin;\n${samplers('snow_c', 'snow_n', 'cobble_c', 'cobble_n', 'cobble_h')}`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      vec4 map = texture2D( wear, ( p - wearOrigin ) / ${WEAR_SPAN.toFixed(1)} );
      float soft = 1.0 - smoothstep( 0.12, 0.4, map.b );
      float tar = smoothstep( 0.6, 0.85, map.b );
      float broad = fbm( p * 0.16 );
      float fine = fbm( p * 1.3 );
      float patchy = ( broad - 0.5 ) * 0.7 + ( fine - 0.5 ) * 0.5;
      // Nobody walks on a lawn, so the snow there has no worn patches.
      float worn = clamp( map.r * 1.5 + patchy * mix( 1.0, min( 1.0, map.r * 2.5 ), soft ), 0.0, 1.0 );
      float stone = texture2D( cobble_h, p * 0.36 ).r;
      // Snow stays in the joints and goes first from the top of each stone.
      float cover = smoothstep( 0.0, 0.3, ( 1.0 - worn ) * 1.25 - stone * 0.62 + 0.05 );
      float grit = vnoise( p * 9.0 );
      cover = mix( cover, smoothstep( 0.0, 0.42, ( 1.0 - worn ) * 1.2 - 0.3 * grit - 0.12 ), tar );
      cover = mix( cover, 1.0 - 0.45 * smoothstep( 0.6, 1.0, worn ) * grit, soft );
      vec3 snowC = mix( vec3( 0.68, 0.74, 0.84 ), vec3( 0.86, 0.89, 0.95 ), fine ) * mix( 0.9, 1.05, texture2D( snow_c, p * 0.23 ).r );
      snowC *= mix( vec3( 1.0 ), vec3( 0.62, 0.58, 0.54 ), smoothstep( 0.25, 0.85, worn ) );
      vec3 stoneC = texture2D( cobble_c, p * 0.36 ).rgb * 0.62;
      vec3 tarC = vec3( 0.05, 0.053, 0.06 ) * ( 0.7 + 0.6 * grit );
      vec3 bare = mix( mix( stoneC, tarC, tar ), vec3( 0.13, 0.1, 0.075 ) * ( 0.6 + 0.8 * grit ), soft );
      diffuseColor.rgb = mix( bare, snowC, cover );
      roughnessFactor = mix( mix( 0.42 + 0.3 * fine, 0.3 + 0.35 * fine, tar ) + 0.4 * soft, 0.86, cover );
      vec3 snowN = bump( normal, texture2D( snow_n, p * 0.31 ).xyz, p, 0.95 );
      // Trampled snow: overlapping footprints as a second, coarser relief.
      snowN = bump( snowN, texture2D( snow_n, p.yx * 0.83 + 0.4 ).xyz, p.yx, 0.7 * smoothstep( 0.05, 0.5, worn ) );
      vec3 stoneN = bump( normal, texture2D( cobble_n, p * 0.36 ).xyz, p, 1.0 - 0.85 * max( tar, soft ) );
      normal = normalize( mix( stoneN, snowN, cover ) );
      occlusion = 1.0 - map.g * 0.75;
    `,
    emissive: /* glsl */ `
      // Single ice crystals catch the light as the viewer moves.
      vec2 cell = floor( vWPos.xz * 55.0 );
      vec3 toEye = normalize( cameraPosition - vWPos );
      float spark = pow( clamp( sin( hash21( cell ) * 400.0 + dot( toEye, vec3( 37.0, 11.0, 29.0 ) ) * 6.0 ), 0.0, 1.0 ), 60.0 ) * step( 0.93, hash21( cell + 7.0 ) );
      float reach = exp( - length( cameraPosition - vWPos ) * 0.22 );
      totalEmissiveRadiance += spark * reach * cover * fieldAt( vWPos + vec3( 0.0, 1.0, 0.0 ) ).color * 0.5;
    `,
  })
}

/** The Emajõgi in December: dark open water, with thin snowy ice along the banks. */
export function createWaterMaterial(field, materials) {
  return lit(new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0, envMapIntensity: 1.2 }), field, {
    pars: materials.samplers('snow_n'),
    uniforms: { snow_n: materials.tex.snow_n },
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      float depth = vWPos.y - lfBed( p );
      float sheet = fbm( p * 0.07 ) * 1.1 + 0.35 * fbm( p * 0.6 );
      float ice = smoothstep( 0.0, 0.1, sheet - 0.42 - 0.22 * depth );
      float dust = ice * smoothstep( 0.42, 0.7, fbm( p * 0.33 + 5.0 ) + 0.25 * ice );
      diffuseColor.rgb = mix( vec3( 0.012, 0.018, 0.026 ), vec3( 0.16, 0.21, 0.27 ), ice );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.7, 0.76, 0.86 ), dust );
      roughnessFactor = clamp( 0.1 + ice * 0.22 + dust * 0.6, 0.05, 1.0 );
      normal = bump( normal, texture2D( snow_n, p * 0.05 ).xyz, p, 0.12 + dust * 0.4 );
    `,
  })
}

export function createIceMaterial(field, materials) {
  return lit(new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0, envMapIntensity: 1.5 }), field, {
    pars: materials.samplers('snow_n'),
    uniforms: { snow_n: materials.tex.snow_n },
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      float cloud = fbm( p * 0.5 );
      // Skate marks: thin curved lines at several angles.
      float marks = 0.0;
      for ( int i = 0; i < 5; i ++ ) {
        float a = float( i ) * 0.71;
        vec2 q = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * p;
        float l = q.y + sin( q.x * 0.33 + a * 3.0 ) * 1.6;
        float id = floor( l * 3.0 );
        float line = 1.0 - smoothstep( 0.0, 0.05, abs( fract( l * 3.0 ) - 0.5 ) );
        marks += line * step( 0.55, hash21( vec2( id, float( i ) ) ) ) * smoothstep( 0.35, 0.65, vnoise( vec2( q.x * 0.4, id ) ) );
      }
      marks = clamp( marks, 0.0, 1.0 );
      float dust = smoothstep( 0.56, 0.78, fbm( p * 1.1 + 9.0 ) );
      diffuseColor.rgb = mix( vec3( 0.2, 0.29, 0.36 ), vec3( 0.36, 0.46, 0.54 ), cloud );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.84, 0.92 ), max( marks * 0.55, dust * 0.7 ) );
      roughnessFactor = clamp( 0.09 + marks * 0.35 + dust * 0.6 + cloud * 0.08, 0.05, 1.0 );
      normal = bump( normal, texture2D( snow_n, p * 0.12 ).xyz, p, 0.05 + dust * 0.4 );
    `,
  })
}
