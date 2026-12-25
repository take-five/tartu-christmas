import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { lerp } from '../parts/span.js'
import { CONCRETE, F, GLASS, LAMP, STEEL, block, facing, rail, spot, wallAlong } from './frame.js'
import { LEVEL } from './stage.js'

const PATH = rgb('#aeb4bf')
const DARK = rgb('#39424a')
const DEEP = 1.15

/** Pairs of places [outer, inner] along the raised walkway, from the stage to the slope. The outlines are from the map and an aerial photo. */
const NORTH = [[[26.7, -1.2], [31.9, 6.2]], [[33.4, 1.7], [36.2, 8.3]], [[38.8, 4.5], [40.6, 10.9]], [[44.5, 8], [44.2, 13.2]], [[48.4, 11], [47.3, 15.5]], [[51.9, 13.8], [49.2, 17.3]], [[55.1, 16.9], [51.1, 19.1]], [[57.4, 20.2], [53.6, 22.4]], [[60.1, 25.5], [56, 26.4]], [[61.7, 30.6], [57.4, 31.5]], [[62.2, 35.5], [57.8, 36.5]], [[61.9, 41.5], [57.2, 41.3]], [[60.2, 46.8], [55.9, 45.4]], [[58, 50.7], [54.3, 48.5]], [[55.7, 53.7], [52, 51.3]], [[52.9, 56.5], [49.6, 53.6]]]
const SOUTH = [[[-26.7, -1.2], [-31.9, 6.2]], [[-34.2, 2.5], [-37.8, 9.7]], [[-42.6, 7.8], [-41.7, 12.3]], [[-48.6, 12.2], [-46.1, 15.7]], [[-54.2, 17.1], [-50.6, 19.7]], [[-56.7, 20.3], [-52.6, 22.2]], [[-58.4, 23.3], [-54.4, 25.8]], [[-60, 27.1], [-55.6, 28.4]], [[-60.7, 30.8], [-56.2, 30.8]]]
/** Rooms fill the space below the walkway from this pair on. */
const ROOMS = 8

const RINGS = [{ pairs: NORTH, rooms: ROOMS }, { pairs: SOUTH, rooms: Infinity }]

/** At its end the walkway meets the slope. */
const heightOn = (ground) => ([u, t]) => Math.max(LEVEL, ground(...spot([u, t])) + 0.05)

export const ringDecks = (ground) => RINGS.map(({ pairs }) => ({
  ring: [...pairs.map(([a]) => a), ...pairs.map(([, b]) => b).reverse()].map(spot),
  height: (x, z) => Math.max(LEVEL, ground(x, z) + 0.05),
}))

export function walkway(ctx, { ground, far }) {
  const height = heightOn(ground)
  for (const { pairs, rooms } of RINGS) {
    const lines = [0, 1].map((k) => pairs.map((pair) => pair[k]))
    for (let i = 1; i < pairs.length; i++) {
      const [a, b] = [pairs[i - 1], pairs[i]]
      const corners = [a[0], b[0], b[1], a[1]]
      ctx.snow.poly(corners.map((p) => F.at(p[0], height(p), p[1])), [0, 1, 0], PATH)
      ctx.plaster.poly(corners.map((p) => F.at(p[0], LEVEL - 0.35, p[1])), [0, -1, 0], CONCRETE)
      if (i > 1 && i < pairs.length - 1 && i < rooms) for (const p of b) column(ctx, p, ground, far)
    }
    const free = ([u, t]) => ground(...spot([u, t])) < LEVEL - 0.3
    lines.forEach((line, k) => {
      const end = line.findLastIndex(free) + 1
      const edge = line.slice(0, end + 1)
      wallAlong(ctx.plaster, edge, (_, i) => (i >= rooms ? LEVEL - 6 : LEVEL - DEEP), (p) => height(p) + 0.12, CONCRETE, { half: 0.13, top: SNOW })
      rail(ctx, edge, (p) => height(p) + 0.12, { colour: STEEL, top: 0.95, far })
      block(ctx, edge, 0.2, { y0: LEVEL - 1.5 })
      if (rooms < end) block(ctx, line.slice(rooms, end + 1), 0.25, { y1: LEVEL - 1.5 })
      if (k) lamps(ctx, edge, height)
    })
    if (rooms < pairs.length) {
      const [a, b] = pairs[rooms]
      wallAlong(ctx.plaster, [a, b], LEVEL - 6, LEVEL - 0.35, CONCRETE)
      block(ctx, [a, b], 0.25, { y1: LEVEL - 1.5 })
      if (!far) windows(ctx, pairs.slice(rooms).map((p) => p[1]), ground)
    }
  }
}

function column({ plaster, colliders }, [u, t], ground, far) {
  const [x, z] = spot([u, t])
  const foot = ground(x, z)
  if (foot > LEVEL - 2.4) return
  plaster.box(F, u - 0.24, u + 0.24, foot - 0.3, LEVEL - 0.35, t - 0.24, t + 0.24, CONCRETE, { back: !far })
  colliders.push({ x, z, r: 0.36, y0: -99, y1: LEVEL - 1.5 })
}

function windows({ metal }, line, ground) {
  for (let i = 1; i < 4; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const n = facing(a[1] - b[1], b[0] - a[0])
    const towards = n[0] * F.r[0] + n[2] * F.r[1] < 0 ? 1 : -1
    for (const k of [0.3, 0.75]) {
      const at = (s, y) => {
        const [x, h, z] = F.at(lerp(a[0], b[0], k) + ((b[0] - a[0]) / 7) * s, y, lerp(a[1], b[1], k) + ((b[1] - a[1]) / 7) * s)
        return [x + n[0] * towards * 0.17, h, z + n[2] * towards * 0.17]
      }
      if (ground(...spot(a)) < 5.6) metal.poly([at(-0.5, 6.2), at(0.5, 6.2), at(0.5, 7), at(-0.5, 7)], n.map((v) => v * towards), DARK)
    }
  }
}

/** Small lamps on the railing. They are a guess. */
function lamps({ glow, metal, field }, line, height) {
  line.forEach(([u, t], i) => {
    if (i % 2 === 0) return
    const y = height([u, t]) + 1.05
    metal.box(F, u - 0.05, u + 0.05, y, y + 0.3, t - 0.05, t + 0.05, STEEL, { back: true })
    glow.box(F, u - 0.12, u + 0.12, y + 0.3, y + 0.5, t - 0.12, t + 0.12, GLASS, { back: true })
    field.add(...F.at(u, y + 0.6, t), LAMP, 13, 12)
  })
}
