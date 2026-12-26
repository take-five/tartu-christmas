import * as THREE from 'three'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { rinkFloor } from '../../square/rink.js'
import { addFigure } from '../../statues/addFigure.js'
import { bench, extruded, pillow, section } from '../bench.js'
import { FURNITURE } from './furniture.js'
import { PLANTS } from './plants.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#1d2022')
const STEEL = rgb('#8d9296')
const LAMP_GREY = rgb('#6f767b')
const CONCRETE = rgb('#8b8882')
const PLANK = rgb('#4b3527')
const ORANGE = rgb('#d8641c')
const ARROW = rgb('#7a3b22')
const BRONZE = rgb('#5f574e')
const PATINA = rgb('#75847c')
const GRANITE = rgb('#8a7468')

const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)
const lathe = (points, segments) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments)

const ROUND_BIN = lathe([[0.2, 0], [0.22, 0.04], [0.22, 0.86], [0.16, 0.9], [0.15, 0.8]], 10)
const BOLLARD = lathe([[0.1, 0], [0.1, 0.72], [0.13, 0.78], [0.08, 0.9], [0, 0.92]], 8)
const STONE_BOLLARD = lathe([[0.27, 0], [0.31, 0.16], [0.24, 0.34], [0.1, 0.42], [0, 0.43]], 9)
const PLANTER = lathe([[0.42, 0], [0.48, 0.05], [0.48, 0.92], [0.41, 0.94], [0.4, 0.8], [0, 0.8]], 12)
const TWIGS = new THREE.IcosahedronGeometry(0.4, 1).scale(1, 0.55, 1)
const MANHOLE = new THREE.CircleGeometry(0.33, 12).rotateX(-Math.PI / 2)
const MANHOLE_RING = new THREE.RingGeometry(0.33, 0.39, 12).rotateX(-Math.PI / 2)
const BOWL = lathe([[0.05, 0.16], [0.3, 0.05], [0.33, 0]], 10)
const POLE = new THREE.CylinderGeometry(0.05, 0.085, 6.2, 8, 1, true).translate(0, 3.1, 0)
const FAR_POLE = new THREE.CylinderGeometry(0.05, 0.085, 6.2, 4, 1, true).translate(0, 3.1, 0)
const GLOBE = new THREE.SphereGeometry(0.24, 10, 7)
const FAR_GLOBE = new THREE.OctahedronGeometry(0.24)
const GLOBE_POLE = new THREE.CylinderGeometry(0.035, 0.06, 3.9, 6, 1, true).translate(0, 1.95, 0)
const HOOK_POLE = lathe([[0.3, 0], [0.12, 0.5], [0.06, 1.1], [0.05, 4.3]], 6)
const HOOK = new THREE.TorusGeometry(0.28, 0.025, 4, 10, Math.PI).translate(0.28, 4.3, 0)
const HUNG_GLASS = lathe([[0.11, 0], [0.24, 0.5]], 6)
const HUNG_CAP = lathe([[0.3, 0.5], [0.08, 0.72], [0, 0.76]], 6)
const CHAIN_POST = lathe([[0.2, 0], [0.17, 0.75], [0.1, 0.9], [0, 0.92]], 6)
const SIGN_POLE = new THREE.CylinderGeometry(0.04, 0.05, 3.1, 6, 1, true).translate(0, 1.55, 0)

const BLUE = rgb('#1d4f9c')
const RED = rgb('#b3242a')
const WHITE = rgb('#dfe2e4')
const disc = (r, up, colour) => ({ colour, points: Array.from({ length: 14 }, (_, i) => [Math.cos((i / 7) * Math.PI) * r, up + Math.sin((i / 7) * Math.PI) * r]) })
const bar = (w, h, up, turn, colour) => ({ colour, points: [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [a * Math.cos(turn) - b * Math.sin(turn), up + a * Math.sin(turn) + b * Math.cos(turn)]) })
/** The plates of the road signs, from the back to the front. */
const SIGNS = {
  noEntry: [disc(0.3, 2.6, RED), bar(0.21, 0.05, 2.6, 0, WHITE)],
  noParking: [disc(0.3, 2.6, RED), disc(0.24, 2.6, BLUE), bar(0.25, 0.03, 2.6, -Math.PI / 4, RED)],
  crossing: [bar(0.3, 0.3, 2.6, 0, BLUE), { colour: WHITE, points: [[-0.22, 2.42], [0.22, 2.42], [0, 2.8]] }],
}
export const SIGN_NAMES = Object.keys(SIGNS)

/** Each builder gets the place on the ground as { x, y, z, frame, near } and the thing. The frame looks to `facing`. */
export const THINGS = {
  roundBin: { r: 0.25, build: (ctx, { x, y, z, near }) => {
    if (near) ctx.metal.add(ROUND_BIN, at(x, y, z), STEEL)
  } },
  squareBin: { r: 0.3, build: (ctx, { frame, near }) => {
    if (!near) return
    ctx.metal.box(frame, -0.24, 0.24, 0, 0.86, -0.24, 0.24, IRON, { back: true })
    ctx.metal.box(frame, -0.27, 0.27, 0.96, 1.02, -0.27, 0.27, IRON, { back: true })
    for (const s of [-0.23, 0.23]) ctx.metal.box(frame, s - 0.02, s + 0.02, 0.86, 0.96, -0.22, 0.22, IRON, { back: true })
  } },
  bollard: { r: 0.15, build: (ctx, { x, y, z, near }) => {
    if (near) ctx.metal.add(BOLLARD, at(x, y, z), IRON)
  } },
  stoneBollard: { r: 0.32, build: (ctx, { x, y, z, near }) => {
    if (near) ctx.plaster.add(STONE_BOLLARD, at(x, y, z), CONCRETE)
  } },
  planter: { r: 0.5, build: (ctx, { x, y, z, near }) => {
    if (!near) return
    ctx.metal.add(PLANTER, at(x, y, z), rgb('#54504a'))
    ctx.fabric.add(TWIGS, at(x, y + 0.92, z), rgb('#2c2a20'))
    ctx.snow.add(TWIGS, at(x, y + 1.03, z), SNOW)
  } },
  /** Hoops in a row beside `at`, across the direction they face. */
  bicycleStand: { r: ({ count = 4 }) => (count - 1) * 0.4 + 0.3, build: (ctx, { frame, near }, { count = 4 }) => {
    for (let i = 0; i < count; i++) {
      const s = (i - (count - 1) / 2) * 0.8
      if (near) {
        for (const d of [-0.36, 0.36]) ctx.metal.box(frame, s - 0.02, s + 0.02, 0, 0.8, d - 0.02, d + 0.02, STEEL, { back: true })
        ctx.metal.box(frame, s - 0.02, s + 0.02, 0.78, 0.82, -0.38, 0.38, STEEL, { back: true })
      }
      const [x, , z] = frame.at(s, 0, 0)
      ctx.colliders.push({ x, z, r: 0.38 })
    }
  }, own: true },
  /** A metal box on the ground, for electricity or grit. `size` is its height. */
  cabinet: { r: 0.45, build: (ctx, { frame, near }, { size: high = 1.25, colour = '#a9adad' }) => {
    if (!near) return
    ctx.metal.box(frame, -0.42, 0.42, 0, high, -0.17, 0.17, rgb(colour), { back: true })
    ctx.metal.box(frame, -0.45, 0.45, high, high + 0.05, -0.2, 0.2, rgb(colour), { back: true })
    ctx.metal.box(frame, -0.01, 0.01, 0.08, high - 0.06, 0.17, 0.18, IRON)
    ctx.snow.box(frame, -0.43, 0.43, high + 0.05, high + 0.1, -0.18, 0.18, SNOW, { back: true })
  } },
  postbox: { r: 0.3, build: (ctx, { frame, near }) => {
    if (!near) return
    ctx.metal.box(frame, -0.06, 0.06, 0, 0.8, -0.05, 0.05, IRON, { back: true })
    ctx.metal.box(frame, -0.25, 0.25, 0.8, 1.45, -0.17, 0.17, ORANGE, { back: true })
    ctx.metal.box(frame, -0.17, 0.17, 1.28, 1.32, 0.17, 0.175, IRON)
    ctx.snow.box(frame, -0.25, 0.25, 1.45, 1.5, -0.17, 0.17, SNOW, { back: true })
  } },
  /** Brown arrows on a pole. They have no names, because the text on the photos is too small to read. */
  signpost: { r: 0.12, build: (ctx, { x, y, z, frame, near }, { count = 4 }) => {
    if (!near) return
    ctx.metal.add(SIGN_POLE, at(x, y, z), IRON)
    for (let i = 0; i < count; i++) {
      // Each arrow looks another way, and its end is pointed.
      const turn = i * Math.PI + (Math.floor(i / 2) - 1) * 0.35 + Math.atan2(frame.r[1], frame.r[0])
      const [r, h] = [[Math.cos(turn), Math.sin(turn)], 2.0 + i * 0.17]
      const arm = wallFrame([x, z], r, [-r[1], r[0]], y)
      const long = 0.75 + (i % 3) * 0.12
      for (const side of [1, -1]) ctx.metal.poly([[0.05, 0], [long, 0], [long + 0.1, 0.07], [long, 0.14], [0.05, 0.14]].map(([s, up]) => arm.at(s, h + up, side * 0.012)), [arm.n[0] * side, 0, arm.n[1] * side], ARROW)
    }
  } },
  /** A seat of planks without a back. The planks are in the metal mesh, because a mesh of wood is one more draw call there. */
  flatBench: { r: 0.8, build: (ctx, { frame, near }) => {
    if (!near) return
    for (const s of [-0.7, 0.7]) {
      for (const d of [-0.2, 0.2]) extruded(ctx.metal, frame, s - 0.03, s + 0.03, section([d * 1.1, 0], [d, 0.4], 0.04), IRON)
      extruded(ctx.metal, frame, s - 0.03, s + 0.03, section([-0.23, 0.385], [0.23, 0.385], 0.04), IRON)
    }
    for (let i = 0; i < 4; i++) extruded(ctx.metal, frame, -1, 1, section([-0.25 + i * 0.128, 0.43], [-0.134 + i * 0.128, 0.43], 0.05, 0.05, 0.008), PLANK)
    for (let i = 0; i < 4; i++) pillow(ctx.snow, frame, [-0.95 + (i % 3) * 0.07, 0.96 - (i % 2) * 0.16], [-0.24 + i * 0.128, -0.144 + i * 0.128], 0.454, 0.04, [8, 3])
  } },
  bench: { r: 0.75, build: (ctx, { frame, near }) => bench(ctx, frame, near), own: true },
  ...PLANTS,
  ...FURNITURE,
  manhole: { r: 0, build: (ctx, { x, y, z, near }) => {
    if (!near) return
    ctx.metal.add(MANHOLE, at(x, y + 0.025, z), rgb('#6f6a62'))
    ctx.metal.add(MANHOLE_RING, at(x, y + 0.025, z), IRON)
  } },
  /** The tall lamps of Küüni, with a bowl on a short arm. */
  bowlLamp: { r: 0.2, build: (ctx, { x, y, z, frame, near }) => {
    ctx.metal.add(near ? POLE : FAR_POLE, at(x, y, z), LAMP_GREY)
    ctx.metal.box(frame, -0.025, 0.025, 6.05, 6.1, 0, 0.75, LAMP_GREY, { back: true })
    const [lx, ly, lz] = frame.at(0, 5.95, 0.75)
    if (near) ctx.metal.add(BOWL, at(lx, ly, lz), LAMP_GREY)
    ctx.glow.poly([frame.at(-0.25, 5.94, 0.5), frame.at(0.25, 5.94, 0.5), frame.at(0.25, 5.94, 1), frame.at(-0.25, 5.94, 1)], [0, -1, 0], [8, 6.9, 5.4])
    ctx.field.add(lx, ly - 0.3, lz, '#ffe2bd', 74, 24)
  } },
  /** A white ball on a thin post, beside the parked cars in the south of Ülikooli. */
  globeLamp: { r: 0.2, build: (ctx, { x, y, z, near }) => {
    ctx.metal.add(near ? GLOBE_POLE : FAR_POLE, near ? at(x, y, z) : at(x, y, z).scale(new THREE.Vector3(1, 0.63, 1)), LAMP_GREY)
    ctx.glow.add(near ? GLOBE : FAR_GLOBE, at(x, y + 4.12, z), [3.4, 2.7, 1.8])
    ctx.field.add(x, y + 4.1, z, '#ffdcae', 44, 20)
  } },
  /** The lantern beside the university hangs from a hook on an iron post. */
  hookLantern: { r: 0.3, build: (ctx, { x, y, z, frame, near }) => {
    const turned = at(x, y, z).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(frame.n[1], frame.n[0])))
    ctx.metal.add(near ? HOOK_POLE : FAR_POLE, near ? turned : at(x, y, z).scale(new THREE.Vector3(1, 0.7, 1)), IRON)
    const [lx, ly, lz] = frame.at(0, 3.5, 0.56)
    ctx.glow.add(HUNG_GLASS, at(lx, ly, lz), [5.2, 2.9, 1.15])
    ctx.field.add(lx, ly + 0.2, lz, '#ffa64d', 44, 20)
    if (!near) return
    ctx.metal.add(HOOK, turned, IRON)
    ctx.metal.add(HUNG_CAP, at(lx, ly, lz), IRON)
  } },
  /** A square steel post with a light in its upper end, before the garden at Gildi. */
  pylon: { r: 0.25, build: (ctx, { frame, near }) => {
    ctx.metal.box(frame, -0.12, 0.12, 0, 5.4, -0.12, 0.12, STEEL, { back: true })
    ctx.glow.box(frame, -0.1, 0.1, 5.4, 5.8, -0.1, 0.1, [4.6, 3.8, 2.7], { back: true })
    if (near) ctx.metal.box(frame, -0.14, 0.14, 5.8, 5.88, -0.14, 0.14, STEEL, { back: true })
    const [x, y, z] = frame.at(0, 5.5, 0)
    ctx.field.add(x, y, z, '#ffdcae', 44, 18)
  } },
  /** A granite post with a chain to the next one at `to`. On a wall, `base` is the height of the wall. */
  chainPost: { r: 0.22, build: (ctx, { x, y: soil, z, ground, near }, { to, base = 0 }) => {
    if (!near) return
    const y = soil + base
    ctx.plaster.add(CHAIN_POST, at(x, y, z), GRANITE)
    if (!to) return
    const [length, end] = [Math.hypot(to[0] - x, to[1] - z), ground(...to) + base]
    const frame = wallFrame([x, z], [(to[0] - x) / length, (to[1] - z) / length], [(to[1] - z) / length, -(to[0] - x) / length], 0)
    const high = (t) => y + (end - y) * t + 0.68 - 1.2 * t * (1 - t)
    for (const [a, b] of [[0, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 1]]) for (const side of [1, -1]) {
      ctx.metal.poly([frame.at(a * length, high(a), 0), frame.at(b * length, high(b), 0), frame.at(b * length, high(b) + 0.05, 0), frame.at(a * length, high(a) + 0.05, 0)], [frame.n[0] * side, 0, frame.n[1] * side], IRON)
    }
  } },
  /** A road sign that looks to `facing`. `sign` is one name, or two from the top to the bottom. */
  roadSign: { r: 0.12, build: (ctx, { x, y, z, frame, near }, { sign }) => {
    if (!near) return
    ctx.metal.add(SIGN_POLE, at(x, y, z), STEEL)
    sign.forEach((name, row) => SIGNS[name].forEach(({ colour, points }, layer) => {
      const plate = (d) => points.map(([s, up]) => frame.at(s, up - row * 0.64, d))
      ctx.metal.poly(plate(0.06 + layer * 0.01), [frame.n[0], 0, frame.n[1]], colour)
      if (!layer) ctx.metal.poly(plate(0.055), [-frame.n[0], 0, -frame.n[1]], STEEL)
    }))
  } },
  /** A lamp in the middle of a cable from house to house. `y` is its height above the ground there. */
  cableLamp: { r: 0, build: (ctx, { ground, near }, { at: [ax, az], to: [bx, bz], y: high = 6.5 }) => {
    const length = Math.hypot(bx - ax, bz - az)
    const r = [(bx - ax) / length, (bz - az) / length]
    const mid = length / 2
    const frame = wallFrame([ax, az], r, [r[1], -r[0]], ground((ax + bx) / 2, (az + bz) / 2))
    // The cable is higher at the walls. Two straight parts are enough for a cable that the lamp pulls down.
    if (near) for (const [s0, y0, s1, y1] of [[0, high + 0.5, mid, high + 0.16], [mid, high + 0.16, length, high + 0.5]]) {
      for (const side of [1, -1]) ctx.metal.poly([frame.at(s0, y0, 0), frame.at(s1, y1, 0), frame.at(s1, y1 + 0.02, 0), frame.at(s0, y0 + 0.02, 0)], [r[1] * side, 0, -r[0] * side], IRON)
    }
    ctx.metal.box(frame, mid - 0.3, mid + 0.3, high, high + 0.16, -0.14, 0.14, IRON, { back: true })
    ctx.glow.poly([frame.at(mid - 0.26, high - 0.01, -0.12), frame.at(mid + 0.26, high - 0.01, -0.12), frame.at(mid + 0.26, high - 0.01, 0.12), frame.at(mid - 0.26, high - 0.01, 0.12)], [0, -1, 0], [9, 7.9, 6.3])
    const [x, y, z] = frame.at(mid, high - 0.35, 0)
    ctx.field.add(x, y, z, '#ffe6c6', 74, 22)
  }, own: true },
  /** The bronze women of the art museum: one stands, and one sits on a block of granite. */
  // A person who looks up the square to the town hall sees the couple from the side. The fountain has the obstacle.
  kissingStudents: { own: true, build: (ctx, { x, z, ground, near }) => {
    const matrix = at(x, rinkFloor(ground) + 1.5, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)).scale(new THREE.Vector3(1.2, 1.2, 1.2))
    addFigure(ctx, 'kissingStudents', matrix, { near, colour: PATINA })
  } },
  museumWomen: { r: 0.9, build: (ctx, { x, y, z, frame, near }) => {
    ctx.plaster.box(frame, -0.1, 1.5, 0, 0.44, -0.3, 0.3, GRANITE, { back: true })
    ctx.snow.box(frame, 0.45, 1.46, 0.44, 0.48, -0.26, 0.26, SNOW, { back: true })
    addFigure(ctx, 'countryWomen', at(x, y, z).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(frame.n[0], frame.n[1]))), { near, colour: BRONZE })
  } },
}

/** The distance around a thing where nothing else can stand. A thing in the ground or in the air has none. */
export const reachOf = (thing) => {
  const { r } = THINGS[thing.kind]
  return typeof r === 'function' ? r(thing) : r
}

/** A thing from data/streets. */
export function addThing(ctx, thing, ground, near) {
  const [x, z] = thing.at
  const angle = ((thing.facing ?? 0) * Math.PI) / 180
  const n = [Math.sin(angle), -Math.cos(angle)]
  const y = ground(x, z)
  const { build, own } = THINGS[thing.kind]
  build(ctx, { x, y, z, ground, near, frame: wallFrame([x, z], [n[1], -n[0]], n, y) }, thing)
  // Some things bring their own obstacles, or none.
  if (!own && reachOf(thing)) ctx.colliders.push({ x, z, r: reachOf(thing), y1: y + 6 })
}
