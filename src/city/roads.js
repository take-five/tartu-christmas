const LANE = 3.2
const WIDTH = {
  trunk: 11, primary: 10, secondary: 9, tertiary: 7.5, residential: 5.5, unclassified: 5.5, living_street: 5, pedestrian: 4.5, service: 3.4,
  trunk_link: 5, secondary_link: 5, tertiary_link: 5, footway: 1.9, cycleway: 2.4, path: 1.5,
}
const VEHICLES = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'trunk_link', 'secondary_link', 'tertiary_link'])
const STONE = new Set(['sett', 'unhewn_cobblestone', 'paving_stones', 'pebblestone', 'stone', 'cobblestone'])

export const roadWidth = (road) => road.width ?? (road.lanes && VEHICLES.has(road.kind) ? Math.max(3.4, road.lanes * LANE + 1) : WIDTH[road.kind] ?? 0)
export const hasVehicles = (road) => VEHICLES.has(road.kind)
export const isStone = (road) => STONE.has(road.surface)
/** Big streets have a kerb and wheel tracks in lanes. */
export const isMain = (road) => /^(trunk|primary|secondary|tertiary)/.test(road.kind)
