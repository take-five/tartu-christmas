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
  front: {
    wall: '#d6d3cc', wallCover: COVER.plain, foot: '#1c1c1c', band: '#dcdcda', bandCover: COVER.mesh, strip: [1.25, 1.2, 1.1],
    post: '#1b1c1d', postCover: COVER.plain, sill: '#a58a4c', sillHeight: 0.16, sillFront: 0, pane: 2.7, isBoard: false,
  },
}

const colours = (look) => Object.fromEntries(Object.entries(look).map(([name, value]) => [name, typeof value === 'string' ? rgb(value) : value?.constructor === Object ? colours(value) : value]))
const LOOKS = { warm: colours(WARM), white: colours(WHITE) }

/** The colours and surfaces of a hall by the name in its description. */
export const looksOf = ({ look = 'warm' }) => LOOKS[look]
