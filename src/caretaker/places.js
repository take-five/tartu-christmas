/**
 * Pavements along lit walls of the old town, where a caretaker can work. The wall is on the left of the person, `out` leads from it to the
 * street, and `heading` is the direction along it.
 */
export const PLACES = [
  { name: 'doorstep at Magasini street', at: [-25.22, -236.33], heading: -1.3, out: [-0.267, -0.964] },
  { name: 'Lossi street', at: [-169.7, -192.32], heading: 2.077, out: [0.485, 0.875] },
  { name: 'Ülikooli street', at: [-119.94, -139.96], heading: 0.098, out: [-0.995, 0.098] },
  { name: 'Ülikooli street, south', at: [-98.38, -44.55], heading: 0.4, out: [-0.921, 0.389] },
  { name: 'Küütri street', at: [-90.34, -89.54], heading: 1.899, out: [0.322, 0.947] },
  { name: 'Magasini corner', at: [52.95, -140.01], heading: 0.556, out: [-0.849, 0.528] },
]
/** The wall is this far from the middle of the person, in metres. */
export const TO_WALL = 1.25
