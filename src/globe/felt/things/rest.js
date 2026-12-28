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

/** The half of the frame has half its size in the file, and the rest of the bell its real size. */
export const BELL_REST = { Side: vec(-1.95, -1.15, 0), Bell: vec(0.85, 1.35, 0), Clapper: vec(1.95, 1.2, 0), Strand: vec(0.1, 0.05, 0), Tassel: vec(1.95, -0.5, 0), Bow: vec(1.0, -0.6, 0) }
export const FRAME = 0.5

/** Only the boards have half their size in the file. */
export const SLEDGE_REST = { Wood: vec(-0.45, 0, 0), Tray: vec(0.25, 0, 0), Disc: vec(0.98, 0, 0.5), Tube: vec(0.98, 0, -0.5), Large: vec(-1.15, 0, 0), Boards: vec(-1.85, 0, 0.6), Cord: vec(1.75, 0.1, -0.5) }
export const BOARDS = 0.5
/** The seat on the bale of straw above the snow, in metres. */
export const BALE = 0.6

/** The ball has a radius of 1 m, and the sizes of the others are factors for the real ones. */
export const SQUARE_REST = { Ball: vec(-1.05, 0, 0), Bench: vec(1.1, 0, -0.75), Mug: vec(0.75, 0, 0.6), Teapot: vec(1.6, 0, 0.5) }
export const [BENCH, MUG, TEAPOT] = [0.5, 3, 2]
