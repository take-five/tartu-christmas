import * as THREE from 'three'
import { GLASS } from './layout.js'

/** The glass ball. The room behind it is part of the glass, because one picture for both is cheap. */
export function createDome(room, noiseMap) {
  const uniforms = { room: { value: room }, noiseMap: { value: noiseMap }, middle: { value: new THREE.Vector3(0, GLASS.y, 0) }, sway: { value: new THREE.Vector2() } }
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4( vWorld, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D room, noiseMap;
      uniform vec3 middle;
      uniform vec2 sway;
      varying vec3 vWorld;
      // A soft pane of light with this middle and half size, in degrees around the ball.
      float pane( vec2 p, vec2 at, vec2 size ) {
        vec2 d = smoothstep( size, size * 0.82, abs( p - at ) );
        return d.x * d.y;
      }
      void main() {
        vec3 v = normalize( vWorld - cameraPosition );
        vec3 n = normalize( vWorld - middle );
        float edge = 1.0 - clamp( dot( v, n ), 0.0, 1.0 );
        // The thick glass bends the view of the room, most of all near the eye.
        vec3 d = normalize( v - n * 0.4 * edge * edge );
        // The room moves the other way while somebody shakes the globe.
        d.xy = mat2( cos( sway.x ), sin( sway.x ), - sin( sway.x ), cos( sway.x ) ) * d.xy;
        d = normalize( d + vec3( 0.0, sway.y, 0.0 ) );
        vec2 at = vec2( atan( d.x, - d.z ) / 6.2831853 + 0.5, asin( clamp( d.y, -1.0, 1.0 ) ) / 3.1415927 + 0.5 );
        vec3 colour = texture2D( room, at ).rgb * vec3( 0.95, 0.95, 1.08 );
        vec2 ball = degrees( vec2( atan( n.x, - n.z ), asin( n.y ) ) );
        // Reflections on the inside of the ball: a window with a cross, and a long light at the side.
        float cross_ = smoothstep( 0.4, 1.0, abs( ball.x + 34.0 + ( ball.y - 40.0 ) * 0.12 ) ) * smoothstep( 0.4, 1.0, abs( ball.y - 40.0 ) );
        colour += vec3( 0.32, 0.4, 0.55 ) * 0.42 * pane( ball + vec2( ( ball.y - 40.0 ) * 0.12, 0.0 ), vec2( -34.0, 40.0 ), vec2( 8.0, 10.0 ) ) * cross_;
        colour += vec3( 0.5, 0.36, 0.22 ) * 0.4 * pane( ball + vec2( ( ball.y - 26.0 ) * -0.2, 0.0 ), vec2( 78.0, 26.0 ), vec2( 2.4, 22.0 ) );
        colour += vec3( 0.16, 0.24, 0.45 ) * pow( edge, 3.0 );
        // Frost climbs up from the snow.
        vec2 frostAt = vec2( ball.x / 90.0, ball.y / 90.0 );
        float grain = texture2D( noiseMap, frostAt ).r * 0.75 + texture2D( noiseMap, frostAt * 3.0 ).g * 0.25;
        float frost = smoothstep( -9.0, -25.0, ball.y + ( grain - 0.5 ) * 26.0 );
        colour = mix( colour, vec3( 0.13, 0.19, 0.38 ) + colour * 0.35, frost * 0.9 );
        gl_FragColor = vec4( colour, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(GLASS.radius, 48, 32), material)
  dome.position.y = GLASS.y
  // Everything else hides the glass, so it is drawn last of the solid things.
  dome.renderOrder = 1
  return dome
}
