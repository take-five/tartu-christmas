import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { WARM } from '../light/Bulbs.js'
import { lifted } from '../tiles/lifted.js'
import { DIR, RINK, locate, place } from './layout.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#1d2022')
/** The ice above the floor of the rink. */
const ICE = 0.07
/** Wood that meets the ice is this much lower, or the two surfaces would flicker. */
const UNDER = 0.012
/** The steps from the lower entrance towards the tree. */
const STEPS = { from: RINK.u + RINK.ru + 0.1, half: 2.2, rise: 0.15, tread: 0.34 }

/** Water freezes level, so the floor of the rink lies on the highest ground below it. */
export function rinkFloor(ground) {
  let top = -Infinity
  for (let r = 0; r <= 1; r += 0.1) for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2
    top = Math.max(top, ground(...place(RINK.u + Math.cos(a) * (RINK.ru + 0.4) * r, RINK.v + Math.sin(a) * (RINK.rv + 0.4) * r)))
  }
  return top
}

export const rinkLevel = (ground) => rinkFloor(ground) + ICE

/** The flight of steps down to the square: { count, run, drop } from the ice to the ground at its foot. */
function flight(ground) {
  const level = rinkLevel(ground)
  const drop = level - ground(...place(STEPS.from + 2, 0))
  const count = Math.max(1, Math.round(drop / STEPS.rise))
  return { level, drop, count, run: count * STEPS.tread }
}

/** The ice and its steps as places that a person can walk on, in the form that the terrain takes. */
export function rinkFloors(ground) {
  const { level, drop, run } = flight(ground)
  const onIce = (u, v) => ((u - RINK.u) / (RINK.ru + 0.1)) ** 2 + ((v - RINK.v) / (RINK.rv + 0.1)) ** 2 <= 1
  return [
    { covers: (x, z) => onIce(...locate(x, z)), height: () => level },
    {
      covers: (x, z) => {
        const [u, v] = locate(x, z)
        return Math.abs(v) < STEPS.half && u > RINK.u + RINK.ru - 1 && u < STEPS.from + run
      },
      height: (x, z) => level - drop * Math.max(0, (locate(x, z)[0] - STEPS.from) / run),
    },
  ]
}

/** Position on the oval edge of the rink, `grow` metres outside it. */
export const rinkPoint = (a, grow = 0) => place(RINK.u + Math.cos(a) * (RINK.ru + grow), RINK.v + Math.sin(a) * (RINK.rv + grow))

export function addRink(ctx, scene, iceMaterial, ground) {
  const floor = rinkFloor(ground)
  const shape = new THREE.Shape(Array.from({ length: 96 }, (_, i) => {
    const [x, z] = rinkPoint((i / 96) * Math.PI * 2)
    return new THREE.Vector2(x, -z)
  }))
  const ice = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), iceMaterial)
  ice.position.y = floor + ICE
  ice.receiveShadow = true
  scene.add(ice)

  lifted(ctx, floor, () => edgeOf(ctx, Math.min(...edgeGround(ground)) - floor - 0.2))
  steps(ctx, ground)
}

const edgeGround = (ground) => Array.from({ length: 64 }, (_, k) => ground(...rinkPoint((k / 64) * Math.PI * 2, 0.2)))

/** The boards around the ice, on a wooden base that goes down to `low`. */
function edgeOf(ctx, low) {
  const count = 64
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2
    const [ax, az] = rinkPoint(angle, 0.1)
    const [bx, bz] = rinkPoint(((k + 1) / count) * Math.PI * 2, 0.1)
    const length = Math.hypot(bx - ax, bz - az)
    const r = [(bx - ax) / length, (bz - az) / length]
    const wall = wallFrame([ax, az], r, [r[1], -r[0]])
    ctx.wood.box(wall, 0, length, low, ICE - UNDER - 0.008, -0.3, 0.1, rgb('#4e3a28'), { back: true })
    // Two entrances: one towards the tree, one towards the town hall.
    if (k < 2 || k > count - 3 || Math.abs(k - count / 2) < 2) continue
    ctx.paint.box(wall, 0, length, 0, 0.92, -0.04, 0.04, rgb('#d7dbe0'), { back: true })
    ctx.wood.box(wall, 0, length, 0.92, 1.0, -0.09, 0.09, rgb('#9a7650'), { back: true })
    ctx.paint.box(wall, 0, length, 0.08, 0.24, -0.05, 0.05, rgb('#8d2430'), { back: true })
    if (k % 2 === 0) ctx.snow.box(wall, 0, length, 1.0, 1.04, -0.07, 0.07, SNOW, { back: true })
    ctx.bulbs.line([wall.at(0, 0.86, 0.07), wall.at(length / 2, 0.72, 0.07), wall.at(length, 0.86, 0.07)], 0.22, WARM.map((c) => c * 0.7), 0.028)
    ctx.colliders.push({ x: (ax + bx) / 2, z: (az + bz) / 2, r: length / 2 + 0.12 })
    if (k % 6 === 0) ctx.field.add(ax, 1.1, az, '#ffd9a8', 1.8, 6)
  }
}

/** Wooden steps with a rail on each side. The rails also keep people from stepping through the side. */
function steps(ctx, ground) {
  const { level, drop, count, run } = flight(ground)
  const [x, z] = place(STEPS.from, 0)
  const frame = wallFrame([x, z], [-DIR[1], DIR[0]], DIR, level)
  const { half, tread } = STEPS
  const rise = drop / count
  for (let k = 0; k < count; k++) {
    // The top step reaches under the ice, because the edge of the ice is round.
    const [top, from] = k ? [-k * rise, k * tread] : [-UNDER, -0.6]
    ctx.wood.box(frame, -half, half, -drop - 0.3, top, from, (k + 1) * tread, rgb('#7a5c3e'), { topColour: rgb('#a9a4a0') })
  }
  for (const side of [-half, half]) {
    const at = (d, y) => frame.at(side, y - drop * (d / run), d)
    for (const d of [0, run / 2, run]) ctx.metal.box(frame, side - 0.03, side + 0.03, -drop - 0.2, 0.95 - drop * (d / run), d - 0.03, d + 0.03, IRON, { back: true })
    for (const y of [0.5, 0.95]) for (const s of [-0.03, 0.03]) {
      const across = (p) => [p[0] + frame.r[0] * s, p[1], p[2] + frame.r[1] * s]
      ctx.metal.poly([at(0, y - 0.05), at(run, y - 0.05), at(run, y), at(0, y)].map(across), [frame.r[0] * Math.sign(s), 0, frame.r[1] * Math.sign(s)], IRON)
    }
    const [a, b] = [at(0, 0), at(run, 0)]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.06 })
  }
}
