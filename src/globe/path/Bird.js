import * as THREE from 'three'

/** Sparks that stay behind the bird. */
const TAIL = 26
/** Its size and its light where it waits at a place, as a share of those on the way. */
const [SMALL, WEAK] = [0.5, 0.4]
/** Nearer to the eyes than this, in metres, it gets smaller and weaker with the distance, so that it does not fill the view. */
const FULL = 8
const [WING, BODY, GLOW, SPARK] = [0, 1, 2, 3]

/** The bird of light that shows the way, with the sparks behind it, in one draw call. Guide.js moves it. */
export class Bird {
  #strength = 0
  #next = 0

  constructor() {
    const [position, info] = [[], []]
    const put = (kind, share, points) => { for (const p of points) { position.push(...p); info.push(kind, share) } }
    const board = [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, -1, 0], [1, 1, 0], [-1, 1, 0]]
    // The wings have a joint in their middle. x goes to the side, y up and z ahead.
    for (const k of [-1, 1]) put(WING, 0, [[0, 0, 0.13], [k * 0.3, 0, 0.17], [0, 0, -0.12], [k * 0.3, 0, 0.17], [k * 0.26, 0, -0.1], [0, 0, -0.12], [k * 0.3, 0, 0.17], [k * 0.64, 0, -0.06], [k * 0.26, 0, -0.1]])
    put(BODY, 0, [[0, 0.05, 0.3], [0.075, 0, 0.05], [-0.075, 0, 0.05], [0.075, 0, 0.05], [0, 0, -0.26], [-0.075, 0, 0.05], [0, 0, -0.18], [0.12, 0.02, -0.46], [-0.12, 0.02, -0.46]])
    put(GLOW, 0, board)
    for (let i = 0; i < TAIL; i++) put(SPARK, i, board)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geometry.setAttribute('info', new THREE.Float32BufferAttribute(info, 2))
    this.tail = Array.from({ length: TAIL }, () => new THREE.Vector4(0, 0, 0, -99))
    this.uniforms = { at: { value: new THREE.Vector3() }, way: { value: new THREE.Vector3(0, 0, 1) }, time: { value: 0 }, strength: { value: 0 }, size: { value: 1 }, tail: { value: this.tail } }
    this.mesh = new THREE.Mesh(geometry, birdMaterial(this.uniforms))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }

  /** `eyes` is { x, y, z }. */
  update(dt, { at, speed, isThere, rest }, time, isCalm, eyes) {
    this.#strength = Math.max(0, Math.min(1, this.#strength + (isThere ? dt : -dt) / 0.8))
    this.mesh.visible = this.#strength > 0
    if (!this.mesh.visible) return
    const { uniforms: u } = this
    const near = Math.min(1, at.distanceTo(eyes) / FULL)
    u.at.value.copy(at)
    u.time.value = time
    u.strength.value = this.#strength * Math.min(near, 1 + (WEAK - 1) * rest)
    u.size.value = Math.min(near, 1 + (SMALL - 1) * rest)
    if (speed.lengthSq() > 0.05) u.way.value.lerp(speed.clone().normalize(), 1 - Math.exp(-dt * 5)).normalize()
    if (isCalm || time < this.#next) return
    this.#next = time + 0.07
    this.tail.unshift(this.tail.pop().set(at.x, at.y, at.z, time))
  }
}

const birdMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms,
  transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec2 info;
    uniform vec3 at, way;
    uniform vec4 tail[ ${TAIL} ];
    uniform float time, strength, size;
    varying vec2 vAt;
    varying vec3 vColour;
    varying float vKind;
    void main() {
      vKind = info.x;
      vAt = position.xy;
      vec4 mv;
      if ( info.x < 1.5 ) {
        vec3 p = position;
        float beat = sin( time * 11.0 ), side = abs( p.x );
        // The tip of a wing comes later than its root.
        p.y += side * ( 0.75 * beat ) + max( 0.0, side - 0.3 ) * 0.9 * sin( time * 11.0 - 1.1 );
        vec3 z = normalize( vec3( way.x, way.y * 0.5, way.z ) + vec3( 1e-4 ) ), x = normalize( cross( vec3( 0.0, 1.0, 0.0 ), z ) ), y = cross( z, x );
        mv = viewMatrix * vec4( at + ( x * p.x + y * p.y + z * p.z ) * 1.15 * size, 1.0 );
        vColour = ( info.x < 0.5 ? mix( vec3( 1.9, 1.3, 0.55 ), vec3( 1.1, 0.5, 0.14 ), side / 0.64 ) : vec3( 2.6, 2.0, 1.1 ) );
        vColour *= smoothstep( 0.4, 2.0, - mv.z );
      } else if ( info.x < 2.5 ) {
        mv = viewMatrix * vec4( at, 1.0 );
        mv.xy += position.xy * max( ( 1.25 + 0.1 * sin( time * 5.0 ) ) * size, - mv.z * 0.02 );
        vColour = vec3( 0.42, 0.23, 0.08 ) * smoothstep( 0.4, 2.5, - mv.z );
      } else {
        vec4 t = tail[ int( info.y ) ];
        float age = time - t.w;
        vec3 p = t.xyz + vec3( sin( info.y * 2.4 ) * 0.1, - 0.32 * age * age - 0.05, cos( info.y * 2.4 ) * 0.1 );
        mv = viewMatrix * vec4( p, 1.0 );
        mv.xy += position.xy * max( 0.05 * size, - mv.z * 0.002 ) * ( 1.0 + 0.5 * sin( time * 9.0 + info.y * 3.0 ) );
        vColour = vec3( 3.0, 1.6, 0.5 ) * max( 0.0, 1.0 - age / 1.8 ) * smoothstep( 0.3, 1.5, - mv.z );
      }
      vColour *= strength;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vAt;
    varying vec3 vColour;
    varying float vKind;
    void main() {
      float light = vKind < 1.5 ? 1.0 : vKind < 2.5 ? max( 0.0, exp( - 4.5 * dot( vAt, vAt ) ) - 0.012 ) : smoothstep( 1.0, 0.1, length( vAt ) );
      gl_FragColor = vec4( vColour * light, 1.0 );
    }`,
})
