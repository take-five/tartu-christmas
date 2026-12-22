import { REGISTRY } from '../data/registry.js'
import { ROOF, SURFACE } from './wallSurfaces.js'

/**
 * What a house is made of and how it is painted. The wall finish, the roof cover and the year come from the
 * building registry or OpenStreetMap where they exist. Colours marked PHOTO come from photos of that house.
 * All other choices are guesses from the street and the age.
 */
const PHOTO = {
  'Rüütli 13': { wall: '#b4573f', ground: '#a9523d', trim: '#ddd5c8', frame: '#4a3a30', surface: 'plaster', dentils: true },
  'Rüütli 21': { wall: '#d98f8a', ground: '#dfa19a', trim: '#b65a5c', frame: '#e8e2d8', door: '#4d6480', hood: 'tri', pilasters: true },
  'Rüütli 23': { wall: '#ded7a6', ground: '#d9b49d', trim: '#e6d8bd', frame: '#f0ece0', door: '#5d6b3a', dentils: true },
  'Lutsu 7': { wall: '#93b683', ground: '#93b683', trim: '#f0eee6', frame: '#f0eee6', plinth: '#a28676' },
  'Lutsu 14': { wall: '#e2d5d0', ground: '#e2d5d0', trim: '#e9e0da', frame: '#5c5a50' },
  'Lutsu 8': { wall: '#c0604e', ground: '#c0604e', trim: '#e6ded2' },
  'Munga 9': { wall: '#d2d3cf', ground: '#d2d3cf', trim: '#d8d8d2', frame: '#5e807d', surface: 'peeling' },
  'Lai 24': { wall: '#dcaa9e', ground: '#dcaa9e', trim: '#8e2f33', frame: '#efe9de', door: '#8a2c31', shutters: '#8e2f33' },
  'Lai 8': { wall: '#e3e1da', ground: '#e3e1da', frame: '#f0eee6', door: '#93393a' },
  'Lai 33': { wall: '#e0b7a2', ground: '#dfb29c', trim: '#f0ece2', frame: '#d8d2bd', pilasters: true, dentils: true },
  'Kompanii 4': { wall: '#a9c3a4', ground: '#a9c3a4', trim: '#eeeae0', frame: '#f2efe8' },
  'Kompanii 8': { wall: '#e0ce9f', ground: '#d8c193', trim: '#efe6d0', frame: '#6a4a34', roof: '#93402e' },
  'Küüni 5': { wall: '#d6b795', ground: '#cfae8b', trim: '#eadfcb' },
  'Jakobi 34': { finish: 'brick', wall: '#9d5040' },
  'Ülikooli 3': { wall: '#ddd3ac', ground: '#d2c9a8', trim: '#e9e3cf' },
  'Ülikooli 8': { wall: '#8f9c86', ground: '#8fa57f', trim: '#dcdcd2', frame: '#efede6', surface: 'roughcast' },
  'Ülikooli 20': { wall: '#bccdb1', ground: '#d5cdc4', trim: '#77706a', frame: '#5d5148' },
}

// Wall, ground floor (or the same), trim, window frame.
const PLASTER = [
  ['#e4d3a6', '#d6bd8c', '#efe8d8', '#efece4'],
  ['#d9a899', '#cf9a8b', '#efe3da', '#f0ebe2'],
  ['#a9bd9b', '#97ab8b', '#ebe9dc', '#efede4'],
  ['#e3e0d8', '#c9c6be', '#efeee8', '#5f4a3b'],
  ['#c8d2d3', '#aebabd', '#eef0ee', '#f1f1ec'],
  ['#d9b56c', '#c79f5b', '#efe2c4', '#f0eadb'],
  ['#b8b2a6', '#9d978c', '#d9d5cb', '#4d443b'],
  ['#c98a6b', '#b97b5e', '#ecdcc8', '#eee6da'],
  ['#dcd2c0', '#bdb09b', '#eee7da', '#6b6f5a'],
  ['#9fb2b8', '#8b9da4', '#e6e9e6', '#eef0ec'],
  ['#e9dfca', '#e9dfca', '#cdbd9d', '#6d3f30'],
  ['#c26a55', '#b05e4b', '#e9d9c6', '#efe7db'],
]
const TIMBER = [
  ['#6e4838', '#c9b795', '#eeeae0'],
  ['#b5552b', '#8f4527', '#ece6da'],
  ['#c99b3f', '#6a3a28', '#efe9db'],
  ['#66775a', '#c6b98f', '#ece8dc'],
  ['#76808a', '#dcdcd6', '#f0efea'],
  ['#74302a', '#b9a184', '#eee7da'],
  ['#8d9a78', '#e6e2d2', '#f0ede4'],
  ['#80776a', '#a5937a', '#e6e0d4'],
  ['#c7b98a', '#7a4a36', '#efe9dc'],
  ['#5f8079', '#dfe0d4', '#f0eee6'],
]
const BRICKS = ['#a4533d', '#94493a', '#b0654a', '#8d5141']
const MODERN = [
  ['#c9c5bc', '#8d8a84', '#b9b5ac', '#4a4a48'],
  ['#d8d4ca', '#a8a49a', '#c9c5bb', '#e9e8e2'],
  ['#c4b493', '#94866c', '#b3a586', '#4b3f34'],
  ['#a9afb0', '#7f8586', '#9ba1a2', '#3b3f41'],
]
const TILE = ['#8b4430', '#7d3626', '#96502f']
const TIN = ['#5b6266', '#7a2f28', '#6b7378', '#4c5a50', '#83888a']
const DOORS = ['#8a5a3c', '#5c7a6b', '#a04a42', '#62789a', '#a5835a', '#7c8463', '#b4693f']
const MATERIAL = { wood: 'wood', brick: 'brick', plaster: 'plaster', concrete: 'concrete', metal: 'metal' }

// Outside the old town most small houses are timber.
const TIMBER_STREETS = new Set(['Kroonuaia', 'Herne', 'Oa', 'Lepiku', 'Kloostri', 'Veski', 'Tähtvere', 'Kastani', 'Marja', 'Tiigi', 'Pepleri', 'Vallikraavi', 'Näituse', 'Oru', 'Juhan Liivi', 'Wilhelm Struve', 'Jakobi'])
const SHOP_STREETS = new Set(['Rüütli', 'Küüni', 'Ülikooli', 'Raekoja plats', 'Küütri', 'Kompanii', 'Gildi', 'Poe'])
const SHOP_KINDS = new Set(['retail', 'commercial', 'kiosk'])

const colour = (value) => (/^(#[0-9a-f]{3,6}|[a-z]+)$/i.test(value ?? '') ? value : undefined)

/** Always draws the same number of random values, so a new fact about one house does not repaint another part of it. */
export function lookOf(building, random) {
  const photo = PHOTO[`${building.street} ${building.number}`] ?? {}
  const facts = REGISTRY[building.id] ?? {}
  const r = Array.from({ length: 12 }, () => random())
  const pick = (list, k) => list[Math.floor(r[k] * list.length)]
  const small = (building.height ?? 9) < 13 && (building.levels ?? 2) <= 3
  const finish = photo.finish ?? facts.finish ?? MATERIAL[building.material]
    ?? (small && TIMBER_STREETS.has(building.street) && r[0] < 0.55 ? 'wood' : 'plaster')
  const modern = facts.year >= 1945 || ['glass', 'metal', 'panel', 'concrete'].includes(finish)
  const seed = 0.02 + r[1] * 0.96

  const look = { finish, seed, modern, door: pick(DOORS, 2), ...paint(finish, modern, pick, r) }
  const kind = facts.roof === 'tin' || (!facts.roof && r[4] < 0.55) ? 'tin' : facts.roof === 'tile' || !facts.roof ? 'tile' : 'sheet'
  Object.assign(look, {
    roof: colour(building.roofColour) ?? (kind === 'tile' ? pick(TILE, 5) : kind === 'tin' ? pick(TIN, 5) : '#6f7274'),
    roofKind: ROOF[kind],
    plinthSurface: SURFACE[pick(finish === 'wood' ? ['granite', 'roughcast', 'limestone', 'peeling'] : ['limestone', 'roughcast', 'granite', 'plaster'], 6)],
    plinth: pick(['#aaa69e', '#bab4a8', '#9c978e', '#b0a599'], 7),
    plinthHeight: 0.34 + r[8] * 0.3,
    dentils: finish === 'plaster' && !modern && r[9] < 0.28,
    quoins: finish === 'plaster' && !modern && r[9] > 0.78,
    shops: SHOP_KINDS.has(building.kind) || !building.street ? r[10] < 0.5 || SHOP_KINDS.has(building.kind) : r[10] < (SHOP_STREETS.has(building.street) ? 0.85 : 0.12),
  }, windows(finish, modern, r[11]))
  if (colour(building.colour)) look.wall = look.ground = building.colour
  const { surface, finish: _, ...rest } = photo
  Object.assign(look, rest)
  if (surface) look.surface = SURFACE[surface]
  return look
}

function paint(finish, modern, pick, r) {
  if (finish === 'wood') {
    const [wall, trim, frame] = pick(TIMBER, 3)
    return { wall, ground: wall, trim, frame, surface: r[4] < 0.8 ? SURFACE.boards : SURFACE.uprightBoards, gable: SURFACE.uprightBoards }
  }
  if (finish === 'brick') {
    const wall = pick(BRICKS, 3)
    const limed = r[4] < 0.25
    return { wall: limed ? '#d8d0c2' : wall, ground: limed ? '#d8d0c2' : wall, trim: '#cfc4b2', frame: '#e6e0d4', surface: limed ? SURFACE.paintedBrick : SURFACE.brick }
  }
  const [wall, ground, trim, frame] = pick(modern ? MODERN : PLASTER, 3)
  return { wall, ground: r[4] < 0.45 ? wall : ground, trim, frame, surface: r[1] < 0.4 ? SURFACE.roughcast : SURFACE.plaster }
}

/** Pane pattern, surround, size and distance of the windows. */
function windows(finish, modern, r) {
  const kinds = modern
    ? [{ panes: 'side', surround: 'sill', bay: 3.2, wide: 1.5, tall: 0.45 }, { panes: 'pair', surround: 'sill', bay: 2.9, wide: 1.3, tall: 0.46 }, { panes: 'triple', surround: 'sill', bay: 3.6, wide: 1.9, tall: 0.45 }]
    : finish === 'wood'
      ? [{ panes: 'cross', surround: 'boards', bay: 2.5, wide: 0.98, tall: 0.5 }, { panes: 'six', surround: 'boards', bay: 2.7, wide: 1.02, tall: 0.48 }, { panes: 'low', surround: 'boards', bay: 2.4, wide: 0.92, tall: 0.5 }]
      : [{ panes: 'cross', surround: 'flat', bay: 2.9, wide: 1.1, tall: 0.53 }, { panes: 'six', surround: 'flat', bay: 2.7, wide: 1.02, tall: 0.5 }, { panes: 'low', surround: 'key', bay: 3, wide: 1.1, tall: 0.55 }, { panes: 'cross', surround: 'ears', bay: 3.1, wide: 1.12, tall: 0.55 }, { panes: 'six', surround: 'sill', bay: 2.6, wide: 0.98, tall: 0.48 }]
  return kinds[Math.floor(r * kinds.length)]
}
