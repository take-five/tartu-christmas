import * as THREE from 'three'
import { rng } from '../../random.js'

/** Gold that rises where the wave passes, snow that falls from figures, icicles that fall from the roofs, and gold in a storm around one place. */
export const [GOLD, SNOW, ICE, STORM] = [0, 1, 2, 3]
/** Figures that lose their frost in one wave, and the crystals of each. */
const [MOST, EACH] = [90, 34]
/** Seconds until the last one is gone after its birth. */
const LAST = 5
const GRAVITY = 9.8

let shared = null
/** Everything that flies during one wave, in one draw call. The shader moves it from its place and its time, so it costs no work on the page. */
export class Sparks {
  #count = 0
  #last = 0

  /** `flights(put)` lists what flies, see flights.js. `arrives(x, z)` is the time of the wave at a place, `eye` the middle of a storm, and `points` has the uniforms for the size of a pixel. */
  constructor(flights, { arrives, eye = [0, 0, 0], points }) {
    this.arrives = arrives
    const list = []
    flights((x, y, z, birth, kind, fall = 0) => list.push([x, y, z, birth, kind, fall]))
    const total = list.length + EACH * MOST
    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    // The birth in seconds after the press, the kind, and for ice the metres that it falls.
    this.geometry.setAttribute('life', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    this.geometry.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(total * 3).map(rng(7)), 3))
    for (const flight of list) this.#put(...flight)
    this.figures = this.#count
    this.geometry.setDrawRange(0, this.#count)
    shared ??= sparkMaterial({ time: { value: -1 }, eye: { value: new THREE.Vector3() }, viewHeight: points.viewHeight, pixelRatio: points.pixelRatio })
    this.eye = eye
    this.mesh = new THREE.Points(this.geometry, shared)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }

  #put(x, y, z, birth, kind, fall = 0) {
    const i = this.#count++
    this.#last = Math.max(this.#last, birth)
    this.geometry.attributes.position.setXYZ(i, x, y, z)
    this.geometry.attributes.life.setXYZ(i, birth, kind, fall)
  }

  /** Lets the frost fall from these figures when the wave reaches them: { x, y, z, scale }. */
  dust(people) {
    this.#count = this.figures
    const random = rng(5)
    for (const { x, y, z, scale = 1 } of people.slice(0, MOST)) for (let k = 0; k < EACH; k++) {
      const a = random() * Math.PI * 2
      this.#put(x + Math.cos(a) * 0.24, y + scale * random.range(0.35, 1.25), z + Math.sin(a) * 0.24, this.arrives(x, z) + 0.12 + random() * 0.22, SNOW)
    }
    this.geometry.setDrawRange(0, this.#count)
    for (const name of ['position', 'life']) this.geometry.attributes[name].needsUpdate = true
  }

  /** `t` is the seconds since the press, or null. Only one wave runs at a time, so all share one clock. */
  update(t) {
    this.mesh.visible = t !== null && t < this.#last + LAST
    if (!this.mesh.visible) return
    shared.uniforms.time.value = t
    shared.uniforms.eye.value.set(...this.eye)
  }
}

const sparkMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  // The colour has its share of the picture already, so gold can add light while snow covers what is behind it.
  premultipliedAlpha: true,
  vertexShader: /* glsl */ `
    attribute vec3 life, seed;
    uniform float time, viewHeight, pixelRatio;
    uniform vec3 eye;
    varying vec4 vColor;
    varying float vLong;
    void main() {
      float age = time - life.x;
      vec3 p = position;
      float size = 0.0, shown = 0.0;
      vec3 colour = vec3( 0.0 );
      float cover = 0.0;
      vLong = 1.0;
      if ( life.y < 0.5 ) {
        float lasts = 1.3 + 1.7 * seed.x;
        float t = age / lasts;
        float a = age * ( 1.5 + seed.y * 2.0 ) + seed.z * 6.28;
        p += vec3( cos( a ) * 0.35 * t, age * ( 0.5 + seed.y ), sin( a ) * 0.35 * t );
        size = 0.06 + 0.08 * seed.z * seed.z;
        shown = smoothstep( 0.0, 0.12, t ) * ( 1.0 - t ) * ( 0.75 + 0.25 * sin( age * 11.0 + seed.x * 40.0 ) );
        colour = mix( vec3( 3.4, 1.15, 0.12 ), vec3( 3.2, 1.9, 0.5 ), seed.y );
      } else if ( life.y < 1.5 ) {
        float lasts = 0.8 + 0.9 * seed.x;
        float t = age / lasts;
        float a = seed.z * 6.28;
        p += vec3( cos( a ), 0.25 + 0.5 * seed.y, sin( a ) ) * 0.6 * ( 1.0 - exp( - 3.0 * age ) ) - vec3( 0.0, 0.75 * age * age, 0.0 );
        size = 0.05 + 0.2 * seed.y * ( 0.4 + t );
        shown = smoothstep( 0.0, 0.06, t ) * ( 1.0 - t ) * 0.55;
        colour = vec3( 0.86, 0.88, 1.0 );
        cover = 1.0;
      } else if ( life.y > 2.5 ) {
        // Around the middle in wide turns, faster near it, and up into the sky.
        float lasts = 2.6 + 2.4 * seed.x;
        float t = age / lasts;
        vec2 d = position.xz - eye.xz;
        float r = length( d );
        float a = atan( d.y, d.x ) + age * ( 7.0 / ( 3.0 + r ) ) * ( 0.8 + 0.4 * seed.y );
        r *= 1.0 + 0.35 * sin( age * 1.3 + seed.z * 6.28 );
        p = vec3( eye.x + cos( a ) * r, position.y + age * ( 0.8 + 2.6 * seed.y ), eye.z + sin( a ) * r );
        size = 0.06 + 0.12 * seed.z * seed.z;
        shown = smoothstep( 0.0, 0.1, t ) * ( 1.0 - t ) * ( 0.65 + 0.35 * sin( age * 13.0 + seed.x * 40.0 ) );
        colour = seed.x < 0.72 ? mix( vec3( 3.4, 1.15, 0.12 ), vec3( 3.4, 2.2, 0.8 ), seed.y ) : seed.x < 0.86 ? vec3( 0.8, 2.6, 2.2 ) : vec3( 2.4, 1.0, 2.8 );
      } else {
        float falls = sqrt( 2.0 * life.z / ${GRAVITY.toFixed(1)} );
        float t = min( age, falls );
        p.y -= 0.5 * ${GRAVITY.toFixed(1)} * t * t;
        float late = max( 0.0, age - falls );
        size = 0.13 + 0.12 * seed.x;
        vLong = late > 0.0 ? 1.0 : 6.0;
        size *= late > 0.0 ? 1.0 + late * 3.0 : 1.0;
        shown = step( 0.0, age ) * ( 1.0 - smoothstep( 0.0, 0.35, late ) ) * ( late > 0.0 ? 0.35 : 0.9 );
        colour = vec3( 0.7, 1.0, 1.5 );
        cover = 0.4;
      }
      vec4 mv = viewMatrix * vec4( p, 1.0 );
      gl_Position = projectionMatrix * mv;
      float px = size * projectionMatrix[1][1] * viewHeight * 0.5 / max( 0.3, - mv.z );
      if ( age < 0.0 || shown <= 0.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); shown = 0.0; }
      gl_PointSize = clamp( px, 1.3 * pixelRatio, ( life.y < 0.5 || life.y > 2.5 ? 13.0 : 90.0 ) * pixelRatio );
      shown *= clamp( px / ( 1.3 * pixelRatio ), 0.25, 1.0 ) * smoothstep( 0.4, 1.2, - mv.z );
      vColor = vec4( colour * shown, cover * shown );
    }`,
  fragmentShader: /* glsl */ `
    varying vec4 vColor;
    varying float vLong;
    void main() {
      vec2 p = ( gl_PointCoord - 0.5 ) * 2.0;
      // An icicle is wide at its top and ends in a point.
      p.x *= vLong > 1.0 ? vLong * mix( 0.7, 2.2, gl_PointCoord.y ) : 1.0;
      gl_FragColor = vColor * smoothstep( 1.0, 0.15, length( p ) );
    }`,
})
