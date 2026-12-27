import * as THREE from 'three'
import { rng } from '../../random.js'
import { CIRCLE } from '../circle.js'

const [COUNT, NEAR] = [320, 110]
/** Seconds that a lantern flies, and the metres that it rises in each. */
const [LASTS, RISES] = [64, 1.7]

/** Paper lanterns that rise over the whole town at the end of the story, in one draw call. */
export class SkyLanterns {
  /** `from` is the place [x, z] where most of them start. */
  constructor({ walk }, [x, z], points) {
    const random = rng(320)
    const [position, seed] = [[], []]
    for (let i = 0; i < COUNT; i++) {
      const a = random() * Math.PI * 2
      const isNear = i < NEAR
      const r = isNear ? 7 + 60 * random() : (CIRCLE.radius - 50) * Math.sqrt(random())
      const [px, pz] = [(isNear ? x : CIRCLE.x) + Math.cos(a) * r, (isNear ? z : CIRCLE.z) + Math.sin(a) * r]
      position.push(px, walk(px, pz, 50) + 1, pz)
      seed.push(random(), random(), isNear ? 2 + random() * 9 : 4 + random() * 30)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3))
    this.uniforms = { time: { value: 0 }, viewHeight: points.viewHeight, pixelRatio: points.pixelRatio }
    this.mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 seed;
        uniform float time, viewHeight, pixelRatio;
        varying float vLight;
        void main() {
          float age = time - seed.z;
          float t = fract( age / ${LASTS.toFixed(1)} );
          float up = t * ${LASTS.toFixed(1)};
          vec3 p = position + vec3( 3.0 * sin( up * 0.13 + seed.x * 6.28 ), up * ${RISES.toFixed(1)} * ( 0.7 + 0.6 * seed.y ), 3.0 * cos( up * 0.11 + seed.y * 6.28 ) );
          vec4 mv = viewMatrix * vec4( p, 1.0 );
          gl_Position = age < 0.0 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * mv;
          float px = 1.7 * projectionMatrix[1][1] * viewHeight * 0.5 / max( 0.5, - mv.z );
          gl_PointSize = clamp( px, 4.0 * pixelRatio, 90.0 * pixelRatio );
          vLight = smoothstep( 0.0, 0.04, t ) * smoothstep( 1.0, 0.8, t ) * ( 0.85 + 0.15 * sin( time * 3.0 + seed.x * 40.0 ) ) * smoothstep( 1.0, 4.0, - mv.z );
        }`,
      fragmentShader: /* glsl */ `
        varying float vLight;
        void main() {
          vec2 p = ( gl_PointCoord - 0.5 ) * 2.0;
          // A paper bag, wider above, with the flame at its open end, and a halo around it.
          float wide = mix( 0.3, 0.2, smoothstep( -0.4, 0.42, p.y ) );
          float bag = smoothstep( wide, wide - 0.07, abs( p.x ) ) * smoothstep( 0.44, 0.38, abs( p.y ) );
          float flame = exp( - 7.0 * dot( p - vec2( 0.0, 0.25 ), p - vec2( 0.0, 0.25 ) ) );
          float halo = max( 0.0, exp( - 3.6 * dot( p, p ) ) - 0.03 );
          gl_FragColor = vec4( vLight * ( vec3( 2.6, 1.05, 0.25 ) * bag * ( 0.4 + flame ) + vec3( 0.7, 0.28, 0.07 ) * halo ), 1.0 );
        }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
  }

  /** `t` is the seconds since the great bell, or null while the town sleeps. */
  update(t) {
    this.mesh.visible = t !== null
    if (t !== null) this.uniforms.time.value = t
  }
}
