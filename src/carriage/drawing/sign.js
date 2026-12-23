import * as THREE from 'three'
import { lit } from '../../light/LightField.js'
import { beside } from '../../bus/place.js'
import { PRICE } from '../Ride.js'
import { SIZE } from '../size.js'

const [WIDE, HIGH, DEEP] = [0.66, 1.05, 0.26]
/** The board stands beside the rear wheel on the side of the square, `side` from the middle of the carriage and `back` from it, in metres. */
const [ASIDE, BACK] = [SIZE.width / 2 + 0.95, 1.9]

/** The place of the board: { x, z, y, turn }. It faces somebody who comes from the square. */
export function signPlace(carriage, terrain) {
  const [x, z] = beside(carriage.place, -ASIDE, BACK)
  const { dx, dz } = carriage.place
  return { x, z, y: terrain.walk(x, z, 1e3), turn: Math.atan2(dz, -dx) }
}

function picture() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 816 })
  const c = canvas.getContext('2d')
  c.fillStyle = '#5a3a22'
  c.fillRect(0, 0, 512, 816)
  c.fillStyle = '#1b2420'
  c.fillRect(26, 26, 460, 764)
  c.textAlign = 'center'
  const write = (text, y, font, colour = '#f0e6d0') => Object.assign(c, { font, fillStyle: colour }).fillText(text, 256, y, 430)
  write('Hobukaarik', 140, '500 84px Alegreya, Georgia, serif')
  write('Sõit läbi vanalinna', 210, '44px Alegreya, Georgia, serif')
  c.strokeStyle = '#b98a3c'
  c.lineWidth = 4
  c.strokeRect(120, 262, 272, 2)
  write('Horse carriage', 350, '500 58px Alegreya, Georgia, serif')
  write('Ride through the old town', 410, '38px Alegreya, Georgia, serif')
  write(`${PRICE} €`, 590, '700 150px Alegreya, Georgia, serif', '#ffc56e')
  write('5 min', 690, '56px Alegreya, Georgia, serif')
  const texture = new THREE.CanvasTexture(canvas)
  return Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 })
}

/** A board with two sides, like those in front of cafés. */
export function createSign(field, { x, y, z, turn }) {
  const geometry = new THREE.BufferGeometry()
  const [position, normal, uv, index] = [[], [], [], []]
  const face = (points, places) => {
    const [a, b, d] = [0, 1, 3].map((i) => new THREE.Vector3(...points[i]))
    const n = b.sub(a).cross(d.sub(a)).normalize()
    const first = position.length / 3
    points.forEach((p, i) => {
      position.push(...p)
      normal.push(n.x, n.y, n.z)
      uv.push(...places[i])
    })
    index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const wood = [[0.01, 0.01], [0.02, 0.01], [0.02, 0.02], [0.01, 0.02]]
  for (const k of [1, -1]) {
    const [w, low, high] = [(WIDE / 2) * k, DEEP * k, 0.03 * k]
    face([[-w, 0.06, low], [w, 0.06, low], [w, HIGH, high], [-w, HIGH, high]], [[0, 0], [1, 0], [1, 1], [0, 1]])
    face([[w, 0.06, low - 0.03 * k], [-w, 0.06, low - 0.03 * k], [-w, HIGH, high - 0.025 * k], [w, HIGH, high - 0.025 * k]], wood)
    for (const side of [-1, 1]) for (const turned of [1, -1]) {
      const px = side * (WIDE / 2 - 0.015)
      const leg = [[px, 0, low + 0.012 * k], [px, 0, low - 0.035 * k], [px, HIGH, high - 0.03 * k], [px, HIGH, high]]
      face(turned > 0 ? leg : leg.toReversed(), wood)
    }
  }
  face([[-WIDE / 2, HIGH, 0.03], [WIDE / 2, HIGH, 0.03], [WIDE / 2, HIGH, -0.03], [-WIDE / 2, HIGH, -0.03]], wood)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index)
  const map = picture()
  // The lanterns of the carriage light the board a little.
  const mesh = new THREE.Mesh(geometry, lit(new THREE.MeshStandardMaterial({ map, roughness: 0.7, emissiveMap: map, emissive: '#ffb060', emissiveIntensity: 0.1 }), field))
  mesh.position.set(x, y, z)
  mesh.rotation.y = turn
  mesh.receiveShadow = true
  return { mesh, collider: { x, z, r: 0.35, y0: y - 0.5, y1: y + HIGH } }
}
