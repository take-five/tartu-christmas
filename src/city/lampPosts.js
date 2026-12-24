import * as THREE from 'three'
import { WARM } from '../light/Bulbs.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#1d2022')
const STEEL = rgb('#4d5257')
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)
const lathe = (points, segments = 12) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments)

const POST = lathe([[0.2, 0], [0.2, 0.12], [0.13, 0.2], [0.13, 0.7], [0.16, 0.76], [0.075, 0.95], [0.055, 2.9], [0.09, 2.95], [0.055, 3.05], [0.05, 3.3], [0.13, 3.42]])
const GLASS = lathe([[0.12, 0], [0.21, 0.42], [0.2, 0.44]], 6)
const CAP = lathe([[0.27, 0], [0.22, 0.08], [0.08, 0.22], [0.03, 0.3], [0.03, 0.42], [0, 0.42]], 6)
const SNOW_CAP = lathe([[0.27, 0.03], [0.24, 0.12], [0.1, 0.27], [0, 0.33]], 8)
const BARS = Array.from({ length: 6 }, (_, k) => new THREE.CylinderGeometry(0.012, 0.012, 0.46, 4).rotateX(0.2).translate(0, 0.22, 0.17).rotateY((k / 6) * Math.PI * 2))
const FAR_POST = new THREE.CylinderGeometry(0.06, 0.1, 3.44, 4, 1, true).translate(0, 1.72, 0)
const FAR_GLASS = new THREE.CylinderGeometry(0.2, 0.12, 0.42, 4).translate(0, 0.21, 0)

/** The glass of a lantern with its iron bars and its snowy cap. `y` is the lowest point of the glass. */
export function lanternHead(ctx, x, y, z, near, glow = [5.2, 2.9, 1.15]) {
  if (!near) return void ctx.glow.add(FAR_GLASS, at(x, y, z), glow)
  ctx.glow.add(GLASS, at(x, y, z), glow)
  for (const bar of BARS) ctx.metal.add(bar, at(x, y, z), IRON)
  ctx.metal.add(CAP, at(x, y + 0.44, z), IRON)
  ctx.snow.add(SNOW_CAP, at(x, y + 0.44, z), SNOW)
}

/** Old-town lantern on an iron post. */
export function lantern(ctx, { x, z, y = 0 }, { colour = '#ffa64d', power = 44, reach = 20, near = true, glow } = {}) {
  ctx.metal.add(near ? POST : FAR_POST, at(x, y, z), IRON)
  lanternHead(ctx, x, y + 3.44, z, near, glow)
  ctx.field.add(x, y + 3.6, z, colour, power, reach)
  ctx.colliders.push({ x, z, r: 0.25 })
}

const MAST = new THREE.CylinderGeometry(0.06, 0.11, 8.2, 8, 1, true).translate(0, 4.1, 0)
const FAR_MAST = new THREE.CylinderGeometry(0.06, 0.11, 8.2, 4, 1, true).translate(0, 4.1, 0)

/** Tall street lamp with an arm over the road. Its light is less orange than that of a lantern. */
function mast(ctx, { x, z, y, facing }, near) {
  ctx.metal.add(near ? MAST : FAR_MAST, at(x, y, z), STEEL)
  const arm = wallFrame([x, z], [facing[1], -facing[0]], facing, y)
  ctx.metal.box(arm, -0.035, 0.035, 8.1, 8.17, 0, 1.5, STEEL)
  ctx.metal.box(arm, -0.13, 0.13, 8.06, 8.19, 1.2, 1.95, STEEL)
  ctx.glow.poly([arm.at(-0.1, 8.05, 1.25), arm.at(0.1, 8.05, 1.25), arm.at(0.1, 8.05, 1.9), arm.at(-0.1, 8.05, 1.9)], [0, -1, 0], [9, 7.4, 5.2])
  if (near) ctx.snow.box(arm, -0.12, 0.12, 8.19, 8.25, 1.22, 1.93, SNOW)
  const [lx, ly, lz] = arm.at(0, 7.7, 1.6)
  ctx.field.add(lx, ly, lz, '#ffdcae', 92, 27)
  ctx.colliders.push({ x, z, r: 0.25 })
}

export function addLamp(ctx, lamp, ground, near) {
  const spot = { ...lamp, y: lamp.y ?? ground(lamp.x, lamp.z) }
  if (lamp.kind === 'mast') mast(ctx, spot, near)
  else if (lamp.kind === 'park') lantern(ctx, spot, { colour: '#ffbd78', power: 26, near, glow: [4.2, 2.7, 1.3] })
  else lantern(ctx, spot, { near, power: lamp.power, reach: lamp.reach })
  if (lamp.string) stringTo(ctx, spot, lamp.string, ground)
}

/** Small warm lights on a cable from the top of a lamp to the next one at [x, z]. */
function stringTo(ctx, { x, y, z }, [tx, tz], ground) {
  const ty = ground(tx, tz)
  const sag = 0.9
  const points = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8
    return [x + (tx - x) * t, y + (ty - y) * t + 3.3 - sag * 4 * t * (1 - t), z + (tz - z) * t]
  })
  ctx.bulbs.line(points, 0.42, WARM, 0.04)
}
