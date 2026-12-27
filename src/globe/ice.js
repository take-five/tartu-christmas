import * as THREE from 'three'
import { rng } from '../random.js'
import { RINK } from './layout.js'

const PIXELS = 1024

/** The ice of the rink. It is a little transparent, because the mirrored skaters are below it. */
export function createIce() {
  const canvas = Object.assign(document.createElement('canvas'), { width: PIXELS, height: PIXELS })
  const c = canvas.getContext('2d')
  const half = RINK.radius + 0.3
  const k = PIXELS / (half * 2)
  c.setTransform(k, 0, 0, k, PIXELS / 2, PIXELS / 2)
  const base = c.createRadialGradient(0, 0, 2, 0, 0, half)
  for (const [at, colour] of [[0, '#8db8e2'], [0.45, '#76a3d6'], [0.8, '#8ab2de'], [0.93, '#b8cdea'], [1, '#e3ebfa']]) base.addColorStop(at, colour)
  c.fillStyle = base
  c.fillRect(-half, -half, half * 2, half * 2)
  const random = rng(3)
  // Lines of the skates. Most of them follow the way around the fountain.
  for (let i = 0; i < 260; i++) {
    c.strokeStyle = `rgba(235,244,255,${random.range(0.08, 0.4)})`
    c.lineWidth = random.range(0.015, 0.05)
    const [r, a] = [random.range(4, 9.2), random() * Math.PI * 2]
    c.beginPath()
    if (i % 4) c.ellipse(random.range(-0.4, 0.4), random.range(-0.4, 0.4), r, r * random.range(0.93, 1.07), 0, a, a + random.range(0.3, 1.3))
    else c.arc(Math.cos(a) * r, Math.sin(a) * r, random.range(0.3, 1.3), a, a + random.range(1.5, 5))
    c.stroke()
  }
  for (let i = 0; i < 70; i++) {
    const [r, a, size] = [half - random() ** 2 * 2.2, random() * Math.PI * 2, random.range(0.3, 1.1)]
    const g = c.createRadialGradient(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, size)
    g.addColorStop(0, '#e6eefcb0')
    g.addColorStop(1, '#e6eefc00')
    c.fillStyle = g
    c.fillRect(-half, -half, half * 2, half * 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.22, metalness: 0, transparent: true, opacity: 0.8, envMapIntensity: 1.4 })
  const ice = new THREE.Mesh(new THREE.CircleGeometry(half, 48).rotateX(-Math.PI / 2), material)
  ice.position.set(RINK.x, 0, RINK.z)
  ice.receiveShadow = true
  ice.renderOrder = 2
  return ice
}

/** Soft dark spots below the skaters. */
export function createFeetShade(dolls) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }',
    fragmentShader: 'varying vec2 vUv; void main() { gl_FragColor = vec4( 0.03, 0.06, 0.16, 0.6 * pow( max( 0.0, 1.0 - length( vUv - 0.5 ) * 2.0 ), 1.3 ) ); }',
  })
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), material, dolls.length)
  shade.frustumCulled = false
  shade.renderOrder = 3
  const matrix = new THREE.Matrix4()
  shade.update = () => {
    dolls.forEach(({ root: { position: p } }, k) => {
      const size = 1 / (1 + Math.max(0, p.y) * 0.8)
      shade.setMatrixAt(k, matrix.makeScale(size, 1, size).setPosition(p.x, 0.015, p.z))
    })
    shade.instanceMatrix.needsUpdate = true
  }
  return shade
}
