import { bridge, bridgeDeck } from './garden/bridge.js'
import { gate, gateRing } from './garden/gate.js'
import { inGarden } from './garden/outline.js'
import { rotunda, rotundaFloor } from './garden/rotunda.js'

// The botanical garden of the university on Lai. The trees, bushes and lamps are in data/streets/botaanikaaed.json.
const [BRIDGE, ROTUNDA, GATE] = [220630720, 421173833, 1422900164]
export const ids = [BRIDGE, ROTUNDA, GATE]

const PARTS = {
  [BRIDGE]: { build: bridge, deck: bridgeDeck },
  [ROTUNDA]: { build: rotunda, deck: rotundaFloor },
  [GATE]: { build: gate, keepOut: () => [gateRing] },
}

export const build = (ctx, site) => PARTS[site.id].build(ctx, site)
export const deck = (site) => PARTS[site.id].deck?.(site)
export const keepOut = (site) => PARTS[site.id].keepOut?.(site) ?? []

const isInside = ({ line }) => line.some((p, i) => i && inGarden((p[0] + line[i - 1][0]) / 2, (p[1] + line[i - 1][1]) / 2))
/** The narrow ways between the beds in front of the palm house. */
const amongBeds = ({ line }) => line.every(([x, z]) => x > -106.5 && x < -62 && z > -452 && z < -408)

/** The map has the wide paths of the garden as service roads. Cars don't use them. */
export const roads = (list) => list.map((r) => {
  if (r.area || !isInside(r)) return r
  if (r.kind === 'service') return { ...r, kind: 'footway', width: 2.8 }
  return amongBeds(r) ? { ...r, idle: true } : r
})
