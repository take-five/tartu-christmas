import * as THREE from 'three'

const vec = (...p) => new THREE.Vector3(...p)

/**
 * The models of a file stand beside each other in Blender, so that none of them throws a shadow on another. Each one has a "bone" at its foot.
 * tools/globe/figures reads these places too.
 */
export const GIFTS_REST = { Gifts: vec(1.38, 0, 0), Parcels: vec(-1.38, 0, 0), Fir: vec(0, 0, 0) }
/** The height of the fir in its file. Its radius is a third of the height, as in geo/spruce.js. */
export const FIR = 2

/** The booth has half its size in the file, and the goods have their real size. */
export const BOOTH_REST = { Booth: vec(0, 0, 0), Ginger: vec(-1.6, 0, 0.5), Mittens: vec(-1.6, 0, -0.5), Candles: vec(1.6, 0, 0.5), Toys: vec(1.6, 0, -0.5) }
export const BOOTH = 0.5
