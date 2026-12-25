import { SNOW } from '../../city/building.js'
import { leftToRight as wall } from '../parts/frames.js'
import { poster } from '../parts/shapes.js'
import { BAY, HIGH_WEST_WALL, PYLON, ROOF_SIGN, SCREEN_WALLS, SKYLIGHT, WALLS, Y } from './plan.js'
import { bird, bush, conifer, deer, elephant, fan, giraffe, heron, monkey, palm, parrot, roundTree, shrubPalm, tree } from './pictures.js'
import { coop, eeden, name, names, red } from './signs.js'
import { BLACK, DARK, STEEL, board, glassDoor, glazing, golden, metalDoor, opened, ribbed } from './walls.js'

// All places along the walls are in metres from the left end, and were measured in photos.

/** The main entrance: a glass wall two storeys high at the corner. */
export function entrance(c) {
  const w = WALLS.tower
  const L = w.length
  const [left, right] = [0.7, L - 0.15]
  const front = (rows) => (s0, s1, y0, y1) => {
    ribbed(c, w, s0, s1, y0, y1, BLACK)
    const [from, to] = [Math.max(s0, left), Math.min(s1, right)]
    const inside = [y0, ...rows.filter((y) => y > y0 + 0.2 && y < y1 - 0.2), y1]
    if (to - from > 0.3) glazing(c, w, [from + 0.04, to - 0.04], inside, { bay: 1.15, lit: 0 })
  }
  // The windows and doors of both floors are real openings, and the glass between them is dark, because edges of floors and walls are behind it.
  opened(c, w, [0, L, Y.foot, -0.4], front([-2.3]))
  front([])(0, L, -0.4, 0.9)
  opened(c, w, [0, L, 0.9, 3.4], front([]), { isUpper: true })
  ribbed(c, w, 0, L, 3.4, Y.main, BLACK)
  glazing(c, w, [left, right], [3.4, 5, Y.main - 0.2], { bay: 1.15, lit: 0 })
  for (const x of [1.5, 5.5]) poster(c.ctx, w, { s0: x - 0.5, s1: x + 0.5, y0: Y.floor + 0.15, y1: -2.5, d: 0.1, depth: 0.05, picture: 'ball' })
  eeden(c, w, { s: L / 2 + 0.2, y: 4.6, width: 5.4, d: 0.15 })
  c.lamp(w, L / 2, 3, 26, 11)

  // The low corner beside it, with a second door and two boards of names.
  const [side, back, board2] = [WALLS.notch, WALLS.notchBack, WALLS.notchSide]
  for (const n of [side, back, board2]) ribbed(c, n, 0, n.length, Y.foot, Y.low, BLACK)
  names(c, side, [[1.3, 0.2, 'JYSK', 0.36], [1.3, -0.5, "O'LEARYS", 0.26], [1.3, -1.1, 'CHARLOT', 0.26], [1.3, -1.7, 'OHOO', 0.28], [1.3, -2.3, 'KRABA', 0.28]], { d: 0.06 })
  glazing(c, side, [2.5, side.length - 0.1], [Y.floor + 0.1, -2.6, -0.3], { lit: 1, run: 9, behind: ['hall'], street: true })
  glazing(c, back, [0.1, back.length - 0.3], [Y.floor + 0.1, -2.6, -0.3], { lit: 1, run: 9, behind: ['hall'], street: true })
  glassDoor(c, back, { x: 3.2, w: 1.9, y: -2.7 })
  red(c, board2, 'APOTHEKA', { s: 2.9, y: 0.35, height: 0.4 })
  names(c, board2, [[2.9, -0.65, 'BOOST', 0.5], [2.9, -1.6, 'AVANCIA', 0.4], [2.9, -2.6, 'KAMEE EHE', 0.32]])
  c.lamp(back, 3.2, 2.4, 16, 8)
}

export function north(c) {
  const w = WALLS.north
  const L = w.length
  ribbed(c, w, 0, 18.7, Y.foot, Y.main, BLACK)
  red(c, w, 'H&M', { s: 1.55, y: 5.1, height: 1.8, width: 2.3, lean: 0.2, far: true, lift: 0.1 })
  names(c, w, [[1.5, 4.1, 'JYSK', 0.55], [1.5, 3.1, "O'LEARYS", 0.42], [1.5, 2.15, 'HOLIKA HOLIKA', 0.26], [1.5, 1.15, 'SPORTLAND', 0.36], [1.5, 0.15, 'rademar', 0.5], [1.5, -0.95, 'pet city', 0.5], [1.5, -2.05, 'KARUPOEG PUHH', 0.25], [1.5, -3, 'APOLLO', 0.42], [1.5, -3.4, 'KINO-CINEMA', 0.18]])
  // White blinds hang behind the upper glass, with lamps behind them.
  c.ctx.glow.box(w, 3.1, 18.6, 0.75, 4.7, 0, 0.03, [0.72, 0.64, 0.46])
  glazing(c, w, [3.1, 18.6], [4.7, 6.55], { bay: 1.25, lit: 0 })
  for (let k = 0; c.near && k <= 12; k++) board(c, w, 3.07 + k * 1.29, 3.13 + k * 1.29, 0.7, 4.7, STEEL, 0.1)
  for (const y of c.near ? [0.7, 2.9] : []) board(c, w, 3.1, 18.6, y - 0.04, y + 0.04, STEEL, 0.09)
  red(c, w, 'H&M', { s: 10, y: 1.2, height: 1.1, lean: 0.2, far: true, lift: 0.14 })
  red(c, w, 'H&M', { s: 5.2, y: -4.2, height: 1.1, lean: 0.2, lift: 0.06 })
  glazing(c, w, [7.8, 12.8], [Y.floor + 0.1, -2.4, -0.4], { bay: 1.25, lit: 1, levels: [0.9, 1], run: 8, behind: ['phones'], street: true })
  glazing(c, w, [13.5, 18.5], [Y.floor + 0.1, -2.4, -0.4], { bay: 1.25, lit: 1, levels: [0.8, 1], run: 8, behind: ['clothes'], street: true })
  glassDoor(c, w, { x: 10.3, w: 2.2, y: -2.5, kind: 'phones' })
  glassDoor(c, w, { x: 16, w: 2, y: -2.5, kind: 'clothes' })
  red(c, w, 'H&M', { s: 16, y: -2.2, height: 0.55, lean: 0.2, lift: 0.14 })
  const door = { x: 35.6, w: 3.6, y: -2.3, leaves: 3, kind: 'grocery' }
  golden(c, w, [18.7, L], Y.main, [
    [roundTree(9.1, 2), 20.8], [giraffe, 25.1], [tree(11.1, 2.2), 28.8], [conifer(8.2, 1.3), 31.5], [conifer(9.1, 1.6), 39.2], [palm(10.9), 41.8], [bush(1.7, 2), 45.5],
    [parrot, 44.2, 6], [bird, 46.2, 9.4], [bird, 48, 8.6, -1], [roundTree(6.9, 1.3), 50.2], [bird, 51.9, 9.3], [shrubPalm(3.4, 1.5), 53.2], [palm(10.9, 1.8), 56.5], [tree(8.9, 1.9), 62.6], [elephant, 66.4], [tree(8.9, 1.8), 71.3],
  ], [door])
  glassDoor(c, w, door)
  name(c, w, 'pet city', { s: 35.6, y: -1.85, height: 0.6 })
  for (const s of [10, 16, 35.6]) c.lamp(w, s, 2.4, 18, 9)
  for (const s of [26, 45, 55, 65]) c.lamp(w, s, 1.6, 7, 7)
}

export function northWest(c) {
  const { corner, high, slot, apollo } = WALLS
  opened(c, corner, [0, corner.length, Y.foot, Y.main], (s0, s1, y0, y1) => ribbed(c, corner, s0, s1, y0, y1, BLACK), { isUpper: true })
  const glazed = { bay: 1, levels: [0.6, 0.9], run: 9 }
  const upper = [0.5, 3.6]
  for (const [x0, x1, kind] of [[0.1, 5, 'clothes'], [5, corner.length - 0.1, 'pub']]) {
    glazing(c, corner, [x0, x1], [Y.floor + 0.1, -2.7, -0.7, upper[0]], { ...glazed, lit: [1, 0.9, 0.6], behind: [kind], street: true })
    // On floor 2 the passage to the cinema ends at this glass.
    opened(c, corner, [x0, x1, ...upper], (s0, s1, y0, y1) => s1 - s0 > 0.2 && y1 - y0 > 0.1 && glazing(c, corner, [s0 + 0.04, s1 - 0.04], [y0, y1], { ...glazed, lit: 0.6, behind: ['hall'] }), { isUpper: true })
    glazing(c, corner, [x0, x1], [upper[1], Y.main - 0.2], { ...glazed, lit: 0 })
  }
  glassDoor(c, corner, { x: 2.7, w: 1.7, y: -2.75, kind: 'clothes' })
  glassDoor(c, corner, { x: 7, w: 2.8, y: -2.75, leaves: 3, kind: 'pub' })
  names(c, corner, [[2.9, -2.1, 'SPORTLAND', 0.45], [2.9, -2.5, 'OUTLET', 0.26], [7, -2.3, "O'LEARYS", 0.55]], { lift: 0.14 })
  c.lamp(corner, 4.6, 2.4, 20, 9)

  const shop = { x: 8.5, w: 3.6, y: -2.75 }
  golden(c, high, [0, high.length], Y.main, [[tree(8, 1.5), 2.2], [palm(10.2), 5.8], [tree(7.4, 1.5), 11.6], [bird, 14.5, 8.3], [shrubPalm(6, 1.7), 16], [deer, 19.3], [conifer(8.5, 1.4), 22.6]], [shop])
  glassDoor(c, high, { ...shop, w: 2, kind: 'gifts' })
  board(c, high, 6.8, 10.2, -2.3, -1.6, [0.5, 0.5, 0.48], 0.12)
  name(c, high, 'KODUEKSTRA', { s: 8.5, y: -2.1, height: 0.32, lift: 0.13, colour: [0.05, 0.05, 0.05] })
  c.lamp(high, 8.5, 2.4, 14, 8)
  c.lamp(high, 18, 1.6, 7, 7)
  for (const s of c.near ? [6.2, 12, 18] : []) c.ctx.metal.box(high, s - 0.05, s + 0.05, Y.main, Y.high - 0.2, 0, 0.05, BLACK)
  eeden(c, high, { s: 6.3, y: 14.9, width: 11.4, d: -0.5, roof: true })
  eeden(c, HIGH_WEST_WALL, { s: HIGH_WEST_WALL.length / 2, y: 14.9, width: 11.4, d: -0.8, roof: true })

  ribbed(c, slot, 0, slot.length, Y.foot, Y.main, BLACK)
  glazing(c, slot, [0.1, slot.length - 0.1], [Y.floor + 0.1, -2.7, -0.7, 0.2, 2.5, 4.8, Y.main - 0.1], { bay: 0.95, lit: 0.6, levels: [0.3, 0.6], run: 4, street: true })
  name(c, slot, 'omniva', { s: slot.length / 2, y: -2.3, height: 0.5, lift: 0.14 })
  c.lamp(slot, 2, 2.2, 10, 7)

  golden(c, apollo, [0, apollo.length], Y.main, [[roundTree(8.3, 1.5), 2.3], [palm(10.3), 5.8], [parrot, 7.8, 0], [palm(10.3, 1.5), 10.2]])
  name(c, apollo, 'APOLLO', { s: 5, y: 8.9, height: 1.3, width: 6.2, weight: 0.24, colour: [1.6, 0.17, 0.04], far: true, lift: 0.12 })
  name(c, apollo, 'KINO-CINEMA', { s: 5, y: 8, height: 0.5 })
}

/** The wall to the river, with the bay for deliveries. */
export function west(c) {
  const { ctx, near } = c
  const w = WALLS.west
  const doors = [{ x: 2.45, w: 1.9, y: -2.7 }, { x: 7.2, w: 1.2, y: -2.7 }]
  const shops = [{ x: 11.65, w: 1.5, y: -2.7 }, { x: 22.7, w: 1.6, y: -2.7 }]
  golden(c, w, [0, 24.3], Y.main, [[roundTree(6.5, 1.6), 4], [palm(10.2), 5.9], [shrubPalm(5.6, 1.8), 11], [conifer(8.5, 1.5), 13.8], [bird, 16.3, 8.2], [shrubPalm(4.4, 1.6), 17], [tree(7, 1.6), 20.6]], [...doors, ...shops])
  doors.forEach((door) => metalDoor(c, w, door))
  shops.forEach((door) => glassDoor(c, w, door))
  ribbed(c, w, 0, 49.07, Y.main, Y.cinema, DARK)
  red(c, w, 'H&M', { s: 3.7, y: 7.6, height: 2.6, width: 5, lean: 0.2, far: true, lift: 0.15 })
  const [upper, lower] = [9.4, 7.7]
  names(c, w, [[9.2, upper, 'PEPCO', 0.7], [9.2, lower, "O'LEARYS", 0.8], [15, upper, 'SPORTLAND', 0.65], [15, lower, 'rademar', 0.9], [20.5, upper, 'expert', 0.85], [21, lower, 'pet city', 0.85], [27.3, lower, 'PESUPARADIIS', 0.45], [33, upper, 'chi', 1], [33, lower, 'CHOPSTICKS', 0.5], [39.5, 8.1, 'JYSK', 1.3]])
  red(c, w, 'APOTHEKA', { s: 27, y: upper, height: 0.65 })

  // Offices above and doors below, beside the bay.
  opened(c, w, [24.3, BAY.from, Y.foot, Y.main], (s0, s1, y0, y1) => ribbed(c, w, s0, s1, y0, y1, BLACK))
  ribbed(c, w, BAY.from, 31.9, BAY.top, Y.main, BLACK)
  for (const rows of [[0.1, 3.2], [4, 6.6]]) glazing(c, w, [24.4, 31.8], rows, { bay: 0.93, lit: 0.5, run: 3 })
  ribbed(c, w, 31.9, BAY.to, BAY.top, Y.main, DARK)
  ribbed(c, w, BAY.to, w.length, Y.foot, Y.main, DARK)
  coop(c, w, { s: 40.8, y: 4.35, height: 2.7, d: 0.12 })

  const [CONCRETE, TIMBER, FLOOR] = [[0.34, 0.33, 0.31], [0.3, 0.17, 0.08], [0.2, 0.2, 0.2]]
  const depth = -BAY.depth
  ctx.wood.poly([w.at(BAY.from, Y.foot, depth), w.at(BAY.to, Y.foot, depth), w.at(BAY.to, BAY.top, depth), w.at(BAY.from, BAY.top, depth)], [w.n[0], 0, w.n[1]], TIMBER)
  const end = (s, sign) => ctx.plaster.poly([w.at(s, Y.foot, 0), w.at(s, Y.foot, depth), w.at(s, BAY.top, depth), w.at(s, BAY.top, 0)], [w.r[0] * sign, 0, w.r[1] * sign], BLACK)
  end(BAY.from, 1)
  end(BAY.to, -1)
  ctx.plaster.poly([w.at(BAY.from, BAY.top, 0), w.at(BAY.to, BAY.top, 0), w.at(BAY.to, BAY.top, depth), w.at(BAY.from, BAY.top, depth)], [0, -1, 0], CONCRETE)
  for (const s of [31.3, 38.8, 46.3, 49]) {
    ctx.plaster.box(w, s - 0.25, s + 0.25, Y.foot, BAY.top, -0.55, -0.05, CONCRETE, { back: true, bottom: false })
    const [x, , z] = w.at(s, 0, -0.3)
    ctx.colliders.push({ x, z, r: 0.35 })
  }
  for (const s of near ? [33, 36, 41, 44] : []) board(c, { ...w, at: (a, y, d = 0) => w.at(a, y, d + depth) }, s - 1.2, s + 1.2, Y.foot, -2, FLOOR, 0.06)
  for (const s of [30, 35, 42.5, 50]) {
    ctx.glow.box(w, s - 0.6, s + 0.6, BAY.top - 0.1, BAY.top - 0.02, -2.6, -2.45, [2, 1.7, 1.2], { back: true })
    c.lamp(w, s, -2.5, 14, 8, 3.4)
  }
  for (const s of [2.5, 11.6, 22.7, 26.3]) c.lamp(w, s, 2, 8, 7)
}

/** The dark wall to the car park house, with one door opposite to it. */
export function south(c) {
  const w = WALLS.south
  opened(c, w, [0, w.length, Y.foot, Y.main], (s0, s1, y0, y1) => ribbed(c, w, s0, s1, y0, y1, DARK), { colour: DARK })
  c.lamp(w, 38.4, 2.2, 12, 8)
}

/** The long low front with shop names above golden panels, and its end with a gate. */
export function low(c) {
  const { low: w, end } = WALLS
  const doors = [{ x: 5.75, w: 1.7, y: -2.5 }, { x: 14, w: 2, y: -2.5 }]
  const kraba = { x: 39, w: 1.6, y: -2.5, kind: 'gifts' }
  golden(c, w, [0, w.length], 0, [
    [shrubPalm(3.8, 1.5), 2.3], [conifer(3.2, 0.8, 4), 8.3], [fan(3.4, 0.9), 10.2], [fan(2.8, 0.8), 11.7], [bird, 16.5, 2.8], [bird, 18.6, 2.8, -1], [palm(4, 1.4), 21.3], [bird, 23.8, 2.8], [bush(1.4, 1.2), 25.2],
    [fan(3, 1.3, 9), 28.6], [monkey, 32.8], [fan(3, 1.3, 9), 36.3], [conifer(4, 1.1), 42.6], [heron, 46], [roundTree(3.9, 1), 49.2],
  ], [...doors, kraba])
  doors.forEach((door) => metalDoor(c, w, door))
  glassDoor(c, w, kraba)
  name(c, w, 'KRABA', { s: 39, y: -2.2, height: 0.42 })
  ribbed(c, w, 0, w.length, 0, Y.low, BLACK)
  red(c, w, 'H&M', { s: 1.7, y: 0.22, height: 0.8, lean: 0.2 })
  names(c, w, [
    [5, 0.35, 'JYSK', 0.5], [8, 0.4, 'KODUEKSTRA', 0.3], [11.1, 0.42, 'instrumentarium', 0.28], [14.2, 0.42, 'OPTIUM GRUPP', 0.27], [17, 0.4, 'TOP SHOP', 0.34], [20, 0.42, 'SALMAN SÄIS', 0.3], [22.9, 0.38, 'OHOO', 0.42],
    [25.9, 0.42, 'EVELATUS', 0.32], [30.6, 0.4, 'CHOPSTICKS', 0.36], [34, 0.42, 'CHARLOT', 0.36], [37.2, 0.4, 'KRABA', 0.4], [40.2, 0.4, 'pet city', 0.45], [43.4, 0.42, 'DENIM DREAM', 0.32], [46.4, 0.38, 'expert', 0.48], [49.3, 0.42, 'FITLIFE', 0.36],
  ])
  name(c, w, 'KALDA TEE 1C', { s: 1, y: -2, height: 0.14, lift: 0.02, colour: [0.5, 0.5, 0.5] })
  for (const s of [3, 12, 22, 32, 39, 47]) c.lamp(w, s, 1.6, 8, 7)

  const gate = { x: 18.5, w: 10, y: -1.8 }
  const door = { x: 6.5, w: 1.1, y: -2.7 }
  golden(c, end, [0, end.length], 0.9, [[palm(5, 1.4), 2.8], [bird, 9, 3.4], [conifer(4.6, 1.1), 11.2], [bird, 25.6, 3.2, -1], [roundTree(4.4, 1.2), 27.8]], [gate, door])
  ribbed(c, end, 0, end.length, 0.9, Y.low, DARK)
  board(c, end, gate.x - 5, gate.x + 5, Y.foot, gate.y, BLACK, 0.05)
  for (const x of c.near ? [-3.4, 0, 3.4] : []) board(c, end, gate.x + x - 1.5, gate.x + x + 1.5, Y.foot, gate.y - 0.3, STEEL, 0.08)
  metalDoor(c, end, door)
  c.lamp(end, 18.5, 2, 10, 9)
}

/** Signs and boxes on the roofs. */
export function roofs(c) {
  const { ctx, near } = c
  const w = WALLS.coop
  coop(c, w, { s: 16.5, y: 3, height: 2.4 })
  ctx.glow.box(w, 21.6, 21.72, 2.8, 4.9, 0, 0.1, [1.2, 1.2, 1.15])
  name(c, w, 'Maksimarket', { s: 28.5, y: 3.05, height: 1.6, width: 12, far: true })
  coop(c, ROOF_SIGN, { s: 5.5, y: 10.5, height: 2.2, d: -0.4 })
  for (const screen of SCREEN_WALLS) {
    const L = screen.length
    poster(ctx, screen, { s0: 1, s1: L - 1, y0: 7.1, y1: 10, d: 0.02, depth: 0.2 })
  }
  // A white cube with the apple of the name stands on the box with the screens.
  const cube = SCREEN_WALLS[1]
  ctx.glow.box(cube, 1, 3.2, Y.box, Y.box + 2.2, -2.6, -0.4, [0.95, 0.95, 0.92], { back: true, topColour: SNOW })
  for (const side of [cube, SCREEN_WALLS[0]]) {
    const L = side.length
    const [s, d] = side === cube ? [2.1, -0.4] : [L - 1.5, 0]
    if (side === cube) name(c, side, 'de', { s, y: Y.box + 0.6, height: 1.2, colour: [1.35, 0.07, 0.05], lift: d + 0.03 })
  }

  // The glass roof above the passage has two slopes.
  const [a, b, e, f] = SKYLIGHT
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  const [r0, r1] = [mid(a, f), mid(b, e)]
  const at = ([x, z], y) => [x, y, z]
  const [foot, eave, ridge] = [6.3, 6.9, 9.4]
  for (const [p, q, out, m, n] of [[a, b, wall(a, b).n, r0, r1], [e, f, wall(e, f).n, r1, r0]]) {
    ctx.plaster.poly([at(p, foot), at(q, foot), at(q, eave), at(p, eave)], [out[0], 0, out[1]], DARK)
    ctx.glow.poly([at(p, eave), at(q, eave), at(n, ridge), at(m, ridge)], [out[0] * 0.5, 0.86, out[1] * 0.5], [0.42, 0.36, 0.26])
  }
  for (const [p, q, m] of [[b, e, r1], [f, a, r0]]) {
    const { n } = wall(p, q)
    ctx.plaster.poly([at(p, foot), at(q, foot), at(q, eave), at(m, ridge), at(p, eave)], [n[0], 0, n[1]], DARK)
  }
  if (near) for (const [s, d] of [[12, -14], [30, -20], [46, -16]]) ctx.metal.box(WALLS.river, s, s + 3, 6.3, 7.9, d - 2.2, d, STEEL, { back: true, topColour: SNOW })
}

/** The tall board beside the way in from Kalda tee. */
export function pylon(c) {
  const { ctx, ground } = c
  const { at: [x, z], along: [u, v], half, depth, height } = PYLON
  const foot = ground(x, z)
  const [a, b] = [[x - u * half, z - v * half], [x + u * half, z + v * half]]
  for (const [p, q] of [[a, b], [b, a]]) {
    const middle = wall(p, q)
    const w = { ...middle, at: (s, y, d = 0) => middle.at(s, y, d + depth / 2) }
    ctx.metal.box(w, 0, 2 * half, foot - 0.4, foot + height, -depth / 2, 0, BLACK, { topColour: SNOW })
    eeden(c, w, { s: half, y: foot + height - 1.6, width: 2.4, d: 0.02 })
    poster(ctx, w, { s0: 0.35, s1: 2 * half - 0.35, y0: foot + 6, y1: foot + 12.8, d: 0, depth: 0.06 })
    coop(c, w, { s: half, y: foot + 4.7, height: 0.75, d: 0.02 })
    names(c, w, [[half, foot + 3.9, 'APOLLO', 0.4], [half, foot + 3.2, 'JYSK', 0.4], [half, foot + 2.5, 'pet city', 0.4]])
  }
  ctx.colliders.push({ from: a, to: b, r: depth / 2 })
}
