import * as THREE from 'three'

/** Close to the place the beam is weak, so that it does not hide what the player looks for. In metres. */
const GLARE = [6, 45]
/** Seconds until it is gone after the press, and until the next one stands. */
const [FADES, RISES] = [2.2, 2.5]

// Ad blockers refuse any file with the name beacon.js, so this one has another name.
/** The one beam of light in the town. It stands at the place whose turn it is, so no other place can have one. */
export class GuideLight {
  #stage = null
  #strength = 0

  /** `places` has the foot { x, y, z } of each stage by its id. A stage has `beam` with its height and half its width in metres. */
  constructor(places) {
    this.places = places
    this.mesh = createBeam()
  }

  /** `turn` is the stage to which the beam leads, or null. `since` is the seconds after the last press, or null. */
  update(dt, turn, since, time, player, isCalm) {
    const goal = turn && (turn === this.#stage || !this.#strength) ? 1 : 0
    if (goal && turn !== this.#stage) this.#stand(turn)
    this.#strength = Math.max(0, Math.min(1, this.#strength + (goal ? dt / RISES : -dt / FADES)))
    this.mesh.visible = this.#strength > 0
    if (!this.mesh.visible) return
    const { x, z } = this.places[this.#stage.id]
    const away = Math.min(1, Math.max(0, (Math.hypot(player.x - x, player.z - z) - GLARE[0]) / (GLARE[1] - GLARE[0])))
    // The pull itself is a flash.
    const flash = isCalm || since === null ? 0 : 1.6 * Math.max(0, 1 - Math.abs(since - 0.7) / 0.5)
    this.mesh.material.uniforms.strength.value = this.#strength * (0.22 + 0.78 * away) * (0.9 + 0.1 * Math.sin(time * 1.3)) + flash
  }

  #stand(stage) {
    this.#stage = stage
    const { foot, size } = this.mesh.material.uniforms
    foot.value.copy(this.places[stage.id])
    size.value.set(stage.beam.height, stage.beam.half)
  }
}

/** A soft beam of light: one upright board that turns to the viewer in the shader, so it costs one draw call and two triangles. */
function createBeam() {
  const material = new THREE.ShaderMaterial({
    uniforms: { foot: { value: new THREE.Vector3() }, size: { value: new THREE.Vector2(1, 1) }, strength: { value: 0 } },
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform vec3 foot;
      uniform vec2 size;
      varying vec2 vAt;
      void main() {
        vec2 away = normalize( foot.xz - cameraPosition.xz + 1e-3 );
        // It is a little wider above.
        float wide = size.y * ( 0.75 + 0.6 * uv.y );
        vec3 place = foot + vec3( - away.y * position.x * wide, uv.y * size.x, away.x * position.x * wide );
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
  beam.frustumCulled = false
  beam.renderOrder = 2
  return beam
}
