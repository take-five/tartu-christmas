import * as THREE from 'three'
import { rng } from '../../random.js'
import { BONES as DOG } from '../../dog/skeleton.js'

/** How much thicker the parts of an animal become around their bones. A sewn animal has a large head and soft, thick legs. */
const PLUMP = {
  horse: { head: 1.24, neck2: 1.1, ear: 1.5, forearm: 1.3, cannon: 1.75, hoof: 1.35, shank: 1.2, shin: 1.75, heel: 1.35, tail: 1.45 },
  dog: { head: 1.42, neck2: 1.15, ear: 1.35, pelvis: 1.12, chest: 1.14, forearm: 1.4, cannon: 1.5, hoof: 1.35, shank: 1.25, shin: 1.5, heel: 1.35, tail: 1.6 },
}
/** These parts also grow along their bone. */
const GROWS = /^(head|ear)/

/** Moves the points of an animal away from its bones, { name, at, end }. The bones stay in their places, and everything after them in the list, such as a carriage, stays too. */
export function plump(geometry, bones, sizes) {
  const { position, skinIndex, skinWeight } = geometry.attributes
  const parts = bones.map(({ name, at, end }) => {
    const [size] = Object.entries(sizes).filter(([part]) => name.startsWith(part)).map(([, s]) => s)
    const [from, way] = [new THREE.Vector3(...at), new THREE.Vector3(...end).sub(new THREE.Vector3(...at)).normalize()]
    return size && { size, from, way, grows: GROWS.test(name) }
  })
  const [p, d, sum] = Array.from({ length: 3 }, () => new THREE.Vector3())
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    sum.set(0, 0, 0)
    for (let k = 0; k < 4; k++) {
      const part = parts[skinIndex.getComponent(i, k)]
      const share = skinWeight.getComponent(i, k)
      if (!part || !share) continue
      d.copy(p).sub(part.from)
      if (!part.grows) d.addScaledVector(part.way, -d.dot(part.way))
      sum.addScaledVector(d, (part.size - 1) * share)
    }
    position.setXYZ(i, p.x + sum.x, p.y + sum.y, p.z + sum.z)
  }
  position.needsUpdate = true
}

const SIZE = 1024
/** This corner of the picture is plain white, because the carriage has its colours at the points: [x, y, width, height] in shares. */
const PLAIN = { horse: [0.96, 0.46, 0.04, 0.06], dog: [0.97, 0, 0.03, 0.03] }

/** The coat as felt: soft patches of colour, single fibres, and lines of quilting. */
function feltCoat(map, plain) {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
  const c = canvas.getContext('2d')
  const random = rng(7)
  // Hair and shades of the old picture disappear in a smaller copy.
  c.filter = `blur(${SIZE / 170}px) saturate(1.35) brightness(1.25)`
  c.drawImage(map.image, 0, 0, SIZE, SIZE)
  c.filter = 'none'
  for (let i = 0; i < 16000; i++) {
    const [x, y, a, long] = [random() * SIZE, random() * SIZE, random() * Math.PI * 2, random.range(5, 16)]
    c.strokeStyle = random() < 0.5 ? 'rgba(255,240,220,0.13)' : 'rgba(30,14,8,0.13)'
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + Math.cos(a) * long, y + Math.sin(a) * long, x + Math.cos(a + 0.7) * long * 1.6, y + Math.sin(a + 0.7) * long * 1.6)
    c.stroke()
  }
  const step = SIZE / 14
  for (const [colour, off] of [['rgba(30,12,6,0.4)', 2], ['rgba(250,226,190,0.6)', 0]]) {
    Object.assign(c, { strokeStyle: colour, lineWidth: 2.6, lineCap: 'round' })
    c.setLineDash([9, 8])
    for (let k = -14; k < 28; k++) for (const way of [1, -1]) {
      c.beginPath()
      c.moveTo(k * step, off + (way < 0 ? SIZE : 0))
      c.lineTo(k * step + SIZE, off + (way < 0 ? 0 : SIZE))
      c.stroke()
    }
  }
  const [x, y, w, h] = plain.map((v) => v * SIZE)
  c.drawImage(map.image, plain[0] * map.image.width, plain[1] * map.image.height, plain[2] * map.image.width, plain[3] * map.image.height, x, y, w, h)
  return Object.assign(new THREE.CanvasTexture(canvas), { flipY: map.flipY, colorSpace: map.colorSpace, anisotropy: map.anisotropy })
}

/** Makes an animal of felt out of a loaded one, { bones, levels, map }. Its bones, its movement and its shader stay, because then it costs nothing in a frame. */
export function sewAnimal(kind, { bones = DOG, levels, map }) {
  for (const geometry of Object.values(levels)) plump(geometry, bones, PLUMP[kind])
  const felt = feltCoat(map, PLAIN[kind])
  map.dispose()
  return felt
}
