import { boxOf } from '../geo/Lookup.js'
import { TILE } from '../tiles/grid.js'
import { FOUNTAIN, GARLANDS, GLASS_HOUSES, GLASS_ROOM, SEAT_STEPS, TREE, place } from '../square/layout.js'
import { tileBox } from './City.js'
import { clearedWidth, isAisle, isCarPark } from './carParks.js'
import { inOldTown } from './oldTown.js'
import { hasVehicles, isMain, roadWidth } from './roads.js'
import { sweptOf } from './streets/paving.js'
import { ASPHALT, KERB, SLAB, surfaceLayers, surfaceOf } from './surfaces.js'

/** The map covers a little more than its tile, because the filter reads beyond the border. */
export const WEAR_BORDER = 1
export const WEAR_SPAN = TILE + 2 * WEAR_BORDER

// Where people walk on the square: points in (u, v), width, wear.
const SQUARE_WALKS = [
  [[[36, -0.6], [60, -0.6], [66, -6.6], [78, -6.4], [84, -0.4]], 4, 95],
  [[[-32, 0], [-28, -13], [0, -13], [18, -9], [40, -1], [60, 0.5], [67, 5.4], [78, 4.8], [84, -0.5], [120, -1]], 3, 80],
  [[[-28, 13], [0, 13.5], [14, 9], [20, 3], [34, 2]], 3, 70],
  [[[-34, -16], [30, -15.5], [110, -11]], 2.5, 60],
  [[[4, 0], [18, 0]], 4, 60],
]

/** A line beside another line, at a distance to its right side. */
function beside(line, distance) {
  return line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [p[0] + ((b[1] - a[1]) / length) * distance, p[1] - ((b[0] - a[0]) / length) * distance]
  })
}

/** Wheels and feet on asphalt, from 0 to 255. Ploughs and salt keep the streets bare, and small streets keep some snow between the tracks. */
const MAIN = { street: 200, track: 55 }
const SMALL = { street: 158, track: 60 }
const YARD = { street: 92, track: 50 }
/** Ramps are salted, because no car could climb them on snow. */
const RAMP = { street: 235, track: 20 }
/** The forecourt of a petrol station. */
const CLEARED = 190
/** A plough clears the lanes of a car park. Between the parked cars a thin layer stays. */
const CAR_PARK = { lane: 165, track: 40, spaces: 100 }
/** Cobbled streets with cars are cleared too, but the joints keep their snow. */
const COBBLED = 128
/** The shopping streets are swept each day. */
export const swept = (road) => surfaceOf(road) === SLAB && road.kind !== 'footway' && road.kind !== 'service'
const useOf = (road) => (road.ramp ? RAMP : isMain(road) ? MAIN : road.kind === 'service' ? YARD : SMALL)

/** Drawing tools for one canvas that shows a tile from above. */
function brush(c, px, tx, tz, near) {
  const k = px / WEAR_SPAN
  const [x0, z0] = [tx * TILE - WEAR_BORDER, tz * TILE - WEAR_BORDER]
  const path = (points) => points.forEach(([x, z], i) => (i ? c.lineTo((x - x0) * k, (z - z0) * k) : c.moveTo((x - x0) * k, (z - z0) * k)))
  // One blur for all shapes of a kind, because each blur filters the whole map.
  const begin = (blur) => {
    c.filter = near && blur ? `blur(${blur * k}px)` : 'none'
    c.beginPath()
  }
  c.lineCap = c.lineJoin = 'round'
  return {
    /** One line whose ends are round, or straight where `flat` says so. */
    street(line, width, colour, flat = [false, false]) {
      if (!flat.includes(true)) return this.lines([line], width, colour)
      c.lineCap = 'butt'
      this.lines([line], width, colour)
      c.lineCap = 'round'
      const [x, z] = flat[0] ? line.at(-1) : line[0]
      if (flat.includes(false)) this.lines([[[x, z], [x + 0.01, z]]], width, colour)
    },
    lines(list, width, colour, blur = 0) {
      if (!list.length) return
      begin(blur)
      list.forEach(path)
      c.strokeStyle = colour
      c.lineWidth = Math.max(1, width * k)
      c.stroke()
    },
    areas(list, colour, blur = 0) {
      if (!list.length) return
      begin(blur)
      for (const { ring, holes = [] } of list) for (const r of [ring, ...holes]) {
        path(r)
        c.closePath()
      }
      c.fillStyle = colour
      c.fill('evenodd')
    },
  }
}

/** Red and green are the kind of ground from surfaces.js. */
function drawKinds(c, px, city, tx, tz, near) {
  const brushes = brush(c, px, tx, tz, near)
  c.fillStyle = 'rgb(0,0,0)'
  c.fillRect(0, 0, px, px)
  for (const layer of surfaceLayers(city, tileBox(tx, tz, 14))) {
    // A kerb is narrower than a texel of a distant tile.
    if (!near && layer.kind === KERB) continue
    const colour = `rgb(${layer.kind},0)`
    if (layer.ring) brushes.areas([layer], colour)
    else brushes.street(layer.line, layer.width, colour, layer.flat)
  }
}

/** Red: how far feet, wheels and ploughs have worn the snow. Green: contact shadow. */
function drawUse(c, px, city, tx, tz, near) {
  const { lines, areas } = brush(c, px, tx, tz, near)
  const box = tileBox(tx, tz, 14)
  const seen = (points) => {
    const b = boxOf(points)
    return b[0] <= box[1] && b[1] >= box[0] && b[2] <= box[3] && b[3] >= box[2]
  }
  c.fillStyle = 'rgb(0,0,0)'
  c.fillRect(0, 0, px, px)
  const all = city.roadLookup.near(box)
  // The lanes of a car park replace the thin snow of its spaces.
  c.globalCompositeOperation = 'lighten'
  areas(all.filter(isCarPark).map((r) => ({ ring: r.line, holes: r.holes })), `rgb(${CAR_PARK.spaces},0,0)`, 0.4)
  const aisles = all.filter((r) => isAisle(r, city))
  for (const [width, list] of Map.groupBy(aisles, (r) => clearedWidth(r, city))) lines(list.map((r) => r.line), width * 0.92, `rgb(${CAR_PARK.lane + (near ? 0 : CAR_PARK.track / 3)},0,0)`, 0.6)
  c.globalCompositeOperation = 'lighter'
  const group = (list, width, level, blur) => lines(list, width, `rgb(${level},0,0)`, blur)
  const streets = all.filter((r) => !r.steps && !r.bridge && !r.area && roadWidth(r) && !aisles.includes(r))
  if (near) for (const d of [-2.3, -0.7, 0.7, 2.3]) group(aisles.map((r) => beside(r.line, d)), 0.5, CAR_PARK.track, 0.18)
  areas(all.filter((r) => r.area && r.cleared).map((r) => ({ ring: r.line })), `rgb(${CLEARED},0,0)`, 0.6)
  const wheeled = (r) => hasVehicles(r) && surfaceOf(r) === ASPHALT
  for (const [key, list] of Map.groupBy(streets, (r) => `${roadWidth(r)}|${wheeled(r)}|${wheeled(r) && useOf(r).street}|${swept(r)}|${hasVehicles(r) && r.kind !== 'service'}`)) {
    const width = parseFloat(key)
    const own = list.map((r) => r.line)
    if (!wheeled(list[0])) {
      const level = swept(list[0]) ? 108 : hasVehicles(list[0]) && list[0].kind !== 'service' ? COBBLED : 80
      group(own, width * 0.8, level, 0.5)
      continue
    }
    const { street, track } = useOf(list[0])
    if (!near) {
      group(own, width * 0.9, street + track / 3, 0)
      continue
    }
    group(own, width * 0.9, street, 0.5)
    const lanes = Math.max(1, Math.round((width - 1) / 3.2))
    const tracks = []
    for (let lane = 0; lane < lanes; lane++) for (const wheel of [-0.8, 0.8]) tracks.push((lane - (lanes - 1) / 2) * 2.9 + wheel)
    for (const d of tracks) group(own.map((line) => beside(line, d)), 0.5, track, 0.18)
  }
  // The old town has pavements between the street and the houses, which the map does not contain.
  for (const r of streets) if (near && wheeled(r) && r.kind !== 'service' && inOldTown(...r.line[r.line.length >> 1])) {
    for (const side of [-1, 1]) group([beside(r.line, side * (roadWidth(r) / 2 + 1.1))], 1.2, 66, 0.4)
  }
  for (const [points, width, level] of SQUARE_WALKS) {
    const line = points.map(([u, v]) => place(u, v))
    if (seen(line)) group([line], width, level, 1.1)
  }

  // The described streets are swept each day.
  for (const { a, b, w0, bare } of sweptOf(city.streets ?? [])) if (seen([a, b])) group([[a, b]], w0 * 2, Math.round(bare * 170), 0.35)

  const shade = (list, level, blur) => areas(list.filter((a) => seen(a.ring)), `rgb(0,${level},0)`, blur)
  const disc = (u, v, r) => ({ ring: Array.from({ length: 24 }, (_, i) => place(u + Math.cos((i / 12) * Math.PI) * r, v + Math.sin((i / 12) * Math.PI) * r)) })
  shade(city.buildingLookup.near(box), 200, 0.9)
  shade([disc(TREE.u, TREE.v, TREE.radius)], 210, 1.2)
  shade([disc(FOUNTAIN.u, FOUNTAIN.v, FOUNTAIN.radius)], 190, 0.5)
  shade([...GLASS_HOUSES, GLASS_ROOM, SEAT_STEPS].map(({ u, v, front: [du, dv], length, width }) => ({
    ring: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, d]) => place(u + (dv * s * length + du * d * width) / 2, v + (dv * d * width - du * s * length) / 2)),
  })), 150, 0.5)
  shade([disc(GARLANDS.u, GARLANDS.v, GARLANDS.radius)], 90, 0.5)
}

/** The map of one tile as pixels: wear, contact shadow, and two channels for the kind of ground. */
export function wearMap(px, ...tile) {
  // The graphics card is faster for blurred shapes, and the processor for the plain ones.
  const [use, kinds] = [[drawUse, false], [drawKinds, true]].map(([draw, willReadFrequently]) => {
    const c = new OffscreenCanvas(px, px).getContext('2d', { willReadFrequently })
    draw(c, px, ...tile)
    return c.getImageData(0, 0, px, px).data
  })
  // A canvas cannot keep a fourth channel, because it multiplies the colours with it.
  for (let i = 0; i < use.length; i += 4) {
    use[i + 2] = kinds[i]
    use[i + 3] = kinds[i + 1]
  }
  return new Uint8Array(use.buffer)
}
