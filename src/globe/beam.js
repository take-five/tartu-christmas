import * as THREE from 'three'

/** The middle of the cathedral ruins, and the beam that shows Toome hill from the whole town. In metres. */
export const RUINS = { x: -446, y: 27, z: -12 }
const [HEIGHT, HALF] = [330, 20]

/** A soft beam of light: one upright board that turns to the viewer in the shader, so it costs one draw call and two triangles.
 * `at` is its foot, `height` and `half` its size in metres, and the uniform `strength` its brightness. */
export function createBeam({ at = RUINS, height = HEIGHT, half = HALF } = {}) {
  const material = new THREE.ShaderMaterial({
    uniforms: { foot: { value: new THREE.Vector3(at.x, at.y, at.z) }, strength: { value: 1 } },
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform vec3 foot;
      varying vec2 vAt;
      void main() {
        vec2 away = normalize( foot.xz - cameraPosition.xz + 1e-3 );
        // It is a little wider above.
        float wide = ${half.toFixed(1)} * ( 0.75 + 0.6 * uv.y );
        vec3 place = foot + vec3( - away.y * position.x * wide, uv.y * ${height.toFixed(1)}, away.x * position.x * wide );
        vAt = vec2( position.x, uv.y );
        gl_Position = projectionMatrix * viewMatrix * vec4( place, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      uniform float strength;
      varying vec2 vAt;
      void main() {
        float core = exp( - 38.0 * vAt.x * vAt.x ), wide = max( 0.0, exp( - 6.0 * vAt.x * vAt.x ) - 0.0025 );
        float up = smoothstep( 0.0, 0.03, vAt.y ) * pow( max( 0.0, 1.0 - vAt.y ), 1.2 );
        vec3 colour = mix( vec3( 1.0, 0.72, 0.4 ), vec3( 0.55, 0.68, 1.0 ), smoothstep( 0.0, 0.45, vAt.y ) );
        gl_FragColor = vec4( colour * strength * up * ( 0.85 * core + 0.34 * wide ), 1.0 );
      }`,
  })
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), material)
  // The sky moves with the player, and the beam does not.
  beam.matrixAutoUpdate = beam.matrixWorldAutoUpdate = false
  beam.frustumCulled = false
  beam.renderOrder = 2
  return beam
}
