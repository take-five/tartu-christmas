import * as THREE from 'three'
import { TREE, place } from '../../square/layout.js'
import { rng } from '../../random.js'
import { SQUARE } from './districts.js'
import { DONE, climbTimeAt, timeAt } from './Wake.js'

/** Gold that rises where the wave passes and around the tree, snow that falls from figures, and icicles that fall from the roofs. */
const [GOLD, SNOW, ICE] = [0, 1, 2]
const [MOTES, AROUND_TREE, EACH, MOST, SHARDS] = [3200, 900, 34, 90, 420]
/** Seconds until the last one is gone. */
const LAST = DONE + 3
const GRAVITY = 9.8

const arrives = (x, z) => timeAt(Math.hypot(x - SQUARE.from[0], z - SQUARE.from[1]))

/** Everything that flies during the wave, in one draw call. The shader moves it from its place and its time, so it costs no work on the page. */
export class Sparks {
  #count = 0

  /** `eaves` are the points [x, y, z] of the facades around the square. `points` has the uniforms for the size of a pixel. */
  constructor({ ground, eaves, points }) {
    this.ground = ground
    const total = MOTES + AROUND_TREE + SHARDS + EACH * MOST
    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    // The birth in seconds after the pull, the kind, and for ice the metres that it falls.
    this.geometry.setAttribute('life', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    this.geometry.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(total * 3).map(rng(7)), 3))
    const random = rng(1812)
    for (let i = 0; i < MOTES; i++) {
      const [x, z] = place(random.range(-34, 146), random.range(-19, 19))
      this.#put(x, ground(x, z) + 0.1 + 7 * random() ** 2.4, z, arrives(x, z) + random.range(-0.1, 0.5), GOLD)
    }
    const [tx, tz] = place(TREE.u, TREE.v)
    for (let i = 0; i < AROUND_TREE; i++) {
      const up = random()
      const a = up * 22 + random() * 0.9
      const r = TREE.radius * (1 - up) * 1.05 + 0.5
      this.#put(tx + Math.cos(a) * r, ground(tx, tz) + 0.4 + up * TREE.height, tz + Math.sin(a) * r, climbTimeAt(up) + random() * 0.25, GOLD)
    }
    for (let i = 0; i < SHARDS && eaves.length; i++) {
      const [x, y, z] = eaves[i % eaves.length]
      const [px, pz] = [x + random.range(-3.6, 3.6) * 0.944, z + random.range(-3.6, 3.6) * -0.33]
      this.#put(px, y - random() * 1.5, pz, arrives(px, pz) + random() ** 2 * 3, ICE, Math.max(1, y - 1 - ground(px, pz)))
    }
    this.figures = this.#count
    this.geometry.setDrawRange(0, this.#count)
    this.uniforms = { time: { value: -1 }, viewHeight: points.viewHeight, pixelRatio: points.pixelRatio }
    this.mesh = new THREE.Points(this.geometry, sparkMaterial(this.uniforms))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }

  #put(x, y, z, birth, kind, fall = 0) {
    const i = this.#count++
    this.geometry.attributes.position.setXYZ(i, x, y, z)
    this.geometry.attributes.life.setXYZ(i, birth, kind, fall)
  }

  /** Lets the frost fall from these figures when the wave reaches them: { x, y, z, scale }. */
  dust(people) {
    this.#count = this.figures
    const random = rng(5)
    for (const { x, y, z, scale = 1 } of people.slice(0, MOST)) for (let k = 0; k < EACH; k++) {
      const a = random() * Math.PI * 2
      this.#put(x + Math.cos(a) * 0.24, y + scale * random.range(0.35, 1.25), z + Math.sin(a) * 0.24, arrives(x, z) + 0.12 + random() * 0.22, SNOW)
    }
    this.geometry.setDrawRange(0, this.#count)
    for (const name of ['position', 'life']) this.geometry.attributes[name].needsUpdate = true
  }

  /** `t` is the seconds since the pull, or null. */
  update(t) {
    this.uniforms.time.value = t ?? -1
    this.mesh.visible = t !== null && t < LAST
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
      gl_PointSize = clamp( px, 1.3 * pixelRatio, ( life.y < 0.5 ? 13.0 : 90.0 ) * pixelRatio );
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
