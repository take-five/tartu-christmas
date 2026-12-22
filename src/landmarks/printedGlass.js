import * as THREE from 'three'
import { lit } from '../light/LightField.js'

/**
 * Glass of the Estonian National Museum: a white printed pattern with lamps behind it at the foot and at the top.
 * The colour of a vertex is not a colour here. It has the height above the floor, the distance below the roof,
 * and 1 where some panes are clear and show the hall. `uv` is metres.
 */
export const createPrintedGlass = (field) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, envMapIntensity: 1.4 }), field, {
  vertexPars: 'varying vec2 vM;\nvarying vec3 vWN;',
  vertex: 'vM = uv; vWN = normalize( mat3( modelMatrix ) * normal );',
  pars: 'varying vec2 vM;\nvarying vec3 vWN;',
  surface: 'diffuseColor.rgb = vec3( 0.045, 0.07, 0.07 );',
  emissive: /* glsl */ `
    {
      float above = vColor.r, below = vColor.g;
      vec2 px = fwidth( vM );
      float pixel = max( px.x, px.y );
      // Panes are 3 m wide. Each row is 4.6 m high.
      vec2 pane = floor( vec2( vM.x / 3.0, above / 4.6 ) );
      float tone = 0.88 + 0.24 * hash21( pane + 3.0 );
      // Stems and petals: lines where two slow noises are equal. They become an even grey where they are too thin to draw.
      vec2 q = vM * 3.1;
      float stem = abs( vnoise( q + 4.0 * vnoise( q * 0.6 ) ) - vnoise( q.yx * 1.3 + 9.0 ) );
      float flower = 1.0 - smoothstep( 0.05, 0.16, stem );
      float print = mix( 0.62 + 0.6 * flower, 0.86, smoothstep( 0.05, 0.3, pixel ) );
      vec2 dot2 = fract( vM / 0.045 ) - 0.5;
      print *= mix( 0.55 + 0.9 * smoothstep( 0.42, 0.3, length( dot2 ) ), 1.0, smoothstep( 0.006, 0.02, pixel ) );

      float glow = 0.17 + 0.62 * exp( - max( above, 0.0 ) / 1.5 ) + 0.4 * exp( - max( below, 0.0 ) / 0.8 );
      glow *= 0.8 + 0.4 * vnoise( vec2( vM.x * 0.23, 3.0 ) );
      vec3 seen = vec3( 0.72, 1.0, 0.9 ) * glow * print * tone;

      // Clear panes stand in groups. The ray goes on to the lamps in the ceiling of the hall or to its back wall.
      float group = floor( vM.x / 9.0 );
      float clear = step( 0.5, vColor.b ) * step( 0.62, hash21( vec2( group, 5.0 ) ) ) * step( 0.5, above ) * step( above, 1.6 + 3.2 * hash21( vec2( group, 8.0 ) ) ) * step( 1.0, below );
      if ( clear > 0.0 ) {
        vec3 V = normalize( vWPos - cameraPosition );
        vec3 side = normalize( cross( vec3( 0, 1, 0 ), vWN ) );
        vec3 d = vec3( dot( V, side ), V.y, max( 0.03, - dot( V, vWN ) ) );
        float back = 11.0 / d.z, up = d.y > 0.0 ? ( below - 0.6 ) / d.y : ( above + 0.1 ) / max( 1e-3, - d.y );
        vec2 hit = vec2( vM.x + d.x * min( back, up ), d.z * min( back, up ) );
        // The back wall is darker towards the floor and has dark show cases and doors.
        float bay = hash21( vec2( floor( hit.x / 2.2 ), 4.0 ) ), high = above + d.y * back;
        vec3 hall = vec3( 0.62, 0.46, 0.28 ) * ( 0.12 + 0.07 * clamp( high, 0.0, 4.0 ) );
        hall *= 1.0 - 0.75 * step( 0.55, bay ) * step( high, 2.4 );
        if ( up < back ) {
          vec2 lamp = ( fract( hit / 2.6 ) - 0.5 ) * 2.6;
          hall = d.y > 0.0 ? vec3( 0.05, 0.04, 0.03 ) + vec3( 1.6, 1.35, 1.0 ) * smoothstep( 0.42, 0.2, length( lamp ) ) : vec3( 0.2, 0.16, 0.11 );
        }
        seen = mix( seen, hall, 0.88 );
      }
      // Upright glass fins between the panes, and the thin joint between two rows.
      float edge = 1.5 - abs( fract( vM.x / 3.0 ) - 0.5 ) * 3.0;
      float fin = ( 1.0 - smoothstep( 0.05, 0.07 + px.x, edge ) ) * min( 1.0, 0.12 / max( px.x, 1e-4 ) );
      float joint = ( 1.0 - smoothstep( 0.0, 0.03 + px.y, abs( fract( above / 4.6 + 0.5 ) - 0.5 ) * 4.6 ) ) * min( 1.0, 0.06 / max( px.y, 1e-4 ) );
      seen *= 1.0 - 0.7 * max( fin, joint * 0.7 );
      totalEmissiveRadiance += seen;
    }
  `,
})
