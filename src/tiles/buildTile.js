import { addBarrier } from '../city/barriers.js'
import { addBuilding, frontBase } from '../city/building.js'
import { addThing } from '../city/streets/things.js'
import { addDeck, addStairs } from '../city/crossings.js'
import { addBed } from '../city/flowerBeds.js'
import { addBench, addCourt, addStatue } from '../city/furniture.js'
import { groundMesh } from '../city/groundMesh.js'
import { addLamp } from '../city/lampPosts.js'
import { addDeckMarks } from '../city/markings/deckMarks.js'
import { MeshBuilder } from '../geo/MeshBuilder.js'
import { boxOf } from '../geo/Lookup.js'
import { crownBase, spruceCollider } from '../city/spruce/size.js'
import { inside } from '../geo/polygon.js'
import { Bulbs } from '../light/Bulbs.js'
import { LightList } from '../light/LightList.js'
import { addBoat } from '../river/boats.js'
import { addCarPark } from '../parking/addCarPark.js'
import { addQuay } from '../river/quayWall.js'
import { modelOf } from '../statues/model.js'
import { guestPlaces } from '../windowGuests/places.js'
import { addTown } from '../town/addTown.js'
import { ROOF } from '../city/wallSurfaces.js'
import { frontColliders } from './fronts.js'
import { TILE } from './grid.js'
import { lifted } from './lifted.js'

export const SOLID = ['plaster', 'roof', 'snow', 'wood', 'paint', 'metal', 'fabric', 'glow', 'pane', 'brick', 'printed', 'hedge']
// A distant tile has fewer draw calls when small parts share the snow material, which is plain apart from a
// small relief. That material takes a vertex colour above 1 as light, and lamp glass has such colours.
const [SNOW, ROOF_SNOW, SLICK_SNOW] = [[0.78, 0.82, 0.9], 0.72, 0.35]
const SURFACED = ['plaster', 'roof', 'hedge']
const MERGED = ['wood', 'metal', 'fabric', 'paint', 'glow', 'hedge']

/** Parts of a wall that stand out by less than this are flat in a plain tile, in metres. */
const THIN = 0.12

/** `plain` is for devices with a slow graphics chip: small parts have fewer triangles. A plain tile far away has flat windows. */
export function createContext({ merged = false, plain = false } = {}) {
  const builders = Object.fromEntries(SOLID.filter((n) => !merged || !MERGED.includes(n)).map((n) => [n, new MeshBuilder({ surfaces: SURFACED.includes(n), thin: plain ? THIN : 0 })]))
  builders.window = new MeshBuilder({ windows: true })
  const stand = merged ? Object.fromEntries(MERGED.map((n) => [n, builders.snow])) : {}
  return { ...builders, ...stand, builders, plain, flush: plain && merged, field: new LightList(), bulbs: new Bulbs(), colliders: [], vendors: [], steam: [], figures: [], trees: [] }
}

/** Height of the lowest floor. Measured roofs have their own base. */
export function baseOf(building, ground) {
  if (building.roof) return building.base
  return frontBase(building.ring, ground) ?? Math.max(...building.ring.map(([x, z]) => ground(x, z)))
}

function placeBuilding(ctx, building, city, near) {
  const { ground } = city.terrain
  const base = baseOf(building, ground)
  const build = () => lifted(ctx, base, () => addBuilding(ctx, building, { ...city.around(building.ring), near, signs: near ? city.signsOf(building) : [], texts: city.labels.signs, ground: (x, z) => ground(x, z) - base }))
  if (city.magic) city.magic.house(ctx, { base, building, near, around: city.around(building.ring) }, build)
  else build()
}

/** Landmarks work with real heights. */
function landmark(ctx, { module, ...item }, near, magic) {
  const site = { ...item, far: !near }
  const from = ctx.colliders.length
  const build = () => module.build(ctx, site)
  if (magic) magic.landmark(ctx, site, build)
  else build()
  const decks = [module.deck?.(site) ?? []].flat()
  if (!decks.length) return
  // A railing does not stop a person who walks under the bridge.
  const low = Math.min(...decks.flatMap(({ ring, height }) => ring.map(([x, z]) => height(x, z)))) - 1
  for (const c of ctx.colliders.slice(from)) if (c.y0 === undefined && c.y1 === undefined) c.y0 = low
}

function water(ctx, city, tx, tz) {
  const { bed, level, ponds } = city.terrain
  const [x0, z0] = [tx * TILE, tz * TILE]
  const up = [0, 1, 0]
  let wet = false
  for (let x = 0; x <= TILE && !wet; x += 4) for (let z = 0; z <= TILE && !wet; z += 4) wet = bed(x0 + x, z0 + z) < level
  if (wet) ctx.water.poly([[x0, level, z0], [x0 + TILE, level, z0], [x0 + TILE, level, z0 + TILE], [x0, level, z0 + TILE]], up, [1, 1, 1])
  for (const { ring, height } of ponds) {
    if (!inside([[x0, z0], [x0 + TILE, z0], [x0 + TILE, z0 + TILE], [x0, z0 + TILE]], ...ring[0])) continue
    ctx.water.concave(ring.map(([x, z]) => [x, height, z]), up, [1, 1, 1])
  }
}

/**
 * Everything that stands in one tile, without any use of the DOM.
 * `places` are the cafes whose guests the page can show, see windowGuests/places.js.
 * `lights` and `colliders` are equal for near and far, so only the look changes. `fronts` are more obstacles for the player, only near.
 * `city.magic` changes the shapes of the houses in the snow globe, see src/globe/magic.
 */
export function buildTile(tx, tz, near, city, plain = false) {
  const ctx = Object.assign(createContext({ merged: !near, plain }), { modelOf })
  ctx.water = ctx.builders.water = new MeshBuilder()
  const { ground } = city.terrain
  const of = (kind) => city.of(kind, tx, tz)

  for (const site of of('landmarks')) landmark(ctx, { ...site, house: site.outside ? city.town?.houseOf(site) : undefined }, near, city.magic)
  for (const b of of('buildings')) placeBuilding(ctx, b, city, near)
  for (const deck of of('decks')) if (!deck.landmark) addDeck(ctx, deck, city.terrain, near)
  for (const marks of city.markings?.onDecks(tx, tz) ?? []) addDeckMarks(ctx, marks, city.terrain)
  for (const stairs of of('stairs')) addStairs(ctx, stairs, near)
  for (const barrier of of('barriers')) addBarrier(ctx, barrier, city, near)
  for (const piece of of('quayPieces')) addQuay(ctx, piece, city.terrain, near)
  for (const entrance of of('carParks')) addCarPark(ctx, entrance, near)
  for (const boat of of('boats')) addBoat(ctx, boat, near)
  for (const statue of of('statues')) addStatue(ctx, statue, ground, near)
  for (const thing of of('things')) addThing(ctx, thing, ground, near)
  for (const { ring } of of('beds')) addBed(ctx, ring, ground, near)
  for (const court of of('courts')) addCourt(ctx, court, ground, near)
  for (const bench of of('benches')) addBench(ctx, bench, city, near)
  for (const lamp of of('lamps')) addLamp(ctx, lamp, ground, near)
  water(ctx, city, tx, tz)
  const more = addTown(ctx, city, tx, tz, near, lifted)

  const trees = [...of('trees'), ...more, ...ctx.trees].map(([x, z, height, crown, conifer]) => ({ x, y: ground(x, z), z, height, crown, conifer: Boolean(conifer) }))
  for (const t of trees) if (t.conifer) t.base = crownBase(t, city)
  for (const t of trees) ctx.colliders.push({ x: t.x, z: t.z, r: t.conifer ? spruceCollider(t) : t.height > 12 ? 0.4 : 0.25 })

  city.magic?.tile(ctx, { near, tx, tz, trees })

  const houses = city.town?.at(tx * TILE + 1, tz * TILE + 1)?.of('houses', tx, tz) ?? []
  const outlines = [...[...of('buildings'), ...houses].map(({ ring }) => ring), ...ctx.colliders.flatMap(({ ring }) => (ring ? [ring] : []))]
  const wallsAt = (x, z) => {
    const ring = outlines.find((r) => inside(r, x, z))
    return ring ? [ring] : null
  }
  const places = near && ctx.window.index.length ? guestPlaces(ctx.window.arrays(), { wallsAt, ground }) : []

  figuresLast(ctx)
  if (!near) mergeRoofs(ctx.builders)

  const parts = {}
  for (const [name, builder] of Object.entries(ctx.builders)) if (builder.index.length) parts[name] = withSphere(builder.arrays())
  city.magic?.sort(parts, ctx.figures)
  parts.ground = withSphere(groundMesh(city.terrain, tx, tz, near ? 2 : 8))
  if (ctx.bulbs.position.length) parts.bulbs = withSphere(ctx.bulbs.arrays())
  // The box lets the walker skip distant walls quickly.
  const colliders = ctx.colliders.map((c) => (c.ring ? { ...c, box: boxOf(c.ring, 1) } : c))
  const fronts = near ? frontColliders(parts, outlines, (x, z) => city.terrain.walk(x, z, 50), ctx.figures) : []
  return { parts, lights: ctx.field.lights, colliders, fronts, trees, figures: ctx.figures, places }
}

/** A mesh without the triangles at its end is still one draw call, and Tiles.js leaves out statues that have their details. */
export function figuresLast({ builders, figures }) {
  for (const [name, builder] of Object.entries(builders)) {
    const own = figures.filter(({ spans }) => spans[name])
    if (!own.length) continue
    const { index } = builder
    let from = 0
    const [plain, last] = [[], []]
    const copy = (to, a, b) => {
      for (let i = a; i < b; i++) to.push(index[i])
    }
    for (const { spans } of own) {
      const [start, count] = spans[name]
      copy(plain, from, start)
      spans[name] = [last.length, count]
      copy(last, start, start + count)
      from = start + count
    }
    copy(plain, from, index.length)
    for (const { spans } of own) spans[name][0] += plain.length
    for (const i of last) plain.push(i)
    builder.index = plain
  }
}

/** From afar a roof is mostly snow with some tile colour, so it can share the mesh of the snow. */
function mergeRoofs(builders) {
  const { roof, snow } = builders
  const first = snow.position.length / 3
  const push = (to, from) => {
    for (const v of from) to.push(v)
  }
  for (const list of ['position', 'normal', 'uv']) push(snow[list], roof[list])
  push(snow.color, roof.color.map((v, i) => {
    const share = Math.floor(roof.surf[Math.floor(i / 3) * 2]) === ROOF.slick ? SLICK_SNOW : ROOF_SNOW
    return v * (1 - share) + SNOW[i % 3] * share
  }))
  push(snow.index, roof.index.map((i) => i + first))
  delete builders.roof
}

/** The page needs a sphere around each mesh to skip meshes out of view. The worker has more time for it. */
function withSphere(arrays) {
  const { position } = arrays
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]
  for (let i = 0; i < position.length; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i])
    high[i % 3] = Math.max(high[i % 3], position[i])
  }
  const centre = low.map((v, i) => (v + high[i]) / 2)
  return { arrays, sphere: [...centre, Math.hypot(...high.map((v, i) => v - centre[i]))] }
}
