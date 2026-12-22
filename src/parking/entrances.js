/**
 * Ramps down to the car parks below the shopping centres. A point is [x, z, floor, land on the left, land on
 * the right], from the street to the door, for a driver who goes down. Lines come from the map and heights from
 * the 1 m ground model, which has the ramps as holes with sloping sides. `foot` is the point where the map
 * changes from an open road to a tunnel. `reach` is how far the ground on the left and on the right
 * is made level again. `tunnel` is the length of the part below the ground, and `clear` is its height at the opening.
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
]
