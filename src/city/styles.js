import { lookOf } from './houseLook.js'
import { ROOF, SURFACE } from './wallSurfaces.js'

// Looks of the buildings around the square, taken from photos. Footprints and
// level counts come from OpenStreetMap. The look of the
// others comes from houseLook.js.
const cream = { trim: '#f3ece0', ground: '#d8cba9', frame: '#e9e6df' }

export const STYLES = {
  'Raekoja plats 2': { wall: '#ecd3bd', trim: '#f4eee6', ground: '#d9bfa8', eave: 8.2, roof: '#8f3a26', frame: '#40342c', groundKind: 'window' },
  'Raekoja plats 4': { ...cream, wall: '#e8d4a0', eave: 11.4, groundKind: 'shop' },
  'Raekoja plats 6': { ...cream, wall: '#eadfc6', eave: 12.6, groundKind: 'shop', pediment: 3, hood: 'flat' },
  'Raekoja plats 8': { ...cream, wall: '#e9cf90', ground: '#e0c78f', eave: 13.2, groundKind: 'shop', pilasters: true, hood: 'tri', attic: true },
  'Raekoja plats 10': { ...cream, wall: '#c9c2ab', ground: '#a9a390', eave: 13.8, groundKind: 'shop', frame: '#3b3a36' },
  'Raekoja plats 12': { ...cream, wall: '#ecd79c', eave: 12.8, groundKind: 'arch', pediment: 5, pilasters: true, hood: 'flat' },
  'Raekoja plats 14': { ...cream, wall: '#f0e3cf', eave: 12.2, groundKind: 'shop', hood: 'tri' },
  'Raekoja plats 16': { ...cream, wall: '#ece6da', ground: '#dcd5c5', eave: 12.6, groundKind: 'arch', pediment: 5, pilasters: true, hood: 'flat' },
  'Raekoja plats 20': { wall: '#dcb673', trim: '#8f9078', ground: '#c9a466', eave: 15, frame: '#5a4a38', roof: '#8c2f2a', groundKind: 'arch', hood: 'tri' },
  'Raekoja plats 1': { ...cream, wall: '#ecdcb4', eave: 9.4, groundKind: 'shop', hood: 'flat', roof: '#8f3a26' },
  'Küüni 1': { ...cream, wall: '#eacfae', eave: 12.2, groundKind: 'shop', hood: 'flat' },
  'Küüni 2': { ...cream, wall: '#e9d295', ground: '#dcc58c', eave: 15.4, groundKind: 'arch', hood: 'flat' },
  'Raekoja plats 9': { ...cream, wall: '#ecd9a6', ground: '#dcc58c', eave: 15.4, groundKind: 'arch', hood: 'flat', pediment: 5 },
  'Raekoja plats 11': { ...cream, wall: '#e8d29a', ground: '#dcc58c', eave: 15.8, groundKind: 'arch', hood: 'flat', dormers: true },
  'Vabaduse pst 2': { ...cream, wall: '#ecd8a2', ground: '#dcc58c', eave: 15.8, groundKind: 'arch', hood: 'flat', turret: [121.5, -31] },
}

const SMALL = new Set(['garage', 'garages', 'shed', 'carport', 'kiosk', 'service', 'greenhouse', 'parking'])
const RUIN = new Set(['ruins', 'cathedral'])
const BRICK = { wall: '#8a4b3a', ground: '#7d4536', trim: '#8a4b3a', frame: '#3a2a24', surface: SURFACE.brick }

/** What a description in data/fronts says about the whole house. Its walls can differ. A seed of 0 has no random repairs and no fallen plaster. */
function lookOfFront(front) {
  if (!front) return {}
  const { colour, surface, sideSurface, trim, frame, pipe, roof = {} } = front
  const said = { wall: colour, ground: colour, trim, frame, surface: SURFACE[surface], gable: SURFACE[surface], side: SURFACE[sideSurface], roof: roof.colour, roofKind: ROOF[roof.cover], slope: roof.slope, rise: roof.rise, chimneys: roof.chimneys, steps: roof.steps, pipe, seed: 0 }
  return Object.fromEntries(Object.entries(said).filter(([, value]) => value !== undefined))
}

/** `eave` is the measured height of the walls, if there is one. */
export function styleOf(building, random, eave) {
  const known = STYLES[`${building.street} ${building.number}`]
  // Outbuildings share an address with the main house. They keep the generic look.
  const main = known && !building.front && !(building.levels === undefined && building.street === 'Raekoja plats')
  let levels = building.levels ?? (building.height ? Math.max(1, Math.round((building.height - 4) / 3.6)) : 2)
  // The map sometimes counts attics or cellars, and a storey is 2.6 to 5.5 m high.
  if (eave !== undefined && (eave / levels < 2.6 || eave / levels > 5.5)) levels = Math.max(1, Math.round(eave / 3.5))
  const look = { ...lookOf(building, random), ...lookOfFront(building.front) }
  const style = {
    ...look,
    groundKind: look.shops ? 'shop' : 'window',
    eave: eave ?? Math.min(26, building.height ? Math.max(3.4, building.height - 4.5) : levels * 3.5 + 0.8),
    // The houses of the square are plastered, and their colours come from photos.
    ...(main ? { ...known, surface: SURFACE.plaster, modern: false, dentils: false, quoins: false, shutters: null } : {}),
    levels,
    known: Boolean(main),
  }
  if (building.front) return { ...style, blank: false, dark: Boolean(building.front.empty) }
  if (RUIN.has(building.kind)) return { ...style, ...BRICK, dark: true, groundKind: 'window' }
  // Sheds and garages have walls and one door.
  if (SMALL.has(building.kind) || (levels === 1 && style.eave < 2.8)) return { ...style, levels: 1, blank: true, groundKind: 'window' }
  return style
}
