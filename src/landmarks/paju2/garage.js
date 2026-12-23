import { SNOW } from '../../city/building.js'
import { addLamp } from '../../city/lampPosts.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { face, flat } from '../parts/building.js'
import { facing } from '../parts/windowWall.js'
import { CONCRETE } from './groundFloor.js'
import { DECK, OUTLINE, STAIRS, TOWER } from './plan.js'
import { address } from './signs.js'
import { SLAT, slats } from './slats.js'

const ASPHALT = rgb('#84878c')
const LINES = rgb('#dfe1e4')
const DARK = rgb('#131417')
const WOOD = rgb('#8a5f3c')
const PARAPET = 0.35
const LEVEL = 3
const DEEP = 0.7
const LAMP = [2.6, 2.2, 1.6]
const { north, east, gate, wall: [w0, w1], slope: { outer: [o0, o1], inner }, room: [r0, r1], high, middle, low, roomRoof, roomTop } = DECK

/**
 * The parking deck beside the tower. Its two halves are parted by a wall. One half rises from the middle height to the
 * high one and the other falls to the low one, and cars turn at the end near the gate. Heights are from the 3D building model.
 */
export function garage(ctx, { base, foot, far, site }) {
  ctx.colliders.push({ ring: [...OUTLINE.slice(1, 6)] })
  decks(ctx, base, far)
  const river = facing(north, TOWER[1], base)
  const at = ([x, z]) => Math.hypot(x - north[0], z - north[1])
  side(ctx, river, [[0, high], [at(w0), high], [at(w0), low], [at(r0), low]], { foot, far })
  room(ctx, base, foot, far, river, at(r0))
  const street = facing(east, north, base)
  const from = ([x, z]) => Math.hypot(x - east[0], z - east[1])
  side(ctx, street, [[0, middle], [from(o1), middle], [from(o0), high], [street.length, high]], { foot, far })
  const front = facing(TOWER[2], east, base)
  const [g0, g1] = [18.5, 27.4]
  side(ctx, front, [[0, middle], [g0, middle]], { foot, far })
  entrance(ctx, front, g0, g1, foot)
  side(ctx, front, [[g1, middle], [front.length, middle]], { foot, far })
  stairs(ctx, base, foot, far)
  for (const [x, z, facingTo] of [[975, 106.2, [-0.75, 0.66]], [1002, 124, [-0.76, -0.65]], [981, 98, [0.66, 0.75]]]) {
    addLamp(ctx, { x, z, y: base + (x > 1000 ? middle : 8), kind: 'mast', facing: facingTo }, site.ground, !far)
  }
}

function decks(ctx, base, far) {
  const at = ([x, z], y) => [x, base + y, z]
  const plate = (...corners) => ctx.metal.poly(corners.map(([p, y]) => at(p, y)), [0, 1, 0], ASPHALT)
  plate([north, high], [o0, high], [inner, high], [w0, high])
  plate([o0, high], [o1, middle], [w1, middle], [inner, high])
  plate([w0, low], [inner, low], [r0, low])
  plate([inner, low], [w1, middle], [r1, middle], [r0, low])
  plate([w1, middle], [o1, middle], [east, middle], [gate, middle])
  plate([w1, middle], [gate, middle], [TOWER[2], middle], [r1, middle])
  const divider = facing(w0, w1, base)
  const n = [divider.n[0], 0, divider.n[1]]
  ctx.plaster.surface = CONCRETE.surface
  ctx.plaster.poly([at(w0, low), at(inner, low), at(inner, high), at(w0, high)], n, CONCRETE.colour)
  ctx.plaster.poly([at(inner, low), at(w1, middle), at(inner, high)], n, CONCRETE.colour)
  const top = (x) => (x < 16 ? high : high - ((high - middle) * (x - 16)) / (divider.length - 16))
  slats(ctx, divider, [0.3, divider.length - 0.3], [99, top], { far, posts: 1.1 })
  if (far) return
  // Lines of the parking places beside the wall in the middle, on both decks.
  for (let x = 3; x < divider.length - 3; x += 2.55) {
    const s = divider.length - x
    const under = x < 16 ? low : low + ((middle - low) * (x - 16)) / (divider.length - 16)
    for (const [d0, d1, y] of [[-5.2, -0.4, top(x)], [0.4, 5.2, under]]) {
      ctx.paint.poly([divider.at(s - 0.06, y + 0.03, d0), divider.at(s + 0.06, y + 0.03, d0), divider.at(s + 0.06, y + 0.03, d1), divider.at(s - 0.06, y + 0.03, d1)], [0, 1, 0], LINES)
    }
  }
}

/** An open side: dark depth, edges of concrete floors, slats, and a fence above the deck. `profile` is the deck as [x, height]. */
function side(ctx, wall, profile, { foot, far }) {
  const L = wall.length
  for (let i = 1; i < profile.length; i++) {
    const [[a, ya], [b, yb]] = [profile[i - 1], profile[i]]
    if (b - a < 0.01) {
      // The end of the high deck beside the low one.
      const [y0, y1] = [Math.min(ya, yb), Math.max(ya, yb)]
      ctx.metal.box(wall, L - a - 0.1, L - a + 0.1, y0 - 0.5, y1 + PARAPET + 0.02, -0.3, 0.02, CONCRETE.colour, { back: true })
      continue
    }
    const quad = (builder, low0, low1, high0, high1, d, colour, way = 1) => builder.poly([wall.at(L - a, low0, d), wall.at(L - b, low1, d), wall.at(L - b, high1, d), wall.at(L - a, high0, d)], [wall.n[0] * way, 0, wall.n[1] * way], colour)
    quad(ctx.metal, foot, foot, ya, yb, -DEEP, DARK)
    ctx.plaster.surface = CONCRETE.surface
    quad(ctx.plaster, ya - 0.55, yb - 0.55, ya + PARAPET, yb + PARAPET, 0, CONCRETE.colour)
    quad(ctx.plaster, ya, yb, ya + PARAPET, yb + PARAPET, -0.25, CONCRETE.colour, -1)
    ctx.snow.poly([wall.at(L - a, ya + PARAPET, 0), wall.at(L - b, yb + PARAPET, 0), wall.at(L - b, yb + PARAPET, -0.25), wall.at(L - a, ya + PARAPET, -0.25)], [0, 1, 0], SNOW)
    quad(ctx.plaster, ya - LEVEL - 0.3, yb - LEVEL - 0.3, ya - LEVEL + 0.3, yb - LEVEL + 0.3, -0.02, CONCRETE.colour)
    quad(ctx.plaster, foot, foot, 1.15, 1.15, -0.02, CONCRETE.colour)
    const deck = (x) => ya + ((yb - ya) * (x - a)) / (b - a)
    slats(ctx, wall, [a, b], [1.4, (x) => deck(x) + PARAPET], { far, posts: 2 })
    for (let x = a + 3; x < b - 1; x += 8) {
      for (const y of [deck(x) - 0.85, deck(x) - LEVEL - 0.6]) if (y > 1.3) ctx.glow.box(wall, L - x - 0.5, L - x + 0.5, y, y + 0.08, -DEEP, -DEEP + 0.1, LAMP)
    }
  }
}

/** Room between the deck and the tower, with the black panel of the address on its wall to the river. */
function room(ctx, base, foot, far, river, x0) {
  const L = river.length
  const wall = facing(r1, r0, base)
  const n = [wall.n[0], 0, wall.n[1]]
  ctx.plaster.surface = CONCRETE.surface
  ctx.plaster.poly([wall.at(0, low), wall.at(wall.length, middle), wall.at(wall.length, roomTop), wall.at(0, roomTop)], n, CONCRETE.colour)
  face(ctx.plaster, river, 0, L - x0, foot, roomTop, CONCRETE.colour)
  // The inner sides and the top of both walls.
  ctx.plaster.box(wall, 0, wall.length, roomRoof - 0.1, roomTop, -0.25, -0.02, CONCRETE.colour, { back: true, topColour: SNOW })
  ctx.plaster.box(river, 0, L - x0, roomRoof - 0.1, roomTop, -0.25, -0.02, CONCRETE.colour, { back: true, topColour: SNOW })
  flat(ctx.metal, [TOWER[1], r0, r1], base + roomRoof, DARK)
  const [door, grille] = [[L - 3.1, L - 0.7, foot, 3.7], [L - 3.6, L - 0.3, 5.3, 8]]
  const panel = ([a, b, y0, y1], colour, d) => face(ctx.paint, river, L - b, L - a, y0, y1, colour, d)
  panel(door, WOOD, 0.02)
  panel([door[0] + 0.55, door[1] - 0.55, foot, 3.55], DARK, 0.04)
  panel(grille, SLAT, 0.03)
  slats(ctx, river, [x0, L], [1.1, () => roomTop], { far, free: [door], bay: 2.4 })
  address(ctx, river, L - 1.9, 0.8)
  ctx.field.add(...river.at(1.9, 3.3, 1), '#ffdfb8', 9, 8)
  ctx.metal.box(wall, wall.length - 4.6, wall.length - 1.6, roomRoof, 11.2, -4.2, -1.9, CONCRETE.colour, { back: true })
}

/** The way in for cars: a deep dark opening with light from the ceiling. */
function entrance(ctx, wall, x0, x1, foot) {
  const [a, b] = [wall.length - x1, wall.length - x0]
  const [top, back] = [3.5, -7]
  ctx.plaster.surface = CONCRETE.surface
  ctx.plaster.box(wall, a, b, top, middle + PARAPET, -0.25, 0, CONCRETE.colour, { back: true, topColour: SNOW })
  const put = (points, n, colour) => ctx.metal.poly(points.map((p) => wall.at(...p)), n, colour)
  const [n, r] = [[wall.n[0], 0, wall.n[1]], [wall.r[0], 0, wall.r[1]]]
  const GREY = rgb('#56585c')
  put([[a, foot, back], [b, foot, back], [b, top, back], [a, top, back]], n, GREY)
  put([[a, foot, back], [a, foot, 0], [a, top, 0], [a, top, back]], r, GREY)
  put([[b, foot, back], [b, foot, 0], [b, top, 0], [b, top, back]], r.map((v) => -v), GREY)
  put([[a, top, back], [b, top, back], [b, top, -0.25], [a, top, -0.25]], [0, -1, 0], GREY)
  for (const s of [a + 2.4, b - 2.4]) {
    ctx.glow.box(wall, s - 0.6, s + 0.6, top - 0.1, top - 0.02, -3.2, -3, LAMP)
    ctx.field.add(...wall.at(s, top - 0.5, -2.4), '#ffe6c4', 11, 9)
  }
  ctx.metal.box(wall, (a + b) / 2 - 0.2, (a + b) / 2 + 0.2, foot, top, -0.5, -0.1, SLAT, { back: true })
  ctx.paint.box(wall, a + 0.3, b - 0.3, top - 0.3, top - 0.18, 0.02, 0.1, rgb('#d8b321'), { back: true })
}

function stairs(ctx, base, foot, far) {
  const { ring, top } = STAIRS
  ctx.plaster.surface = CONCRETE.surface
  ring.forEach((p, i) => {
    const wall = facing(ring[(i + 1) % 4], p, base)
    const outside = i === 2 || i === 3
    // A little before the edge of the deck, which is in the same line.
    face(ctx.plaster, wall, 0, wall.length, foot, top, CONCRETE.colour, 0.05)
    if (outside) slats(ctx, wall, [0, wall.length], [1.4, () => top - 0.2], { far, bay: 2 })
  })
  flat(ctx.snow, ring, base + top, SNOW)
}
