// The built parts of both banks of the Emajõgi between Vabadussild and Turusild. All other banks
// are natural slopes. Lines go with the river on their right side. A point is [x, z, height of the
// promenade, its width]. Heights come from the 1 m ground model of the Land Board, lines from its
// orthophoto and the map, railings from photos. `source` says what shows that the wall exists.
export const QUAYS = [
  {
    // Turusadam and the lower promenade below Hotel Dorpat and the glass tower.
    id: 'harbour',
    source: 'photo west of x = 690, orthophoto for the rest',
    line: [
      [725, 7.6, -7.15, 3], [696.2, 14.5, -7.1, 3], [683.2, 22, -7, 4], [633.7, 63.8, -7, 5], [618, 75.6, -6.95, 5],
      [601.9, 84, -6.9, 5], [562.1, 110.1, -6.9, 5], [557.5, 113.2, -6.9, 5], [544.8, 121.9, -6.9, 5], [503.3, 115.1, -6.9, 5],
      [486.3, 112.4, -6.9, 4], [484.3, 112.1, -5.5, 4], [473.5, 110.6, -5.45, 4], [459.3, 108.6, -5.45, 3], [449, 107.2, -5.45, 4],
      [359.6, 92.5, -5.42, 5], [331.9, 86.2, -5.4, 5], [251.3, 41.6, -5.4, 5], [205.7, -2.2, -5.42, 5], [186.8, -30.7, -5.45, 5],
      [175.5, -48.5, -5.45, 4], [175.5, -66, -5.45, 3], [167.8, -72.8, -5.42, 3], [162.6, -80, -5.4, 3], [160, -88.7, -5.75, 3],
      [158.5, -98, -6.3, 3], [156.7, -167.7, -6.35, 3], [157.4, -201.4, -6.35, 3], [156.3, -222.6, -6.35, 3], [150.3, -263, -6.35, 5],
      [149.7, -278.3, -6.33, 5], [146.8, -299.4, -6.35, 5], [138.9, -323, -6.45, 3],
    ],
    rails: [
      { until: [559, 112.2], kind: 'bollards' },
      { until: [474, 110.7], kind: 'pipe' },
      { until: [160.5, -86], kind: 'bars' },
      { until: [138.9, -323], kind: 'beam' },
    ],
    gates: [[150, -269.4]],
    lamps: [
      { from: [545, 121.9], to: [494, 113.6], every: 25, inland: 4.4 },
      { from: [440, 105.7], to: [180, -41], every: 30, inland: 4.6 },
      { from: [157.6, -120], to: [141, -317], every: 34, inland: 4.2 },
    ],
  },
  {
    // The ramp from the river path up to Vabadussild.
    id: 'ramp',
    source: 'orthophoto',
    line: [[85, -485.2, -5.75, 2.5], [79.2, -499, -6.4, 2.5], [71.6, -516.7, -6.8, 2.5]],
    rails: [{ kind: 'pipe' }],
  },
  {
    // The platform around the northern foot of the arch of Vabadussild.
    id: 'arch-foot',
    source: 'photo',
    line: [[95, -582.6, -5.85, 4], [100.6, -571.7, -5.85, 4], [112.6, -574, -5.85, 4], [114.2, -567.6, -5.85, 3]],
    rails: [{ kind: 'pipe' }],
  },
  {
    // The low quay below the wooden steps, from Kaarsild to Atlantis.
    id: 'terrace',
    source: 'orthophoto, and an older wall in photos',
    line: [[229, -73.8, -7, 2.4], [232, -67.6, -7, 2.4], [250.8, -29.9, -7.05, 2.4], [285, 1.4, -7.3, 2]],
    rails: [{ kind: 'none' }],
    stone: true,
  },
  {
    // The river path between Atlantis and Rahu sild.
    id: 'east-path',
    source: 'photo',
    line: [[295.5, 0.7, -6.6, 3], [298.9, 0.6, -6.4, 4], [348.7, 46.1, -6.35, 4], [449.5, 61, -6.35, 4]],
    rails: [{ kind: 'rails' }],
    lamps: [{ from: [318, 18], to: [440, 59.6], every: 34, inland: 4.6 }],
  },
]

/** Wide steps where people sit in summer. They have the same form as the stairs of the map. */
export const SEATING = [
  { id: 'delta-steps', source: 'photo', front: [[123.4, -551.2], [130.4, -540.4]], depth: 10.8, bottom: -7.45, top: -4.4, steps: 7 },
  { id: 'atlantis-steps', source: 'orthophoto', front: [[233.4, -71.2], [249.4, -38.4]], depth: 4.4, bottom: -6.95, top: -4.45, steps: 5 },
]

/** Boats that photos show at these quays in summer. That they stay in winter is a guess. */
export const BOATS = [
  { at: [260.2, -17.7], heading: 0.742 },
  { at: [580.1, 94.3], heading: 2.56 },
]

/** The gangway to the cafe is on the map, where it starts inside the promenade. It is closed in the evening. */
export const GANGWAY = { id: 688590444, from: [150.1, -269.4], to: [156.4, -270.7], width: 2.4, heights: [-6.35, -6.85] }
