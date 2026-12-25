import { rgb } from '../../geo/MeshBuilder.js'
import { lettering, widthOf } from '../../landmarks/parts/lettering.js'
import { hangingBoard, signBoard } from '../facade/labels.js'

const IRON = rgb('#222325')
const WHITE = rgb('#eef2ee')
/** A stronger glow turns white in the camera and loses the colour of the letters. */
const BRIGHT = 2.2
const isRound = ({ kind }) => kind === 'round' || kind === 'roundHanging'
export const hangs = ({ kind }) => kind === 'hanging' || kind === 'roundHanging'
/** The text sheet has the letters of plain boards only. Letters that shine, stand below each other or are on round signs are bodies. */
export const isPrinted = (sign) => !isRound(sign) && !sign.glow && sign.kind !== 'stacked'

/** A sign of a described house. `s` is its place on the wall, and `cell` its text on the sheet. */
export function addSign(ctx, wall, sign, s, cell) {
  if (isRound(sign)) return sign.kind === 'round' ? disc(ctx, wall, sign, s, sign.out ?? 0) : roundHanging(ctx, wall, sign, s)
  if (sign.kind === 'stacked') return stacked(ctx, wall, sign, s)
  if (!sign.glow) return void (sign.kind === 'hanging' ? hangingBoard : signBoard)(ctx, wall, cell, { ...sign, s }, rgb(sign.colour))
  const { text, y, w, h, colour, glow } = sign
  if (colour) ctx.paint.box(wall, s - w / 2, s + w / 2, y, y + h, 0, 0.1, rgb(colour))
  const height = Math.min(h * (colour ? 0.6 : 1), w / widthOf(text))
  lettering(ctx.glow, wall, text, { s, y: y + (h - height) / 2, height, width: colour ? w * 0.86 : w, weight: colour ? 0.15 : 0.13, lean: colour ? 0 : 0.25, d: colour ? 0.1 : 0.02, depth: 0.012, colour: rgb(glow).map((c) => c * BRIGHT), sides: false })
}

/** A long banner with upright letters below each other. It hangs `out` metres in front of the wall, for example on a column. */
function stacked(ctx, wall, { text, y, w, h, out = 0, colour, ink }, s) {
  ctx.paint.box(wall, s - w / 2, s + w / 2, y, y + h, 0, out + 0.03, rgb(colour))
  const step = (h * 0.94) / text.length
  const height = Math.min(step * 0.7, w * 0.75)
  ;[...text].forEach((c, i) => {
    if (c !== ' ') lettering(ctx.paint, wall, c, { s, y: y + h * 0.97 - (i + 0.5) * step - height / 2, height, d: out + 0.03, depth: 0.008, colour: rgb(ink), sides: false })
  })
}

/** A round plate. Each word has its own line, and the first one is the largest. A `lit` plate shines. */
function disc(ctx, wall, { text, y, w, colour, lit }, s, d) {
  const [r, middle] = [w / 2, y + w / 2]
  const ring = Array.from({ length: 24 }, (_, k) => wall.at(s + Math.cos((k / 12) * Math.PI) * r, middle + Math.sin((k / 12) * Math.PI) * r, d + 0.05))
  const plate = lit ? ctx.glow : ctx.paint
  plate.poly(ring, [wall.n[0], 0, wall.n[1]], lit ? rgb(colour).map((c) => c * 2.4) : rgb(colour))
  const [first, ...rest] = text.split(' ')
  const line = (word, base, height, width) => lettering(lit ? ctx.glow : ctx.paint, wall, word, { s, y: base, height, width, d: d + 0.05, depth: 0.008, colour: lit ? WHITE.map((c) => c * 4) : WHITE, sides: false })
  line(first, middle - (rest.length ? 0.02 : r * 0.2), r * 0.42, r * 1.2)
  rest.forEach((word, i) => line(word, middle - r * (0.42 + i * 0.36), r * 0.24, r * 0.95))
}

function roundHanging({ glow, paint, metal }, wall, sign, s) {
  const reach = sign.w + 0.3
  // Each side has its own frame, in which the place grows to the left for a viewer.
  const sides = [{ r: wall.n.map((v) => -v), n: wall.r, at: (a, up, d) => wall.at(s + d, up, reach - a) }, { r: wall.n, n: wall.r.map((v) => -v), at: (a, up, d) => wall.at(s - d, up, a) }]
  for (const face of sides) disc({ glow, paint }, face, sign, 0.15 + sign.w / 2, 0)
  metal.box(wall, s - 0.015, s + 0.015, sign.y + sign.w, sign.y + sign.w + 0.03, 0, reach, IRON)
}
