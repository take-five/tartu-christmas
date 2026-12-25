import { rgb } from '../../geo/MeshBuilder.js'
import { COVER } from './surfaces.js'

const WARM = {
  floor: { cover: COVER.marble, colour: '#cdb28c' },
  ceiling: { cover: COVER.ceiling, colour: '#dcdad4' },
  slab: '#2f8088', rail: '#5b3420', escalator: '#b9bbbb', isGreen: true, panel: '#c9b394', panelEdge: '#b98f4a',
  front: {
    wall: '#c9b394', wallCover: COVER.stucco, foot: null, strip: [1.5, 1.2, 0.78],
    post: '#b98f4a', postCover: COVER.brass, sill: '#a9a9a6', sillHeight: 0.07, sillFront: -0.04, pane: 1.7, isBoard: true,
  },
}

/** Grey stone, folded white ceilings with light in the folds, black frames, and names on a white band above the glass. */
const WHITE = {
  floor: { cover: COVER.planks, colour: '#a89d92' },
  ceiling: { cover: COVER.folds, colour: '#d9d8d5' },
  slab: '#ecebe8', rail: '#a58a4c', escalator: '#ecebe8', isGreen: false, panel: '#b3a78f', panelEdge: '#8f846e',
  tones: { plum: '#5a3a46', cream: '#d8cbb4' },
  front: {
    wall: '#d6d3cc', wallCover: COVER.plain, foot: '#1c1c1c', band: '#dcdcda', bandCover: COVER.mesh, strip: [1.25, 1.2, 1.1],
    post: '#1b1c1d', postCover: COVER.plain, sill: '#a58a4c', sillHeight: 0.16, sillFront: 0, pane: 2.7, isBoard: false,
  },
}

/** Raw concrete, white tiles with thin dark lines, and dark glass walls between large panes. */
const RAW = {
  floor: { cover: COVER.slabs, colour: '#e2e0db' },
  ceiling: { cover: COVER.bands, colour: '#e4e1db' },
  slab: '#e6e3dd', rail: '#a8713c', escalator: '#dedcd6', isRaw: true,
  tones: { red: '#a04a36' },
  front: {
    wall: '#e2dfd9', wallCover: COVER.plain, pier: '#15161a', street: '#23272d', foot: '#17181a', band: '#17181b', bandCover: COVER.plain, strip: [1.2, 1.18, 1.1],
    post: '#1b1c1f', postCover: COVER.plain, sill: '#141416', sillHeight: 0.12, sillFront: 0.02, pane: 3.6, isBoard: false,
  },
}

/** Light tiles and dark wood in the new part, brown walls and white ceilings in the old one, and names in lit boxes. */
const GARDEN = {
  floor: { cover: COVER.tiles, colour: '#f0efeb' },
  ceiling: { cover: COVER.plates, colour: '#e6e4de' },
  slab: '#f0efec', rail: '#b98a55', escalator: '#a19f9a', isGreen: false,
  tones: { tan: '#a98660', dark: '#3a3b3f' },
  front: {
    wall: '#e9e7e2', wallCover: COVER.plain, street: '#23272d', foot: '#5a4a3c', strip: [1.2, 1.17, 1.08],
    post: '#8d9094', postCover: COVER.plain, sill: '#77716a', sillHeight: 0.08, sillFront: -0.04, pane: 2.4, isBoard: false,
  },
}

const colours = (look) => Object.fromEntries(Object.entries(look).map(([name, value]) => [name, typeof value === 'string' ? rgb(value) : value?.constructor === Object ? colours(value) : value]))
const LOOKS = { warm: colours(WARM), white: colours(WHITE), raw: colours(RAW), garden: colours(GARDEN) }

/** The colours and surfaces of a hall by the name in its description. */
export const looksOf = ({ look = 'warm' }) => LOOKS[look]
