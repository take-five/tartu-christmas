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
}

/**
 * For tablets and phones. Their graphics chips have about a tenth of the speed of a laptop, and a slow way to the memory.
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
  flatTrees: 60,
  people: 80,
  detailedPeople: 6,
}

/** `isCoarse` tells whether the main pointer of the device is a finger. A laptop with a touch screen has a fine one. */
export const qualityFor = (isCoarse) => (isCoarse ? LIGHT : FULL)

/** Drawn pixels for each point of a screen with this size in points. */
export const pixelRatio = ({ width, height, density }, { sharp, pixels }, share = 1) =>
  Math.min(density, sharp, Math.sqrt(pixels / (width * height))) * Math.sqrt(share)
