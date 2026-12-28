import * as THREE from 'three'
import { FLAME } from '../festive/hill.js'
import { WAKE_PARS, wakeUniforms } from '../wake/shader.js'

const [TONGUE, HALO, POOL, SPARK] = [0, 1, 2, 3]
const [TONGUES, SPARKS] = [4, 5]

/** The flames on the logs beside the way, with their light on the snow and the sparks above them. One draw call for all. They burn where the town is awake. */
export class Flames {
  /** `fires` are the places [x, z] of the logs. */
  constructor(fires, ground) {
    const [place, info] = [[], []]
    fires.forEach(([x, z], i) => {
      const foot = ground(x, z)
      const put = (y, kind, count) => { for (let k = 0; k < count; k++) { place.push(x, y, z); info.push(kind, k, (i * 0.618) % 1) } }
      put(foot + 0.06, POOL, 1)
      put(foot + FLAME, HALO, 1)
      put(foot + FLAME, TONGUE, TONGUES)
      put(foot + FLAME, SPARK, SPARKS)
    })
    const geometry = new THREE.InstancedBufferGeometry()
    const { index, attributes } = new THREE.PlaneGeometry(2, 2)
    geometry.setIndex(index)
    geometry.setAttribute('position', attributes.position)
    geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 3))
    // The kind, the number in its fire, and a random share of the fire.
    geometry.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(info), 3))
    geometry.instanceCount = info.length / 3
    this.time = { value: 0 }
    this.mesh = new THREE.Mesh(geometry, material({ ...wakeUniforms, time: this.time }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
  }

  update(time) {
    this.time.value = time
  }
}

const material = (uniforms) => new THREE.ShaderMaterial({
  uniforms,
  transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    ${WAKE_PARS}
    attribute vec3 place, info;
    uniform float time;
    varying vec2 vAt;
    varying vec3 vColour;
    varying float vKind;
    void main() {
      vAt = position.xy;
      vKind = info.x;
      vec4 wake = wakeHere( place.xz );
      float t = mix( time, 3.0, wkCalm ), seed = info.z * 40.0 + info.y * 2.1;
      float flicker = 0.88 + 0.12 * sin( t * 9.0 + seed ) * sin( t * 5.3 + seed * 1.7 );
      vec3 p = place;
      vec4 mv;
      if ( info.x > 1.5 && info.x < 2.5 ) {
        p += vec3( position.x, 0.0, position.y ) * 3.4;
        mv = viewMatrix * vec4( p, 1.0 );
        // The snow is not flat, so the pool of light lies a little before it.
        mv.xyz *= 1.0 - min( 0.12, 0.6 / max( 1.0, length( mv.xyz ) ) );
        vColour = vec3( 1.0, 0.43, 0.12 ) * 0.5 * flicker;
      } else if ( info.x < 0.5 ) {
        float high = ( 0.62 - 0.09 * info.y ) * ( 0.8 + 0.28 * sin( t * 6.1 + seed ) );
        float up = position.y * 0.5 + 0.5;
        mv = viewMatrix * vec4( p + vec3( cos( seed ) * 0.07, 0.0, sin( seed ) * 0.07 ), 1.0 );
        mv.xy += vec2( position.x * 0.13 + up * up * 0.09 * sin( t * 7.3 + seed ), up * high );
        mv.z += 0.05;
        vColour = vec3( 4.2, 1.75, 0.38 ) * flicker;
      } else {
        float size = 1.15 * flicker;
        vColour = vec3( 1.0, 0.47, 0.14 ) * 0.62;
        if ( info.x > 2.5 ) {
          float age = fract( t * 0.45 + info.y * 0.37 + info.z );
          p += vec3( sin( seed + age * 5.0 ) * 0.22 * age, 0.3 + age * 1.7, cos( seed * 1.3 + age * 4.0 ) * 0.22 * age );
          size = 0.022;
          vColour = vec3( 4.0, 1.7, 0.4 ) * ( 1.0 - age ) * ( 1.0 - wkCalm );
        } else p.y += 0.25;
        mv = viewMatrix * vec4( p, 1.0 );
        mv.xy += position.xy * max( size, - mv.z * 0.0012 );
      }
      vColour *= wake.x * ( 1.0 + 1.5 * flareOf( wake ) ) * exp( mv.z * 0.0035 );
      gl_Position = wake.x > 0.0 ? projectionMatrix * mv : vec4( 2.0, 2.0, 2.0, 1.0 );
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vAt;
    varying vec3 vColour;
    varying float vKind;
    void main() {
      float d = dot( vAt, vAt );
      float up = vAt.y * 0.5 + 0.5;
      // Wide near the log and thin at the top.
      float tongue = smoothstep( 1.0, 0.15, abs( vAt.x ) / max( 0.02, ( 1.0 - up ) * ( 0.35 + 2.2 * up ) ) ) * smoothstep( 1.0, 0.6, up );
      float light = vKind < 0.5 ? tongue : vKind < 1.5 ? max( 0.0, exp( - 5.0 * d ) - 0.007 ) : vKind < 2.5 ? max( 0.0, exp( - 3.5 * d ) - 0.03 ) : smoothstep( 1.0, 0.1, d );
      gl_FragColor = vec4( vColour * light, 1.0 );
    }`,
})
