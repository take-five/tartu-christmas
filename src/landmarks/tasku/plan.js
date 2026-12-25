import { edge } from '../../geo/polygon.js'
import { wallOf } from '../../city/facade.js'

// Edges of the map outline. The glass front bends from the entrance into Riia street, the panel wall
// faces Turu street, and the outline goes round the corner from Soola street to it.
export const [SOOLA, TURU, FRAME_SOUTH, FRAME_FRONT, FRAME_NORTH, ENTRANCE] = [8, 9, 10, 11, 12, 13]
export const GLASS = [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]
/** Edges with the open hall of floor 4 behind the glass. */
export const HALL_EDGES = [ENTRANCE, ...GLASS.slice(0, 8)]
const EAST = [25, 0, 1, 2, 3, 4]

/**
 * Heights above the ground, from the survey data of the Land Board: the roof, the terrace on the panel wall,
 * the block on the terrace and the strip along Soola street, and the low roof between them.
 */
export const ROOF = 23.5
export const [TERRACE, BLOCK, LINK] = [12.1, 19.4, 15.9]
/** Where the panel wall ends and the dark glass stands at the pavement, counted from Soola street. */
export const PANELS_END = 42.2
export const CANOPY = { low: 3.02, top: 3.35, reach: 1.8 }

/** Roofs of different heights, from the 3D model of the city. Places are metres along Turu street and metres behind it. */
export function masses(ring) {
  const turu = wallOf(ring, TURU)
  const at = (s, depth) => {
    const [x, , z] = turu.at(s, 0, -depth)
    return [x, z]
  }
  // The corner with Soola street is not exactly square.
  const soola = wallOf(ring, SOOLA)
  const [x, , z] = soola.at(soola.length - 22.6, 0)
  const onSoola = [x, z]
  return {
    main: [at(17.4, 6.8), at(PANELS_END, 0), ...ring.slice(10), ...ring.slice(0, 6), at(38, 46.3), at(4, 46.3), at(4, 25.5), at(18, 25.5)],
    podium: [ring[9], at(PANELS_END, 0), at(17.4, 6.8), at(18, 22.6), onSoola],
    strip: [...ring.slice(5, 9), onSoola, at(18, 22.6), at(18, 25.5), at(4, 25.5), at(4, 46.3), at(38, 46.3)],
    block: [at(3, 2.4), at(14.7, 2.3), at(15.4, 17.6), at(2.7, 17.8)],
    link: [at(0.4, 17.8), at(18, 17.6), at(18, 22.6), at(0.4, 22.6)],
  }
}

/** Walls of a mass that are not walls of the map outline. */
export const innerWalls = (mass, ring) => mass.flatMap((p, i) => {
  const q = mass[(i + 1) % mass.length]
  const own = ring.some((a, k) => {
    const b = ring[(k + 1) % ring.length]
    const near = ([x, z], { a: o, dir, length }) => {
      const [u, v] = [x - o[0], z - o[1]]
      const s = u * dir[0] + v * dir[1]
      return Math.abs(u * dir[1] - v * dir[0]) < 0.05 && s > -0.05 && s < length + 0.05
    }
    const e = edge([a, b], 0)
    return near(p, e) && near(q, e)
  })
  return own ? [] : [wallOf(mass, i)]
})

/**
 * The mall goes on into two more houses, 1526348504 below the Plasku tower and 30237695. This is the part of the outline of both
 * that goes from corner 25 to corner 2. The small round wall at the doors below the tower is left out.
 */
export const BEYOND = [[486.28, 194.83], [481.63, 186.8], [479.41, 184.25], [481.37, 133.12], [539.57, 141.6], [543.51, 150.97], [545.75, 156.31], [548.38, 160.54], [555.67, 159.99], [556.64, 157.24], [563.5, 159.65], [572.26, 172.79], [538.32, 195.46], [540.56, 198.81], [542.43, 201.77], [497.76, 230.09]]
/** Walls between the two houses. */
export const isBetween = (i) => i === 25 || i < 2

export const isEast = (i) => EAST.includes(i)
