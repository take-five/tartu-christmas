import * as THREE from 'three'
import { rng } from '../random.js'
import { SNOW } from '../city/building.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { flatRoof } from './parts/building.js'
import { openSides, ringOf } from './parts/blocks.js'
import { leftToRight } from './parts/frames.js'
import { mainFront } from './chemicum/front.js'
import { BLOCKS, FOOT, LECTURE, PIPES, SKYLIGHTS, at } from './chemicum/plan.js'
import { dress } from './chemicum/walls.js'

// Chemicum, the Institute of Chemistry of the University of Tartu at Ravila 14a, from 2009. The outline and the heights are from the 3D building
// model of the Land Board. The walls are from "Chemicum Tartus.jpg" (2024) on Wikimedia Commons, from the news of chem.ut.ee (2026) and
// from photos of Ravila street on Mapillary (2018, 2022). All were only looked at.
export const ids = [5694364]

const PURPLE = rgb('#3d2528')
const RIB = rgb('#4b2e31')
const EDGE = rgb('#55585c')
const PIPE = rgb('#a9afb3')

export const keepOut = () => [ringOf(at, { u: [-6, 63], v: [-37.5, 60] })]

/** The lecture hall has walls of dark red metal with upright ribs. */
function lectureHall({ ctx, near }) {
  const { ring, top } = LECTURE
  ring.forEach((p, i) => {
    // The ring goes round so that the next corner is on the left of a viewer.
    const w = leftToRight(p, ring[(i + 1) % ring.length])
    ctx.metal.box(w, 0, w.length, FOOT, top, -0.1, 0, PURPLE)
    if (near) for (let s = 0.2; s < w.length - 0.1; s += 0.45) ctx.metal.box(w, s, s + 0.12, FOOT, top - 0.1, 0, 0.06, RIB)
  })
  flatRoof(ctx, ring, top - 0.04, EDGE, { rim: 0.1, over: 0.08 })
  ctx.colliders.push({ ring })
}

function roofs({ ctx, near }) {
  for (const { name, u, v, y } of BLOCKS) if (name !== 'ground') flatRoof(ctx, ringOf(at, { u, v }), y[1] - 0.04, EDGE, { rim: 0.1, over: 0.06 })
  const sides = near ? 12 : 6
  const round = (builder, u, v, y, r, h, colour, cap) => {
    const [x, z] = at(u, v)
    const m = new THREE.Matrix4().makeTranslation(x, y + h / 2, z)
    builder.add(new THREE.CylinderGeometry(r, r, h, sides, 1, true), m, colour)
    ctx.snow.add(new THREE.CircleGeometry(r, sides).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y + h, z), cap)
  }
  for (const [u, v] of PIPES) round(ctx.metal, u, v, 55.1, 0.75, 1.9, PIPE, SNOW)
  if (near) for (const [u, v] of SKYLIGHTS) round(ctx.plaster, u, v, 38.3, 0.8, 0.6, PIPE, SNOW)
}

export function build(ctx, site) {
  const c = { ctx, near: !site.far, far: site.far, random: rng(site.id) }
  ctx.plaster.surface = surfaceValue(SURFACE.roughcast, 0.55)
  for (const block of BLOCKS) for (const part of openSides(at, block, BLOCKS)) dress(c, block, part)
  for (const { u, v, y } of BLOCKS) if (y[0] > FOOT) ctx.plaster.poly(ringOf(at, { u, v }).map(([x, z]) => [x, y[0], z]), [0, -1, 0], EDGE)
  mainFront(c)
  ctx.plaster.surface = 0
  lectureHall(c)
  roofs(c)
  for (const { name, u, v } of BLOCKS) if (!['slab', 'link'].includes(name)) ctx.colliders.push({ ring: ringOf(at, { u, v }) })
  for (const [u, v, y, power] of [[62.5, 7, 35.5, 14], [62, 22, 35, 9], [62.5, 41, 35.5, 14], [62, 54, 34, 7], [50, -41, 34, 12], [30, -13, 41, 12], [55, -4, 42, 12], [15, -4, 42, 10], [25, -34, 34, 8], [-8, 7, 35, 8], [-8, 41, 35, 8], [25, 24, 34, 7]]) {
    const [x, z] = at(u, v)
    ctx.field.add(x, y, z, '#ffe6c4', power, 14)
  }
}
