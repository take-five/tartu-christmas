import * as THREE from 'three'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { bench } from '../furniture.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#1d2022')
const STEEL = rgb('#8d9296')
const LAMP_GREY = rgb('#6f767b')
const CONCRETE = rgb('#8b8882')
const PLANK = rgb('#4b3527')
const ORANGE = rgb('#d8641c')
const ARROW = rgb('#7a3b22')
const BRONZE = rgb('#2f2b25')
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
const SIGN_POLE = new THREE.CylinderGeometry(0.04, 0.05, 3.1, 6, 1, true).translate(0, 1.55, 0)
const STANDING = lathe([[0.1, 0], [0.14, 0.45], [0.19, 0.85], [0.13, 1.08], [0.19, 1.38], [0.06, 1.48], [0.1, 1.6], [0.07, 1.74], [0, 1.77]], 9)
const SITTING = lathe([[0.2, 0], [0.13, 0.22], [0.19, 0.5], [0.06, 0.6], [0.1, 0.72], [0.07, 0.86], [0, 0.89]], 9)
const LEGS = new THREE.BoxGeometry(0.34, 0.16, 0.5)
const SHINS = new THREE.BoxGeometry(0.28, 0.46, 0.14)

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
    for (const s of [-0.7, 0.7]) ctx.metal.box(frame, s - 0.05, s + 0.05, 0, 0.4, -0.2, 0.2, IRON, { back: true })
    for (const d of [-0.18, 0, 0.18]) ctx.metal.box(frame, -1, 1, 0.4, 0.46, d - 0.075, d + 0.075, PLANK, { back: true })
    ctx.snow.box(frame, -0.96, 0.96, 0.46, 0.52, -0.24, 0.24, SNOW, { back: true })
  } },
  bench: { r: 0.75, build: (ctx, { frame, near }) => bench(ctx, frame, near), own: true },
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
  museumWomen: { r: 0.9, build: (ctx, { y, frame, near }) => {
    ctx.plaster.box(frame, -0.1, 1.2, 0, 0.44, -0.3, 0.3, GRANITE, { back: true })
    const put = (geometry, s, h, d) => {
      const [x, , z] = frame.at(s, 0, d)
      ctx.metal.add(geometry, at(x, y + h, z), BRONZE)
    }
    put(STANDING, -0.5, 0, 0.05)
    put(SITTING, 0.12, 0.44, 0)
    if (!near) return
    const turn = Math.atan2(frame.n[0], frame.n[1])
    const part = (geometry, h, d) => {
      const [x, , z] = frame.at(0.12, 0, d)
      ctx.metal.add(geometry, at(x, y + h, z).multiply(new THREE.Matrix4().makeRotationY(turn)), BRONZE)
    }
    part(LEGS, 0.52, 0.25)
    part(SHINS, 0.23, 0.45)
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
