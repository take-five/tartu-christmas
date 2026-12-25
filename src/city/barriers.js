import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { boxOf } from '../geo/Lookup.js'
import { edge } from '../geo/polygon.js'
import { boardPanel } from './fences/boards.js'
import { hedgePanel } from './fences/hedge/panel.js'
import { guardPanel, meshPanel, rodPanel } from './fences/open.js'
import { addGardenWall } from './gardenWall.js'
import { roadWidth } from './roads.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#22272a')
const STONE = '#8c867b'
const BRICK = '#7f4a3b'
const HEDGE = '#8d7660'
const WOOD = '#6b6156'
const WIRE = '#858b8f'

const SHAPES = {
  fence: { height: 1.3 },
  guard_rail: { height: 0.75 },
  wall: { height: 1.4, thick: 0.35 },
  retaining_wall: { height: 0.5, thick: 0.4 },
  city_wall: { height: 2.6, thick: 1.4 },
  hedge: { height: 1.1, thick: 0.8 },
}

/** Splits a barrier where a road or path goes through it, because gates are not on the map. */
export function openParts(line, roads) {
  const parts = []
  for (let i = 1; i < line.length; i++) {
    const e = edge([line[i - 1], line[i]], 0)
    if (!(e.length > 0.05)) continue
    const gaps = []
    for (const road of roads) {
      const half = roadWidth(road) / 2 + 0.6
      for (let k = 1; k < road.line.length; k++) {
        const [p, q] = [road.line[k - 1], road.line[k]]
        const side = ([x, z]) => (x - e.a[0]) * e.normal[0] + (z - e.a[1]) * e.normal[1]
        const [dp, dq] = [side(p), side(q)]
        if (dp * dq > 0 || dp === dq) continue
        const t = dp / (dp - dq)
        const s = (p[0] + (q[0] - p[0]) * t - e.a[0]) * e.dir[0] + (p[1] + (q[1] - p[1]) * t - e.a[1]) * e.dir[1]
        if (s > -half && s < e.length + half) gaps.push([s - half, s + half])
      }
    }
    gaps.sort((a, b) => a[0] - b[0])
    let from = 0
    for (const [s0, s1] of [...gaps, [e.length, e.length]]) {
      if (s0 - from > 0.3) parts.push({ e, s0: from, s1: Math.min(s0, e.length) })
      from = Math.max(from, s1)
    }
  }
  return parts
}

/** Half the thickness of a closed fence of sheets, in metres. */
const SHEET = 0.05
/** The top of the posts of a fence is this much above its rail and bars. */
export const POST_TOP = 0.06
export const heightOf = ({ kind, height }) => height ?? (SHAPES[kind] ?? SHAPES.fence).height

/**
 * The pieces of a barrier between its gates. Each one is level, and they follow a slope in steps: { frame, a, b, drop }.
 * A `cut` barrier comes from the files of the town, where tools/town/barriers.mjs left the gaps already.
 */
export function* panelsOf({ line, cut, gate }, city) {
  const { ground } = city.terrain
  for (const { e, s0, s1 } of openParts(line, cut ? [] : city.roadLookup.near(boxOf(line, 2)))) {
    const point = (s) => [e.a[0] + e.dir[0] * s, e.a[1] + e.dir[1] * s]
    // A gate is one panel, and it stays level.
    const count = gate ? 1 : Math.max(1, Math.round((s1 - s0) / 2.4))
    const panels = Array.from({ length: count }, (_, k) => {
      const [a, b] = [s0 + ((s1 - s0) * k) / count, s0 + ((s1 - s0) * (k + 1)) / count]
      return { a, b, frame: wallFrame(point(0), e.dir, e.normal, ground(...point((a + b) / 2))), drop: Math.max(0.15, Math.abs(ground(...point(a)) - ground(...point(b)))) }
    })
    yield { from: point(s0), to: point(s1), panels }
  }
}

/** These fences are one closed surface, so they are also in far tiles. */
const CLOSED = new Set(['panel', 'boards', 'planks'])
const OPEN = { mesh: meshPanel, rods: rodPanel }

export function addBarrier(ctx, barrier, city, near) {
  if (barrier.kind === 'gardenWall') return addGardenWall(ctx, barrier, city, near)
  const { kind, material, colour: own, gate } = barrier
  const { thick } = SHAPES[kind] ?? SHAPES.fence
  const tall = heightOf(barrier)
  const inFarTiles = thick || CLOSED.has(material) || kind === 'guard_rail'
  for (const { from, to, panels } of panelsOf(barrier, city)) {
    ctx.colliders.push({ from, to, r: (thick ?? 0.1) / 2 })
    if (!near && !inFarTiles) continue
    for (const panel of panels) {
      const { a, b, frame, drop } = panel
      if (kind === 'hedge' && near) hedgePanel(ctx, panel, { tall, colour: own ?? HEDGE, half: thick / 2, ground: city.terrain.ground })
      else if (thick) {
        const half = thick / 2
        const [builder, colour] = kind === 'hedge' ? [ctx.fabric, own ?? HEDGE] : [ctx.plaster, own ?? (/brick/.test(material ?? '') || kind === 'city_wall' ? BRICK : STONE)]
        builder.box(frame, a, b, -drop, tall, -half, half, rgb(colour), { back: true })
        ctx.snow.box(frame, a, b, tall, tall + 0.1, -half - 0.03, half + 0.03, SNOW, { back: true, bottom: false })
      } else if (kind === 'guard_rail') guardPanel(ctx, panel, { tall, colour: own ?? WIRE }, near)
      else if (material === 'panel') ctx.plaster.box(frame, a, b, -drop, tall, -SHEET, SHEET, rgb(own ?? STONE), { back: true })
      else if (CLOSED.has(material)) boardPanel(ctx, panel, { tall, material, colour: own ?? WOOD, gate }, near)
      else if (OPEN[material]) OPEN[material](ctx, panel, { tall, colour: own ?? WIRE })
      else fencePanel(ctx, frame, a, b, tall, drop, /wood/.test(material ?? ''), own)
    }
  }
}

function fencePanel(ctx, frame, a, b, tall, drop, wooden, own = '#5d4a38') {
  const [builder, colour] = wooden ? [ctx.wood, rgb(own)] : [ctx.metal, IRON]
  const bar = (s0, s1, y0, y1, k = 0.02) => builder.box(frame, s0, s1, y0, y1, -k, k, colour, { back: true })
  bar(a - 0.035, a + 0.035, -drop, tall + POST_TOP, 0.035)
  bar(a, b, tall - 0.08, tall - 0.03)
  bar(a, b, 0.14, 0.19)
  const step = wooden ? 0.16 : 0.2
  for (let s = a + step; s < b - 0.03; s += step) bar(s - (wooden ? 0.05 : 0.009), s + (wooden ? 0.05 : 0.009), 0.05, tall, 0.009)
}
