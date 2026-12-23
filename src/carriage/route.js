/**
 * The loop through the old town, clockwise as the one-way streets need it: along the town hall, Ülikooli past the university,
 * Gildi and Rüütli back to the square. Each corner is [x, z, radius of the turn]. On Rüütli the carriage keeps to the right,
 * because people walk in the middle.
 */
export const CORNERS = [
  [-36, -14.2, 14], [-49, -12.9, 20], [-68, -12.3, 25], [-88.2, -10.2, 7.5], [-94.3, -29, 30], [-116.6, -72.5, 22], [-128.2, -165.2, 6.2], [-54.7, -177, 6.6],
  [-34.2, -105.6, 40], [-19.9, -58, 30], [-10.6, -35.5, 14], [-4.4, -19.5, 6.2], [-24, -17.9, 14],
]
/** The horse waits at this place on the square, beside the town hall. */
export const STAND = [-46, -13.3]
