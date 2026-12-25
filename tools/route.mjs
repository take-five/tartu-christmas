import { place } from '../src/square/layout.js'

// A walk through the market and a run through the centre: Rüütli street, the
// University, up Toome hill to the cathedral, back to the square, and over Kaarsild
// into the park. A run brings new things into view fastest and crosses many tiles.
const MARKET = [[100, 0], [84, 0], [78, 6], [64, 5], [36, 0], [20, 0], [6, 7.5], [6, -7.5]]
const HILL = [
  [-30, -102], [-54, -175.5], [-121.5, -163.5], [-123, -151.5], [-136.5, -148.5], [-135, -106.5], [-138, -75],
  [-205.5, -45], [-225, 28.5], [-261, 46.5], [-274.5, 46.5], [-280.5, 42], [-351, -16.5], [-384, -48],
  [-313.5, 16.5], [-300, 25.5], [-276, 46.5], [-264, 48], [-198, 28.5], [-132, 27], [-121.5, 19.5], [-70.5, 12], [-57, -4.5],
]
const BACK = [[6, -7.5], [25, -7.5], [36, 0], [60, 0], [66, -7], [78, -7], [84, 0], [110, -4]]
const RIVER = [[156, -61.5], [164.5, -58.8], [226, -87.8], [225.5, -108], [229.5, -114], [229.5, -124.5], [229.5, -192]]

const square = (points) => points.map(([u, v]) => place(u, v))

export const ROUTE = [...square(MARKET), ...HILL, ...square(BACK), ...RIVER].map(([x, z], i) => ({ x, z, run: i > 1 }))
