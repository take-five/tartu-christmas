import * as THREE from 'three'
import { GLASS } from './circle.js'
import { HAZE, WINDOW } from './light.js'
import { noise } from './magic/noise.js'
import { paintRoom } from './room.js'

/** Lights in the sky for the end of the story, from 0 to 1, and their time in seconds. At 0 they cost nothing. */
export const sky = { aurora: { value: 0 }, skyTime: { value: 0 } }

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
    uniforms: { ...sky, room: { value: paintRoom() }, noiseMap: { value: noiseTexture() }, middle: { value: new THREE.Vector3(GLASS.x, GLASS.y, GLASS.z) }, haze: { value: HAZE }, sun: { value: WINDOW } },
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
      uniform float aurora, skyTime;
      varying vec3 vWorld;
      const vec3 GLOW = vec3( 0.17, 0.2, 0.55 );
      /** The reflection of a window with two by three panes, soft because the glass is thick. */
      float pane( vec2 p, vec2 size ) {
        vec2 d = smoothstep( size * 1.12, size * 0.72, abs( p ) );
        float bars = smoothstep( 0.0, 0.16, abs( p.x ) / size.x ) * smoothstep( 0.0, 0.1, abs( abs( p.y ) / size.y - 0.34 ) );
        return d.x * d.y * ( 0.35 + 0.65 * bars );
      }
      /** A curtain of light above a height in degrees. */
      vec3 curtain( vec2 ball, float low, float shift ) {
        float bend = texture2D( noiseMap, vec2( ball.x / 360.0 + shift + skyTime * 0.0016, shift + skyTime * 0.0024 ) ).r - 0.5;
        float up = ( ball.y - low - 46.0 * bend ) / 34.0;
        if ( up < -0.1 || up > 1.3 ) return vec3( 0.0 );
        float rays = texture2D( noiseMap, vec2( ball.x / 90.0 + bend * 0.5 + skyTime * 0.004, shift + 0.4 + up * 0.03 ) ).r;
        float light = smoothstep( -0.05, 0.1, up ) * exp( - 2.6 * max( 0.0, up ) ) * ( 0.25 + 2.2 * rays * rays );
        return light * mix( vec3( 0.1, 0.85, 0.5 ), vec3( 0.5, 0.2, 0.95 ), smoothstep( 0.05, 0.75, up ) );
      }
      void main() {
        vec3 v = normalize( vWorld - cameraPosition );
        vec3 n = normalize( vWorld - middle );
        float edge = 1.0 - clamp( dot( v, n ), 0.0, 1.0 );
        vec2 ball = degrees( vec2( atan( n.x, - n.z ), asin( n.y ) ) );
        float soft = texture2D( noiseMap, ball * vec2( 0.008, 0.011 ) ).r - 0.5;
        // Thick glass bends the view near its rim, and it is not quite even.
        vec3 d = normalize( v - n * 0.42 * edge * edge + vec3( 0.0, 0.016 * soft, 0.0 ) );
        vec2 at = vec2( atan( d.x, - d.z ) / 6.2831853 + 0.5, asin( clamp( d.y, -1.0, 1.0 ) ) / 3.1415927 + 0.5 );
        vec3 colour = texture2D( room, at ).rgb;
        float up = clamp( v.y, 0.0, 1.0 );
        float glow = pow( max( 0.0, dot( v, sun ) ), 4.0 );
        // The light of the snow lies on the inside of the glass, more where the eye meets it flatly.
        vec3 mist = mix( mix( haze, GLOW, glow * 0.8 ), vec3( 0.03, 0.045, 0.2 ), smoothstep( 0.0, 0.8, up ) );
        colour = mix( colour * vec3( 0.95, 0.92, 1.08 ), mist, clamp( 0.2 + 0.5 * edge * edge + 0.12 * soft, 0.0, 1.0 ) );
        // A band of light runs around the ball, as on every glass ball, and three windows are reflected in it.
        float band = exp( - pow( ( ball.y - 58.0 - 5.0 * sin( radians( ball.x ) + 0.6 ) ) / 5.0, 2.0 ) ) * ( 0.35 + 0.65 * pow( 0.5 + 0.5 * cos( radians( ball.x + 75.0 ) ), 2.0 ) );
        vec2 a = ball - vec2( -62.0, 37.0 ), b = ball - vec2( 64.0, 39.0 ), c = ball - vec2( 176.0, 41.0 );
        a.x += a.y * 0.2 + 0.012 * a.y * a.y;
        b.x -= b.y * 0.26 + 0.01 * b.y * b.y;
        c.x += 0.012 * c.y * c.y;
        // Outside these heights no window is reflected.
        float light = ball.y < 22.0 || ball.y > 54.0 ? 0.0 : 0.8 * pane( a, vec2( 8.0, 11.0 ) ) + 0.55 * pane( b, vec2( 6.0, 9.0 ) ) + 0.5 * pane( c, vec2( 7.0, 9.0 ) );
        colour += vec3( 0.3, 0.4, 0.75 ) * ( light * ( 0.24 + 0.2 * soft ) + band * 0.09 );
        if ( aurora > 0.0 && v.y > 0.05 ) {
          // The room behind the glass becomes darker, so that the lights are the brightest thing above.
          colour *= 1.0 - 0.6 * aurora * smoothstep( 0.05, 0.3, v.y );
          colour += 3.0 * aurora * ( curtain( ball, 24.0, 0.1 ) + 0.7 * curtain( ball + vec2( 70.0, 0.0 ), 44.0, 0.63 ) );
        }
        // Frost climbs up from the snow, and the far drifts fade into it.
        float frost = smoothstep( 9.0, -2.0, degrees( asin( v.y ) ) - 11.0 * soft );
        colour = mix( colour, mix( haze, GLOW, pow( max( 0.0, dot( v, sun ) ), 4.0 ) * 0.75 ), frost * 0.85 );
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
