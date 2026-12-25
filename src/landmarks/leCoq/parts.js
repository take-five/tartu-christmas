import * as THREE from 'three'
import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { face } from '../parts/building.js'
import { leftToRight } from '../parts/frames.js'
import { bar } from '../parts/span.js'
import { windowWall } from '../parts/windowWall.js'

export const RED = rgb('#9c4a30')
export const YELLOW = rgb('#d6a552')
export const ORANGE = rgb('#b9713c')
export const DARK = rgb('#1d1f22')
export const FRAME = rgb('#6d625a')
export const TIN = rgb('#aeb4b8')
export const RUST = rgb('#7d3220')
export const CONCRETE = rgb('#a5a49c')
export const LAMP = [2.2, 1.6, 0.9]
const NET = rgb('#8d9498')

const BRICK = surfaceValue(SURFACE.brick, 0.4)

/** Brick with windows. Places count from the left end. */
export function brick(c, w, [x0, x1, y0, y1], openings, colour, options = {}) {
  c.ctx.plaster.surface = BRICK
  windowWall(c.ctx, w.raw, [x0, x1, y0, y1], openings, colour, { far: !c.near, random: c.random, frame: FRAME, lit: 0.12, ...options })
}
export function brickFace(c, w, x0, x1, y0, y1, colour, d = 0) {
  c.ctx.plaster.surface = BRICK
  face(c.ctx.plaster, w, x0, x1, y0, y1, colour, d)
}
export function brickBox(c, w, x0, x1, y0, y1, d, colour, options) {
  c.ctx.plaster.surface = BRICK
  c.ctx.plaster.box(w, x0, x1, y0, y1, 0, d, colour, options)
}

/** Rows of small bricks that stand out below the edge of a roof. */
export function corbels(c, w, x0, x1, top, colour) {
  brickBox(c, w, x0, x1, top - 0.45, top, c.near ? 0.24 : 0.04, colour)
  if (!c.near) return
  brickBox(c, w, x0, x1, top - 1.5, top - 1.4, 0.08, colour)
  for (let s = x0 + 0.2; s < x1 - 0.1; s += 0.62) brickBox(c, w, s, s + 0.26, top - 1.05, top - 0.45, 0.15, colour)
}

/** A part of the works with a level roof. `skins` are [top, colour, brick] from below. `sides` leaves out walls that nobody sees. */
export function prism(c, ring, foot, skins, { sides = ring.map(() => true) } = {}) {
  const top = skins.at(-1)[0]
  c.ctx.snow.concave(ring.map(([x, z]) => [x, top, z]), [0, 1, 0], SNOW)
  const walls = ring.map((p, i) => leftToRight(p, ring[(i + 1) % ring.length]))
  walls.forEach((w, i) => {
    if (!sides[i]) return
    let from = foot
    for (const [to, colour, bricks = true] of skins) {
      c.ctx.plaster.surface = bricks ? BRICK : surfaceValue(SURFACE.plaster, 0.3)
      face(c.ctx.plaster, w, 0, w.length, from, to, colour)
      from = to
    }
    if (c.near) c.ctx.metal.box(w, 0, w.length, top - 0.18, top + 0.12, 0, 0.1, DARK, { topColour: SNOW })
  })
  return walls
}

const lift = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)

/** A steel tank for malt or beer with a cone or a dome as its lid, and a railing around the top. */
export function tank({ ctx, near }, [x, z], r, y0, y1, colour, { cone = 0.35, rails = true, legs = 0 } = {}) {
  const sides = near ? 20 : 8
  ctx.metal.add(new THREE.CylinderGeometry(r, r, y1 - y0, sides, 1, true), lift(x, (y0 + y1) / 2, z), colour)
  ctx.metal.add(new THREE.CylinderGeometry(r * 0.25, r, r * cone, sides, 1, true), lift(x, y1 + (r * cone) / 2, z), colour)
  ctx.snow.add(new THREE.CircleGeometry(r * 0.26, sides).rotateX(-Math.PI / 2), lift(x, y1 + r * cone, z), SNOW)
  const around = (k, radius, y) => [x + Math.cos((k * Math.PI) / 4) * radius, y, z + Math.sin((k * Math.PI) / 4) * radius]
  if (legs) {
    ctx.metal.add(new THREE.CylinderGeometry(r, r * 0.3, 1.4, sides, 1, true), lift(x, y0 - 0.7, z), colour)
    for (let k = 0; k < 8; k += 2) bar(ctx.metal, around(k, r * 0.9, y0 - legs), around(k, r * 0.9, y0), 0.08, NET)
  }
  if (!near || !rails) return
  for (let k = 0; k < 8; k++) {
    bar(ctx.metal, around(k, r * 1.05, y1 - 0.1), around(k, r * 1.05, y1 + 1.1), 0.025, NET)
    for (const h of [0.6, 1.1]) bar(ctx.metal, around(k, r * 1.05, y1 + h), around(k + 1, r * 1.05, y1 + h), 0.02, NET)
  }
}

/** A round chimney of brick with iron bands. */
export function chimney(c, walls, y0, y1, colour, bands) {
  for (const w of walls) {
    brickFace(c, w, 0, w.length, y0, y1, colour)
    for (const [y, h, d] of c.near ? bands : []) brickBox(c, w, -d * 0.2, w.length + d * 0.2, y, y + h, d, colour)
  }
  c.ctx.metal.poly(walls.map((w) => w.at(0, y1)), [0, 1, 0], DARK)
}
