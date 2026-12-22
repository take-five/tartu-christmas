import { SNOW } from '../city/building.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { railing } from '../landmarks/parts/railing.js'
import { steps, sweep } from '../landmarks/parts/span.js'

const [WET, FROST] = [rgb('#3f403c'), rgb('#aeb6c2')]
const CONCRETE = { face: rgb('#8b8a84'), joint: rgb('#5c5b56'), cap: rgb('#a09e97'), joints: 3 }
const STONE = { face: rgb('#a2947c'), joint: rgb('#6e6351'), cap: rgb('#b1a68f'), joints: 1.6 }
const IRON = rgb('#22262c')

/** The dark band goes up to the usual spring water level. */
const TIDE = 0.4
const [KERB, INNER, OUTER] = [0.14, -0.42, 0.07]
const RAIL = -0.17

// Shapes and colours come from photos of each stretch.
const RAILS = {
  bars: { posts: 3.2, post: 0.045, top: 1.02, rails: [[0.12, 0.05], [1.06, 0.07]], bars: 0.17, lean: 0.09, colour: IRON },
  beam: { posts: 2.6, post: 0.075, top: 1, rails: [[0.55, 0.08], [1.06, 0.12]], colour: rgb('#c8892a') },
  pipe: { posts: 2.6, post: 0.035, top: 1, rails: [[0.52, 0.045], [1.04, 0.06]], colour: rgb('#574943') },
  rails: { posts: 2.6, post: 0.04, top: 1, rails: [[0.4, 0.04], [0.72, 0.04], [1.04, 0.06]], colour: rgb('#8d9298') },
}

/** One straight piece of a quay: the wall, its snowy top and the railing. */
export function addQuay(ctx, { line, quay, s0, s1, kind }, terrain, near) {
  const [a, b] = [line.at(s0 + 0.001), line.at(s1 - 0.001)]
  const { dir, land } = a
  const frame = wallFrame([a.x, a.z], dir, land.map((c) => -c))
  const length = s1 - s0
  const water = terrain.level
  const look = quay.stone ? STONE : CONCRETE
  const built = s0 > -0.01 && s1 < line.length + 0.01
  // Beyond the ends the wall sinks into the natural bank.
  const [y0, y1] = built ? [a.top + KERB, b.top + KERB] : [a, b].map(({ x, z }) => Math.max(water - 0.2, terrain.land(x + land[0] * 0.05, z + land[1] * 0.05) + 0.05))
  const top = (s) => y0 + ((y1 - y0) * s) / length
  const out = [frame.n[0], 0, frame.n[1]]
  const band = (from, to, colour, d = 0) => ctx.plaster.poly([frame.at(0, from(0), d), frame.at(length, from(length), d), frame.at(length, to(length), d), frame.at(0, to(0), d)], out, colour)
  const tide = (s) => Math.min(top(s), water + TIDE)
  band(() => water - 0.8, tide, WET)
  band(tide, top, look.face)
  if (near) {
    band(tide, (s) => Math.min(top(s), tide(s) + 0.05), FROST, 0.006)
    for (const s of steps(0, length, Math.max(1, Math.round(length / look.joints))).slice(1)) {
      ctx.plaster.poly([frame.at(s - 0.03, water, 0.008), frame.at(s, water, 0.008), frame.at(s, top(s) - 0.1, 0.008), frame.at(s - 0.03, top(s) - 0.1, 0.008)], out, look.joint)
    }
  }
  const edge = [[0, y0], [length, y1]]
  sweep(ctx.plaster, frame, edge, { below: 0.24, d0: INNER, d1: OUTER, colour: look.cap, caps: near })
  sweep(ctx.snow, frame, edge, { above: 0.06, d0: INNER + 0.05, d1: OUTER - 0.05, colour: SNOW, caps: near })
  if (!kind) return

  // Without a railing there is still a kerb that stops the feet of the player.
  const guard = [0, length].map((s) => frame.at(s, 0, RAIL))
  const [lowest, highest] = [Math.min(y0, y1), Math.max(y0, y1)]
  ctx.colliders.push({ from: [guard[0][0], guard[0][2]], to: [guard[1][0], guard[1][2]], r: 0.1, y0: lowest - 1, y1: highest + 1.4 })
  if (kind === 'bollards') bollards(ctx, frame, length, top)
  if (!RAILS[kind]) return
  const style = RAILS[kind]
  railing(ctx, frame, { s0: 0, s1: length, d: RAIL, height: top, ...style, far: !near })
  const [, thick] = style.rails.at(-1)
  sweep(ctx.snow, frame, edge.map(([s, y]) => [s, y + style.rails.at(-1)[0]]), { above: 0.035, d0: RAIL - thick * 0.6, d1: RAIL + thick * 0.6, colour: SNOW, caps: false })
}

function bollards(ctx, frame, length, top) {
  for (const s of steps(0, length, Math.max(1, Math.round(length / 8))).slice(1)) {
    const y = top(s)
    ctx.metal.box(frame, s - 0.12, s + 0.12, y, y + 0.42, RAIL - 0.12, RAIL + 0.12, IRON, { back: true })
    ctx.snow.box(frame, s - 0.15, s + 0.15, y + 0.42, y + 0.52, RAIL - 0.15, RAIL + 0.15, SNOW, { back: true })
  }
}
