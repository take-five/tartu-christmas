import { rgb } from '../geo/MeshBuilder.js'

const SNOW = rgb('#c9d2e0')
const COVERED = 0.5
const models = new Map()

function model({ modelOf }, name, level) {
  const key = `${name} ${level}`
  if (!models.has(key)) models.set(key, modelOf(name, level))
  return models.get(key)
}

/**
 * Puts a sculpture from sculptures/index.js into the mesh of its tile. `ctx.figures` gets its place too,
 * because StatueDetails.js draws the same sculpture with all details beside the player.
 * `spans` has its place in the index of each part, so that the tile can leave it out while the details are there.
 * `ctx.modelOf` is the function from model.js. Only the worker has it, because the page does not need the sculptures twice.
 * `matrix` moves and scales it evenly. `stone` is for granite and marble, and the others are bronze.
 */
export function addFigure(ctx, name, matrix, { near, colour, stone = false }) {
  const { position, normal, shade, snow, index } = model(ctx, name, near ? 'near' : 'far')
  const e = matrix.elements
  const scale = Math.hypot(e[0], e[1], e[2])
  const turned = (v, i, k) => (e[k] * v[i] + e[k + 4] * v[i + 1] + e[k + 8] * v[i + 2])
  const spans = {}
  const put = (builder, triangles, tint) => {
    if (!triangles.length) return
    const part = Object.keys(ctx.builders).find((key) => ctx.builders[key] === builder)
    spans[part] ??= [builder.index.length, 0]
    spans[part][1] += triangles.length
    const places = new Map()
    for (const v of triangles) {
      if (!places.has(v)) {
        places.set(v, builder.position.length / 3)
        for (let k = 0; k < 3; k++) {
          builder.position.push(turned(position, v * 3, k) + e[12 + k])
          builder.normal.push(turned(normal, v * 3, k) / scale)
          builder.color.push(tint[k] * shade[v])
        }
        builder.uv.push(position[v * 3] + position[v * 3 + 2], position[v * 3 + 1])
        if (builder.surfaces) builder.surf.push(0, 0)
      }
      builder.index.push(places.get(v))
    }
  }
  const [bare, covered] = [[], []]
  for (let i = 0; i < index.length; i += 3) {
    const corners = index.slice(i, i + 3)
    const lies = corners.reduce((sum, v) => sum + snow[v], 0) > COVERED * 3
    for (const v of corners) (lies ? covered : bare).push(v)
  }
  put(stone ? ctx.plaster : ctx.metal, bare, colour)
  put(ctx.snow, covered, SNOW)
  ctx.figures.push({ name, colour, stone, matrix: [...e], spans })
}
