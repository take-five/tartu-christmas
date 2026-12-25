/**
 * Passages through houses, by the id of the house. `line` goes from wall to wall, and all sizes are in metres.
 * The places come from the ways of OpenStreetMap with a `tunnel` or `covered` tag, or with a layer below a house.
 * `tools/ways/passages.mjs` prints them.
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
  // Küüni 5B, to its yard with parked cars. The map has the way, and no photo shows the gateway.
  30232143: [{ line: [[89.84, 159.74], [97.41, 169.79]], width: 3.4, height: 3.2 }],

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

  // A roofed lane between two houses of a factory.
  30224981: [{ line: [[524.25, 3052], [542, 3050.71]], width: 3.4, height: 3.2 }],

  // Mõisavahe 71, 71a and 71b. The footpath of the map goes on below each house.
  8608956: [{ line: [[3035.66, 1575.89], [3046.81, 1553.65]], width: 2.2, height: 2.5 }],
  8414286: [{ line: [[3056.09, 1527.1], [3061.64, 1502.95]], width: 2.2, height: 2.5 }],
  8414284: [{ line: [[3067.66, 1463.29], [3043.43, 1458.04]], width: 2.2, height: 2.5 }],
  8058875: [{ line: [[3026.28, 1454.19], [3002.29, 1448.61]], width: 2.2, height: 2.5 }],
  8582045: [{ line: [[2988.09, 1494.82], [2982.2, 1518.98]], width: 2.2, height: 2.5 }],
  8608958: [{ line: [[3026.15, 1594.65], [3014.77, 1616.77]], width: 2.2, height: 2.5 }],
  8727155: [{ line: [[2955.63, 1603.9], [2961.56, 1579.72]], width: 2.2, height: 2.5 }],
  8727153: [{ line: [[2965.93, 1561.92], [2971.85, 1537.78]], width: 2.2, height: 2.5 }],

  // Arcades: `wall` is the open side, and `depth` is the distance from there to the wall behind.
  // Ujula 2. A street photo shows the columns.
  30238006: [{ wall: [[95.89, -750.69], [85.41, -736.91]], depth: 2.8, height: 3.5 }],
  // The school at Kaunase pst 70, Lidl at Kalda tee 29, and the nursing home at Nõlvaku 10. The map has footpaths below their
  // edges, and the columns are a guess.
  719100: [{ wall: [[2866.9, 423], [2902.8, 417.4]], depth: 4.2, height: 3.2 }],
  8200889: [{ wall: [[2575.9, 1111.1], [2600.7, 1144.7]], depth: 3.4, height: 3.2 }],
  8414343: [
    { wall: [[3421.3, 1787], [3435.7, 1741.6]], depth: 2, height: 2.7 },
    { wall: [[3455.4, 1747.8], [3441, 1793.3]], depth: 2, height: 2.7 },
  ],
}
