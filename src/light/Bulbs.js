import * as THREE from 'three'

/**
 * Every small light: garlands, tree lights and the outlines on the town hall.
 * They are points and not meshes, because a 4 cm sphere at 80 m is smaller than
 * a pixel and would flicker. A point keeps a minimum size and dims instead.
 */
export class Bulbs {
  position = []
  color = []
  shape = []

  add(x, y, z, [r, g, b], size = 0.045, twinkle = 0) {
    this.position.push(x, y, z)
    this.color.push(r, g, b)
    this.shape.push(size, twinkle)
  }

  /** Evenly spaced bulbs along a polyline of [x, y, z] points. */
  line(points, spacing, colour, size, twinkle) {
    let carry = 0
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      let s = carry
      for (; s < length; s += spacing) {
        const t = s / length
        this.add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, colour, size, twinkle)
      }
      carry = s - length
    }
  }

  build() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    geometry.setAttribute('shape', new THREE.Float32BufferAttribute(this.shape, 2))
    this.material = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, viewHeight: { value: 1000 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 color;
        attribute vec2 shape;
        uniform float time, viewHeight;
        varying vec3 vColor;
        void main() {
          vec4 mv = modelViewMatrix * vec4( position, 1.0 );
          gl_Position = projectionMatrix * mv;
          float px = shape.x * 2.6 * projectionMatrix[1][1] * viewHeight * 0.5 / max( 0.1, - mv.z );
          float shown = max( px, 2.2 );
          gl_PointSize = shown;
          float phase = fract( sin( dot( position.xz, vec2( 12.9, 78.2 ) ) ) * 4375.5 );
          float wink = 1.0 - shape.y * ( 0.5 + 0.5 * sin( time * ( 0.7 + phase ) + phase * 40.0 ) );
          vColor = color * wink * clamp( px / shown, 0.22, 1.0 ) * exp( mv.z * 0.0035 );
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          float d = length( gl_PointCoord - 0.5 ) * 2.0;
          float core = smoothstep( 0.75, 0.35, d );
          gl_FragColor = vec4( vColor * ( core + 0.18 * smoothstep( 1.0, 0.2, d ) ), 1.0 );
        }`,
    })
    const points = new THREE.Points(geometry, this.material)
    points.frustumCulled = false
    return points
  }
}

export const WARM = [7, 4.1, 1.7]
export const WHITE = [5.6, 5.2, 4.6]
export const ICE = [2.0, 3.2, 6.4]
