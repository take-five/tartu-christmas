import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lit } from '../light/LightField.js'
import { rng } from '../random.js'
import { lifted } from '../tiles/lifted.js'
import { CRIB, TREE, place } from './layout.js'
import { Twigs, boughMeshes } from './twigs.js'

/** A spruce bough seen from above: one stem, side twigs, many needles. */
function boughTexture() {
  const [w, h] = [1024, 512]
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const c = canvas.getContext('2d')
  const random = rng(5)
  c.lineCap = 'round'
  const needles = (x0, y0, x1, y1, reach) => {
    const length = Math.hypot(x1 - x0, y1 - y0)
    const angle = Math.atan2(y1 - y0, x1 - x0)
    for (let s = 0; s < length; s += 1.5) {
      const t = s / length
      const r = reach * (1 - t * 0.45) * random.range(0.75, 1.1)
      for (const side of [-1, 1]) {
        const a = angle + side * random.range(0.55, 1.15)
        const g = random.range(38, 92)
        c.strokeStyle = `rgb(${g * 0.42},${g},${g * 0.55})`
        c.lineWidth = random.range(1.6, 2.8)
        c.beginPath()
        c.moveTo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
        c.lineTo(x0 + (x1 - x0) * t + Math.cos(a) * r, y0 + (y1 - y0) * t + Math.sin(a) * r)
        c.stroke()
      }
    }
    c.strokeStyle = '#3b2a1c'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
  }
  for (let x = 40; x < w - 40; x += 34) {
    const spread = Math.sin(Math.min(1, (x / w) * 1.5 + 0.18) * Math.PI * 0.5) * (1 - (x / w) ** 3) * h * 0.46
    for (const side of [-1, 1]) {
      const reach = spread * random.range(0.75, 1)
      needles(x, h / 2, x + reach * 0.75, h / 2 + side * reach, 20)
    }
  }
  needles(0, h / 2, w - 14, h / 2, 24)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Drooping bough of unit length along +z: a flat frond with a shallow V fold and two hanging skirts. */
function boughGeometry() {
  const position = []
  const uv = []
  const normal = []
  const index = []
  const segments = 5
  const strip = (side) => {
    const base = position.length / 3
    for (let k = 0; k <= segments; k++) {
      const t = k / segments
      const y = -0.34 * t * t + 0.1 * Math.max(0, t - 0.7)
      for (const e of [0, 1]) {
        const x = side(t, e)
        position.push(x[0], y + x[1], t)
        normal.push(x[0] * 0.9, 0.85, 0.3)
        uv.push(t, 0.5 + (e ? x[2] : 0))
      }
    }
    for (let k = 0; k < segments; k++) {
      const a = base + k * 2
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  strip((t, e) => [e * 0.27, -e * 0.1, 0.5])
  strip((t, e) => [-e * 0.27, -e * 0.1, -0.5])
  strip((t, e) => [e * 0.05, -e * 0.2, 0.42])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  return g
}

const radiusAt = (t) => TREE.radius * (1 - t) ** 0.86 * (0.94 + 0.06 * Math.sin(t * 40))

/** The matrix of each bough of a tree whose foot is at x, foot, z. */
export function boughsOf(x, foot, z) {
  const random = rng(11)
  const { height } = TREE
  const boughs = []
  const dummy = new THREE.Object3D()
  dummy.rotation.order = 'YXZ'
  const add = (t, angle, length, lift, wide = 1) => {
    dummy.position.set(x, foot + t * (height - 1.2) + 0.9, z)
    dummy.rotation.set(-lift, angle, random.range(-0.3, 0.3))
    dummy.scale.set(length * wide, length, length)
    dummy.updateMatrix()
    boughs.push(dummy.matrix.clone())
  }
  const whorls = 74
  for (let w = 0; w < whorls; w++) {
    const t = (w / whorls) ** 1.08
    const count = Math.round(8 + 13 * (1 - t))
    for (let k = 0; k < count; k++) {
      const angle = ((k + random.range(-0.35, 0.35)) / count) * Math.PI * 2 + w * 2.4
      add(t + random.range(-0.006, 0.006), angle, radiusAt(t) * random.range(0.82, 1.12) + 0.25, 0.05 + t * 0.62 + random.range(-0.12, 0.12), 1.15)
    }
  }
  for (let k = 0; k < 7; k++) add(0.985, k * 0.9, 0.9, 1.15, 0.8)
  return boughs
}

/** The boughs of the tree, and twigs that `follow(eye)` shows from close by. The rest comes from `trimTree`. */
export function createTree(ctx, scene, ground) {
  const [x, z] = place(TREE.u, TREE.v)
  const { height } = TREE
  const foot = ground(x, z)
  const [cx, cz] = place(CRIB.u, CRIB.v)
  // No bough goes through the walls of the crib, whose case is between 0.8 m and 1.7 m high.
  const boughs = boughsOf(x, foot, z).filter((m) => {
    const tip = new THREE.Vector3(0, -0.3, 1).applyMatrix4(m)
    return tip.y - foot > 1.9 || Math.hypot(tip.x - cx, tip.z - cz) > 0.95
  })
  /** `inner` is the light in the middle of the tree. */
  const needles = (map, inner, tint) => lit(new THREE.MeshStandardMaterial({ map, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.6 }), ctx.field, {
    // The twigs use the same program, so nothing is compiled when they appear.
    uniforms: { tint: { value: new THREE.Vector3(...tint) }, inner: { value: inner } },
    pars: 'uniform vec3 tint;\nuniform float inner;',
    surface: /* glsl */ `
      vec3 upN = inverseTransformDirection( normal, viewMatrix );
      float out01 = clamp( length( vWPos.xz - vec2( ${x.toFixed(2)}, ${z.toFixed(2)} ) ) / ( ${TREE.radius.toFixed(1)} * pow( clamp( 1.0 - ( vWPos.y - ( ${foot.toFixed(2)} ) ) / ${height.toFixed(1)}, 0.02, 1.0 ), 0.86 ) ), 0.0, 1.0 );
      // Three layers of noise and not fbm, because the boughs fill the picture from close by and overlap.
      vec2 at = vWPos.xz * 2.2 + vWPos.y;
      float flakes = smoothstep( 0.6, 0.8, vnoise( at ) * 0.5 + vnoise( at * 2.03 + 7.1 ) * 0.32 + 0.09 + 0.22 * out01 );
      // Snow lies in small lumps between the needles.
      flakes *= 1.7 * smoothstep( 0.36, 0.68, vnoise( vWPos.xz * 11.0 + vWPos.y * 9.0 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb * tint, vec3( 0.42, 0.47, 0.54 ), min( 1.0, flakes * 0.5 ) * smoothstep( 0.2, 0.8, upN.y ) );
      occlusion = mix( inner, 0.85, out01 * out01 * out01 );
    `,
  })
  const meshes = boughMeshes(boughGeometry(), needles(boughTexture(), 0.06, [0.75, 0.95, 0.8]), boughs, { x, z })
  const twigs = new Twigs(boughs, { x, z, foot }, (map) => needles(map, 0.25, [1, 1.1, 0.95]), ctx.plain)
  scene.add(...meshes, ...twigs.meshes)
  return twigs
}

/** The trunk, the lights and the ornaments. It needs no DOM. */
export function trimTree(ctx, ground) {
  const [x, z] = place(TREE.u, TREE.v)
  lifted(ctx, ground(x, z), () => trim(ctx, x, z))
  ctx.colliders.push({ x, z, r: TREE.radius + 0.4 })
}

function trim(ctx, x, z) {
  const random = rng(12)
  const { height } = TREE
  const at = (y) => new THREE.Matrix4().makeTranslation(x, y, z)
  ctx.wood.add(new THREE.CylinderGeometry(0.04, 0.26, height - 0.4, 10), at(height / 2 - 0.4), rgb('#4a3626'))
  ctx.paint.add(new THREE.ConeGeometry(TREE.radius * 0.5, height * 0.86, 14), at(height * 0.47 + 0.9), rgb('#060d09'))

  decorate(ctx, x, z, random)
  star(ctx, x, height + 0.55, z)
  for (const t of [0.12, 0.38, 0.62]) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + t * 5
      const r = radiusAt(t) + 0.9
      ctx.field.add(x + Math.sin(a) * r, t * height + 0.7, z + Math.cos(a) * r, '#ffd09a', 2.1, 13)
    }
  }
}

function decorate(ctx, x, z, random) {
  const { height } = TREE
  const surface = (t, a, extra = 0) => {
    const r = radiusAt(t) + extra
    return [x + Math.sin(a) * r, t * (height - 1.2) + 0.9 - r * 0.3, z + Math.cos(a) * r]
  }
  // Garland in loops around the tree. The boughs that a person can reach have letters and no garland.
  const turns = 15
  const count = 1000
  for (let k = 0; k < count; k++) {
    const t = 0.18 + 0.8 * (1 - (1 - k / count) ** 0.62)
    const a = t * turns * Math.PI * 2
    const sag = 0.16 * Math.sin(a * 6)
    const p = surface(t, a, 0.14)
    ctx.bulbs.add(p[0], p[1] + sag, p[2], random() < 0.75 ? [5.6, 3.7, 1.8] : [4.4, 4.6, 5.2], 0.05, random() < 0.25 ? 0.55 : 0.08)
  }
  const ball = new THREE.SphereGeometry(1, ...(ctx.plain ? [7, 5] : [14, 10]))
  const colours = ['#a31621', '#c9922e', '#b9c0c9', '#7d1420'].map(rgb)
  for (let k = 0; k < 210; k++) {
    const p = surface(0.02 + 0.92 * random() ** 1.5, random() * Math.PI * 2, 0.08)
    const r = random.range(0.07, 0.13)
    ctx.metal.add(ball, new THREE.Matrix4().makeScale(r, r, r).setPosition(p[0], p[1] - 0.12, p[2]), random.pick(colours))
  }
  letters(ctx, surface, random)
  lamps(ctx, surface, random)
}

const PAPER = ['#eef0ef', '#eef0ef', '#e6edf2', '#f3efe4', '#d9e6ee', '#f1dfd0'].map(rgb)
const CRAYON = ['#b3242a', '#2f7a4a', '#2f62a8', '#d79a26', '#c56a94', '#5fa9c9'].map(rgb)
const RIBBON = ['#e9e4da', '#b3242a', '#c9922e'].map(rgb)

/** Children's letters to Santa and drawings hang from the low boughs, many of them in plastic sleeves. */
function letters(ctx, surface, random) {
  const m = new THREE.Matrix4()
  const sheet = (points, colour) => {
    // Both sides are visible, because the paper turns in the wind.
    for (const side of [1, -1]) {
      const n = new THREE.Vector3(0, 0, side).transformDirection(m).toArray()
      ctx.fabric.poly(points.map(([a, b, d = 0]) => new THREE.Vector3(a, b, (0.002 + d) * side).applyMatrix4(m).toArray()), n, colour)
    }
  }
  const box = (a, b, w, h, d) => [[a - w, b - h, d], [a + w, b - h, d], [a + w, b + h, d], [a - w, b + h, d]]
  for (let k = 0; k < 340; k++) {
    const a = random() * Math.PI * 2
    const p = surface(random.range(0, 0.13), a, random.range(-0.1, 0.35))
    // The boughs hang down, so letters are at each height from the knee to above the head.
    p[1] = random.range(0.35, 0.6 + p[1])
    m.makeRotationFromEuler(new THREE.Euler(random.range(-0.25, 0.25), a + random.range(-0.6, 0.6), random.range(-0.6, 0.6), 'YXZ')).setPosition(...p)
    const isDisc = random() < 0.12
    const [w, h] = random() < 0.3 ? [0.15, 0.105] : [0.095, 0.14]
    const colour = random.pick(PAPER)
    sheet([[-0.004, h], [0.004, h], [0.004, h + 0.16], [-0.004, h + 0.16]], random.pick(RIBBON))
    if (isDisc) sheet(Array.from({ length: 10 }, (_, i) => [Math.cos(i * 0.628) * 0.07, h - 0.07 + Math.sin(i * 0.628) * 0.07]), random.pick([...CRAYON, ...PAPER]))
    else {
      sheet(box(0, 0, w, h), colour)
      // A few patches of colour are the drawing, and thin grey lines are the writing.
      if (random() < 0.45) for (let i = 0; i < 4; i++) sheet(box(random.range(-w, w) * 0.6, random.range(-h, h) * 0.6, random.range(0.015, 0.045), random.range(0.015, 0.05), 0.002), random.pick(CRAYON))
      else for (let y = h * 0.6; y > -h * 0.6; y -= 0.035) sheet(box(random.range(-0.02, 0), y, w * random.range(0.5, 0.75), 0.003, 0.002), rgb('#7d8794'))
    }
  }
}

/** Large lamps of bent wire in the form of two pyramids, wound with amber lights. */
function lamps(ctx, surface, random) {
  const AMBER = [7, 3.1, 0.6]
  for (let k = 0; k < 22; k++) {
    const t = 0.13 + 0.62 * (k / 22)
    const [x, y, z] = surface(t, k * 2.4 + random.range(-0.2, 0.2), 0.05)
    const [r, h] = [0.2, 0.42]
    const turn = random() * 1.5
    const corner = (i) => [x + Math.sin(turn + (i * Math.PI) / 2) * r, y - 0.2, z + Math.cos(turn + (i * Math.PI) / 2) * r]
    for (let i = 0; i < 4; i++) {
      for (const tip of [[x, y - 0.2 + h, z], [x, y - 0.2 - h, z]]) ctx.bulbs.line([corner(i), tip], 0.05, AMBER, 0.02, 0.1)
      ctx.bulbs.line([corner(i), corner(i + 1)], 0.06, AMBER, 0.02, 0.1)
    }
  }
}

/** Wire star: a double pyramid made of glowing rods. */
function star(ctx, x, y, z) {
  const rod = (a, b) => {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const g = new THREE.CylinderGeometry(0.03, 0.03, p.distanceTo(q), 5)
    const m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()), new THREE.Vector3(1, 1, 1))
    ctx.glow.add(g, m, [6.5, 5.6, 4.2])
  }
  const outer = (k) => [x + Math.sin((k / 5) * Math.PI * 2) * 0.72, y + Math.cos((k / 5) * Math.PI * 2) * 0.72, z]
  const inner = (k) => [x + Math.sin(((k + 0.5) / 5) * Math.PI * 2) * 0.3, y + Math.cos(((k + 0.5) / 5) * Math.PI * 2) * 0.3, z]
  for (let k = 0; k < 5; k++) {
    rod(outer(k), inner(k))
    rod(inner(k), outer(k + 1))
    for (const d of [-0.24, 0.24]) {
      rod(outer(k), [x, y, z + d])
      rod(inner(k), [x, y, z + d])
    }
  }
  ctx.field.add(x, y, z, '#ffe2b0', 9, 9)
}
