import { rng } from '../random.js'
import { ROOF, surfaceValue } from '../city/wallSurfaces.js'
import { altar } from './aleksandriChurch/altar.js'
import { arms } from './aleksandriChurch/arms.js'
import { WORN } from './aleksandriChurch/parts.js'
import { ALTAR, APSE, ARMS, DECK_RING, PORCH, heightAt } from './aleksandriChurch/plan.js'
import { porch } from './aleksandriChurch/porch.js'
import { tower } from './aleksandriChurch/tower.js'

// The Orthodox church of St Alexander, Sõbra 19a, from 1914. The outline and the heights of the walls are from the 3D building model of the
// Land Board. The rest was measured in photos on Wikimedia Commons ("Tartu Aleksandri kirik.jpg", "Tartu Pühade Aleksandrite Kirik.JPG",
// "Karlova, Sõbra tänav 19A, St. Alexander's Church.JPG" and "St. Alexander's Orthodox Church, Tartu.jpg", 2024). The new roofs and domes of
// copper are from photos of ERR from July 2026. All were only looked at.
export const ids = [722166]

/** The player goes up both stairs to the hall in front of the main door. */
export const deck = () => ({ ring: DECK_RING, height: heightAt })
export const keepOut = () => [[[336, 1744], [374, 1744], [374, 1776], [336, 1776]]]

export function build(ctx, site) {
  const c = { ctx, near: !site.far, random: rng(site.id) }
  ctx.plaster.surface = WORN
  ctx.roof.surface = surfaceValue(ROOF.tin, 0.4)
  for (const part of [porch, arms, tower, altar]) part(c)
  ctx.plaster.surface = 0
  ctx.roof.surface = 0
  // Lamps in the yard light the church from below at night.
  for (const [x, y, z, power, reach] of [[338, 18, 1756, 14, 12], [338, 18, 1765, 14, 12], [345, 21, 1770, 11, 11], [345, 21, 1751, 11, 11], [372, 20, 1753, 13, 13], [372, 20, 1767, 13, 13], [369, 29, 1760, 14, 12], [345, 30, 1760, 13, 12], [357, 31, 1771, 9, 11], [357, 31, 1749, 9, 11]]) ctx.field.add(x, y, z, '#ffe0b4', power, reach)
  const { back, x1, z0, z1 } = PORCH
  const { x0, x1: east, north, south } = ARMS
  ctx.colliders.push({ ring: [[back, z0], [x1, z0], [x1, z1], [back, z1]] })
  ctx.colliders.push({ ring: [[x0, north], [east, north], [east, ALTAR.z0], [ALTAR.x, ALTAR.z0], [ALTAR.x, ALTAR.z1], [east, ALTAR.z1], [east, south], [x0, south]] })
  ctx.colliders.push({ x: APSE.at[0], z: APSE.at[1], r: APSE.r })
}
