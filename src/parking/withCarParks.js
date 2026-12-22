import { ENTRANCES } from './entrances.js'
import { Ramp } from './Ramp.js'

const same = (p, q) => p && Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.2

/**
 * Adds the ramps of the underground car parks to the map. The tunnels leave the road map, because it would
 * draw them on the ground above. `ramp` marks the roads where cars go down and nobody walks.
 */
export function withCarParks(map) {
  const carParks = ENTRANCES.map((entrance) => {
    const ramp = new Ramp(entrance)
    const { x, z } = ramp.at(ramp.length / 2)
    return { ...entrance, ramp, x, z }
  })
  const roads = map.roads.flatMap((road) => {
    const { line } = road
    if (carParks.some(({ foot }) => road.tunnel && same(line[0], foot))) return []
    const roofed = carParks.find(({ foot, via }) => via && [line[0], line.at(-1)].some((p) => same(p, foot)))
    if (roofed) {
      const { ramp, foot, via } = roofed
      const street = same(line[0], foot) ? line.slice(1).reverse() : line.slice(0, -1)
      const inside = [0, ramp.mouth - ramp.half - 0.8].map((s) => ramp.at(s)).map(({ x, z }) => [x, z])
      return [{ ...road, line: [...street, ...via, ...inside], surface: 'asphalt', width: 2 * ramp.half, ramp: true }]
    }
    const down = carParks.find(({ foot }) => same(line.at(-1), foot))
    if (down) {
      // The round end of the drawn road must not reach the ground above the tunnel.
      const { x, z } = down.ramp.at(down.ramp.mouth - down.half - 0.8)
      return [{ ...road, line: [...line.slice(0, -1), [x, z]], surface: 'asphalt', width: 2 * down.half, ramp: true }]
    }
    const around = carParks.find(({ detour }) => detour && line.some((p, i) => same(p, detour.after) && same(line[i + 1], detour.before)))
    if (!around) return [road]
    return [{ ...road, line: line.flatMap((p) => (same(p, around.detour.after) ? [p, ...around.detour.via] : [p])) }]
  })
  return { ...map, carParks, roads }
}
