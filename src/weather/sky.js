import * as THREE from 'three'

export const FOG = new THREE.Color('#262d45')

/** Overcast dusk: deep blue above, with the town's light on the low clouds. */
export function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { haze: { value: FOG } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 haze;
      float hash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
      void main() {
        vec3 d = normalize( vDir );
        float h = max( d.y, 0.0 );
        vec3 colour = mix( vec3( 0.052, 0.066, 0.115 ), vec3( 0.012, 0.022, 0.062 ), pow( h, 0.55 ) );
        // The last light of the day is in the south-west.
        colour += vec3( 0.075, 0.038, 0.03 ) * pow( max( 0.0, dot( normalize( vec3( d.x, 0.0, d.z ) ), normalize( vec3( -0.75, 0.0, 0.65 ) ) ) ), 2.0 ) * exp( - h * 5.0 );
        vec2 p = d.xz / ( h + 0.22 ) * 1.6;
        float cloud = noise( p ) * 0.55 + noise( p * 2.3 + 4.0 ) * 0.3 + noise( p * 5.1 ) * 0.15;
        colour *= 0.72 + 0.62 * smoothstep( 0.25, 0.8, cloud );
        colour += vec3( 0.03, 0.017, 0.008 ) * cloud * exp( - h * 2.4 );
        // Meet the fog at the horizon, so the far ground has no visible edge.
        colour = mix( haze, colour, smoothstep( -0.01, 0.16, d.y ) );
        // Dither against banding.
        colour += ( hash( gl_FragCoord.xy ) - 0.5 ) * 0.0016;
        gl_FragColor = vec4( colour, 1.0 );
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), material)
  sky.frustumCulled = false
  sky.renderOrder = -1
  return sky
}
