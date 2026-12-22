import { rgb } from '../geo/MeshBuilder.js'

const list = (...colours) => colours.map(rgb)

const HOUSE = { bay: 2.6, w: 1.0, h: 1.35, storey: 2.9, sill: 0.95, lit: 0.42, trim: list('#ebe6da', '#e4ddcc', '#d9d4c8') }

/**
 * Looks by the type number of tools/town/kinds.py. `bay` is the distance between windows, `storey` the usual
 * height of a floor, and `skin` the surface of the walls in city/wallSurfaces.js.
 */
export const FACADES = [
  // Shed or garage
  { ...HOUSE, blank: true, skin: 'plaster', walls: list('#8a857a', '#7b6f60', '#9a9488', '#6f6a62'), roofs: list('#4e5359', '#5d5148') },
  // Timber house of Karlova or Supilinn: boards, wide pale window frames, steep roof
  { ...HOUSE, bay: 2.3, w: 0.95, h: 1.5, boards: true, frame: 0.17, skin: 'boards', chimney: true, walls: list('#8a5a46', '#b5552b', '#c99b3f', '#66775a', '#76808a', '#74302a', '#8d9a78', '#80776a', '#c7b98a', '#5f8079'), roofs: list('#7d3626', '#4e5359', '#6e3a2d', '#5b5f63') },
  // Plastered family house
  { ...HOUSE, bay: 3.1, w: 1.35, skin: 'plaster', chimney: true, walls: list('#d9cdb4', '#c9b48e', '#cfd2c2', '#d8d4cb', '#c4b7a4', '#b9a489'), roofs: list('#7d3626', '#8b4430', '#4e5359', '#3f4347') },
  // Block of silicate or red brick
  { ...HOUSE, bay: 3, w: 1.5, h: 1.45, skin: 'brick', entries: 17, walls: list('#b7ab98', '#b3a690', '#8f5a45', '#c0b7a6'), roofs: list('#4e5359', '#6e3a2d') },
  // Soviet block of large concrete panels, with loggias and visible joints
  { ...HOUSE, bay: 3.1, w: 1.75, h: 1.45, storey: 2.8, skin: 'roughcast', seams: true, loggias: true, entries: 15, walls: list('#b5b1a8', '#c1b8a5', '#aeb0ae', '#c9bfa6', '#bdaf9b'), accents: list('#9a5a40', '#5f7d86', '#b08b45', '#7d8a62', '#8e8a84'), roofs: list('#4e5359') },
  // New block of flats
  { ...HOUSE, bay: 3.4, w: 2.1, h: 1.75, sill: 0.6, storey: 3.1, skin: 'plaster', loggias: true, entries: 20, trim: list('#3b3f44', '#55504a'), walls: list('#cfcac0', '#a99f92', '#8a8f93', '#d6cfbe', '#7a6a5c'), accents: list('#6b4a35', '#3f464c', '#a3683c'), roofs: list('#3f4347') },
  // Shop: glass at the ground, plain sheets above
  { ...HOUSE, bay: 4.2, w: 3.5, h: 2.5, sill: 0.3, storey: 5, one: true, lit: 0.85, shop: true, floodlights: true, skin: 'plaster', trim: list('#4b5157'), walls: list('#a7abad', '#c4c1b8', '#8d9396', '#b5a992'), accents: list('#a32a26', '#1f5a8c', '#2f7a46', '#c08a1e'), roofs: list('#4e5359') },
  // Workshop or store: sheet metal with a high band of windows
  { ...HOUSE, bay: 5, w: 3.2, h: 0.9, sill: 3, storey: 5, one: true, lit: 0.2, gates: true, floodlights: true, skin: 'plaster', trim: list('#565b60'), walls: list('#8d9499', '#9b9a90', '#7b858c', '#a39d8d', '#8a7c6c'), roofs: list('#4e5359') },
  // School, hospital, office
  { ...HOUSE, bay: 2.9, w: 1.8, h: 1.8, sill: 0.85, storey: 3.5, skin: 'plaster', entries: 40, lit: 0.3, walls: list('#d3c6a8', '#c7c4ba', '#b8a88c', '#cdbba0'), roofs: list('#4e5359', '#7d3626') },
  // Church
  { ...HOUSE, bay: 4.5, w: 1.3, h: 4, sill: 2, storey: 8, one: true, lit: 0.5, skin: 'plaster', walls: list('#d9d2c2', '#c9bfa8'), roofs: list('#4e5359', '#7d3626') },
]
