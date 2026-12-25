/** For a computer with a mouse or a touchpad. */
export const FULL = {
  /** At most this many drawn pixels for each point of the screen. More of them cost much power and are hard to see on a small dense screen. */
  sharp: 1.25,
  saverSharp: 1,
  /** At most this many drawn pixels in the whole picture. */
  pixels: Infinity,
  /** What to give up when pictures stay late: `share` of the pixels, and pictures per second. A `bare` step has no glow, less snow, and `sight` and `fog` of its own. */
  steps: [{ share: 1, rate: 60 }],
  /** Those whom the player does not see move once in this many seconds. */
  rare: 0,
  /** The longest step of the simulation, in seconds. A slow device has several steps in one picture. */
  longestStep: 0.05,
  samples: 4,
  /** Points of the screen for each texel of the largest glow. */
  glowTexel: 2,
  /** Texels along one side, or 0 for no shadows. */
  shadowMap: 4096,
  reflections: 512,
  wallTexture: 1024,
  anisotropy: 8,
  /** Layers of the noise in the surfaces. */
  noise: 4,
  /** Rough surfaces do not reflect their surroundings. */
  matte: false,
  /** Distances in metres from which bare trees have flat branches, then only the thick ones, and then are not drawn. `kinds` is the number of shapes. */
  trees: { flat: Infinity, sparse: Infinity, far: 384, kinds: 3 },
  /** Small parts of houses, stalls and decorations have fewer triangles. */
  plain: false,
  /** The most people on the streets, and how many of all people have the best model. */
  people: 150,
  detailedPeople: 20,
  /** People beyond this many metres have the simplest model. */
  plainPeople: 40,
  /** At most this many adults with a model of their own, and a third as many children, because each one is a draw call. */
  faces: Infinity,
  /** The share of the visitors of the market that comes, and of the cars. */
  visitors: 1,
  traffic: 1,
  /** The most street scenes at a time, without Santa. */
  scenes: 4,
  /** The most cafes at a time that have real guests behind their windows, see windowGuests. */
  windowGuests: 4,
  /** Tiles within `view` metres of the player, with all details within `detail` metres. Without it they are a square of 7 x 7. */
  tiles: null,
  /** The most bytes of new meshes in one picture, and texels along the map of worn snow of a near tile. */
  slice: 4e6,
  wear: 768,
  /** Vehicles beyond this many metres are not drawn, and the fog hides the rest. */
  sight: 480,
  fog: 0.0052,
}

/**
 * For tablets and phones. Their graphics chips are much slower than those of a laptop, and so is their memory.
 * The lamps, the snowflakes and the decorations stay as they are, because they make the scene and cost little.
 */
export const LIGHT = {
  sharp: 1.5,
  saverSharp: 0.8,
  pixels: 800_000,
  // An even 30 looks better than an uneven 40, so the sharpness comes back when the rate falls.
  steps: [{ share: 1, rate: 60 }, { share: 0.7, rate: 60 }, { share: 1, rate: 30 }, { share: 0.7, rate: 30 }, { share: 0.5, rate: 30 }, { share: 0.4, rate: 30, bare: { sight: 170, fog: 0.012 } }],
  rare: 0.2,
  longestStep: 0.1,
  samples: 2,
  glowTexel: 4,
  // The sky gives only a little light, so its shadows are hard to see.
  shadowMap: 0,
  reflections: 256,
  wallTexture: 512,
  anisotropy: 2,
  noise: 2,
  matte: true,
  trees: { flat: 40, sparse: 100, far: 270, kinds: 2 },
  plain: true,
  people: 40,
  detailedPeople: 2,
  plainPeople: 14,
  faces: 6,
  visitors: 0.5,
  traffic: 0.5,
  scenes: 2,
  windowGuests: 1,
  tiles: { view: 260, detail: 40 },
  slice: 5e5,
  wear: 512,
  sight: 290,
  fog: 0.0068,
}

/** `isCoarse` tells whether the main pointer of the device is a finger. A laptop with a touch screen has a fine one.
 * `?light` in the `address` shows the light level on a computer. */
export const qualityFor = (isCoarse, address = '') => (isCoarse || new URLSearchParams(address).has('light') ? LIGHT : FULL)

/** Drawn pixels for each point of a screen with this size in points. */
export const pixelRatio = ({ width, height, density }, { sharp, pixels }, share = 1) =>
  Math.min(density, sharp, Math.sqrt(pixels / (width * height))) * Math.sqrt(share)
