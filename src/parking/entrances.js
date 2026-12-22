/**
 * Ramps down to the car parks below the shopping centres. A point is [x, z, floor, land on the left, land on
 * the right], from the street to the door, for a driver who goes down. Lines come from the map and heights from
 * the 1 m ground model, which has the ramps as holes with sloping sides. `foot` is the point where the map
 * changes from an open road to a tunnel. `reach` is how far the ground on the left and on the right
 * is made level again, and `over` is the same above the tunnel. `against` is the side where the wall of a
 * building stands, -1 for the left. `via` leads from the street between two columns to the ramp, where the
 * mapped road ends at the edge of the roof. `column` is the place of the column with the signs, as distances
 * along and across the ramp. `tunnel` is the length of the part below the ground, and `clear` is its height at
 * the opening.
 */
export const ENTRANCES = [
  {
    // The portal, the walls and the railing follow a public photo of the entrance from Turu street.
    id: 'kvartal',
    foot: [414.1, 315.7],
    points: [
      [407.3, 289.4, -4.62, -4.62, -4.55], [407.7, 291.5, -4.78, -4.6, -4.5], [409, 305.2, -5.98, -4.5, -4.35],
      [410.3, 310.5, -6.44, -4.48, -4.32], [414.1, 315.7, -6.88, -4.45, -4.35], [417.3, 321.2, -7, -4.35, -4.3],
    ],
    half: 2.2, tunnel: 6.2, clear: 2.3, reach: [5.5, 5],
    // The mapped footway goes across the open ramp. The real one goes between the ramp and the shops.
    detour: { after: [395.1, 296.3], before: [417.1, 323], via: [[407.4, 313.1], [410.4, 317.9]] },
  },
  {
    // A public photo shows an orange wall and an orange board at this place, and others show the inside.
    // The form of the opening is a guess.
    id: 'kaubamaja',
    foot: [327.3, 262],
    points: [[344.5, 252.5, -3.78, -3.78, -3.78], [337, 253.5, -4.35, -3.5, -3.6], [328.2, 261.2, -5.2, -2.85, -2.45], [323.7, 265.2, -5.25, -2.75, -2.35]],
    half: 2, tunnel: 6, clear: 2.15, reach: [4, 10],
  },
  {
    // Cars leave here. A photo from inside shows the wall of the store, the orange wall on the street side
    // and the low wall at the top. An older photo of the front shows the railing above the opening.
    id: 'kaubamaja-exit',
    points: [
      [258.38, 220.81, -1.9, -1.88, -1.82], [257.49, 221.61, -2, -1.85, -1.75], [252.26, 226.28, -2.68, -1.55, -1.5], [247.04, 230.94, -3.35, -1.4, -1.32],
      [245.25, 232.54, -3.42, -1.3, -1.3], [244.51, 233.2, -3.42, 0.2, 0.2], [240.33, 236.94, -3.42, 0.28, 0.25],
    ],
    half: 1.6, tunnel: 6, clear: 2.1, reach: [4, 4.5], over: [4, 2.3], against: -1,
    foot: [260, 215.7], via: [[257.57, 216.31], [259.04, 217.95], [259.24, 219.37]], column: [1.88, 2.35],
  },
  {
    // Cars go in here. The map has the place, the direction and the height limit, and the ground model has
    // the ramp. No photo shows the opening, so its form is a guess.
    id: 'kaubamaja-entry',
    points: [
      [284.33, 197.63, -2.66, -2.6, -2.56], [283.21, 198.63, -2.79, -2.54, -2.5], [278.37, 202.96, -3.55, -2.35, -2.32], [273.15, 207.62, -4.3, -2.12, -2.12],
      [271.66, 208.96, -4.35, -2.05, -2.05], [266.43, 213.62, -4.35, -1.87, -1.85],
    ],
    half: 1.6, tunnel: 7, clear: 2.05, reach: [4, 4.5], against: -1,
    foot: [283.3, 194.7], via: [[282.78, 193.79], [284.69, 195.03], [285.26, 196.27]], column: [3.88, 2.35],
  },
]
