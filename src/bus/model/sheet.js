import * as THREE from 'three'
import { drawPrints } from './prints.js'

const FONT = '"Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif'
/** The left half of the sheet has two columns of rows. A row is one display: the line number, then the route. The right half has the prints. */
export const SHEET = { width: 2048, height: 1024, wide: 512, high: 64, number: 0.2 }
/** Longer texts take two lines. */
const ONE_LINE = 14

/** The texts of the displays: "2|Lõunakeskus - Kannikese - Nõlvaku" to the number of its row. */
export function rowsOf(patterns) {
  const rows = new Map()
  for (const { line, sign } of patterns) if (!rows.has(`${line}|${sign}`)) rows.set(`${line}|${sign}`, rows.size)
  return rows
}

/** One line of text that becomes narrower until it fits. */
export function fit(context, text, x, y, width, size, align = 'left', font = `700 ${size}px ${FONT}`) {
  context.save()
  context.font = font
  context.textAlign = align
  context.textBaseline = 'middle'
  context.translate(x, y)
  context.scale(Math.min(1, width / context.measureText(text).width), 1)
  context.fillText(text, 0, 0)
  context.restore()
}

/** Two lines of nearly the same length, broken at a space. */
export function twoLines(text) {
  if (text.length <= ONE_LINE) return [text]
  const breaks = [...text.matchAll(/(?<!^)\s/g)].map(({ index }) => index).filter((i) => text[i + 1] !== '-')
  if (!breaks.length) return [text]
  const at = breaks.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))[0]
  return [text.slice(0, at), text.slice(at + 1)]
}

function drawRow(context, line, sign, x, y) {
  const { wide, high, number } = SHEET
  const [left, room] = [wide * number, wide * (1 - number) - 8]
  fit(context, line, x + left / 2, y + high * 0.54, left * 0.8, high * 0.98, 'center')
  const lines = twoLines(sign)
  if (lines.length === 1) return fit(context, sign, x + left + room / 2, y + high * 0.54, room, high * 0.82, 'center')
  lines.forEach((text, i) => fit(context, text, x + left + room / 2, y + high * (0.29 + i * 0.49), room, high * 0.52, 'center'))
}

/** The displays of all lines, the drawings and the names in one channel. */
export function createSheet(rows) {
  const { width, height, wide, high } = SHEET
  if (rows.size > 2 * (height / high)) throw new Error('The sheet has no room for so many displays')
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.fillStyle = '#fff'
  for (const [name, row] of rows) drawRow(context, ...name.split('|'), (row % 2) * wide, Math.floor(row / 2) * high)
  drawPrints(context)
  const { data } = context.getImageData(0, 0, width, height)
  // The first row of a data texture is at the bottom.
  const ink = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) ink[(height - 1 - y) * width + x] = data[(y * width + x) * 4 + 3]
  const texture = new THREE.DataTexture(ink, width, height, THREE.RedFormat)
  return Object.assign(texture, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true })
}

/** The display inside the bus of the player. */
export class News {
  constructor() {
    this.canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 128 })
    this.context = this.canvas.getContext('2d')
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.write('', '')
  }

  write(small, large) {
    if (this.text === small + large) return
    this.text = small + large
    const { context, canvas: { width, height } } = this
    context.fillStyle = '#000'
    context.fillRect(0, 0, width, height)
    context.fillStyle = '#fff'
    if (small) fit(context, small, width / 2, 25, width - 28, 34, 'center')
    if (large) fit(context, large, width / 2, 82, width - 28, 76, 'center')
    this.texture.needsUpdate = true
  }
}
