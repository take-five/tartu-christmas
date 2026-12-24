import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { inset, outline, plain } from './masonry.js'
import { BACK, DOOR, INSIDE, LEAVES, ROOM, STAIR, STEPS } from './stJohnsDoorway.js'

// The open west door of Jaani kirik and the small dark room behind it. Heights are metres above the ground at the tower, and distances count
// from the front of the gable, outwards.

const [FLOOR, OAK, IRON, DARK] = [rgb('#6d645c'), rgb('#4b2e20'), rgb('#26272b'), rgb('#3b332d')]

const doorway = { y: DOOR.sill, w: DOOR.width, h: DOOR.spring - DOOR.sill, kind: 'pointed' }

/** Half of the width of the doorway at a height. */
function halfAt(y) {
  const { width: w, sill, spring } = DOOR
  if (y < sill) return 0
  if (y <= spring) return w / 2
  return Math.max(0, Math.sqrt(Math.max(0, w * w - (y - spring) ** 2)) - w / 2)
}

/** The gable with its doorway, in bands from the ground to the top. */
function gable({ ctx }, front, s, { half, foot, tip, low }, colour) {
  const arch = outline({ ...doorway, s: 0 }).map(([, y]) => y)
  const heights = [...new Set([low, ...arch, foot, tip])].toSorted((a, b) => a - b)
  const outer = (y) => (y <= foot ? half : (half * (tip - y)) / (tip - foot))
  const out = [front.n[0], 0, front.n[1]]
  for (let i = 1; i < heights.length; i++) {
    const [y0, y1] = [heights[i - 1], heights[i]]
    // Below the sill the wall has no hole.
    const [in0, in1] = y1 <= DOOR.sill ? [0, 0] : [halfAt(y0), halfAt(y1)]
    for (const side of [-1, 1]) {
      const points = [[in0, y0], [outer(y0), y0], [outer(y1), y1], [in1, y1]].filter(([x, y], k, all) => k === 0 || Math.hypot(x - all[k - 1][0], y - all[k - 1][1]) > 1e-6)
      if (points.length > 2) ctx.plaster.poly(points.map(([x, y]) => front.at(s + side * x, y)), out, colour)
    }
  }
}

/** The flat brick between the doorway and a larger arch around it. */
function ringAround({ ctx }, front, inner, outer, lift, colour) {
  const out = [front.n[0], 0, front.n[1]]
  for (let i = 1; i < inner.length; i++) {
    const j = (i + 1) % inner.length
    ctx.plaster.poly([inner[i], inner[j], outer[j], outer[i]].map(([s, y]) => front.at(s, y, lift)), out, colour)
  }
}

/** The dim lamp in the room. Seen from far away it is behind the wall, but its light is the same. */
export function addDoorLamp({ ctx }, front, s) {
  ctx.glow.add(new THREE.SphereGeometry(0.1, 8, 6), new THREE.Matrix4().makeTranslation(...front.at(s, 3.9, -3.2)), [2.6, 1.7, 0.8])
  ctx.field.add(...front.at(s, 3, -3.1), '#ffbe78', 5, 5)
}

export function openPortal(c, front, s, shape, { BRICK, DEEP, TERRACOTTA, LIME, STONE }) {
  const { ctx } = c
  gable(c, front, s, shape, BRICK)
  const inner = outline({ ...doorway, s })
  // The steps of the arch, from the outer one to the inner one.
  const arches = [0, 1, 2, 3].map((k) => ({ s, y: DOOR.sill, w: 4 - k * 0.5, h: DOOR.spring - DOOR.sill - 0.2, kind: 'pointed' }))
  arches.forEach((o, k) => {
    ringAround(c, front, inner, outline(o), 0.03 + k * 0.03, k % 2 ? BRICK : DEEP)
    frame(c, front, o, k % 2 ? DEEP : TERRACOTTA, 0.36 - k * 0.07)
  })
  // The thick wall of the doorway.
  const across = (a, b) => [front.at(...a, 0.12), front.at(...b, 0.12), front.at(...b, INSIDE), front.at(...a, INSIDE)]
  for (let i = 1; i < inner.length; i++) {
    const [a, b] = [inner[i], inner[(i + 1) % inner.length]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [ns, ny] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length]
    ctx.plaster.poly(across(a, b), [front.r[0] * ns, ny, front.r[1] * ns], i % 2 ? DEEP : BRICK)
  }
  steps(c, front, s, shape, STONE)
  leaves(c, front, s)
  room(c, front, s, LIME)
}

/** The rim of an arch without a filling. */
function frame({ ctx }, front, o, rim, depth) {
  const [inner, outer] = [outline(o), outline(o, 0.16)]
  const out = [front.n[0], 0, front.n[1]]
  for (let i = 1; i < inner.length; i++) {
    const j = (i + 1) % inner.length
    const [a, b, c, d] = [inner[i], inner[j], outer[j], outer[i]]
    ctx.plaster.poly([a, b, c, d].map(([s, y]) => front.at(s, y, depth)), out, rim)
    for (const [p, q, sign, colour] of [[a, b, 1, rim.map((v) => v * 0.6)], [d, c, -1, rim]]) {
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      const [ns, ny] = [(-(q[1] - p[1]) / length) * sign, ((q[0] - p[0]) / length) * sign]
      ctx.plaster.poly([front.at(...p, depth), front.at(...q, depth), front.at(...q, 0), front.at(...p, 0)], [front.r[0] * ns, ny, front.r[1] * ns], colour)
    }
  }
}

function steps({ ctx }, front, s, { low }, colour) {
  STEPS.forEach(([y, out], k) => ctx.plaster.box(front, s - STAIR + k * 0.16, s + STAIR - k * 0.16, k ? STEPS[k - 1][0] : low, y, 0, out, colour))
}

/** Two leaves of oak with iron bands, which stand open into the room. */
function leaves({ ctx }, front, s) {
  const { width: w, sill, spring } = DOOR
  const deep = INSIDE - LEAVES
  const heightAt = (u) => spring + Math.sqrt(Math.max(0, w * w - (w - u) ** 2))
  for (const side of [-1, 1]) for (const [x, sign] of [[w / 2 - 0.02, 1], [w / 2 - 0.08, -1]]) {
    const points = [[0, sill + 0.02], [deep, sill + 0.02]]
    for (let k = 6; k >= 0; k--) points.push([(deep * k) / 6, heightAt(((k / 6) * w) / 2)])
    ctx.wood.poly(points.map(([u, y]) => front.at(s + side * x, y, INSIDE - u)), [front.r[0] * side * sign, 0, front.r[1] * side * sign], OAK)
    if (sign > 0) continue
    for (const y of [sill + 0.5, sill + 1.9]) ctx.metal.box(front, s + side * (x - 0.02), s + side * x, y, y + 0.07, LEAVES + 0.08, INSIDE - 0.05, IRON, { back: true })
  }
  // The narrow ends of the leaves.
  for (const side of [-1, 1]) ctx.wood.poly([[w / 2 - 0.08, sill + 0.02], [w / 2 - 0.02, sill + 0.02], [w / 2 - 0.02, heightAt(w / 2)], [w / 2 - 0.08, heightAt(w / 2)]].map(([x, y]) => front.at(s + side * x, y, LEAVES)), [-front.n[0], 0, -front.n[1]], OAK)
}

/** Only what the open door shows: the floor, the ceiling, and the back wall with an inner door. */
function room({ ctx }, front, s, lime) {
  const { half, top } = ROOM
  const corners = (y, d0) => [front.at(s - half, y, d0), front.at(s + half, y, d0), front.at(s + half, y, BACK), front.at(s - half, y, BACK)]
  ctx.plaster.poly([front.at(s - 1, DOOR.sill, 0), front.at(s + 1, DOOR.sill, 0), front.at(s + 1, DOOR.sill, INSIDE), front.at(s - 1, DOOR.sill, INSIDE)], [0, 1, 0], FLOOR)
  ctx.plaster.poly(corners(DOOR.sill, INSIDE), [0, 1, 0], FLOOR)
  ctx.plaster.poly(corners(top, INSIDE), [0, -1, 0], DARK)
  const back = { ...front, at: (a, y, d = 0) => front.at(a, y, d + BACK) }
  plain(ctx.plaster, back, s - half, s + half, DOOR.sill, top, lime.map((v) => v * 0.6))
  inset(ctx, back, { s, y: DOOR.sill, w: 1.7, h: 2.3, kind: 'flat' }, { fill: OAK, builder: ctx.wood, rim: DARK, width: 0.14, depth: 0.08 })
}
