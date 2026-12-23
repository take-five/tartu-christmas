import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { LANES, locate, place } from './site.js'

/** The grid of the ground mesh of a near tile. The same cells and triangles give exactly the same surface. */
const STEP = 2
const [LONG, WIDE] = [[-6, 52], [-14, 14]]
const lanes = LANES.map(({ o }) => o.toFixed(1))

/** The trodden and polished snow of the slope: a layer on the ground with grooves, foot steps and soft edges. */
export function createTracks(field, { surface }) {
  const corners = LONG.flatMap((s) => WIDE.map((o) => place(s, o)))
  const [x0, x1, z0, z1] = [0, 1].flatMap((k) => [Math.min, Math.max].map((pick) => pick(...corners.map((c) => c[k])))).map((v, i) => (i % 2 ? Math.ceil : Math.floor)(v / STEP) * STEP)
  const [nx, nz] = [(x1 - x0) / STEP + 1, (z1 - z0) / STEP + 1]
  const [position, normal, uv, index] = [[], [], [], []]
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const [x, z] = [x0 + i * STEP, z0 + k * STEP]
    const [dx, dz] = [(surface(x - STEP, z) - surface(x + STEP, z)) / (2 * STEP), (surface(x, z - STEP) - surface(x, z + STEP)) / (2 * STEP)]
    position.push(x, surface(x, z), z)
    normal.push(...new THREE.Vector3(dx, 1, dz).normalize())
    uv.push(...locate(x, z))
    const [a, b, c, d] = [k * nx + i, k * nx + i + 1, (k + 1) * nx + i, (k + 1) * nx + i + 1]
    if (i < nx - 1 && k < nz - 1) index.push(a, c, b, b, c, d)
  }
  const geometry = new THREE.BufferGeometry().setIndex(index)
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
  const mesh = new THREE.Mesh(geometry, createMaterial(field))
  return Object.assign(mesh, { renderOrder: 1, receiveShadow: true, visible: false })
}

const createMaterial = (field) => lit(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), field, {
  vertexPars: 'varying vec2 vSlope;',
  vertex: 'vSlope = uv;',
  pars: /* glsl */ `
    varying vec2 vSlope;
    float band( float d, float half0, float soft ) { return 1.0 - smoothstep( half0, half0 + soft, abs( d ) ); }
    // The height of the pressed snow in metres, for the light on the edges. x is how much of the snow is pressed.
    vec2 pressed( vec2 at ) {
      float s = at.x, o = at.y;
      float ragged = ( fbm( at * vec2( 0.5, 1.4 ) ) - 0.5 ) * 0.9;
      float share = 0.0, deep = 0.0;
      float lanes[ 3 ] = float[ 3 ]( ${lanes.join(', ')} );
      for ( int i = 0; i < 3; i ++ ) {
        float end = i == 1 ? 49.0 : 43.0;
        float along = smoothstep( -1.0, 1.5, s ) * ( 1.0 - smoothstep( end - 9.0, end, s + ragged * 4.0 ) );
        float d = o - lanes[ i ] - 0.22 * sin( s * 0.21 + float( i ) * 2.0 );
        float run = band( d + ragged * 0.4, 0.62, 0.55 ) * along;
        share = max( share, run );
        deep -= 0.035 * run;
        // Each pair of runners left two grooves, and they cross each other.
        for ( int k = 0; k < 5; k ++ ) {
          float n = float( k ) + float( i ) * 7.0;
          float c = d + 0.5 * sin( s * ( 0.07 + 0.013 * n ) + n * 2.4 ) * ( 0.4 + s * 0.02 );
          float there = along * smoothstep( 0.35, 0.5, vnoise( vec2( s * 0.13, n * 5.0 ) ) );
          float groove = max( band( c - 0.17, 0.012, 0.03 ), band( c + 0.17, 0.012, 0.03 ) ) * there;
          deep -= 0.02 * groove;
          share = max( share, groove * 0.9 );
        }
      }
      // Steps of those who walk up, and the place where they wait.
      float walks = max( band( o + 9.0 + ragged, 0.35, 0.5 ) * ( 1.0 - smoothstep( 38.0, 44.0, s ) ), band( o - 9.0 + ragged, 0.4, 0.5 ) * ( 1.0 - smoothstep( 46.0, 50.0, s ) ) ) * smoothstep( -2.0, 1.0, s );
      float crowd = band( s + 2.4 + ragged, 1.3, 1.2 ) * band( o, 11.0, 1.5 );
      float ends = band( s - 43.0 + ragged * 3.0, 4.0, 5.0 ) * band( o + ragged * 2.0, 8.0, 3.0 ) * 0.55;
      vec2 cell = at * vec2( 2.6, 5.0 ) + vec2( 0.0, 0.5 * step( 0.5, fract( at.x * 1.3 ) ) );
      vec2 inCell = fract( cell ) - 0.5 + ( hash21( floor( cell ) ) - 0.5 ) * 0.4;
      float foot = 1.0 - smoothstep( 0.55, 0.95, length( inCell * vec2( 2.1, 3.4 ) ) );
      float trodden = max( walks, max( crowd, ends ) );
      deep -= trodden * foot * 0.03;
      share = max( share, trodden * ( 0.35 + 0.5 * foot ) );
      return vec2( share, deep );
    }
  `,
  surface: /* glsl */ `
    float away = length( cameraPosition - vWPos );
    vec2 snow = pressed( vSlope );
    const float E = 0.02;
    // The relief comes from two more samples. Far away it is smaller than a pixel.
    if ( away < 40.0 && snow.x > 0.01 ) {
      float ds = ( pressed( vSlope + vec2( E, 0.0 ) ).y - snow.y ) / E;
      float dl = ( pressed( vSlope + vec2( 0.0, E ) ).y - snow.y ) / E;
      vec2 down = vec2( ${place(1, 0).map((v, i) => (v - place(0, 0)[i]).toFixed(5)).join(', ')} );
      vec2 across = vec2( ${place(0, 1).map((v, i) => (v - place(0, 0)[i]).toFixed(5)).join(', ')} );
      vec2 tilt = -( down * ds + across * dl ) * ( 1.0 - smoothstep( 22.0, 40.0, away ) );
      normal = normalize( normal + ( viewMatrix * vec4( tilt.x, 0.0, tilt.y, 0.0 ) ).xyz * 0.8 );
    }
    float grain = fbm( vWPos.xz * 3.0 );
    diffuseColor.rgb = mix( vec3( 0.62, 0.66, 0.73 ), vec3( 0.74, 0.78, 0.85 ), grain );
    // Polished snow shines a little.
    roughnessFactor = mix( 0.62, 0.42, snow.x );
    diffuseColor.a = snow.x * 0.85 * ( 1.0 - smoothstep( 90.0, 150.0, away ) );
    if ( diffuseColor.a < 0.01 ) discard;
  `,
})
