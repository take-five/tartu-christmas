import { rgb } from '../../geo/MeshBuilder.js'
import { poster } from '../parts/shapes.js'
import { lettering } from '../parts/lettering.js'
import { STREET } from '../parts/streetFont.js'
import { spot, wallBetween } from './plan.js'

const RED = rgb('#a11626')
const LIT_RED = [0.42, 0.012, 0.025]
const WHITE = [1.15, 1.15, 1.1]
const DARK = rgb('#1c2023')
const STEEL = rgb('#a5abae')

const text = (builder, wall, word, s, y, height, colour, { width, d = 0.1, weight = 0.17 } = {}) => lettering(builder, wall, word, { s, y, height, width, weight, d, depth: 0.05, colour, font: STREET, sides: false })

/** Red box with the name of the hotel on each side that can be seen from the streets. */
export function redBox(ctx, { s0, s1, d0, d1, y0, y1 }) {
  const walls = [wallBetween([s1, d0], [s0, d0]), wallBetween([s0, d0], [s0, d1]), wallBetween([s0, d1], [s1, d1]), wallBetween([s1, d1], [s1, d0])]
  for (const wall of walls) {
    ctx.glow.box(wall, 0, wall.length, y0, y1, -0.1, 0, LIT_RED)
    const [m, h] = [wall.length / 2, y1 - y0]
    const wide = Math.min(wall.length * 0.8, h * 2.1)
    text(ctx.glow, wall, 'PALLAS', m, y0 + h * 0.42, h * 0.36, WHITE, { width: wide, d: 0.02, weight: 0.13 })
    const each = wide / 6
    ;[...'HOTELL'].forEach((letter, k) => text(ctx.glow, wall, letter, m + (k - 2.5) * each, y0 + h * 0.17, h * 0.13, WHITE, { d: 0.02, weight: 0.13 }))
  }
  ctx.snow.poly([[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map((p) => [spot(p)[0], y1 + 0.01, spot(p)[1]]), [0, 1, 0], [0.82, 0.87, 0.94])
  ctx.metal.poly([[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map((p) => [spot(p)[0], y0 - 0.01, spot(p)[1]]), [0, -1, 0], DARK)
}

/** Boards of the offices, from the top down, as on a photo of 2022: name, colour of the board, colour of the name. */
const OFFICES = [
  ['HANSAKESKUS', '#e4e4e0', '#24282b'], ['PALLAS HOTELL', '#a11626', '#f0ece4'], ['EHITUSTRUST', '#3d9a3f', '#f2f2ee'],
  ['Avaare', '#d8c72c', '#2a2a22'], ['ELUKINDLUSTUS', '#e4e4e0', '#3a3e42'], ['Grant Thornton', '#e4e4e0', '#4a2f78'],
  ['DOMUS', '#e4e4e0', '#4a4d50'], ['LAAM', '#16233f', '#f2f2ee'], ['GLASAKEN', '#e4e4e0', '#c01f26'],
]

export function officeBoards(ctx, wall, { s0, s1, y0, y1 }) {
  const step = (y1 - y0) / OFFICES.length
  OFFICES.forEach(([word, board, colour], k) => {
    const y = y1 - (k + 1) * step
    ctx.paint.box(wall, s0, s1, y + 0.08, y + step - 0.08, 0.02, 0.14, rgb(board))
    text(ctx.paint, wall, word, (s0 + s1) / 2, y + step * 0.32, step * 0.36, rgb(colour), { width: Math.min((s1 - s0) * 0.84, word.length * step * 0.31), d: 0.15, weight: 0.15 })
  })
}

/** The name of the bar is on two lines, on both sides of the corner. */
export function humal(ctx, wall, s, y) {
  for (const [word, up] of [['HU-', 0.95], ['MAL', 0]]) text(ctx.glow, wall, word, s, y + up, 0.75, WHITE, { width: 1.9, weight: 0.12, d: 0.14 })
}

export function streetSigns(ctx, front, pavilion, { under }) {
  // Names on the dark band above the shop windows, below the long roof.
  text(ctx.glow, front, 'PALLAS', 5.2, under - 0.62, 0.36, WHITE, { d: 0.12 })
  ;[...'HOTELL'].forEach((letter, k) => text(ctx.glow, front, letter, 7.6 + k * 0.62, under - 0.62, 0.36, WHITE, { d: 0.12 }))
  text(ctx.glow, pavilion, 'REVAL CAFE', 2.1, under - 0.55, 0.34, WHITE, { d: 0.12 })
}

/** Screen on the roof of the café with pictures of snow and a tree. It looks at Riia street and at the crossing. */
export function screen(ctx, y0, far) {
  const [s0, s1, d0, d1, y1] = [56, 62.4, -4, -9.5, y0 + 4.6]
  const walls = [wallBetween([s1, d0], [s0, d0]), wallBetween([s1, d1], [s1, d0]), wallBetween([s0, d0], [s0, d1]), wallBetween([s0, d1], [s1, d1])]
  for (const [k, wall] of walls.entries()) {
    // At a corner the end of a side stays behind the front of the next one.
    ctx.metal.box(wall, 0.01, wall.length - 0.01, y0 + 0.5, y1, -0.1, 0, k < 2 ? DARK : STEEL)
    if (k < 2) poster(ctx, wall, { s0: 0.15, s1: wall.length - 0.15, y0: y0 + 0.65, y1: y1 - 0.15, d: 0, depth: 0.05, picture: k ? 'ball' : 'tree' })
    if (!far) for (const s of [0.4, wall.length - 0.4]) ctx.metal.box(wall, s - 0.06, s + 0.06, y0 - 0.2, y0 + 0.5, -0.3, -0.18, DARK, { back: true })
    if (k < 2) ctx.field.add(...wall.at(wall.length / 2, y0 + 2, 3), '#7fa0ff', 6, 10)
  }
  ctx.snow.poly([[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map((p) => [spot(p)[0], y1 + 0.01, spot(p)[1]]), [0, 1, 0], [0.82, 0.87, 0.94])
  ctx.metal.poly([[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map((p) => [spot(p)[0], y0 + 0.49, spot(p)[1]]), [0, -1, 0], DARK)
}

const [BLUE, NAVY, BLACK, PALE] = ['#2a64b0', '#1c3a8c', '#17181a', '#d8dade'].map(rgb)
/** Stripes from the top edge down, or a cross on a pale field. */
const FLAGS = [[RED], [NAVY], [BLUE, BLACK, PALE], [PALE, 'cross'], [RED]]

/** Flags on slanted poles above the long roof. They hang without wind. */
export function flags(ctx, front, y, far) {
  FLAGS.forEach((colours, k) => {
    const s = -3 + k * 2.6
    const [a, b] = [front.at(s, y, 0.3), front.at(s, y + 2.7, 3.4)]
    const at = (t, down) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - down, a[2] + (b[2] - a[2]) * t]
    if (!far) {
      const side = front.r
      for (const w of [[side[0] * 0.03, 0, side[1] * 0.03], [0, 0.03, 0]]) for (const way of [1, -1]) {
        ctx.metal.poly([[a, -1], [b, -1], [b, 1], [a, 1]].map(([p, e]) => p.map((v, i) => v + w[i] * e)), w[1] ? [side[0] * way, 0, side[1] * way] : [front.n[0] * way * 0.6, way * -0.8, front.n[1] * way * 0.6], STEEL)
      }
    }
    const plain = colours.filter((c) => c !== 'cross')
    const drop = 1.7
    plain.forEach((colour, i) => {
      const [h0, h1] = [Math.max(0.04, (drop * i) / plain.length), (drop * (i + 1)) / plain.length]
      ctx.fabric.poly([at(0.52, h0), at(0.98, h0), at(0.98, h1), at(0.52, h1)], [front.r[0], 0, front.r[1]], colour)
    })
    if (colours.includes('cross')) for (const e of [-0.02, 0.02]) {
      const shift = (p) => [p[0] + front.r[0] * e, p[1], p[2] + front.r[1] * e]
      ctx.fabric.poly([at(0.52, 0.65), at(0.98, 0.65), at(0.98, 1.05), at(0.52, 1.05)].map(shift), [front.r[0], 0, front.r[1]], BLUE)
      ctx.fabric.poly([at(0.78, 0), at(0.86, 0), at(0.86, drop), at(0.78, drop)].map(shift), [front.r[0], 0, front.r[1]], BLUE)
    }
  })
}

export function annexBoards(ctx, wall) {
  for (const [word, y, board, colour] of [['HD Forest', 14.6, '#e4e4e0', '#2f8f6c'], ['METSAlahendused', 11.6, '#e4e4e0', '#2f7a5a'], ['primend', 8.4, '#1c2023', '#e4e4e0']]) {
    ctx.paint.box(wall, 3, 8.4, y, y + 1.2, 0.02, 0.14, rgb(board))
    text(ctx.paint, wall, word, 5.7, y + 0.36, 0.5, rgb(colour), { d: 0.15, width: Math.min(4.8, word.length * 0.42) })
  }
}

export const domus = (ctx, wall, s, y, d) => text(ctx.paint, wall, 'DOMUS', s, y, 0.34, rgb('#4a4d50'), { d, width: 1.5 })
