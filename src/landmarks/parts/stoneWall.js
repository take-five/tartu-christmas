import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'

const STONE = rgb('#a5a195')
const CAP = rgb('#c3bfb3')

/**
 * Garden wall of limestone with a pale slab on top, along places of { x, z, top, foot }. `half` is half of its thickness.
 * Two places with the same x and z and another `top` make a step in the slab.
 */
export function stoneWall(ctx, places, { half = 0.25, slab = 0.1, over = 0.06, cap = CAP, blocks = true } = {}) {
  const direction = (i) => {
    // The corner of two parts has a mitre, so the sides meet.
    const parts = [[i - 1, i], [i, i + 1]].map(([a, b]) => part(a, b)).filter(Boolean)
    const n = parts.reduce(([x, z], p) => [x + p[0], z + p[1]], [0, 0])
    const length = Math.hypot(...n)
    const unit = n.map((v) => v / length)
    const mitre = Math.max(0.5, unit[0] * parts[0][0] + unit[1] * parts[0][1])
    return unit.map((v) => v / mitre)
  }
  const near = (i, step) => {
    let k = i
    while (places[k] && places[k].x === places[i].x && places[k].z === places[i].z) k += step
    return places[k]
  }
  function part(a, b) {
    const [p, q] = a < b && places[a] && places[b] ? [places[a], places[b]] : []
    if (!p) return undefined
    const [from, to] = p.x === q.x && p.z === q.z ? [near(a, -1) ?? p, near(b, 1) ?? q] : [p, q]
    const length = Math.hypot(to.x - from.x, to.z - from.z)
    return [-(to.z - from.z) / length, (to.x - from.x) / length]
  }
  const sides = places.map((p, i) => ({ ...p, n: direction(i) }))
  const at = ({ x, z, n }, d, y) => [x + n[0] * d, y, z + n[1] * d]
  const quad = (points, normal, colour) => ctx.plaster.poly(points, normal, colour)
  const stone = surfaceValue(SURFACE.limestone, 0.35)
  const wide = half + over
  for (let i = 1; i < sides.length; i++) {
    const [a, b] = [sides[i - 1], sides[i]]
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    if (!length) continue
    const n = [-(b.z - a.z) / length, (b.x - a.x) / length]
    for (const k of [-1, 1]) {
      const out = [n[0] * k, 0, n[1] * k]
      ctx.plaster.surface = stone
      quad([at(a, half * k, a.foot), at(b, half * k, b.foot), at(b, half * k, b.top - slab), at(a, half * k, a.top - slab)], out, STONE)
      ctx.plaster.surface = 0
      quad([at(a, wide * k, a.top - slab), at(b, wide * k, b.top - slab), at(b, wide * k, b.top), at(a, wide * k, a.top)], out, cap)
      quad([at(a, wide * k, a.top - slab), at(b, wide * k, b.top - slab), at(b, half * k, b.top - slab), at(a, half * k, a.top - slab)], [0, -1, 0], cap)
    }
    ctx.snow.poly([at(a, -wide, a.top), at(b, -wide, b.top), at(b, wide, b.top), at(a, wide, a.top)], [0, 1, 0], cap)
    if (blocks) ctx.colliders.push({ from: [a.x, a.z], to: [b.x, b.z], r: half })
  }
  const end = (p, q, low) => {
    const length = Math.hypot(p.x - q.x, p.z - q.z)
    const out = [(p.x - q.x) / length, 0, (p.z - q.z) / length]
    ctx.plaster.surface = stone
    quad([at(p, -half, low), at(p, half, low), at(p, half, p.top), at(p, -half, p.top)], out, STONE)
    ctx.plaster.surface = 0
  }
  end(sides[0], near(0, 1), sides[0].foot)
  end(sides.at(-1), near(sides.length - 1, -1), sides.at(-1).foot)
  for (let i = 1; i < sides.length; i++) {
    const [a, b] = [sides[i - 1], sides[i]]
    if (a.x !== b.x || a.z !== b.z) continue
    const high = a.top > b.top ? a : b
    const beside = a.top > b.top ? near(i, 1) : near(i - 1, -1)
    const back = a.top > b.top ? near(i - 1, -1) : near(i, 1)
    const length = Math.hypot(beside.x - back.x, beside.z - back.z)
    quad([at(high, -wide, Math.min(a.top, b.top) - slab), at(high, wide, Math.min(a.top, b.top) - slab), at(high, wide, high.top), at(high, -wide, high.top)], [(beside.x - back.x) / length, 0, (beside.z - back.z) / length], cap)
  }
}
