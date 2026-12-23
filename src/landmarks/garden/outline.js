import { inside } from '../../geo/polygon.js'

/** Outline of the botanical garden, OpenStreetMap way 29977602. */
const GARDEN = [[-143.3, -483.3], [-180.3, -539.1], [-118, -603.8], [-70.6, -653.9], [-64.8, -653.8], [-7, -590.7], [29.7, -531], [39.2, -516.9], [38.6, -507.2], [22.1, -481.1], [-55.8, -429], [-71.1, -419], [-113.3, -404], [-118, -417.2], [-135.1, -462.5]]

export const inGarden = (x, z) => inside(GARDEN, x, z)
