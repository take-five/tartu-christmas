// Wall surfaces in public/tex/walls_c.avif and walls_d.avif. tools/build-walls.py packs them in this order.
// `size` is the width in metres of one picture. `mix` is true where two shifted copies can be blended,
// which hides that the picture repeats. Bricks and boards would become blurred.
export const LAYERS = [
  { name: 'plaster', source: 'painted_plaster_wall', size: 2.6, mix: true },
  { name: 'roughcast', source: 'white_stucco_02', size: 1.7, mix: true },
  { name: 'peeling', source: 'white_rough_plaster', size: 2.4, mix: true },
  { name: 'paintedBrick', source: 'painted_brick', size: 1.7, mix: false },
  { name: 'brick', source: 'red_brick_03', size: 1.05, mix: false },
  { name: 'boards', source: 'green_rough_planks', size: 0.85, mix: false },
  { name: 'uprightBoards', source: 'distressed_painted_planks', size: 1.6, mix: false },
  { name: 'granite', source: 'granite_wall', size: 2, mix: false },
  { name: 'limestone', source: 'large_sandstone_blocks_01', size: 2.2, mix: false },
]

export const SURFACE = Object.fromEntries(LAYERS.map(({ name }, i) => [name, i]))

/** Kinds of roof cover for the roof mesh. Most of the snow slides off a slick roof, which is smooth painted metal. */
export const ROOF = { tile: 0, tin: 1, sheet: 2, slick: 3 }

/** One number for a vertex: the layer, and a seed from 0 to 1 that makes each house different. */
export const surfaceValue = (id, seed = 0) => id + 0.05 + seed * 0.9
