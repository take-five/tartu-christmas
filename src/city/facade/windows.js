import { rgb } from '../../geo/MeshBuilder.js'

const SNOW = rgb('#c9d2e0')
const GLASS = -0.2

/** A bar with a front and its two long sides. The ends and the back are not visible. */
export function bar(builder, wall, s0, s1, y0, y1, d0, d1, colour) {
  const { r, n, at } = wall
  builder.poly([at(s0, y0, d1), at(s1, y0, d1), at(s1, y1, d1), at(s0, y1, d1)], [n[0], 0, n[1]], colour)
  if (builder.thin) return
  if (y1 - y0 > s1 - s0) {
    builder.poly([at(s0, y0, d0), at(s0, y0, d1), at(s0, y1, d1), at(s0, y1, d0)], [-r[0], 0, -r[1]], colour)
    builder.poly([at(s1, y0, d0), at(s1, y0, d1), at(s1, y1, d1), at(s1, y1, d0)], [r[0], 0, r[1]], colour)
    return
  }
  builder.poly([at(s0, y1, d0), at(s1, y1, d0), at(s1, y1, d1), at(s0, y1, d1)], [0, 1, 0], colour)
  builder.poly([at(s0, y0, d0), at(s1, y0, d0), at(s1, y0, d1), at(s0, y0, d1)], [0, -1, 0], colour)
}

// Posts and rails as shares of the window. Thin bars divide the glass of one sash.
export const PANES = {
  cross: { posts: [0.5], rails: [0.7], thin: [] },
  six: { posts: [0.5], rails: [], thin: [0.34, 0.67] },
  low: { posts: [0.5], rails: [0.72], thin: [0.36] },
  foot: { posts: [0.5], rails: [0.26], thin: [] },
  side: { posts: [0.36], rails: [], thin: [] },
  one: { posts: [], rails: [], thin: [] },
  pair: { posts: [0.5], rails: [], thin: [] },
  triple: { posts: [0.33, 0.67], rails: [], thin: [] },
  shop: { posts: [0.5], rails: [0.78], thin: [] },
  light: { posts: [], rails: [0.78], thin: [] },
  door: { posts: [0.5], rails: [0.76], thin: [] },
  wideShop: { posts: [0.33, 0.67], rails: [0.78], thin: [] },
}

/** Frame, posts and glazing bars in an opening `o`. */
export function sash(ctx, wall, o, colour, kind) {
  const { posts, rails, thin } = PANES[kind]
  const [l, r, b, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h]
  const put = (s0, s1, y0, y1, d) => bar(ctx.paint, wall, s0, s1, y0, y1, GLASS, GLASS + d, colour)
  put(l, l + 0.07, b, t, 0.07)
  put(r - 0.07, r, b, t, 0.07)
  put(l, r, b, b + 0.085, 0.075)
  put(l, r, t - 0.07, t, 0.075)
  for (const p of posts) put(l + o.w * p - 0.045, l + o.w * p + 0.045, b, t, 0.085)
  for (const p of rails) put(l, r, b + o.h * p - 0.035, b + o.h * p + 0.035, 0.09)
  for (const p of thin) put(l, r, b + o.h * p - 0.014, b + o.h * p + 0.014, 0.035)
}

export const SURROUNDS = ['none', 'sill', 'flat', 'wide', 'key', 'ears', 'boards']
export const HOODS = ['flat', 'tri']

/** What frames a window or a door on the wall. `boards` is for timber houses and uses paint. */
export function surround(ctx, wall, o, colour, kind) {
  if (kind === 'none') return
  const [l, r, b, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h]
  const boards = kind.endsWith('boards')
  const door = kind.startsWith('door')
  const builder = boards ? ctx.paint : ctx.plaster
  const put = (s0, s1, y0, y1, d) => builder.box(wall, s0, s1, y0, y1, 0, d, colour)
  if (kind === 'sill') {
    ctx.paint.box(wall, l - 0.05, r + 0.05, b - 0.05, b, 0, 0.1, rgb('#6f757a'))
  } else {
    const k = boards ? 0.12 : kind === 'wide' ? 0.32 : 0.16
    put(l - k, l, b, t, 0.045)
    put(r, r + k, b, t, 0.045)
    put(l - k, r + k, t, t + k, 0.05)
    if (!door) put(l - k - 0.05, r + k + 0.05, b - 0.11, b, 0.15)
  }
  if (boards) put(l - 0.2, r + 0.2, t + 0.12, t + 0.17, 0.14)
  if (door) return
  if (boards) {
    put(l - 0.12, r + 0.12, b - 0.27, b - 0.11, 0.03)
  }
  if (kind === 'key') {
    put(o.s - 0.12, o.s + 0.12, t - 0.02, t + 0.3, 0.11)
  }
  if (kind === 'ears') {
    put(l - 0.24, l - 0.16, t - 0.22, t + 0.16, 0.045)
    put(r + 0.16, r + 0.24, t - 0.22, t + 0.16, 0.045)
    put(l - 0.12, l + 0.02, b - 0.3, b - 0.11, 0.1)
    put(r - 0.02, r + 0.12, b - 0.3, b - 0.11, 0.1)
  }
  const [s, d] = kind === 'sill' ? [0.03, 0.08] : [0.17, 0.13]
  ctx.snow.box(wall, l - s, r + s, b, b + 0.035, 0, d, SNOW)
}

/** Open shutters beside a window. */
export function shutters(ctx, wall, o, colour) {
  for (const side of [-1, 1]) {
    const from = o.s + side * (o.w / 2 + 0.17)
    const [s0, s1] = [from, from + side * o.w * 0.48].sort((a, b) => a - b)
    ctx.paint.box(wall, s0, s1, o.y, o.y + o.h, 0, 0.045, colour)
    for (const [k0, k1] of [[0.07, 0.47], [0.53, 0.93]]) ctx.paint.box(wall, s0 + 0.07, s1 - 0.07, o.y + o.h * k0, o.y + o.h * k1, 0.045, 0.065, colour)
  }
}
