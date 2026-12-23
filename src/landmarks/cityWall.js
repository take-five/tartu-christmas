import { faceNormal } from '../city/building.js'
import { edge } from '../geo/polygon.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { SNOW, plain } from './masonry.js'

// `top` lists [metres along the line, scene height]. The first wall and the last
// one are measured on the surface model. Trees hide the second wall there, so
// its height is an estimate: a ruin a little above the ground behind it.
const WALLS = {
  1418996447: { half: 0.6, top: [[0, 3.1], [46, 3.1], [46, 2.2], [48.5, 1.9], [51, 1.1], [55, 0.2], [59, -1.6]], tiles: [1.5, 46], buttress: 27 },
  1418996446: { half: 0.55, top: [[0, 2.2], [6, 1.6], [13, 1.9], [20, 1.2], [29, 1.5], [38.9, 0.7]] },
  1419108920: { half: 0.35, top: [[0, 0.35], [6, -0.45], [16, -0.7], [27.9, -0.4]], slabs: true },
}
export const ids = Object.keys(WALLS).map(Number)

const MORTAR = rgb('#a3978a')
const STONES = ['#b3aeaa', '#c4bcb5', '#a19b98', '#b99f97', '#cfc6bc', '#a8a29a'].map(rgb)
const BRICK = rgb('#a35f48')
const TILE = rgb('#b5583a')
const TILE_DARK = rgb('#8d4029')
const SLATE = rgb('#5b5a5a')

export function build(ctx, site) {
  const near = !site.far
  const random = rng(site.id)
  const { half, top, tiles, slabs, buttress } = WALLS[site.id]
  const { a, dir, normal, length } = edge(site.ring, 0)
  const centre = wallFrame(a, dir, normal, 0)
  // Both sides are walls that look outwards from the centre line.
  const back = { r: centre.r.map((v) => -v), n: centre.n.map((v) => -v), at: (s, y, d = 0) => centre.at(length - s, y, -d) }
  const sides = [{ wall: centre, along: (s) => s }, { wall: back, along: (s) => length - s }]
  const heightAt = (s) => {
    const k = top.findIndex(([at]) => at > s)
    if (k < 1) return top.at(-1)[1]
    const [[s0, y0], [s1, y1]] = [top[k - 1], top[k]]
    return y0 + ((y1 - y0) * (s - s0)) / (s1 - s0)
  }
  const end = Math.min(length, top.at(-1)[0])
  const groundAt = (wall, s, d) => {
    const [x, , z] = wall.at(s, 0, d)
    return site.ground(x, z)
  }

  const cuts = [...new Set([...top.map(([s]) => Math.min(s, end)), ...Array.from({ length: Math.ceil(end / 6) }, (_, i) => i * 6)])].sort((p, q) => p - q)
  for (let i = 1; i < cuts.length; i++) {
    const [s0, s1] = [cuts[i - 1], cuts[i]]
    const [y0, y1] = [heightAt(s0 + 1e-4), heightAt(s1 - 1e-4)]
    const bottom = Math.min(...sides.flatMap(({ wall, along }) => [s0, s1].map((s) => groundAt(wall, along(s), 3)))) - 0.6
    for (const sign of [1, -1]) {
      ctx.plaster.poly([centre.at(s0, bottom, sign * half), centre.at(s1, bottom, sign * half), centre.at(s1, y1, sign * half), centre.at(s0, y0, sign * half)], [centre.n[0] * sign, 0, centre.n[1] * sign], MORTAR)
    }
    if (!tiles || s0 >= tiles[1]) cap(ctx, centre, s0, s1, y0, y1, half, slabs)
    // A step in the height leaves an open end.
    const next = i + 1 < cuts.length ? heightAt(s1 + 1e-4) : bottom
    if (next < y1 - 0.05) endFace(ctx, centre, s1, next, y1, half, 1)
    if (i === 1) endFace(ctx, centre, s0, bottom, y0, half, -1)
  }
  if (near) for (const { wall, along } of sides) stones(ctx, random, wall, length, half, (s) => along(s) > end ? -99 : heightAt(along(s)), (s) => groundAt(wall, s, 2.5))
  if (tiles) tileRoof(ctx, near, centre, tiles, top[0][1], half)
  if (buttress) {
    const { wall, along } = sides[1]
    const [s, y] = [along(buttress), top[0][1]]
    const foot = groundAt(wall, s, 2.5) - 0.6
    ctx.plaster.box(wall, s - 0.75, s + 0.75, foot, y - 0.1, half, half + 0.55, MORTAR)
    if (near) stones(ctx, random, { ...wall, at: (t, h, d) => wall.at(t + s - 0.75, h, d + 0.55) }, 1.5, half, () => y - 0.1, () => foot + 0.6)
    for (const side of [-1, 1]) {
      const points = [wall.at(s + side * 1.05, y - 0.1, 0), wall.at(s + side * 1.05, y - 0.1, half + 0.85), wall.at(s, y + 0.75, half + 0.85), wall.at(s, y + 0.75, 0)]
      ctx.roof.poly(points, faceNormal(points), TILE)
    }
    ctx.wood.poly([wall.at(s - 0.9, y - 0.08, half + 0.8), wall.at(s + 0.9, y - 0.08, half + 0.8), wall.at(s, y + 0.68, half + 0.8)], [wall.n[0], 0, wall.n[1]], rgb('#3d2c22'))
  }
  for (let s = 0.6; s < end; s += 1.2) {
    const [x, , z] = centre.at(s, 0)
    ctx.colliders.push({ x, z, r: half + 0.3 })
  }
}

function endFace(ctx, wall, s, y0, y1, half, sign) {
  ctx.plaster.poly([wall.at(s, y0, -half), wall.at(s, y0, half), wall.at(s, y1, half), wall.at(s, y1, -half)], [wall.r[0] * sign, 0, wall.r[1] * sign], MORTAR)
}

/** Snow on the broken top. The garden wall has stone slabs under it. */
function cap(ctx, wall, s0, s1, y0, y1, half, slabs) {
  const over = half + (slabs ? 0.14 : 0.02)
  const at = (s, y, d) => wall.at(s, y, d)
  const layer = (builder, low, high, colour) => {
    builder.poly([at(s0, y0 + high, -over), at(s1, y1 + high, -over), at(s1, y1 + high, over), at(s0, y0 + high, over)], [0, 1, 0], colour)
    for (const sign of [1, -1]) builder.poly([at(s0, y0 + low, sign * over), at(s1, y1 + low, sign * over), at(s1, y1 + high, sign * over), at(s0, y0 + high, sign * over)], [wall.n[0] * sign, 0, wall.n[1] * sign], colour)
  }
  if (slabs) layer(ctx.plaster, 0, 0.07, SLATE)
  layer(ctx.snow, slabs ? 0.07 : 0, slabs ? 0.17 : 0.1, SNOW)
}

/** Rows of uneven field stones, with bricks in some of the gaps. */
function stones(ctx, random, wall, length, half, top, foot) {
  const out = [wall.n[0], 0, wall.n[1]]
  const row = 0.52
  for (let k = -20; k < 20; k++) {
    for (let s = 0.1 + random() * 0.4; s < length - 0.2;) {
      const w = random.range(0.42, 0.95)
      const [cx, cy] = [s + w / 2, (k + 0.5) * row + random.range(-0.05, 0.05)]
      const h = row * random.range(0.8, 1.05)
      s += w + 0.03
      if (cx + w / 2 > length || cy + h / 2 > top(cx) || cy + h / 2 < foot(cx)) continue
      if (random() < 0.12) {
        plain(ctx.plaster, wall, cx - 0.15, cx + 0.15, cy - 0.05, cy + 0.05, BRICK, half + 0.02)
        continue
      }
      // Eight corners on a rounded box look like a worn boulder.
      const points = Array.from({ length: 8 }, (_, i) => {
        const a = ((i + 0.5 + random.range(-0.2, 0.2)) / 8) * Math.PI * 2
        const round = (v) => Math.sign(v) * Math.abs(v) ** 0.7
        return wall.at(cx + (round(Math.cos(a)) * w) / 2, cy + (round(Math.sin(a)) * h) / 2, half + (k % 2 ? 0.025 : 0.035))
      })
      const light = random.range(0.85, 1.1)
      ctx.plaster.poly(points, out, random.pick(STONES).map((v) => v * light))
    }
  }
}

function tileRoof(ctx, near, wall, [s0, s1], y, half) {
  const [eave, rise] = [half + 0.35, 0.75]
  for (const sign of [1, -1]) {
    const face = [wall.at(s0, y - 0.1, sign * eave), wall.at(s1, y - 0.1, sign * eave), wall.at(s1, y + rise, 0), wall.at(s0, y + rise, 0)]
    ctx.roof.poly(face, faceNormal(face), TILE)
    const out = [wall.n[0] * sign, 0, wall.n[1] * sign]
    ctx.paint.poly([wall.at(s0, y - 0.18, sign * eave), wall.at(s1, y - 0.18, sign * eave), wall.at(s1, y - 0.08, sign * eave), wall.at(s0, y - 0.08, sign * eave)], out, TILE_DARK)
    ctx.wood.poly([wall.at(s0, y - 0.18, sign * eave), wall.at(s1, y - 0.18, sign * eave), wall.at(s1, y - 0.1, sign * half), wall.at(s0, y - 0.1, sign * half)], [0, -1, 0], TILE_DARK)
    // Tile ends show under the snow along the eaves.
    if (near) for (let s = s0 + 0.12; s < s1; s += 0.26) ctx.paint.poly([wall.at(s - 0.09, y - 0.2, sign * (eave + 0.02)), wall.at(s + 0.09, y - 0.2, sign * (eave + 0.02)), wall.at(s + 0.09, y - 0.06, sign * (eave + 0.02)), wall.at(s - 0.09, y - 0.06, sign * (eave + 0.02))], out, TILE)
  }
  for (const [s, sign] of [[s0, -1], [s1, 1]]) ctx.wood.poly([[y - 0.1, -eave], [y - 0.1, eave], [y + rise, 0]].map(([h, d]) => wall.at(s + sign * 0.01, h, d)), [wall.r[0] * sign, 0, wall.r[1] * sign], TILE_DARK)
}
