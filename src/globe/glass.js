import * as THREE from 'three'
import { GLASS } from './circle.js'
import { HAZE, WINDOW } from './light.js'
import { noise } from './magic/noise.js'
import { paintRoom } from './room.js'

/** Soft noise that repeats. One read of it costs less than noise from numbers. */
function noiseTexture(size = 128) {
  const pixels = new Uint8Array(size * size)
  const wrap = (x, z, n) => {
    const [s, t] = [x / size, z / size]
    const at = (i, k) => noise((s + i) * n, (t + k) * n + n * 7)
    return at(0, 0) * (1 - s) * (1 - t) + at(-1, 0) * s * (1 - t) + at(0, -1) * (1 - s) * t + at(-1, -1) * s * t
  }
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) pixels[z * size + x] = 255 * (0.6 * wrap(x, z, 6) + 0.4 * wrap(x, z, 17))
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RedFormat)
  Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true })
  return texture
}

/** The glass ball with the giant room behind it, as one surface. The ball stands still, and main.js moves only the group around it. */
export function createGlass() {
  const material = new THREE.ShaderMaterial({
    uniforms: { room: { value: paintRoom() }, noiseMap: { value: noiseTexture() }, middle: { value: new THREE.Vector3(GLASS.x, GLASS.y, GLASS.z) }, haze: { value: HAZE }, sun: { value: WINDOW } },
    side: THREE.BackSide,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4( vWorld, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D room, noiseMap;
      uniform vec3 middle, haze, sun;
      varying vec3 vWorld;
      /** A pane of light with soft edges and a cross, the reflection of a window on the glass. */
      float pane( vec2 p, vec2 size ) {
        vec2 d = smoothstep( size, size * 0.93, abs( p ) );
        vec2 bars = smoothstep( 0.35, 0.8, abs( p ) );
        return d.x * d.y * bars.x * smoothstep( 0.35, 0.8, abs( abs( p.y ) - size.y * 0.33 ) );
      }
      void main() {
        vec3 v = normalize( vWorld - cameraPosition );
        vec3 n = normalize( vWorld - middle );
        float edge = 1.0 - clamp( dot( v, n ), 0.0, 1.0 );
        vec2 ball = degrees( vec2( atan( n.x, - n.z ), asin( n.y ) ) );
        float soft = texture2D( noiseMap, ball * vec2( 0.011, 0.014 ) ).r;
        // Old glass is not even: long flat waves run around the ball, each with a sharp upper edge that fades downwards.
        float wave = ball.y * 0.3 + 0.55 * sin( ball.x * 0.11 + soft * 4.0 ) + 0.22 * sin( ball.x * 0.31 ) + soft * 1.6;
        float rise = fract( wave );
        float ripple = rise * 2.0 - 1.0;
        float crest = rise * rise * smoothstep( 1.0, 0.93, rise ) * smoothstep( 0.35, 0.65, texture2D( noiseMap, ball * vec2( 0.006, 0.02 ) + 0.3 ).r );
        vec3 d = normalize( v - n * 0.3 * edge * edge + vec3( 0.0, 0.012 * ripple, 0.0 ) );
        vec2 at = vec2( atan( d.x, - d.z ) / 6.2831853 + 0.5, asin( clamp( d.y, -1.0, 1.0 ) ) / 3.1415927 + 0.5 );
        vec3 colour = texture2D( room, at ).rgb;
        // The snow light inside the globe lies on the glass like mist.
        float up = clamp( v.y, 0.0, 1.0 );
        float glow = pow( max( 0.0, dot( v, sun ) ), 3.0 );
        vec3 mist = mix( haze * 1.15, vec3( 0.06, 0.09, 0.31 ), smoothstep( 0.0, 0.8, up ) );
        mist = mix( mist, vec3( 0.72, 0.42, 0.66 ), glow * 0.7 );
        colour = mix( colour * vec3( 0.62, 0.56, 0.82 ), mist, 0.3 + 0.2 * soft );
        colour += vec3( 0.13, 0.12, 0.2 ) * crest * ( 0.4 + 0.6 * glow ) * smoothstep( 0.04, 0.2, up );
        // Reflections on the inside of the ball: two bright windows and a long light.
        vec2 a = ball - vec2( -52.0, 33.0 );
        a.x += a.y * 0.22 + 0.012 * a.y * a.y;
        vec2 b = ball - vec2( 62.0, 40.0 );
        b.x -= b.y * 0.3;
        float light = pane( a, vec2( 9.0, 13.0 ) ) + 0.7 * pane( b, vec2( 7.0, 11.0 ) );
        colour += vec3( 0.36, 0.34, 0.5 ) * light * ( 0.65 + 0.35 * ripple );
        float streak = smoothstep( 1.6, 0.0, abs( ball.x + 158.0 + ball.y * 0.25 ) ) * smoothstep( 8.0, 20.0, ball.y ) * smoothstep( 64.0, 40.0, ball.y );
        colour += vec3( 0.26, 0.24, 0.38 ) * streak;
        // Frost climbs up from the snow, and the far drifts fade into it.
        float frost = smoothstep( 11.0, -2.0, degrees( asin( v.y ) ) - 9.0 * ( soft - 0.5 ) );
        colour = mix( colour, mix( haze, vec3( 0.66, 0.38, 0.62 ), pow( max( 0.0, dot( v, sun ) ), 4.0 ) * 0.75 ), frost * 0.88 );
        gl_FragColor = vec4( colour, 1.0 );
      }`,
  })
  const ball = new THREE.Mesh(new THREE.SphereGeometry(GLASS.radius, 64, 40), material)
  // main.js moves the sky with the player, but this one stays where it is.
  ball.matrixWorldAutoUpdate = ball.matrixAutoUpdate = false
  ball.matrixWorld.makeTranslation(GLASS.x, GLASS.y, GLASS.z)
  ball.frustumCulled = false
  // Everything else hides the glass, so it is drawn last of the solid things.
  ball.renderOrder = 1
  return ball
}
