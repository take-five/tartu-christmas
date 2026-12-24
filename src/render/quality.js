/** For a computer with a mouse or a touchpad. */
export const FULL = {
  /** At most this many drawn pixels for each point of the screen. More of them cost much power and are hard to see on a small dense screen. */
  sharp: 1.25,
  saverSharp: 1,
  /** At most this many drawn pixels in the whole picture. */
  pixels: Infinity,
  /** What to give up when pictures stay late: `share` of the pixels, and pictures per second. */
  steps: [{ share: 1, rate: 60 }],
  samples: 4,
  /** Points of the screen for each texel of the largest glow. */
  glowTexel: 2,
  /** Texels along one side. */
  shadowMap: 4096,
  reflections: 512,
  wallTexture: 1024,
  anisotropy: 8,
  /** Layers of the noise in the surfaces. */
  noise: 4,
  /** Bare trees beyond this many metres have flat branches. */
  flatTrees: Infinity,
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
  /** Tiles within `view` metres of the player, with all details within `detail` metres. Without it they are a square of 7 x 7. */
  tiles: null,
  /** Vehicles and trees beyond these distances are not drawn, and the fog hides the rest. */
  sight: 480,
  trees: 384,
  fog: 0.0052,
}

/**
 * For tablets and phones. Their graphics chips are much slower than those of a laptop, and so is their memory.
 * The lamps, the snowflakes and the decorations stay as they are, because they make the scene and cost little.
 */
export const LIGHT = {
  sharp: 1.5,
  saverSharp: 0.8,
  pixels: 1_000_000,
  // An even 30 looks better than an uneven 40, so the sharpness comes back when the rate falls.
  steps: [{ share: 1, rate: 60 }, { share: 0.7, rate: 60 }, { share: 1, rate: 30 }, { share: 0.7, rate: 30 }, { share: 0.5, rate: 30 }],
  samples: 2,
  glowTexel: 4,
  shadowMap: 2048,
  reflections: 256,
  wallTexture: 512,
  anisotropy: 2,
  noise: 2,
  flatTrees: 40,
  people: 40,
  detailedPeople: 2,
  plainPeople: 14,
  faces: 8,
  visitors: 0.5,
  traffic: 0.5,
  scenes: 2,
  tiles: { view: 260, detail: 40 },
  sight: 290,
  trees: 270,
  fog: 0.0068,
}

/** `isCoarse` tells whether the main pointer of the device is a finger. A laptop with a touch screen has a fine one.
 * `?light` in the `address` shows the light level on a computer. */
export const qualityFor = (isCoarse, address = '') => (isCoarse || new URLSearchParams(address).has('light') ? LIGHT : FULL)

/** Drawn pixels for each point of a screen with this size in points. */
export const pixelRatio = ({ width, height, density }, { sharp, pixels }, share = 1) =>
  Math.min(density, sharp, Math.sqrt(pixels / (width * height))) * Math.sqrt(share)
