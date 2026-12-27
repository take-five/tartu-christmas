import * as THREE from 'three'
import { lampOf } from '../festive/trailPost.js'

const [GLASS, HALO, POOL, SPARK] = [0, 1, 2, 3]
/** Sparks on the way between two lanterns. */
const EACH = 7
/** Metres in a second: how fast the lanterns light up one after another. */
const FAST = 30

/** The light of the small lanterns beside the way: lamp glass, a halo, a pool of light on the snow, and sparks that fly to the next one. One draw call for all. */
export class TrailLights {
  #front = 0
  #part = null

  /** `trails` has the feet [x, y, z] of the lanterns by the id of the stage to which they lead, in the order of the way, and `goals` the place of each stage. */
  constructor(trails, goals) {
    this.uniforms = { front: { value: 0 }, time: { value: 0 }, leads: { value: 0 }, calm: { value: 0 }, part: { value: new THREE.Vector2() } }
    const { geometry, parts } = quads(trails, goals)
    /** The metres [from, to] along all lanterns of the part to each stage. */
    this.parts = parts
    this.mesh = new THREE.Mesh(geometry, trailMaterial(this.uniforms))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
  }

  /** `next` is the stage that waits. The lanterns light up to its place, and those behind the player stay on. `isAll` lights every one. */
  update(dt, next, isAll, time, isCalm) {
    const { front, leads, calm, part } = this.uniforms
    if (next && next.id !== this.#part) {
      this.#part = next.id
      const [from, to] = this.parts[next.id]
      part.value.set(from, to)
      this.#front = from
    }
    this.#front = isAll ? 1e5 : Math.min(part.value.y, this.#front + dt * FAST)
    front.value = this.#front
    this.uniforms.time.value = time
    leads.value += ((next ? 1 : 0) - leads.value) * Math.min(1, dt * 2)
    calm.value = isCalm ? 1 : 0
  }
}

function quads(trails, goals) {
  const [place, to, info] = [[], [], []]
  const put = (a, b, ...rest) => { place.push(...a); to.push(...b); info.push(...rest) }
  let along = 0
  const parts = {}
  for (const [id, feet] of Object.entries(trails)) {
    const [lamps, goal, from] = [feet.map(lampOf), goals[id], along]
    lamps.forEach((lamp, i) => {
      const next = lamps[i + 1] ?? [goal.x, goal.y + 1.6, goal.z]
      const seed = (i * 0.618) % 1
      put(lamp, next, GLASS, along, seed, 0)
      put(lamp, next, HALO, along, seed, 0)
      put([lamp[0], feet[i][1] + 0.05, lamp[2]], next, POOL, along, seed, 0)
      const far = Math.hypot(...next.map((c, k) => c - lamp[k]))
      for (let k = 0; k < EACH; k++) put(lamp, next, SPARK, along, (seed + k / EACH) % 1, far)
      along += far
    })
    parts[id] = [from, along]
    // The next part begins a little later, so that its first lantern does not burn too early.
    along += 8
  }
  const geometry = new THREE.InstancedBufferGeometry()
  const { index, attributes } = new THREE.PlaneGeometry(2, 2)
  geometry.setIndex(index)
  geometry.setAttribute('position', attributes.position)
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 3))
  geometry.setAttribute('next', new THREE.InstancedBufferAttribute(new Float32Array(to), 3))
  // The kind, the metres from the start of the way, a random share, and the metres to the next lantern.
  geometry.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(info), 4))
  geometry.instanceCount = info.length / 4
  return { geometry, parts }
}

const trailMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms,
  transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 place, next;
    attribute vec4 info;
    uniform float front, time, leads, calm;
    uniform vec2 part;
    varying vec2 vAt;
    varying vec3 vColour;
    varying float vKind;
    void main() {
      vAt = position.xy;
      vKind = info.x;
      float lit = smoothstep( 0.0, 5.0, front - info.y );
      float mine = step( part.x, info.y ) * step( info.y, part.y );
      // A light runs along the lanterns to the place, again and again.
      float back = fract( ( time * 24.0 - info.y ) / 96.0 );
      float run = ( 1.0 - calm ) * leads * mine * exp( - back * 9.0 );
      float flare = 1.0 + 1.3 * run + 2.0 * ( 1.0 - calm ) * mine * exp( - max( 0.0, front - info.y ) * 0.12 );
      vec3 p = place;
      vec4 mv;
      if ( info.x > 1.5 && info.x < 2.5 ) {
        p += vec3( position.x, 0.0, position.y ) * 2.7;
        mv = viewMatrix * vec4( p, 1.0 );
        // The snow is not flat, so the pool of light lies a little before it.
        mv.xyz *= 1.0 - min( 0.12, 0.5 / max( 1.0, length( mv.xyz ) ) );
        vColour = vec3( 1.0, 0.5, 0.17 ) * 0.62 * flare;
      } else {
        vec2 size = vec2( 0.095, 0.15 );
        vColour = vec3( 5.2, 2.7, 0.9 ) * flare;
        if ( info.x > 0.5 && info.x < 1.5 ) {
          size = vec2( 0.85 + 0.35 * run );
          vColour = vec3( 1.0, 0.52, 0.18 ) * 0.8 * flare;
        }
        if ( info.x > 2.5 ) {
          float t = fract( info.z + time * 2.6 / info.w );
          p = mix( place, next, t );
          float a = time * 1.9 + info.z * 40.0;
          p += vec3( cos( a ) * 0.35, 0.45 * sin( t * 3.14 ) + 0.22 * sin( a * 1.3 ), sin( a ) * 0.35 );
          size = vec2( 0.05 + 0.03 * sin( a * 3.0 ) );
          vColour = vec3( 3.2, 1.75, 0.5 ) * leads * mine * ( 1.0 - calm ) * smoothstep( 0.0, 0.08, t ) * smoothstep( 1.0, 0.92, t );
        }
        mv = viewMatrix * vec4( p, 1.0 );
        // A lamp far away is still one pixel.
        mv.xy += position.xy * max( size, vec2( - mv.z * 0.0011 ) );
        mv.z += 0.06;
      }
      vColour *= lit * exp( mv.z * 0.0035 );
      gl_Position = lit > 0.0 ? projectionMatrix * mv : vec4( 2.0, 2.0, 2.0, 1.0 );
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vAt;
    varying vec3 vColour;
    varying float vKind;
    void main() {
      float d = length( vAt );
      float light = vKind < 0.5 ? smoothstep( 1.0, 0.75, max( abs( vAt.x ), abs( vAt.y ) ) ) * ( 0.45 + 0.55 * exp( - 3.0 * dot( vAt, vAt ) ) )
        : vKind < 1.5 ? max( 0.0, exp( - 5.0 * d * d ) - 0.007 )
        : vKind < 2.5 ? max( 0.0, exp( - 3.5 * d * d ) - 0.03 ) : smoothstep( 1.0, 0.1, d );
      gl_FragColor = vec4( vColour * light, 1.0 );
    }`,
})
