import * as THREE from 'three'

/** A soft ball of light behind a thing that flies, and a pool of the same light on the snow below it. One draw call. */
export class Shine {
  constructor(colour, size) {
    this.uniforms = { at: { value: new THREE.Vector3() }, floor: { value: 0 }, colour: { value: new THREE.Color(...colour) }, size: { value: size }, strength: { value: 0 } }
    const geometry = new THREE.BufferGeometry()
    const board = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 1].flatMap((kind) => board.flatMap(([x, y]) => [x, y, kind])), 3))
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform vec3 at;
        uniform float floor, size;
        varying vec3 vAt;
        void main() {
          vAt = position;
          vec4 mv = viewMatrix * vec4( at, 1.0 );
          if ( position.z > 0.5 ) {
            mv = viewMatrix * vec4( at.x + position.x * size * 1.6, floor + 0.12, at.z + position.y * size * 1.6, 1.0 );
            mv.xyz *= 0.985;
          } else {
            // The ball stands behind the thing, so that its form stays clear before the light.
            mv.xyz *= 1.0 + size * 0.45 / max( length( mv.xyz ), 1.0 );
            mv.xy += position.xy * size;
          }
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 colour;
        uniform float strength;
        varying vec3 vAt;
        void main() {
          float light = max( 0.0, exp( - 3.6 * dot( vAt.xy, vAt.xy ) ) - 0.028 ) * mix( 1.0, 0.55, vAt.z );
          gl_FragColor = vec4( colour * strength * light, 1.0 );
        }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
  }

  put({ x, y, z }, floor, strength) {
    this.mesh.visible = strength > 0
    this.uniforms.at.value.set(x, y, z)
    this.uniforms.floor.value = floor
    this.uniforms.strength.value = strength
  }
}
