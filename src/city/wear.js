import { boxOf } from '../geo/Lookup.js'
import { TILE } from '../tiles/grid.js'
import { FOUNTAIN, PAVILIONS, STALLS, TREE, place } from '../square/layout.js'
import { tileBox } from './City.js'
import { OLD_TOWN } from './oldTown.js'
import { hasVehicles, isMain, isStone, roadWidth } from './roads.js'

/** The map covers a little more than its tile, because the filter reads beyond the border. */
export const WEAR_BORDER = 1
export const WEAR_SPAN = TILE + 2 * WEAR_BORDER

// Blue is the kind of ground. A border between grass and asphalt passes through
// stone, which looks like a kerb.
const [SOFT, STONE, ASPHALT] = [0, 128, 255]

// Where people walk on the square: points in (u, v), width, wear.
const SQUARE_WALKS = [
  [[[44, -0.4], [84, -0.4]], 5, 95],
  [[[-32, 0], [-28, -13], [0, -13], [18, -9], [40, -1], [84, -0.5], [120, -1]], 3, 80],
  [[[-28, 13], [0, 13.5], [18, 9], [34, 2]], 3, 70],
  [[[-34, -16], [30, -15.5], [110, -11]], 2.5, 60],
  [[[4, 0], [18, 0]], 4, 60],
]

function groundKind({ kind, surface }) {
  if (kind === 'path' || ['dirt', 'ground', 'grass', 'fine_gravel', 'gravel', 'compacted', 'unpaved'].includes(surface)) return SOFT
  if (isStone({ surface })) return STONE
  return surface === undefined && !hasVehicles({ kind }) ? STONE : ASPHALT
}

/** A line beside another line, at a distance to its right side. */
function beside(line, distance) {
  return line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [p[0] + ((b[1] - a[1]) / length) * distance, p[1] - ((b[0] - a[0]) / length) * distance]
  })
}

/**
 * Top-down map of one tile. Red: how far feet, wheels and ploughs have worn the
 * snow. Green: contact shadow. Blue: grass, stone or asphalt.
 */
export function drawWear(c, px, city, tx, tz, near) {
  const k = px / WEAR_SPAN
  const [x0, z0] = [tx * TILE - WEAR_BORDER, tz * TILE - WEAR_BORDER]
  const box = tileBox(tx, tz, 14)
  const seen = (points) => {
    const b = boxOf(points)
    return b[0] <= box[1] && b[1] >= box[0] && b[2] <= box[3] && b[3] >= box[2]
  }
  const path = (points) => points.forEach(([x, z], i) => (i ? c.lineTo((x - x0) * k, (z - z0) * k) : c.moveTo((x - x0) * k, (z - z0) * k)))
  // One blur for all lines of a kind, because each blur filters the whole map.
  const begin = (blur) => {
    c.filter = near ? `blur(${blur * k}px)` : 'none'
    c.beginPath()
  }
  const lines = (list, width, colour, blur) => {
    if (!list.length) return
    begin(blur)
    list.forEach(path)
    c.strokeStyle = colour
    c.lineWidth = Math.max(1, width * k)
    c.stroke()
  }
  const areas = (list, colour, blur) => {
    if (!list.length) return
    begin(blur)
    for (const { ring, holes = [] } of list) for (const r of [ring, ...holes]) {
      path(r)
      c.closePath()
    }
    c.fillStyle = colour
    c.fill('evenodd')
  }
  c.lineCap = c.lineJoin = 'round'
  c.globalCompositeOperation = 'source-over'
  c.filter = 'none'
  c.fillStyle = `rgb(0,0,${SOFT})`
  c.fillRect(0, 0, px, px)
  areas([{ ring: OLD_TOWN }], `rgb(0,0,${STONE})`, 0.5)
  for (const area of [...city.parks, ...city.grass].filter((a) => seen(a.ring))) areas([area], `rgb(0,0,${SOFT})`, 0.3)

  const roads = city.roadLookup.near(box).filter((r) => !r.steps && !r.bridge)
  const streets = roads.filter((r) => !r.area && roadWidth(r))
  // Kerbs of all roads go first, so that a crossing stays open.
  if (near) for (const r of streets) if (hasVehicles(r) && r.kind !== 'service' && groundKind(r) === ASPHALT) lines([r.line], roadWidth(r) + 0.55, `rgb(0,95,${STONE})`, 0.07)
  for (const r of roads) if (r.area) areas([{ ring: r.line, holes: r.holes }], `rgb(0,0,${groundKind(r)})`, 0.2)
  for (const r of streets.toSorted((a, b) => roadWidth(a) - roadWidth(b))) lines([r.line], roadWidth(r), `rgb(0,0,${groundKind(r)})`, 0.12)

  c.globalCompositeOperation = 'lighter'
  const group = (list, width, level, blur) => lines(list, width, `rgb(${level},0,0)`, blur)
  for (const [key, list] of Map.groupBy(streets, (r) => `${roadWidth(r)}|${groundKind(r)}|${hasVehicles(r)}|${isMain(r)}`)) {
    const [width, kind] = key.split('|').map(Number)
    const [own, main] = [list.map((r) => r.line), isMain(list[0])]
    if (kind !== ASPHALT || !hasVehicles(list[0])) {
      group(own, width * 0.8, 80, 0.5)
      continue
    }
    if (!near) {
      group(own, width * 0.9, main ? 175 : 95, 0)
      continue
    }
    group(own, width * 0.9, main ? 138 : 55, 0.5)
    const lanes = Math.max(1, Math.round((width - 1) / 3.2))
    const tracks = []
    for (let lane = 0; lane < lanes; lane++) for (const wheel of [-0.8, 0.8]) tracks.push((lane - (lanes - 1) / 2) * 2.9 + wheel)
    for (const d of tracks) group(own.map((line) => beside(line, d)), 0.42, main ? 120 : 105, 0.14)
  }
  for (const [points, width, level] of SQUARE_WALKS) {
    const line = points.map(([u, v]) => place(u, v))
    if (seen(line)) group([line], width, level, 1.1)
  }

  const shade = (list, level, blur) => areas(list.filter((a) => seen(a.ring)), `rgb(0,${level},0)`, blur)
  const disc = (u, v, r) => ({ ring: Array.from({ length: 24 }, (_, i) => place(u + Math.cos((i / 12) * Math.PI) * r, v + Math.sin((i / 12) * Math.PI) * r)) })
  shade(city.buildingLookup.near(box), 200, 0.9)
  shade([disc(TREE.u, TREE.v, TREE.radius)], 210, 1.2)
  shade([disc(FOUNTAIN.u, FOUNTAIN.v, FOUNTAIN.radius)], 190, 0.5)
  shade(STALLS.map((s) => disc(s.u, s.v, 1.7)), 170, 0.5)
  shade(PAVILIONS.map((p) => disc(p.u, p.v, 2)), 90, 0.5)
}
