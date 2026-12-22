import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'

// Rest pose in metres for a 1.75 m adult. +z is forward, +x is the left side.
const JOINTS = {
  hips: [null, 0, 0.95, 0],
  spine: ['hips', 0, 1.12, 0],
  head: ['spine', 0, 1.5, 0],
  armL: ['spine', 0.19, 1.4, 0],
  foreL: ['armL', 0.25, 1.13, 0],
  armR: ['spine', -0.19, 1.4, 0],
  foreR: ['armR', -0.25, 1.13, 0],
  thighL: ['hips', 0.09, 0.92, 0],
  shinL: ['thighL', 0.1, 0.5, 0],
  thighR: ['hips', -0.09, 0.92, 0],
  shinR: ['thighR', -0.1, 0.5, 0],
}
export const BONES = Object.keys(JOINTS)
const bone = (name) => BONES.indexOf(name)
const mix = (a, b, t) => a + (b - a) * t
const ramp = (x, lo, hi) => Math.max(0, Math.min(1, (x - lo) / (hi - lo)))

class BodyBuilder {
  position = []
  normal = []
  color = []
  skinIndex = []
  skinWeight = []
  index = []

  append(geometry, colour, weigh) {
    const base = this.position.length / 3
    const { position, normal } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)]
      this.position.push(...p)
      this.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      this.color.push(...(typeof colour === 'function' ? colour(...p) : colour))
      const [a, b, t] = weigh(...p)
      this.skinIndex.push(bone(a), bone(b), 0, 0)
      this.skinWeight.push(1 - t, t, 0, 0)
    }
    const source = geometry.index ? geometry.index.array : Array.from({ length: position.count }, (_, i) => i)
    for (const i of source) this.index.push(base + i)
  }

  /** Lofted tube through elliptical rings { c: [x, y, z], rx, rz }. With axis 'z' the rings stand upright. */
  tube(rings, colour, weigh, { axis = 'y', segments = 18, fold = 0 } = {}) {
    const position = []
    const index = []
    rings.forEach(({ c, rx, rz }, j) => {
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2
        const k = 1 + fold * (Math.sin(a * 3 + j * 1.9) + 0.6 * Math.sin(a * 5 - j * 2.7))
        const [x, w] = [Math.sin(a) * rx * k, Math.cos(a) * rz * k]
        position.push(c[0] + x, c[1] + (axis === 'z' ? w : 0), c[2] + (axis === 'z' ? 0 : w))
      }
    })
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < segments; i++) {
        const [a, b] = [j * segments + i, j * segments + ((i + 1) % segments)]
        const [c, d] = [a + segments, b + segments]
        index.push(a, b, d, a, d, c)
      }
    }
    for (const [ring, flip] of [[0, true], [rings.length - 1, false]]) {
      const centre = position.length / 3
      position.push(...rings[ring].c)
      for (let i = 0; i < segments; i++) {
        const [a, b] = [ring * segments + i, ring * segments + ((i + 1) % segments)]
        index.push(...(flip ? [centre, b, a] : [centre, a, b]))
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    // Rings stacked along +z have the opposite winding from rings stacked along +y.
    if (axis === 'z') index.reverse()
    g.setIndex(index)
    g.computeVertexNormals()
    this.append(g, colour, weigh)
  }

  rigid(geometry, colour, name) {
    this.append(geometry, colour, () => [name, name, 0])
  }

  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndex, 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeight, 4))
    g.setIndex(this.index)
    return g
  }
}

const SKIN = ['#e3b596', '#d9a585', '#efc7ab', '#b98262', '#8a5a40', '#e8bd9f']
const HAIR = ['#2a1d15', '#5a3b22', '#a57c48', '#c9a56a', '#1b1716', '#7d4a2a', '#9b9894']
export const COATS = ['#3b414d', '#5a463e', '#7d2c33', '#446353', '#a08f73', '#40587f', '#83868c', '#bfa884', '#96503b', '#5e4b6c', '#cbc6bb', '#b8673a', '#2f6673']
const LEGS = ['#36405a', '#403c38', '#4a5a75', '#5a5853', '#34343a', '#6b6052']
const BOOTS = ['#1b1715', '#3d2819', '#5a3c24', '#22242a']
export const KNITS = ['#a3262a', '#d9d2c4', '#2f5a44', '#31466b', '#c08a2f', '#3a3a3e', '#7f8b96', '#8c4a5e']

/** A random outfit. Every person gets a different combination and build. */
export function randomLook(random) {
  const child = random() < 0.16
  const feminine = random() < 0.5
  return {
    child,
    scale: child ? random.range(0.58, 0.8) : random.range(0.93, 1.08) * (feminine ? 0.96 : 1.02),
    build: random.range(0.92, 1.16),
    feminine,
    skin: random.pick(SKIN),
    hair: random.pick(HAIR),
    longHair: feminine && random() < 0.7,
    coat: child ? random.pick(['#b3262c', '#2f6f8a', '#c98a24', '#6a3f7a', '#2f6a4a', '#c4587a']) : random.pick(COATS),
    cut: child ? 'puffer' : random.pick(['parka', 'long', 'puffer', 'parka', 'long']),
    legs: random.pick(LEGS),
    boots: random.pick(BOOTS),
    hat: random.pick(child ? ['pompom', 'pompom', 'beanie'] : ['beanie', 'pompom', 'beanie', 'none', 'ushanka', 'hood', 'santa']),
    knit: random.pick(KNITS),
    scarf: random() < 0.6 ? random.pick(KNITS) : null,
    bag: child ? null : random.pick([null, null, 'backpack', 'tote', null]),
  }
}

export function bodyGeometry(look) {
  const b = new BodyBuilder()
  const [coat, legs, boots, skin, hair, knit] = [look.coat, look.legs, look.boots, look.skin, look.hair, look.knit].map(rgb)
  const w = look.build

  for (const side of [1, -1]) {
    const [thigh, shin, arm, fore] = side > 0 ? ['thighL', 'shinL', 'armL', 'foreL'] : ['thighR', 'shinR', 'armR', 'foreR']
    const legWeight = (x, y) => (y > 0.86 ? ['hips', thigh, 1 - ramp(y, 0.86, 1) * 0.7] : [thigh, shin, 1 - ramp(y, 0.44, 0.56)])
    b.tube([[0.1, 0.055, 0.06], [0.2, 0.062, 0.068], [0.34, 0.066, 0.074], [0.44, 0.062, 0.068], [0.5, 0.066, 0.072], [0.56, 0.07, 0.076], [0.7, 0.08, 0.088], [0.86, 0.09, 0.1], [0.95, 0.09, 0.1]]
      .map(([y, rx, rz]) => ({ c: [side * mix(0.105, 0.085, ramp(y, 0.1, 0.9)), y, 0], rx: rx * w, rz: rz * w })), legs, legWeight, { segments: 14, fold: 0.022 })
    // Boot: shaft, then the foot along +z.
    const x = side * 0.105
    b.tube([[0.04, 0.052, 0.06], [0.12, 0.056, 0.062], [0.24, 0.066, 0.072], [0.27, 0.07, 0.077]].map(([y, rx, rz]) => ({ c: [x, y, -0.005], rx, rz })), boots, () => [shin, shin, 0], { segments: 14 })
    b.tube([[-0.075, 0.03, 0.03], [-0.06, 0.044, 0.045], [0, 0.05, 0.055], [0.08, 0.052, 0.046], [0.15, 0.048, 0.036], [0.185, 0.03, 0.026]].map(([z, rx, ry]) => ({ c: [x, ry + 0.005, z], rx, rz: ry })), boots, () => [shin, shin, 0], { axis: 'z', segments: 14 })

    const armWeight = (px, y) => (y > 1.3 ? ['spine', arm, 1 - ramp(y, 1.36, 1.48) * 0.6] : [arm, fore, 1 - ramp(y, 1.08, 1.18)])
    const puff = look.cut === 'puffer' ? 1.18 : 1.04
    const arms = []
    for (let k = 0; k <= 13; k++) {
      const t = k / 13
      const y = mix(0.87, 1.455, t)
      const quilt = look.cut === 'puffer' ? 1 + 0.07 * Math.abs(Math.sin(t * Math.PI * 6)) : 1
      const r = (mix(0.05, 0.068, ramp(t, 0, 0.75)) * (t > 0.92 ? 0.72 : 1)) * puff * quilt * w
      arms.push({ c: [side * mix(0.285, 0.172, t ** 1.25), y, mix(0.02, 0, t)], rx: r, rz: r * 1.06 })
    }
    b.tube(arms, coat, armWeight, { segments: 14, fold: 0.026 })
    const mitten = new THREE.SphereGeometry(1, 12, 10).scale(0.034, 0.075, 0.045).translate(side * 0.292, 0.81, 0.025)
    b.rigid(mitten, knit, fore)
    b.rigid(new THREE.SphereGeometry(1, 8, 6).scale(0.016, 0.034, 0.018).rotateX(-0.5).translate(side * 0.27, 0.83, 0.068), knit, fore)
  }

  torso(b, look, coat, w)
  headParts(b, look, { skin, hair, knit, coat })
  if (look.scarf) {
    const scarf = rgb(look.scarf)
    for (const [y, r, tilt] of [[1.455, 0.088, 0.16], [1.485, 0.08, -0.1]]) {
      b.rigid(new THREE.TorusGeometry(r, 0.036, 9, 20).rotateX(Math.PI / 2 + tilt).translate(0, y, 0.006), scarf, 'spine')
    }
    b.rigid(new THREE.BoxGeometry(0.075, 0.33, 0.026, 1, 4).rotateX(-0.1).translate(0.045, 1.28, 0.152 * w), scarf, 'spine')
  }
  if (look.bag === 'backpack') {
    b.rigid(new THREE.SphereGeometry(1, 14, 12).scale(0.15, 0.21, 0.09).translate(0, 1.24, -0.19 * w), knit, 'spine')
    b.rigid(new THREE.SphereGeometry(1, 12, 8).scale(0.11, 0.09, 0.05).translate(0, 1.15, -0.265 * w), knit.map((c) => c * 0.75), 'spine')
  } else if (look.bag === 'tote') {
    b.rigid(new THREE.BoxGeometry(0.05, 0.3, 0.3).translate(-0.315, 0.6, 0.02), rgb('#b9a88a'), 'foreR')
    b.rigid(new THREE.TorusGeometry(0.09, 0.007, 5, 14, Math.PI).rotateY(Math.PI / 2).translate(-0.315, 0.74, 0.02), rgb('#8a7a60'), 'foreR')
  }
  return b.geometry()
}

function torso(b, look, coat, w) {
  const hem = { parka: 0.76, long: 0.46, puffer: 0.84 }[look.cut]
  const waist = look.feminine ? 0.86 : 0.97
  const profile = (y) => {
    if (y < 0.98) return [mix(look.cut === 'long' ? 0.225 : 0.19, 0.172, ramp(y, hem, 0.98)), mix(look.cut === 'long' ? 0.185 : 0.15, 0.134, ramp(y, hem, 0.98))]
    if (y < 1.12) return [mix(0.172, 0.162 * waist, ramp(y, 0.98, 1.12)), mix(0.134, 0.124 * waist, ramp(y, 0.98, 1.12))]
    if (y < 1.34) return [mix(0.162 * waist, 0.19, ramp(y, 1.12, 1.34)), mix(0.124 * waist, 0.138, ramp(y, 1.12, 1.34))]
    return [mix(0.19, 0.062, ramp(y, 1.36, 1.5) ** 1.7), mix(0.138, 0.064, ramp(y, 1.36, 1.5) ** 1.5)]
  }
  const rings = []
  const count = look.cut === 'puffer' ? 40 : 26
  for (let k = 0; k <= count; k++) {
    const y = mix(hem, 1.5, k / count)
    const [rx, rz] = profile(y)
    const puff = look.cut === 'puffer' && y < 1.42 ? 1.08 + 0.055 * Math.abs(Math.sin(((y - hem) / 0.085) * Math.PI * 0.5)) : 1
    rings.push({ c: [0, y, 0], rx: rx * w * puff, rz: rz * w * puff })
  }
  const weigh = (x, y) => {
    if (y > 1.02) return ['hips', 'spine', ramp(y, 1.02, 1.18)]
    // The skirt of the coat moves with the nearer leg.
    const follow = (1 - ramp(y, 0.5, 0.95)) * 0.62 * Math.min(1, Math.abs(x) / 0.1)
    return ['hips', x > 0 ? 'thighL' : 'thighR', follow]
  }
  const dark = coat.map((c) => c * 0.45)
  // Zip line, pocket edges and belt drawn with vertex colours.
  const colour = (x, y, z) => ((z > 0 && Math.abs(x) < 0.012) || (look.cut === 'long' && Math.abs(y - 1.08) < 0.02) ? dark : coat)
  b.tube(rings, colour, weigh, { segments: 28, fold: look.cut === 'puffer' ? 0.008 : 0.014 })
  b.tube([[1.45, 0.092], [1.5, 0.098], [1.54, 0.09], [1.535, 0.075], [1.48, 0.06]].map(([y, r]) => ({ c: [0, y, -0.008], rx: r, rz: r })), coat.map((c) => c * 0.85), () => ['spine', 'spine', 0], { segments: 20 })
}

function headParts(b, look, { skin, hair, knit, coat }) {
  const big = look.child ? 1.22 : 1
  const place = (g) => g.scale(big, big, big).translate(0, 1.515, 0.012)
  b.tube([[1.44, 0.052], [1.5, 0.048], [1.56, 0.052]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), skin, () => ['spine', 'head', 0.5], { segments: 14 })

  const head = new THREE.SphereGeometry(1, 30, 24)
  const { position } = head.attributes
  for (let i = 0; i < position.count; i++) {
    let [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    const jaw = ramp(-y, 0.1, 1)
    x *= 0.077 * (1 - jaw * 0.36)
    z = z * 0.092 * (1 - jaw * 0.12) + jaw * 0.006
    y = y * 0.115 + 0.115
    if (z > 0) {
      const near = (cx, cy, r) => Math.max(0, 1 - Math.hypot(x - cx, y - cy) / r)
      z += 0.021 * near(0, 0.096, 0.024) + 0.009 * near(0, 0.115, 0.017)
      z -= 0.008 * (near(0.031, 0.123, 0.021) + near(-0.031, 0.123, 0.021))
      z += 0.005 * near(0, 0.06, 0.024) + 0.006 * near(0, 0.022, 0.024)
    }
    position.setXYZ(i, x, y, z)
  }
  head.computeVertexNormals()
  const cold = [skin[0] * 1.03, skin[1] * 0.8, skin[2] * 0.77]
  const lips = [skin[0] * 0.72, skin[1] * 0.42, skin[2] * 0.42]
  const at = (y) => (y - 1.515) / big
  b.append(place(head), (x, y, z) => {
    const h = at(y)
    if (z > 0.07 * big && Math.abs(h - 0.062) < 0.007 && Math.abs(x) < 0.022 * big) return lips
    // Red nose and cheeks from the frost.
    if (z > 0.05 * big && h > 0.075 && h < 0.105) return cold
    return skin
  }, () => ['head', 'head', 0])
  for (const side of [1, -1]) {
    b.rigid(place(new THREE.SphereGeometry(1, 10, 8).scale(0.0125, 0.0075, 0.006).translate(side * 0.031, 0.122, 0.0765)), rgb('#d9d5cf'), 'head')
    b.rigid(place(new THREE.SphereGeometry(1, 8, 8).scale(0.0062, 0.0066, 0.004).translate(side * 0.031, 0.122, 0.0815)), rgb('#1a120d'), 'head')
    b.rigid(place(new THREE.BoxGeometry(0.029, 0.0045, 0.008).rotateZ(side * -0.1).rotateY(side * 0.3).translate(side * 0.032, 0.139, 0.081)), hair.map((c) => c * 0.7), 'head')
    b.rigid(place(new THREE.SphereGeometry(1, 8, 8).scale(0.009, 0.021, 0.014).translate(side * 0.076, 0.112, 0)), cold, 'head')
  }

  const cap = (r, y, from = 0.5) => new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * from).scale(0.083 * r, 0.118 * r, 0.1 * r).translate(0, y, -0.004)
  b.rigid(place(cap(1.06, 0.12, 0.47).rotateX(-0.06)), hair, 'head')
  b.rigid(place(new THREE.SphereGeometry(1, 18, 14).scale(0.085, 0.108, 0.075).translate(0, 0.112, -0.032)), hair, 'head')
  if (look.longHair) {
    b.tube([[0.13, 0.076, 0.056], [0.05, 0.079, 0.054], [-0.02, 0.078, 0.05], [-0.08, 0.074, 0.044], [-0.14, 0.064, 0.034], [-0.19, 0.036, 0.016]].reverse().map(([y, rx, rz]) => ({ c: [0, 1.515 + y * big, -0.045 - (0.11 - y) * 0.16], rx: rx * big, rz: rz * big })), hair, (x, y) => ['spine', 'head', ramp(y, 1.36, 1.56)], { segments: 26, fold: 0.045 })
  }

  if (look.hat === 'none') return
  if (look.hat === 'hood') {
    b.rigid(place(new THREE.SphereGeometry(1, 22, 16, Math.PI * 0.72, Math.PI * 1.56).scale(0.11, 0.145, 0.125).translate(0, 0.11, -0.012)), coat, 'head')
    const fur = new THREE.TorusGeometry(0.1, 0.021, 8, 26)
    const p = fur.attributes.position
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.08 * Math.sin(i * 12.9898) // Uneven edge reads as fur.
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * 1.32 * k, p.getZ(i) * k)
    }
    b.rigid(place(fur.translate(0, 0.11, 0.045)), rgb('#b9a68a'), 'head')
    return
  }
  const wool = look.hat === 'santa' ? rgb('#a8141c') : look.hat === 'ushanka' ? rgb('#5a4638') : knit
  const white = rgb('#e6e2da')
  b.rigid(place(cap(1.15, 0.132, 0.5)), wool, 'head')
  b.rigid(place(new THREE.TorusGeometry(0.088, 0.019, 9, 26).scale(1, 1.18, 1.35).rotateX(Math.PI / 2 - 0.08).translate(0, 0.152, -0.002)), look.hat === 'santa' ? white : wool.map((c) => c * 0.8), 'head')
  const ball = (x, y, z, r, c) => b.rigid(place(new THREE.IcosahedronGeometry(r, 2).translate(x, y, z)), c, 'head')
  if (look.hat === 'pompom') ball(0, 0.292, -0.01, 0.034, white)
  if (look.hat === 'santa') {
    b.rigid(place(new THREE.ConeGeometry(0.075, 0.2, 16, 4).rotateX(-0.75).translate(0, 0.27, -0.06)), wool, 'head')
    ball(0, 0.335, -0.14, 0.028, white)
  }
  if (look.hat === 'ushanka') for (const s of [1, -1]) b.rigid(place(new THREE.SphereGeometry(1, 12, 10).scale(0.022, 0.062, 0.045).translate(s * 0.088, 0.088, -0.005)), wool, 'head')
}

export function createSkeleton() {
  const bones = {}
  for (const name of BONES) {
    const [parent, x, y, z] = JOINTS[name]
    const b = new THREE.Bone()
    const o = parent ? JOINTS[parent] : [null, 0, 0, 0]
    b.position.set(x - o[1], y - o[2], z - o[3])
    if (parent) bones[parent].add(b)
    bones[name] = b
  }
  return bones
}

export function createPerson(geometry, material, scale = 1) {
  const bones = createSkeleton()
  const mesh = new THREE.SkinnedMesh(geometry, material)
  mesh.add(bones.hips)
  mesh.bind(new THREE.Skeleton(BONES.map((n) => bones[n])))
  mesh.scale.setScalar(scale)
  return { mesh, bones }
}
