import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { closestOnSegment } from '../geo/polygon.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#1d2022')
const PLANK = rgb('#7c5a3a')
const STONE = rgb('#8b8882')
const BRONZE = rgb('#4b4f45')

/** `frame` has its origin at the middle of the bench, on the ground. */
export function bench(ctx, frame, near = true) {
  if (near) {
    for (const s of [-0.75, 0.75]) ctx.metal.box(frame, s - 0.04, s + 0.04, 0, 0.44, -0.22, 0.22, IRON, { back: true })
    for (const d of [-0.17, 0, 0.17]) ctx.wood.box(frame, -0.95, 0.95, 0.44, 0.48, d - 0.07, d + 0.07, PLANK, { back: true })
    for (const y of [0.66, 0.84]) ctx.wood.box(frame, -0.95, 0.95, y, y + 0.12, -0.27, -0.23, PLANK, { back: true })
    ctx.snow.box(frame, -0.93, 0.93, 0.48, 0.55, -0.22, 0.22, SNOW, { back: true })
  }
  const [x, , z] = frame.at(0, 0, 0)
  ctx.colliders.push({ x, z, r: 0.75 })
}

/** A mapped bench. Without a mapped direction it looks towards the nearest path. */
export function addBench(ctx, { x, z, direction }, city, near) {
  let facing = direction === undefined ? null : [Math.sin((direction * Math.PI) / 180), -Math.cos((direction * Math.PI) / 180)]
  if (!facing) {
    let best = 12
    for (const { line } of city.roadLookup.at(x, z, 12)) {
      for (let i = 1; i < line.length; i++) {
        const p = closestOnSegment(x, z, line[i - 1], line[i])
        const d = Math.hypot(p[0] - x, p[1] - z)
        if (d < best && d > 0.05) [best, facing] = [d, [(p[0] - x) / d, (p[1] - z) / d]]
      }
    }
  }
  const n = facing ?? [0, 1]
  bench(ctx, wallFrame([x, z], [n[1], -n[0]], n, city.terrain.ground(x, z)), near)
}

/** Simple stand-in for a statue until a landmark module has the real one. */
export function addStatue(ctx, { x, z, kind }, ground, near) {
  if (['plaque', 'street_art', 'fountain'].includes(kind)) return
  const y = ground(x, z)
  const segments = near ? 10 : 5
  const put = (builder, geometry, h, colour) => builder.add(geometry, new THREE.Matrix4().makeTranslation(x, y + h, z), colour)
  if (kind === 'stone' || kind === 'stele') put(ctx.plaster, new THREE.IcosahedronGeometry(0.8, near ? 1 : 0).scale(1, 0.9, 0.7), 0.4, STONE)
  else {
    put(ctx.plaster, new THREE.BoxGeometry(1.5, 0.3, 1.5), 0.05, STONE)
    put(ctx.plaster, new THREE.BoxGeometry(0.95, 1.7, 0.95), 0.95, STONE)
    put(ctx.snow, new THREE.BoxGeometry(1.0, 0.07, 1.0), 1.83, SNOW)
    const figure = kind === 'bust' || kind === 'obelisk'
      ? [[0.12, 0], [0.16, 0.15], [0.3, 0.3], [0.26, 0.45], [0.1, 0.52], [0.13, 0.62], [0.15, 0.74], [0.1, 0.88], [0, 0.92]]
      : [[0.34, 0], [0.36, 0.5], [0.27, 1.05], [0.33, 1.45], [0.3, 1.62], [0.1, 1.72], [0.14, 1.86], [0.14, 1.98], [0, 2.1]]
    put(ctx.metal, new THREE.LatheGeometry(figure.map(([r, h]) => new THREE.Vector2(r, h)), segments).scale(1, 1, 0.75), 1.85, BRONZE)
  }
  ctx.colliders.push({ x, z, r: 0.95 })
}

/** Net and posts of a tennis court. Snow hides the lines. */
export function addCourt(ctx, { sport, ring }, ground, near) {
  if (sport !== 'tennis' && sport !== 'padel') return
  const [a, b, c, d] = ring
  if (!d) return
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) > Math.hypot(c[0] - b[0], c[1] - b[1])
  const [from, to] = long ? [mid(a, b), mid(c, d)] : [mid(b, c), mid(d, a)]
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const r = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  const frame = wallFrame(from, r, [r[1], -r[0]], ground(...from))
  for (const s of [0.8, length - 0.8]) ctx.metal.box(frame, s - 0.05, s + 0.05, 0, 1.15, -0.05, 0.05, IRON, { back: true })
  ctx.fabric.box(frame, 0.8, length - 0.8, 0.95, 1.02, -0.015, 0.015, rgb('#d8dade'), { back: true })
  if (!near) return
  for (let s = 1.1; s < length - 0.8; s += 0.35) ctx.metal.box(frame, s, s + 0.012, 0.05, 0.95, -0.005, 0.005, IRON, { back: true })
  for (let y = 0.2; y < 0.95; y += 0.15) ctx.metal.box(frame, 0.8, length - 0.8, y, y + 0.012, -0.005, 0.005, IRON, { back: true })
  for (let s = 0.8; s < length - 0.8; s += 1) ctx.colliders.push({ x: frame.at(s, 0)[0], z: frame.at(s, 0)[2], r: 0.45 })
}
