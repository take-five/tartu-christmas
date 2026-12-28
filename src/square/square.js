import { createIceMaterial } from '../city/ground.js'
import { inside } from '../geo/polygon.js'
import { breath } from '../render/loading.js'
import { createContext } from '../tiles/buildTile.js'
import { createSteam } from '../weather/snowfall.js'
import { place } from './layout.js'
import { addMarket } from './market/market.js'
import { createGoodsMaterial } from './market/material.js'
import { StandDetails } from './market/StandDetails.js'
import { addFountain, addLanterns, addLightStrings } from './props.js'
import { addRink, rinkLevel } from './rink.js'
import { Sight } from './sight.js'
import { createTree, trimTree } from './tree.js'
import * as THREE from 'three'

/** Distance from the middle line to the facade on one side, or null in a street opening. */
function facadeAt(city, u, side) {
  for (let v = 8; v < 27; v += 0.25) {
    const [x, z] = place(u, v * side)
    if (city.buildingLookup.at(x, z).some((b) => inside(b.ring, x, z))) return v
  }
  return null
}

/** The two ends of each string on the facades, at a height above the street there. */
export function lightStringAnchors(city) {
  const { ground } = city.terrain
  const anchors = []
  for (let u = -25; u < 104; u += 8.5) {
    const [n, s] = [facadeAt(city, u, -1), facadeAt(city, u, 1)]
    if (n === null || s === null) continue
    const [a, b] = [place(u, -n + 0.1), place(u, s - 0.1)]
    anchors.push([[a[0], ground(...a) + 11.2, a[1]], [b[0], ground(...b) + 9.2, b[1]]])
  }
  return anchors
}

/** The market, the tree, the rink and their visitors. This part is always loaded. A `plain` one has fewer triangles, and houses hide it. */
export async function createSquare(field, materials, city, plain = false) {
  const market = new THREE.Group()
  const { ground } = city.terrain
  const sight = new Sight(city.buildingLookup)
  const ctx = { ...createContext({ plain }), field, stands: [] }
  const ice = createIceMaterial(field, materials)
  const twigs = createTree(ctx, market, ground)
  trimTree(ctx, ground)
  addFountain(ctx, ground)
  addRink(ctx, market, ice, ground)
  addMarket(ctx, ground)
  await breath()
  addLanterns(ctx, ground)
  addLightStrings(ctx, market, lightStringAnchors(city))
  await breath()
  city.magic?.square(ctx, market)
  field.addLights('square', field.lights)
  for (const [name, builder] of Object.entries(ctx.builders)) {
    if (!builder.index.length) continue
    const mesh = builder.mesh(materials[name], { cast: !['glow', 'pane', 'window', ...(city.magic?.quiet ?? [])].includes(name), receive: name !== 'glow' })
    if (name === 'pane') mesh.renderOrder = 2
    market.add(mesh)
  }
  const bulbs = new THREE.Points(ctx.bulbs.geometry(), materials.bulbs)
  bulbs.renderOrder = 3
  bulbs.frustumCulled = false
  const steam = createSteam(field, ctx.steam)
  const stands = new StandDetails(ctx.stands, createGoodsMaterial(field), { plain })
  market.add(bulbs, steam, stands.group)

  const follow = (eye) => {
    sight.update(eye)
    market.visible = sight.market && !(plain && sight.isHidden)
    if (!market.visible) return
    stands.update(eye)
    twigs.update(eye)
  }
  return { ice, iceLevel: rinkLevel(ground), steam: steam.material, colliders: ctx.colliders, vendors: ctx.vendors, sight, objects: [market], follow }
}
