import { rng } from '../random.js'
import { courtyard, link } from './ellerSchool/courtyard.js'
import { newBlock } from './ellerSchool/newBlock.js'
import { oldSchool } from './ellerSchool/oldSchool.js'
import { LINK, NEW, NICHE, at, courtyardFloors, courtyardGrades } from './ellerSchool/plan.js'

/**
 * Heino Elleri Muusikakool on Lossi 15: the brick block from 2014, and the old house on the street with the glass hall between them.
 * The third house of the school, in the west, is an ordinary house with a file in data/fronts.
 */
const [BLOCK, OLD] = [30230717, 30222617]
export const ids = [BLOCK, OLD]
export const floors = ({ id }) => (id === BLOCK ? courtyardFloors() : [])
export const grades = ({ id }) => (id === BLOCK ? courtyardGrades() : [])

export function build(ctx, site) {
  const c = { ground: site.ground, far: site.far, random: rng(site.id) }
  if (site.id === OLD) {
    ctx.colliders.push({ ring: site.ring })
    oldSchool(ctx, c)
    link(ctx, c)
    return
  }
  const { s1, t0 } = NEW
  ctx.colliders.push({ ring: [[0, 0], [0, t0], [s1, t0], [s1, 0], [NICHE.s1, 0], [NICHE.s1, NICHE.t0], [LINK.s1, NICHE.t0], [LINK.s1, 0]].map((p) => at(...p)) })
  newBlock(ctx, c)
  courtyard(ctx, c)
}
