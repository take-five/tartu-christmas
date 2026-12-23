import * as THREE from 'three'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { STREET } from '../parts/streetFont.js'
import { lettering } from '../parts/lettering.js'

export const COACH = { length: 12, width: 2.55, height: 3.7 }

const GLASS = rgb('#10161b')
const TYRE = rgb('#121212')
const HUB = rgb('#7d8082')
const RED = rgb('#c8202c')
const BLUE = rgb('#24457c')
const GOLD = rgb('#d9bd7a')
const SEAM = rgb('#4b5054')
const TAIL = [0.9, 0.03, 0.02]
const CABIN = [0.34, 0.24, 0.13]
const HALF = COACH.width / 2

/** Side view as [metres from the front, height]. The windscreen leans back and the corners of the roof are cut. */
const BODY = [[0.12, 0.35], [0, 0.9], [0.12, 1.5], [0.62, 3.3], [1, 3.62], [11.6, 3.7], [11.9, 3.45], [12, 0.9], [11.9, 0.35]]

/** Coach that stands with its front at `front` and looks along the unit vector `ahead`. `lit` has light inside. */
export function coach(ctx, { front, ahead: [ax, az], ground, colour, name, lit, far }) {
  const y = ground + 0.02
  const [left, right] = [[az, -ax], [-az, ax]].map((n) => wallFrame([front[0] + n[0] * HALF, front[1] + n[1] * HALF], [-ax, -az], n))
  const n = (wall) => [wall.n[0], 0, wall.n[1]]
  const across = (s, h, side) => (side > 0 ? right : left).at(s, y + h)

  for (const wall of [left, right]) {
    ctx.paint.concave(BODY.map(([s, h]) => wall.at(s, y + h)), n(wall), colour)
    const band = (s0, s1, h0, h1, builder, tone, d = 0.02) => builder.poly([[s0, h0], [s1, h0], [s1, h1], [s0, h1]].map(([s, h]) => wall.at(s, y + h, d)), n(wall), tone)
    band(0.95, 11.5, 2.05, 3.3, ctx.metal, GLASS)
    band(0.4, 1.2, 1.5, 2.6, ctx.metal, GLASS, 0.015)
    if (lit) for (let k = 0; k < 7; k++) band(1.3 + k * 1.45, 2.7 + k * 1.45, 2.3, 3.2, ctx.glow, CABIN, 0.03)
    band(0.2, 11.9, 1.02, 1.3, ctx.paint, name ? RED : BLUE)
    for (const s of [2.4, 8.4, 9.7]) {
      const [x, h, z] = wall.at(s, y + 0.5, -0.12)
      const turn = new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(x, h, z)
      ctx.metal.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, far ? 7 : 14), turn, TYRE)
      if (!far) ctx.metal.add(new THREE.CylinderGeometry(0.27, 0.27, 0.34, 10), turn, HUB)
    }
    if (name) lettering(ctx.paint, wall, name, { s: 5.6, y: y + 1.36, height: 0.6, weight: 0.22, d: 0.02, depth: 0.02, colour: GOLD, font: STREET, sides: false })
    if (!far) {
      const line = (s0, s1, h0, h1, d = 0.021) => band(s0, s1, h0, h1, ctx.metal, SEAM, d)
      for (let s = 2.4; s < 11; s += 1.55) line(s, s + 0.05, 2.05, 3.3, 0.035)
      for (let s = 3.6; s < 8; s += 1.4) line(s, s + 0.02, 0.45, 1.3)
      line(3.6, 7.8, 1.3, 1.32)
      if (wall === right) {
        band(0.45, 1.35, 0.5, 2.9, ctx.metal, GLASS, 0.025)
        line(0.88, 0.92, 0.5, 2.9, 0.03)
      }
    }
    // Mirrors hang in front of the windscreen.
    if (!far) ctx.metal.box(wall, -0.32, -0.12, y + 1.9, y + 2.6, -0.1, 0.12, TYRE, { back: true })
  }
  BODY.forEach(([s0, h0], i) => {
    const [s1, h1] = BODY[(i + 1) % BODY.length]
    const out = [-(h1 - h0), s1 - s0]
    const size = Math.hypot(...out)
    const normal = [(-ax * out[0]) / size, out[1] / size, (-az * out[0]) / size]
    const windscreen = i === 2
    const roof = h0 > 3.4 && h1 > 3.4
    ctx[windscreen ? 'metal' : roof ? 'snow' : 'paint'].poly([across(s0, h0, -1), across(s1, h1, -1), across(s1, h1, 1), across(s0, h0, 1)], normal, windscreen ? GLASS : roof ? [0.8, 0.85, 0.92] : colour)
  })
  const back = wallFrame([front[0] - ax * 12.02, front[1] - az * 12.02], [-az, ax], [-ax, -az])
  ctx.metal.box(back, -0.95, 0.95, y + 2.2, y + 3.2, -0.05, 0.02, GLASS)
  for (const side of [-1, 1]) ctx.glow.box(back, side * 1.08 - 0.09, side * 1.08 + 0.09, y + 1, y + 1.6, 0, 0.03, lit ? TAIL : TAIL.map((v) => v * 0.15))
  const nose = wallFrame(front, [-az, ax], [ax, az])
  for (const side of [-1, 1]) ctx.glow.box(nose, side * 0.95 - 0.2, side * 0.95 + 0.2, y + 0.75, y + 0.95, -0.02, 0.02, lit ? [1.6, 1.5, 1.2] : [0.1, 0.1, 0.1])
  const corner = (s, side) => {
    const [x, , z] = across(s, 0, side)
    return [x, z]
  }
  ctx.colliders.push({ ring: [corner(0, -1), corner(COACH.length, -1), corner(COACH.length, 1), corner(0, 1)] })
}
