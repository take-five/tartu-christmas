import { shopSeed } from '../../city/facade/shopKinds.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { lettering, widthOf } from '../../landmarks/parts/lettering.js'
import { COVER } from './surfaces.js'

const DARK = rgb('#2a2622')
const NIGHT = rgb('#1a2233')
const STEEL = rgb('#a9a9a6')
/** A front longer than this has its name twice, in metres. */
const LONG = 14
/** The glass, the sign and the lower edge of the stone, in metres above the floor. */
const [DOOR, SIGN, BAND] = [2.42, 2.94, 3.02]
const [EDGE, DEPTH, LETTERS, MARGIN] = [0.22, 0.14, 0.25, 0.45]
const LIGHT = 1.2
/** How far a lit box with a name stands out from the wall. */
const BOX = 0.16

/** The door in the middle of a front of the length `L`. */
const doorOf = (L) => {
  const w = Math.min(2.6, (L - 2 * EDGE) * 0.4)
  return [L / 2 - w / 2, L / 2 + w / 2]
}

/**
 * The front of one shop: stone, a line of light, panes with the pictures of shopView.js, a closed glass door and the lit name.
 * `look` has the colours, see looks.js. `goods` gets the panes for the window material. A side with no `name` is a stone wall, and one with only a `kind` is a window.
 * The name stands on a board above the door, on the band above the glass, or on a lit box of the colour `box` there.
 */
export function drawShopFront({ solid, goods }, f, { name, kind, sign = '#ffffff', board = '#24211f', box: lamp, height: letters = LETTERS, lean = 0, isExit }, height, look) {
  const L = f.length
  const box = (s0, s1, y0, y1, d0, d1, colour, cover = COVER.plain) => {
    solid.surface = cover
    solid.box(f, s0, s1, y0, y1, d0, d1, colour)
    solid.surface = COVER.plain
  }
  const stone = (s0, s1, y0, y1, colour = look.wall) => box(s0, s1, y0, y1, -DEPTH, 0, colour, look.wallCover)
  if (isExit) return drawExit(solid, f, L, height, stone, box)
  if (!kind) {
    if (look.foot) box(0, L, 0, 0.1, 0, 0.012, look.foot)
    return stone(0, L, 0, height)
  }
  if (look.band) box(0, L, BAND, height, -DEPTH, 0, look.band, look.bandCover)
  else stone(0, L, BAND, height)
  box(EDGE, L - EDGE, BAND - 0.05, BAND, -DEPTH, -0.03, look.strip)
  for (const s of [0, L - EDGE]) {
    stone(s, s + EDGE, 0, BAND, look.pier)
    box(s + (s ? -0.03 : EDGE), s + (s ? 0 : EDGE + 0.03), 0, BAND, -DEPTH, 0.015, look.post, look.postCover)
  }
  const seed = shopSeed(kind, (L * 7.31) % 1)
  const door = shopSeed(kind, (L * 7.31) % 1, true)
  const pane = (s0, s1, y0, y1, of) => goods.poly([f.at(s0, y0, -DEPTH), f.at(s1, y0, -DEPTH), f.at(s1, y1, -DEPTH), f.at(s0, y1, -DEPTH)], [f.n[0], 0, f.n[1]], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [s1 - s0, y1 - y0, of, LIGHT])
  const [left, right] = [EDGE + 0.03, L - EDGE - 0.03]
  const [a, b] = doorOf(L)
  if (name) for (const [s0, s1, y1, of] of [[left, a, SIGN, seed], [a, b, DOOR, door], [b, right, SIGN, seed]]) pane(s0, s1, 0.06, y1, of)
  else pane(left, right, 0.06, SIGN, seed)
  box(left, right, 0, look.sillHeight, -DEPTH, look.sillFront, look.sill)
  box(left, right, SIGN, BAND - 0.05, -DEPTH, -0.05, DARK)
  const post = (s, w = 0.04, y1 = SIGN) => box(s - w / 2, s + w / 2, 0.06, y1, -DEPTH, -0.05, look.post, look.postCover)
  const between = (s0, s1) => {
    const count = Math.max(1, Math.round((s1 - s0) / look.pane))
    for (let k = 1; k < count; k++) post(s0 + ((s1 - s0) * k) / count)
  }
  if (!name) return between(left, right)
  between(left, a)
  between(b, right)
  for (const s of [a, b]) post(s, 0.07)
  post((a + b) / 2, 0.05, DOOR)
  for (const side of [-1, 1]) box((a + b) / 2 + side * 0.13 - 0.015, (a + b) / 2 + side * 0.13 + 0.015, 0.85, 1.45, -DEPTH, -0.06, STEEL)
  if (!look.isBoard) {
    // Glass above the door, where other shops have a board.
    pane(a, b, DOOR, SIGN, seed)
    box(a, b, DOOR - 0.03, DOOR + 0.03, -DEPTH, -0.05, look.post)
    const size = Math.min(letters * 1.7, (height - BAND) * 0.5)
    const long = Math.min(widthOf(name) * size, L - 2 * MARGIN)
    const front = lamp ? BOX : 0
    for (const s of L > LONG ? [L * 0.22, L * 0.78] : [L / 2]) {
      const half = Math.min(long / 2 + MARGIN, L / 2 - 0.1)
      if (lamp) box(s - half, s + half, BAND + 0.06, height - 0.06, 0, BOX, rgb(lamp), COVER.screen)
      if (lamp) solid.surface = COVER.screen
      lettering(solid, f, name, { s, y: BAND + (height - BAND - size) / 2, height: size, width: long, weight: 0.17, lean, d: front + 0.02, depth: lamp ? 0.02 : 0.05, colour: rgb(sign).map((v) => v * (lamp ? 1 : 1.4)), sides: !lamp })
      solid.surface = COVER.plain
    }
    return
  }
  const wide = Math.min(widthOf(name) * letters, L - 2 * MARGIN - 0.3)
  const half = Math.max(wide / 2 + MARGIN, (b - a) / 2)
  box(L / 2 - half, L / 2 + half, DOOR, SIGN, -DEPTH, -0.02, rgb(board))
  lettering(solid, f, name, { s: L / 2, y: DOOR + (SIGN - DOOR - letters) / 2, height: letters, width: wide, weight: 0.17, d: -0.015, depth: 0.03, colour: rgb(sign).map((v) => v * 1.25), sides: false })
}

/** Closed glass doors to a dark street, because the hall has no way out there yet. */
function drawExit(solid, f, L, height, stone, box) {
  stone(0, L, BAND, height)
  box(0, L, 0, BAND, -DEPTH, -DEPTH + 0.02, NIGHT)
  const count = Math.round(L / 1.15)
  for (let k = 0; k <= count; k++) box((L * k) / count - 0.035, (L * k) / count + 0.035, 0, BAND, -DEPTH, -0.02, DARK)
  for (const y of [0, DOOR, BAND - 0.07]) box(0, L, y, y + 0.07, -DEPTH, -0.02, DARK)
}
