import { LANTERN } from '../wake/districts.js'

/** Small lanterns beside the way from the bell rope to Kaarsild, [x, z]. They stand about 13 m apart, and the next one is in sight from each. */
const TO_BRIDGE = [[20.9, -6.5], [33.7, -14.5], [44.9, -19.6], [64, -17.8], [76.9, -26.2], [91.4, -31.8], [106.6, -32.5], [116.9, -41.6], [129.1, -49.2], [140.9, -53.9], [154.3, -55]]
/** From the square past the town hall, on the free side of the waiting carriage, up Lossi and over Toome hill to the ruins. */
const TO_RUINS = [
  [12.3, -9.8], [-2, -14.2], [-16, -9.8], [-29.7, -15.3], [-44, -17.7], [-58, -14.2], [-71.7, -9.5], [-86.6, -9.5], [-99.7, -2.4], [-114, -6.2], [-127.7, -1.5],
  [-141.4, 2.4], [-155.1, 6.9], [-166.7, 12.6], [-179.1, 20.6], [-194.6, 21], [-207.7, 26.7], [-222.9, 27.1], [-235.4, 36.7], [-249.1, 41.5], [-263.4, 46.7], [-277.7, 45.5],
  [-288.7, 40.1], [-303.7, 36.1], [-317.7, 34.4], [-331.1, 29.7], [-343.1, 24.5], [-355.1, 18.5], [-370.3, 19.3], [-383.7, 11.8], [-398.9, 12.3], [-411.8, 5.8], [-426.3, 7.9], [-438.8, 1.1],
]

/** The places [x, z] where the player walks beside those lanterns, for tests. */
export const WAYS = {
  river: [[28, -11.7], [36, -12.9], [50, -19.1], [72, -21.4], [98, -32.3], [112, -36.3], [126, -45.4], [138, -49.7], [150, -56.3], [165, -58]],
  rest: [
    [150, -56.3], [126, -46], [114, -37.7], [96, -35.1], [68, -20.3], [48, -19.4], [34, -14.3], [12, -12], [-22, -12], [-34, -16.2], [-45, -16.1], [-54, -13.5], [-70, -12], [-98, -4.9], [-132, -3.1],
    [-162, 7.1], [-178, 17.7], [-188, 21.4], [-196, 23.7], [-214, 25.7], [-232, 33.4], [-266, 45.4], [-276, 47.7], [-279.4, 47.4], [-300, 38.9], [-324, 35.1], [-362, 18.3], [-388, 13.7],
    [-402, 8.9], [-430, 4.9], [-434, 2.9], [-438.3, -2], [-440, -11],
  ],
}

/** The lanterns that lead to each stage, by its id, in the order of the way. The way to the ruins begins with those from the square, back to front. */
export const TRAILS = { river: TO_BRIDGE, rest: [...TO_BRIDGE.toReversed(), ...TO_RUINS] }

/** Every lantern once, with its foot [x, y, z], from Kaarsild to the ruins. A bridge above a lantern does not count. */
export function postsOn({ walk }) {
  let y = walk(...LANTERN, 50)
  return TRAILS.rest.map(([x, z]) => [x, (y = walk(x, z, y + 1)), z])
}
