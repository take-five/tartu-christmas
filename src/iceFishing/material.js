import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { KIND } from './iceMesh.js'
import { FROM_SHORE, HOLES, SEATS } from './sheet.js'

/** Snow, bare ice, the water in the holes, the things on the ice and the glass of the lantern, in one draw call. */
export function iceMaterial(field, materials) {
  // People have trodden the snow around the seats and on their way from the bank.
  const trodden = [...SEATS.map(({ x, z, hole }) => [(x + hole[0]) / 2, (z + hole[1]) / 2, 1.5]), ...HOLES.slice(-1).map(([x, z]) => [x, z, 1.1])]
  return lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 1.1 }), field, {
    vertexPars: 'attribute float kind;\nattribute float rim;\nvarying float vKind;\nvarying float vRim;',
    vertex: 'vKind = kind; vRim = rim;',
    pars: `${materials.samplers('snow_n')}\nuniform vec3 trodden[ ${trodden.length} ];\nuniform vec4 shore;\nvarying float vKind;\nvarying float vRim;`,
    uniforms: {
      snow_n: materials.tex.snow_n,
      trodden: { value: trodden.map((v) => new THREE.Vector3(...v)) },
      shore: { value: new THREE.Vector4(...FROM_SHORE) },
    },
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      if ( vKind < ${KIND.ice}.5 ) {
        float d = dot( p - shore.xy, shore.zw );
        float fine = fbm( p * 9.0 );
        float worn = 0.0;
        for ( int i = 0; i < ${trodden.length}; i ++ ) worn = max( worn, 1.0 - smoothstep( 0.35, 1.0, distance( p, trodden[ i ].xy ) / trodden[ i ].z + 0.5 * ( vnoise( p * 3.1 ) - 0.5 ) ) );
        // The wind has blown the snow into long shapes, and grey ice lies open between them.
        float drift = fbm( vec2( dot( p, shore.wz * vec2( 1.0, -1.0 ) ) * 0.22, d * 0.6 ) + 4.0 ) + 0.18 * ( fine - 0.5 );
        float snow = smoothstep( 0.36, 0.5, drift + 0.4 * smoothstep( 3.0, 0.0, d ) - 0.16 * worn );
        snow *= 1.0 - smoothstep( 0.15, 0.6, vRim + 0.5 * ( fine - 0.5 ) );
        float heap = clamp( - vRim * 1.6, 0.0, 1.0 );
        snow = max( snow, heap );
        // Bubbles and old cracks are light in the grey ice.
        float cracks = 1.0 - smoothstep( 0.0, 0.035, abs( vnoise( p * 0.9 + 0.35 * fbm( p * 2.3 ) ) - 0.5 ) );
        vec3 sheet = mix( vec3( 0.2, 0.26, 0.32 ), vec3( 0.34, 0.39, 0.45 ), fbm( p * 1.7 ) ) + 0.12 * cracks;
        sheet *= 1.0 - 0.4 * max( vRim, 0.0 );
        vec3 white = mix( vec3( 0.68, 0.74, 0.84 ), vec3( 0.86, 0.89, 0.95 ), fine ) * ( 1.0 - 0.2 * worn - 0.22 * heap * ( 0.5 + fine ) );
        diffuseColor.rgb = mix( sheet, white, snow );
        roughnessFactor = mix( 0.3, 0.86, snow );
        normal = bump( normal, reliefOf( texture2D( snow_n, p * 0.31 ).xy ), p, 0.15 + 0.7 * snow );
        normal = bump( normal, reliefOf( texture2D( snow_n, p.yx * 0.83 + 0.4 ).xy ), p.yx, 0.8 * worn * snow );
      } else if ( vKind < ${KIND.water}.5 ) {
        diffuseColor.rgb = vec3( 0.01, 0.016, 0.022 );
        roughnessFactor = 0.08;
      } else roughnessFactor = 0.55;
    `,
    emissive: `if ( vKind > ${KIND.thing}.5 ) totalEmissiveRadiance += diffuseColor.rgb * 2.6;`,
  })
}
