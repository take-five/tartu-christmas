import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { columnAt } from '../parts/building.js'
import { roundWalls } from '../parts/church.js'
import { leftToRight } from '../parts/frames.js'
import { blockLine } from '../parts/railing.js'
import { script } from './logo.js'
import { CONCRETE, DARK, ORANGE, RED, RUST, TIN, brick, brickBox, brickFace, chimney, corbels, prism, tank } from './parts.js'
import { FOOT, axis } from './plan.js'

const WHITE = rgb('#d6d3c6')
const BROWN = rgb('#4a322a')
const CREAM = rgb('#cfcaa2')
const RUSTY = rgb('#8a3f24')
const mix = (a, b, t = 0.5) => a.map((v, k) => v + (b[k] - v) * t)
const up = ([x, z], y) => [x, y, z]
const windows = (xs, w, y, h, more) => xs.map((x) => ({ x, w, y, h, ...more }))

/** The long malt house with walled-up windows, the boiler house with the tall chimney, and lower houses behind them. */
export function maltHouse(c) {
  const { ctx, near } = c
  const F = FOOT.malt
  const WING = [[-918.9, -627.8], [-909.3, -638.4], [-932.6, -659.6], [-942.2, -649]]
  const [end, yard, back, street] = WING.map((p, i) => leftToRight(p, WING[(i + 1) % 4]))
  const [EAVES, RIDGE] = [34.85, 35.65]
  const SPOTS = [3.8, 8.7, 11.1, 15.2, 17.3, 21.9]
  const flats = [26.7, 28.9]
  const rows = (xs, more) => [32.1, 28.2].flatMap((y) => windows(xs, 1.1, y, 1.6, more))
  const blind = windows(SPOTS, 1.1, 32.1, 1.6, { solid: RED })
  const glass = [...windows(SPOTS, 1.1, 28.2, 1.6), ...rows(flats), ...windows(flats, 1.1, 24.3, 1.6), ...windows([...SPOTS, ...flats], 1.1, 20.5, 1.6)]
  brick(c, yard, [0, yard.length, F, EAVES], [...blind, ...glass], RED)
  brick(c, street, [0, street.length, F, EAVES], [...blind, ...glass].map((o) => ({ ...o, x: street.length - o.x })), RED)
  brickFace(c, end, 0, end.length, F, EAVES, RED)
  brickFace(c, back, 0, back.length, 30, EAVES, RED)
  for (const w of [end, back]) ctx.plaster.poly([w.at(0, EAVES), w.at(w.length, EAVES), w.at(w.length / 2, RIDGE)], [w.n[0], 0, w.n[1]], RED)
  for (const w of [yard, street]) {
    corbels(c, w, 0, w.length, EAVES, RED)
    const posts = [0.35, 6.3, 13.1, 19.6, 24.4, w.length - 0.35]
    for (const s of near ? posts : []) brickBox(c, w, (w === yard ? s : w.length - s) - 0.35, (w === yard ? s : w.length - s) + 0.35, F, EAVES - 0.45, 0.16, RED)
  }
  const [a, b, p, q] = WING
  const [r0, r1] = [mix(a, b), mix(p, q)]
  for (const [u, v] of [[a, q], [b, p]]) ctx.snow.poly([up(u, EAVES), up(v, EAVES), up(r1, RIDGE), up(r0, RIDGE)], [0, 1, 0], SNOW)

  const boilers = [[-942.2, -649], [-932.6, -659.6], [-930.3, -662.3], [-940.9, -672], [-945.3, -667.2], [-952.9, -658.7], [-957.4, -653.7], [-946.8, -644]]
  prism(c, boilers, F, [[30.35, ORANGE]])
  prism(c, [[-952.9, -658.7], [-945.3, -667.2], [-949.3, -670.8], [-957.3, -662.3]], F, [[36.2, RUSTY]])
  prism(c, [[-945.3, -667.2], [-940.9, -672], [-946.7, -673.7], [-949.3, -670.8]], F, [[27.3, RUSTY]])
  prism(c, [[-957.3, -662.3], [-949.4, -670.9], [-955.5, -676.5], [-963.3, -668.4]], F, [[30.7, RED]])
  prism(c, [[-957.4, -653.7], [-953.5, -658.9], [-963.3, -668.4], [-966, -665]], F, [[21.3, ORANGE]])
  prism(c, [[-967.7, -663.1], [-963.3, -668.4], [-984.4, -687.5], [-989, -682.5]], F, [[21.4, ORANGE]])
  prism(c, [[-989, -682.5], [-984.4, -687.5], [-990.7, -693.2], [-995.2, -688.2]], F, [[27.1, RUSTY]])
  const long = [[-963.3, -668.4], [-955.5, -676.5], [-983.1, -701.6], [-990.7, -693.2]]
  const [, inner] = prism(c, long, F, [[26, RED]], { sides: [true, false, true, true] })
  const eleven = Array.from({ length: 11 }, (_, k) => 2.2 + k * 3.3)
  brick(c, inner, [0, inner.length, F, 26], [23.2, 19].flatMap((y) => windows(eleven, 1.2, y, 1.7)), RED, { lit: 0.3 })

  chimney(c, roundWalls(axis([-948, -658.3]), 0, 0, 1, near ? 14 : 6), 30.3, 49.9, rgb('#7d4a38'), [[49.4, 0.3, 0.1], [47, 0.1, 0.05], [44, 0.1, 0.05], [41, 0.1, 0.05], [38, 0.1, 0.05], [35, 0.1, 0.05]])
  for (const [x, z] of [[-940.4, -659], [-942.2, -661.6], [-945, -664.4]]) {
    columnAt(ctx.metal, [x, 30.3, z], 31.9, 0.55, BROWN, near ? 10 : 5)
    ctx.snow.poly(roundWalls(axis([x, z]), 0, 0, 0.57, near ? 10 : 5).map((w) => w.at(0, 31.9)), [0, 1, 0], SNOW)
  }

  // Tanks for malt stand in the yard below a bridge of steel.
  const place = (s, d) => { const [x, , z] = yard.at(s, 0, d); return [x, z] }
  const tanks = [[6.5, 3.9, 3.1, 24.2, RUST, { cone: 0.45, rails: false }], [12.2, 4.6, 2.1, 25.4, TIN], [17, 4.6, 2.1, 25.4, TIN], [21.8, 4.6, 2.1, 25.4, TIN]]
  for (const [s, d, r, top, colour, options] of tanks) {
    const [x, z] = place(s, d)
    tank(c, [x, z], r, F, top, colour, options)
    ctx.colliders.push({ x, z, r })
  }
  const bridge = { ...yard, at: (s, y, d = 0) => yard.at(s, y, d + 0.6) }
  ctx.metal.box(bridge, 1.5, 22.5, 26.4, 27.3, 0, 1.2, BROWN, { back: true, topColour: SNOW })
  for (const s of near ? [1.7, 10] : []) ctx.metal.box(bridge, s - 0.1, s + 0.1, F, 26.4, 0.9, 1.1, BROWN, { back: true })
  ctx.colliders.push({ ring: WING }, { ring: boilers }, { ring: [[-957.4, -653.7], [-940.9, -672], [-946.7, -673.7], [-955.5, -676.5], [-983.1, -701.6], [-995.2, -688.2], [-967.7, -663.1], [-966, -665]] })
  c.lamp(yard, 25, 3, 26, 13, 21)
  c.lamp(inner, 16, 3, 22, 12, 20)
}

/** The brew house of orange brick with a glass roof light, and the coolers on the parts around it. */
export function brewHouse(c) {
  const { ctx, near } = c
  const F = FOOT.brewhouse
  const inYard = 14
  const steps = prism(c, [[-900, -656.4], [-893.5, -650.6], [-888.5, -656.3], [-895.1, -662.1]], inYard, [[22.4, ORANGE], [26.4, RUST, false]])
  prism(c, [[-895.1, -662.1], [-888.5, -656.3], [-886.2, -654.3], [-877.5, -664.2], [-877.5, -667.4], [-886.1, -674.9]], 9, [[18.6, ORANGE], [22, WHITE, false]])
  prism(c, [[-886.1, -674.9], [-877.5, -667.4], [-870.8, -675.1], [-879.4, -682.7]], F, [[24.4, ORANGE], [27.4, DARK, false]])
  const MAIN = [[-900, -656.4], [-895.1, -662.1], [-886.1, -672.6], [-885.4, -677], [-905.6, -694.8], [-919, -679.6], [-916.5, -674.2], [-918.1, -672.4]]
  const walls = prism(c, MAIN, F, [[28.5, ORANGE]], { sides: [true, true, true, true, true, true, true, false] })
  const front = walls[7]
  brick(c, front, [0, front.length, F, 28.5], windows([5, 9.5, 14, 18.5], 2.2, 21.5, 3.6), ORANGE, { lit: 0.8 })
  // Copper kettles stand below this glass, and the light goes up through it.
  const lantern = [[-900.5, -665.5], [-896, -670.5], [-908.5, -681.8], [-913, -676.8]]
  lantern.forEach((p, i) => {
    const w = leftToRight(p, lantern[(i + 1) % 4])
    ctx.metal.box(w, 0, w.length, 28.5, 28.8, 0, 0.05, DARK)
    ctx.glow.poly([w.at(0, 28.8), w.at(w.length, 28.8), w.at(w.length, 30), w.at(0, 30)], [w.n[0], 0, w.n[1]], [0.42, 0.33, 0.2])
    for (let s = 0; near && s < w.length; s += 1.4) ctx.metal.box(w, s, s + 0.08, 28.8, 30, 0, 0.06, DARK)
  })
  const tops = lantern.map((p) => up(p, 30))
  const [h0, h1] = [mix(lantern[0], lantern[1]), mix(lantern[2], lantern[3])].map((p) => up(p, 31.1))
  ctx.snow.poly([tops[0], tops[3], h1, h0], [0, 1, 0], SNOW)
  ctx.snow.poly([tops[1], tops[2], h1, h0], [0, 1, 0], SNOW)
  for (const [i, k, h] of [[0, 1, h0], [2, 3, h1]]) {
    const w = leftToRight(lantern[i], lantern[k])
    ctx.metal.poly([tops[i], tops[k], h], [w.n[0], 0, w.n[1]], DARK)
  }
  prism(c, [[-919, -679.6], [-905.6, -694.8], [-934.9, -720.6], [-947.7, -706]], F, [[26.4, ORANGE]])
  prism(c, [[-905.6, -694.8], [-903, -697.8], [-911, -704.8], [-913.6, -701.9]], F, [[27, ORANGE]])
  prism(c, [[-913.6, -701.9], [-911, -704.8], [-928.9, -720.7], [-931.5, -717.6]], F, [[19.5, RUSTY]])
  prism(c, [[-920.6, -677.8], [-919, -679.6], [-947.7, -706], [-953.8, -699.2], [-932.5, -680.4], [-934.3, -678.3], [-926.3, -671.3]], 12, [[23.7, ORANGE]])

  const [x, z] = [-892, -646.6]
  tank(c, [x, z], 1.7, 18.3, 23.6, RUST, { legs: 3 })
  ctx.colliders.push({ x, z, r: 1.7 }, { ring: MAIN }, { ring: [[-900, -656.4], [-893.5, -650.6], [-888.5, -656.3], [-886.2, -654.3], [-870.8, -675.1], [-879.4, -682.7], [-895.1, -662.1]] },
    { ring: [[-926.3, -671.3], [-905.6, -694.8], [-903, -697.8], [-928.9, -720.7], [-934.9, -720.6], [-953.8, -699.2]] })
  c.lamp(steps[0], 4, 2.5, 20, 12, 20)
}

/** The white store on the slope with the name in red, and the tanks for beer beside it. */
export function store(c) {
  const { ctx, near } = c
  const F = FOOT.box
  const HALL = [[-870.3, -691.9], [-891.6, -710.8], [-905.1, -695.4], [-888, -680.2], [-882.6, -678.6]]
  const [road] = prism(c, HALL, F, [[6.9, CONCRETE, false], [9.6, BROWN, false], [13.4, RUST, false], [25.6, WHITE, false]])
  script(ctx.paint, road, { s: 5.3, y: 14.6, width: 17.2, d: 0.06, colour: rgb('#9c1f24'), line: false })
  for (let s = 4.1; near && s < road.length - 1; s += 4.06) ctx.metal.box(road, s - 0.02, s + 0.02, 13.4, 25.4, 0, 0.012, CONCRETE)
  for (const y of near ? [16.4, 19.4, 22.4] : []) ctx.metal.box(road, 0, road.length, y - 0.015, y + 0.015, 0, 0.012, CONCRETE)

  const BASE = [[-851.6, -675.4], [-870.3, -691.9], [-878.9, -682.2], [-860.2, -665.7]]
  const [low] = prism(c, BASE, F, [[8.4, CONCRETE, false], [13, BROWN, false]])
  for (const [x, z] of [[-873.2, -682.9], [-870.3, -687], [-865.9, -683], [-868.9, -678.8]]) tank(c, [x, z], 2.2, 13, 22.6, CREAM, { cone: 0.5 })
  for (const [x, z] of [[-856.9, -676.5], [-859, -678.5], [-861.1, -680.4]]) tank(c, [x, z], 1.2, 13, 18.8, CREAM, { cone: 0.1 })
  ctx.colliders.push({ ring: HALL }, { ring: BASE })
  c.lamp(road, 14, 6, 60, 17, 17)
  c.lamp(low, 12, 4, 26, 13, 11)

  // A fence of concrete plates on the old stone wall above the road.
  const w = leftToRight([-849.5, -681.4], [-905, -731])
  const plates = Math.round(w.length / 3)
  for (let k = 0; k < plates; k++) {
    const [s0, s1] = [(k * w.length) / plates, ((k + 1) * w.length) / plates]
    const [x, , z] = w.at((s0 + s1) / 2, 0)
    const y = c.ground(x, z)
    ctx.plaster.surface = 0
    ctx.plaster.box(w, s0 + 0.06, s1 - 0.06, y - 0.7, y + 1.9, -0.06, 0.06, WHITE, { back: true, topColour: SNOW })
    if (near) ctx.plaster.box(w, s0 - 0.1, s0 + 0.1, y - 0.7, y + 2, -0.1, 0.1, CONCRETE, { back: true, topColour: SNOW })
  }
  blockLine(ctx, w, 0, w.length, 0, 0.12)
}
