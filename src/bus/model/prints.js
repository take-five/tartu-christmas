// The right half of the sheet: the line drawings on the red panels, and the names on the outside of the bus.
import { SHEET, fit } from './sheet.js'

const LEFT = 1024
/** Pixels of one metre of the drawings. */
const SCALE = 177
const ROW = 128
const TOP = 1
const TWO_PI = Math.PI * 2

/** Parts of the red side: the side of the bus, from and to along it, and the place on the sheet. A drawing goes from left to right for a person beside the bus. */
export const STRIPS = [
  { side: -1, from: -5.36, to: 0.41, row: 0, at: 0 },
  { side: -1, from: 0.41, to: 6.18, row: 1, at: 0 },
  { side: 1, from: -4.1, to: -0.27, row: 2, at: 0 },
  { side: 1, from: 0.97, to: 3.93, row: 3, at: 0 },
  { side: 1, from: 5.17, to: 6.18, row: 3, at: 3 },
]
export const stripAt = (side, z) => STRIPS.find((s) => s.side === side && z > s.from && z < s.to)
/** Place on the sheet of a point on a strip. */
export function stripUv({ side, from, to, row, at }, z, y) {
  return [(LEFT + (at + (side < 0 ? z - from : to - z)) * SCALE) / SHEET.width, 1 - (row * ROW + 5 + (TOP - y) * SCALE) / SHEET.height]
}

/** Names and labels: { x, y, w, h } in pixels. */
export const LABELS = {
  gas: { x: LEFT, y: 520, w: 640, h: 170 },
  maker: { x: LEFT, y: 700, w: 420, h: 76 },
  plate: { x: LEFT, y: 790, w: 420, h: 84 },
  operator: { x: LEFT + 660, y: 520, w: 340, h: 170 },
  charge: { x: LEFT, y: 890, w: 560, h: 120 },
}
/** Corners of a label for a person who looks at it: lower left, lower right, upper right, upper left. */
export const labelUv = ({ x, y, w, h }) => {
  const [u0, u1, v0, v1] = [x / SHEET.width, (x + w) / SHEET.width, 1 - (y + h) / SHEET.height, 1 - y / SHEET.height]
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
}

/** Drawing tools in metres. x goes to the right and y up from the road. */
function pen(context, row, at) {
  context.setTransform(SCALE, 0, 0, -SCALE, LEFT + at * SCALE, row * ROW + 5 + TOP * SCALE)
  context.lineWidth = 0.017
  context.lineJoin = 'round'
  const path = (points, close) => {
    context.beginPath()
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)))
    if (close) context.closePath()
  }
  return {
    line: (...points) => (path(points), context.stroke()),
    fill: (...points) => (path(points, true), context.fill()),
    arc: (x, y, r, a = 0, b = TWO_PI) => (context.beginPath(), context.arc(x, y, r, a, b), context.stroke()),
    spot: (x, y, rx, ry = rx) => (context.beginPath(), context.ellipse(x, y, rx, ry, 0, 0, TWO_PI), context.fill()),
    /** Rows of windows as short strokes. */
    windows(x, y, columns, rows, [dx, dy] = [0.075, 0.1], [w, h] = [0.022, 0.05]) {
      for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) context.fillRect(x + i * dx, y + k * dy, w, h)
    },
  }
}

/** The main building of the university: a gable with six columns between two wings. 1.95 m wide. */
function university({ line, fill, spot, windows, arc }, x) {
  line([x, 0.36], [x, 0.7], [x + 0.42, 0.7], [x + 0.42, 0.75], [x + 0.97, 0.985], [x + 1.52, 0.75], [x + 1.52, 0.7], [x + 1.95, 0.7], [x + 1.95, 0.36])
  line([x + 0.42, 0.75], [x + 1.52, 0.75])
  arc(x + 0.97, 0.87, 0.045)
  for (const dx of [-0.17, 0.17]) spot(x + 0.97 + dx, 0.815, 0.028, 0.02)
  for (let i = 0; i < 12; i++) fill([x + 0.45 + i * 0.09, 0.69], [x + 0.5 + i * 0.09, 0.69], [x + 0.5 + i * 0.09, 0.715], [x + 0.45 + i * 0.09, 0.715])
  for (let i = 0; i < 6; i++) fill([x + 0.49 + i * 0.18, 0.37], [x + 0.555 + i * 0.18, 0.37], [x + 0.555 + i * 0.18, 0.66], [x + 0.49 + i * 0.18, 0.66])
  windows(x + 0.06, 0.41, 5, 3, [0.072, 0.09])
  windows(x + 1.59, 0.41, 5, 3, [0.072, 0.09])
}

/** The old observatory: a round tower with a turning roof over low wings. 1.55 m wide. */
function observatory({ line, fill, windows, arc }, x) {
  line([x, 0.36], [x, 0.6], [x + 0.5, 0.6], [x + 0.5, 0.68], [x + 1.02, 0.68], [x + 1.02, 0.6], [x + 1.55, 0.6], [x + 1.55, 0.36])
  line([x - 0.03, 0.64], [x + 0.5, 0.64])
  line([x + 1.02, 0.64], [x + 1.58, 0.64])
  line([x + 0.62, 0.68], [x + 0.62, 0.84], [x + 0.9, 0.84], [x + 0.9, 0.68])
  line([x + 0.57, 0.84], [x + 0.95, 0.84], [x + 0.92, 0.89], [x + 0.6, 0.89], [x + 0.57, 0.84])
  arc(x + 0.76, 0.89, 0.095, 0, Math.PI)
  windows(x + 0.68, 0.72, 3, 1, [0.065, 0], [0.02, 0.07])
  for (const from of [0.06, 1.08]) for (let i = 0; i < 4; i++) fill([x + from + i * 0.11, 0.37], [x + from + 0.05 + i * 0.11, 0.37], [x + from + 0.05 + i * 0.11, 0.55], [x + from + i * 0.11, 0.55])
  fill([x + 0.55, 0.36], [x + 0.97, 0.36], [x + 0.97, 0.46], [x + 0.76, 0.6], [x + 0.55, 0.46])
}

/** The town hall with its tower. 1.1 m wide. */
function townHall({ line, fill, windows, spot }, x) {
  line([x, 0.36], [x, 0.66], [x + 1.1, 0.66], [x + 1.1, 0.36])
  line([x, 0.66], [x + 0.12, 0.78], [x + 0.42, 0.78])
  line([x + 0.68, 0.78], [x + 0.98, 0.78], [x + 1.1, 0.66])
  line([x + 0.42, 0.66], [x + 0.42, 0.84], [x + 0.68, 0.84], [x + 0.68, 0.66])
  line([x + 0.44, 0.84], [x + 0.5, 0.91], [x + 0.6, 0.91], [x + 0.66, 0.84])
  line([x + 0.55, 0.91], [x + 0.55, 0.995])
  spot(x + 0.55, 0.77, 0.035)
  windows(x + 0.06, 0.4, 5, 3, [0.072, 0.085])
  windows(x + 0.72, 0.4, 5, 3, [0.072, 0.085])
  fill([x + 0.5, 0.36], [x + 0.6, 0.36], [x + 0.6, 0.52], [x + 0.5, 0.52])
}

/** A church with a pointed tower. 0.85 m wide. */
function church({ line, fill, windows }, x) {
  line([x, 0.36], [x, 0.74], [x + 0.13, 0.99], [x + 0.26, 0.74], [x + 0.26, 0.36])
  line([x, 0.74], [x + 0.26, 0.74])
  fill([x + 0.26, 0.36], [x + 0.26, 0.62], [x + 0.4, 0.78], [x + 0.4, 0.36])
  line([x + 0.4, 0.78], [x + 0.72, 0.78], [x + 0.85, 0.6], [x + 0.85, 0.36])
  line([x + 0.4, 0.6], [x + 0.85, 0.6])
  windows(x + 0.075, 0.56, 2, 1, [0.09, 0], [0.024, 0.1])
  windows(x + 0.47, 0.4, 4, 1, [0.095, 0], [0.03, 0.13])
}

/** The arch of Kaarsild with its pillars. 1.9 m wide. */
function kaarsild({ line, fill, arc }, x) {
  const [middle, base, r] = [x + 0.95, 0.42, 0.8]
  const bow = (dx, radius) => base + 0.5 * Math.sqrt(Math.max(0, 1 - (dx / radius) ** 2))
  const curve = (radius, lift) => line(...Array.from({ length: 41 }, (_, i) => {
    const dx = -radius + (i / 20) * radius
    return [middle + dx, bow(dx, radius) + lift]
  }))
  curve(r, 0.05)
  curve(r - 0.06, -0.01)
  line([x + 0.1, 0.56], [x + 1.8, 0.56])
  line([x + 0.1, 0.5], [x + 1.8, 0.5])
  for (let dx = -0.66; dx <= 0.67; dx += 0.11) line([middle + dx, 0.56], [middle + dx, bow(dx, r - 0.06)])
  for (const px of [x, x + 1.8]) {
    fill([px, 0.36], [px + 0.1, 0.36], [px + 0.1, 0.68], [px, 0.68])
    fill([px - 0.02, 0.68], [px + 0.12, 0.68], [px + 0.05, 0.76])
  }
  arc(middle, 0.3, 0.12, 0.6, 2.5)
}

/** Old houses side by side. Each is 0.42 m wide. */
function houses({ line, windows, arc }, x, forms) {
  ;[...forms].forEach((form, i) => {
    const at = x + i * 0.42
    const high = form === 'r' ? 0.72 : 0.66
    line([at, 0.36], [at, high], [at + 0.4, high], [at + 0.4, 0.36])
    if (form === 'r') arc(at + 0.2, high, 0.2, 0, Math.PI)
    else if (form === 's') line([at, high], [at, high + 0.08], [at + 0.08, high + 0.08], [at + 0.08, high + 0.17], [at + 0.32, high + 0.17], [at + 0.32, high + 0.08], [at + 0.4, high + 0.08], [at + 0.4, high])
    else line([at, high], [at + 0.2, high + 0.24], [at + 0.4, high])
    windows(at + 0.06, 0.4, 4, 3, [0.085, 0.09])
  })
}

/** St John's church and the houses around it, with a broad white roof, as between the middle door and the rear wheel. 1.45 m wide. */
function oldTown({ line, fill, windows, spot }, x) {
  line([x, 0.36], [x, 0.72], [x + 0.08, 0.84], [x + 0.3, 0.84], [x + 0.36, 0.72], [x + 0.36, 0.62])
  line([x + 0.14, 0.84], [x + 0.14, 0.98], [x + 0.24, 0.92], [x + 0.24, 0.84])
  fill([x + 0.33, 0.36], [x + 0.47, 0.36], [x + 0.47, 0.58], [x + 0.66, 0.66], [x + 0.5, 0.88], [x + 0.33, 0.62])
  line([x + 0.66, 0.66], [x + 0.9, 0.66], [x + 0.9, 0.74], [x + 0.98, 0.995], [x + 1.06, 0.74], [x + 1.06, 0.66], [x + 1.42, 0.66], [x + 1.42, 0.36])
  line([x + 0.72, 0.5], [x + 0.98, 0.6], [x + 1.24, 0.5])
  windows(x + 0.06, 0.4, 3, 3, [0.085, 0.09])
  windows(x + 0.56, 0.4, 4, 1, [0.075, 0], [0.026, 0.07])
  windows(x + 1, 0.4, 5, 1, [0.075, 0], [0.026, 0.07])
  for (const [dx, y] of [[0.4, 0.95], [0.6, 0.92], [0.24, 0.72]]) spot(x + dx, y, 0.018)
}

function drawStrips(context) {
  const strip = (row, at = 0) => pen(context, row, at)
  // From the front to the rear on the left side. The wheels are at 1.78 to 2.94 m, and in the second row at 2.01 to 3.17 m.
  const front = strip(0)
  observatory(front, 0.12)
  church(front, 3.02)
  townHall(front, 3.94)
  houses(front, 5.12, 's')
  const back = strip(1)
  kaarsild(back, 0.06)
  university(back, 3.26)
  houses(back, 5.28, 'r')
  // The door side: between the first two doors, before the rear wheel, and behind the last door.
  university(strip(2), 0.1)
  oldTown(strip(3), 1.54)
  houses(strip(3, 3), 0.08, 'rg')
  context.setTransform(1, 0, 0, 1, 0, 0)
}

function leaf(context, x, y, size) {
  context.lineWidth = size * 0.08
  context.beginPath()
  context.moveTo(x, y - size * 0.5)
  context.bezierCurveTo(x + size * 0.75, y - size * 0.6, x + size * 0.75, y + size * 0.4, x + size * 0.1, y + size * 0.35)
  context.bezierCurveTo(x - size * 0.4, y + size * 0.3, x - size * 0.45, y - size * 0.3, x, y - size * 0.5)
  context.moveTo(x + size * 0.45, y + size * 0.5)
  context.quadraticCurveTo(x + size * 0.35, y + size * 0.05, x + size * 0.1, y - size * 0.1)
  context.stroke()
}

function drawLabels(context) {
  const { gas, maker, plate, operator, charge } = LABELS
  fit(context, 'Eestimaine', gas.x + 40, gas.y + 56, 340, 62)
  fit(context, 'rohegaas', gas.x + 40, gas.y + 118, 340, 62)
  leaf(context, gas.x + 500, gas.y + 62, 84)
  fit(context, 'BioCNG', gas.x + 510, gas.y + 136, 160, 36, 'center')
  context.save()
  context.translate(maker.x + maker.w / 2, 0)
  context.scale(1.2, 1)
  fit(context, 'SCANIA', 0, maker.y + maker.h * 0.55, maker.w / 1.3, 76, 'center', `900 76px Arial, sans-serif`)
  context.restore()
  // An invented number, because a real one belongs to a real bus.
  fit(context, '025 BUS', plate.x + plate.w / 2, plate.y + plate.h * 0.55, plate.w * 0.92, 80, 'center')
  fit(context, 'GO', operator.x + 12, operator.y + 74, 130, 92, 'left', '300 92px "Helvetica Neue", Arial, sans-serif')
  fit(context, 'Bus', operator.x + 128, operator.y + 98, 170, 92, 'left', 'italic 300 92px "Snell Roundhand", "Segoe Script", "Brush Script MT", cursive')
  leaf(context, charge.x + 60, charge.y + 50, 80)
  fit(context, 'BioCNG', charge.x + 130, charge.y + 60, 400, 80)
}

export function drawPrints(context) {
  context.save()
  Object.assign(context, { fillStyle: '#fff', strokeStyle: '#fff' })
  drawStrips(context)
  drawLabels(context)
  context.restore()
}
