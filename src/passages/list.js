/**
 * Passages through houses, by the id of the house. `line` goes from wall to wall, and all sizes are in metres.
 * The places come from the ways of OpenStreetMap with a `tunnel` or `covered` tag. `tools/ways/passages.mjs` prints them.
 * A line on the edge of a house was moved into the house by up to 1.9 m. Heights of 2.8, 3 and 4.1 m come from the map, except at
 * Rüütli 24, and the other heights and all widths are guesses.
 */
export const PASSAGES = {
  // Poe 8, to its yard near Raekoja plats.
  30235085: [{ line: [[82.24, 62.06], [77.78, 54.34]], width: 2.8, height: 2.8 }],
  // Rüütli 12, to the lane in front of Gildi 3. A photo shows the arch, and gives its size.
  30222085: [{ line: [[-71.4, -169.23], [-69.37, -162.77]], width: 1.9, height: 2.9 }],
  // Rüütli 24.
  30231546: [{ line: [[-110.49, -341.85], [-123.85, -337.77]], width: 3, height: 3 }],
  // Lai 29.
  30236925: [{ line: [[-183.78, -366.7], [-178.4, -353.18]], width: 3.2, height: 3.2 }],
  // Lai 34.
  30226866: [{ line: [[-148.96, -406.53], [-145.09, -393.22]], width: 3, height: 3 }],
  // Lai 6.
  30235241: [{ line: [[-340.5, -247.93], [-351.65, -255.14]], width: 3.4, height: 3.2 }],

  715324: [{ line: [[242.21, 731.68], [238.12, 733.29]], width: 3.4, height: 3.2 }],
  713671: [{ line: [[-672.11, 703.52], [-665.12, 715.23]], width: 3.4, height: 3 }],
  644536: [{ line: [[-501.93, 1026.02], [-511.69, 1015.46]], width: 3.4, height: 3.2 }],
  5694264: [{ line: [[656.79, -381.82], [665.71, -390.58]], width: 3.4, height: 3.2 }],
  644043: [{ line: [[-194.81, -1416.93], [-203.84, -1400.46]], width: 3.4, height: 4.1 }],
  712031: [{ line: [[-468.03, -2072.17], [-483.22, -2062.15]], width: 3.4, height: 3.2 }],
  7664025: [{ line: [[3367.65, 894.45], [3352.4, 909.26]], width: 2.2, height: 2.5 }],
  8582087: [{ line: [[1429.61, 1335.4], [1433.24, 1372.14]], width: 3.4, height: 3.2 }],
  7781377: [{ line: [[1436.52, 1396.91], [1439.7, 1433.57]], width: 3.4, height: 3.2 }],
  6712133: [{ line: [[1443.6, 1468.74], [1448.17, 1504.85]], width: 3.4, height: 3.2 }],
  7293457: [{ line: [[1629.5, 831.13], [1623.87, 834.22]], width: 3.2, height: 3.2 }],
  7856582: [{ line: [[-763.82, -2091.66], [-774.32, -2085.84]], width: 3.4, height: 3.2 }],
  723408: [{ line: [[1241.01, 2374.4], [1240.41, 2361.68]], width: 3.4, height: 3.2 }],
  720797: [{ line: [[-96.99, 2685.95], [-96.58, 2697.61]], width: 3.4, height: 3.2 }],
  8414258: [{ line: [[1204.58, 3817.42], [1227.68, 3816.89]], width: 3.4, height: 3.2 }],
  708393: [{ line: [[2805.99, -4491.15], [2802.36, -4480.01]], width: 3.4, height: 3.2 }],

  // Petrol stations, car washes and shops with a lane under their roof.
  7153226: [
    { line: [[-123.23, 861.66], [-134.58, 870.12]], width: 3.4, height: 3.2 },
    { line: [[-129.69, 852.79], [-140.98, 861.32]], width: 3.4, height: 3.2 },
  ],
  6711123: [
    { line: [[2636.02, 1310.59], [2648.09, 1304.8]], width: 3.2, height: 3.2 },
    { line: [[2639.05, 1316.79], [2651.29, 1311.26]], width: 3.4, height: 3.2 },
  ],
  30237737: [{ line: [[1851.7, 252.19], [1843.98, 250.92]], width: 3.4, height: 3.2 }],
  30221691: [{ line: [[-1823.31, -516.76], [-1828.74, -523.37]], width: 3.4, height: 3.2 }],
  5689970: [{ line: [[2273.43, 25.64], [2275.32, 7.31]], width: 3.4, height: 3.2 }],
  731821: [{ line: [[576.22, 3221.79], [574, 3178.16]], width: 3.4, height: 3.2 }],
  895272525: [{ line: [[1136.9, 3809.32], [1136.82, 3819.55]], width: 3.4, height: 3.2 }],
}
