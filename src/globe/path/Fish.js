import * as THREE from 'three'
import { rng } from '../../random.js'

const [COUNT, REACH] = [90, 55]
/** Metres above the ice where the pictures lie, and the depth of the fish below it. */
const [ABOVE, DEEP] = [0.03, [0.4, 1.8]]
const COLOURS = [[1.9, 0.75, 0.16], [1.7, 1.1, 0.3], [0.3, 1.2, 1.3], [1.6, 0.4, 0.3]]
/** They are drawn for a player this close to the bridge, in metres. */
const SIGHT = 170

/**
 * Fish of light that swim below the ice around Kaarsild, in one draw call. The ice is a solid surface, so their pictures lie on it,
 * at the point where the viewer would see the fish through it.
 */
export class Fish {
  constructor({ bed, level }, [x, z]) {
    this.middle = { x, z }
    const random = rng(64)
    const [home, swim, look] = [[], [], []]
    for (let tries = 0; home.length < COUNT * 3 && tries < 4000; tries++) {
      const [cx, cz, a, b] = [x + random.range(-REACH, REACH), z + random.range(-REACH, REACH), random.range(2, 9), random.range(1.5, 5)]
      const turn = random() * 6.28
      const isWet = [0, 1, 2, 3, 4, 5, 6, 7].every((k) => { const [p, q] = [Math.cos(k * 0.785) * (a + 1), Math.sin(k * 0.785) * (b + 1)]; return level - 1 > bed(cx + p * Math.cos(turn) - q * Math.sin(turn), cz + p * Math.sin(turn) + q * Math.cos(turn)) })
      if (!isWet) continue
      home.push(cx, random.range(...DEEP), cz)
      swim.push(a, b, turn, random.range(0.5, 1.1) * random.pick([-1, 1]))
      look.push(...random.pick(COLOURS), random.range(0.8, 1.9))
    }
    const geometry = new THREE.InstancedBufferGeometry()
    const { index, attributes } = new THREE.PlaneGeometry(2, 2, 6, 1)
    geometry.setIndex(index)
    geometry.setAttribute('position', attributes.position)
    for (const [name, list, size] of [['home', home, 3], ['swim', swim, 4], ['look', look, 4]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size))
    geometry.instanceCount = home.length / 3
    this.uniforms = { time: { value: 0 }, shown: { value: 0 }, ice: { value: level + ABOVE } }
    this.mesh = new THREE.Mesh(geometry, fishMaterial(this.uniforms))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
  }

  /** `shown` goes from 0 to 1 when the river wakes. */
  update(time, shown, player) {
    this.uniforms.time.value = time
    this.uniforms.shown.value = shown
    this.mesh.visible = shown > 0 && Math.hypot(player.x - this.middle.x, player.z - this.middle.z) < SIGHT
  }
}

const fishMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms,
  transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 home;
    attribute vec4 swim, look;
    uniform float time, ice;
    varying vec2 vAt;
    varying vec3 vColour;
    varying float vWag;
    void main() {
      float a = time * swim.w / max( swim.x, swim.y ) * 1.6 + home.x;
      vec2 on = vec2( cos( a ) * swim.x, sin( a ) * swim.y ), way = normalize( vec2( - sin( a ) * swim.x, cos( a ) * swim.y ) * sign( swim.w ) );
      vWag = time * 6.0 * abs( swim.w ) + home.z;
      vec2 q = position.xy * vec2( 1.0, 0.42 ) * look.w;
      // The body bends to both sides, more at the tail.
      q.y += 0.12 * look.w * sin( vWag + position.x * 2.2 ) * ( 0.6 - 0.4 * position.x );
      on += way * q.x + vec2( - way.y, way.x ) * q.y;
      float c = cos( swim.z ), s = sin( swim.z );
      vec3 deep = vec3( home.x + on.x * c - on.y * s, ice - home.y, home.z + on.x * s + on.y * c );
      vec3 p = cameraPosition + ( deep - cameraPosition ) * ( ( cameraPosition.y - ice ) / max( 0.01, cameraPosition.y - deep.y ) );
      vAt = position.xy;
      vColour = look.rgb * exp( - 0.45 * home.y );
      gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
    }`,
  fragmentShader: /* glsl */ `
    uniform float shown;
    varying vec2 vAt;
    varying vec3 vColour;
    varying float vWag;
    void main() {
      float body = length( vec2( ( vAt.x - 0.2 ) / 0.72, vAt.y / 0.6 ) );
      float tail = max( abs( vAt.y ) * 1.1 + vAt.x + 0.32, - vAt.x - 0.92 ) * 2.2;
      float shape = smoothstep( 1.0, 0.35, min( body, tail < 0.0 ? 0.75 + tail : 2.0 ) );
      float glow = max( 0.0, exp( - 2.4 * dot( vAt, vAt ) ) - 0.09 ) * 0.35;
      gl_FragColor = vec4( vColour * shown * ( shape * 1.3 + glow ), 1.0 );
    }`,
})
