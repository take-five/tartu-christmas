// Looks of the buildings around the square, taken from photos. Footprints and
// level counts come from OpenStreetMap. Buildings without an entry get a
// generic old-town look.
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
  'Raekoja plats 18': { wall: '#efe0d4', trim: '#f7f3ec', ground: '#cfc8b4', eave: 15.2, frame: '#f2f0ea', roof: '#5b6168', groundKind: 'window', pilasters: 'ends', lean: 0.075, spot: '#dfe6ff' },
  'Raekoja plats 20': { wall: '#dcb673', trim: '#8f9078', ground: '#c9a466', eave: 15, frame: '#5a4a38', roof: '#8c2f2a', groundKind: 'arch', hood: 'tri' },
  'Raekoja plats 1': { ...cream, wall: '#ecdcb4', eave: 9.4, groundKind: 'shop', hood: 'flat', roof: '#8f3a26' },
  'Küüni 1': { ...cream, wall: '#eacfae', eave: 12.2, groundKind: 'shop', hood: 'flat' },
  'Küüni 2': { ...cream, wall: '#e9d295', ground: '#dcc58c', eave: 15.4, groundKind: 'arch', hood: 'flat' },
  'Raekoja plats 9': { ...cream, wall: '#ecd9a6', ground: '#dcc58c', eave: 15.4, groundKind: 'arch', hood: 'flat', pediment: 5 },
  'Raekoja plats 11': { ...cream, wall: '#e8d29a', ground: '#dcc58c', eave: 15.8, groundKind: 'arch', hood: 'flat', dormers: true },
  'Vabaduse pst 2': { ...cream, wall: '#ecd8a2', ground: '#dcc58c', eave: 15.8, groundKind: 'arch', hood: 'flat', turret: [121.5, -31] },
}

const WALLS = ['#e6d3b0', '#d9c4a3', '#cfd2c2', '#e4cdb8', '#d8d4cb', '#c9b48e', '#dcc7ae', '#e8dcc4']
const ROOFS = ['#7d3626', '#8b4430', '#4e5359', '#6e3a2d']

export function styleOf(building, random) {
  const known = STYLES[`${building.street} ${building.number}`]
  // Outbuildings share an address with the main house. They keep the generic look.
  const main = known && !(building.levels === undefined && building.street === 'Raekoja plats')
  const levels = building.levels ?? (building.height ? Math.max(1, Math.round((building.height - 4) / 3.6)) : 2)
  return {
    trim: '#efe8da', ground: '#b9ae97', frame: '#ddd8cc', roof: random.pick(ROOFS), groundKind: random() < 0.5 ? 'shop' : 'window',
    wall: building.colour ?? random.pick(WALLS),
    eave: Math.min(26, building.height ? Math.max(3.4, building.height - 4.5) : levels * 3.5 + 0.8),
    ...(main ? known : {}),
    levels,
    known: Boolean(main),
  }
}
