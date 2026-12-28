// What a person wears. Most people in Estonia wear dark or muted colours in winter, and a few wear bright ones.
// The lamps are weak. A coat darker than about #333333 is a black shape at night.
const DARK = ['#3b414d', '#3d3d40', '#2f4468', '#4a4e57', '#54433a', '#3a5145', '#4f5540', '#5e303c', '#453f5a', '#5a544c']
const MUTED = ['#5a463e', '#446353', '#83868c', '#40587f', '#7a6a52', '#6b3036', '#5e4b6c', '#57636b']
const LIGHT = ['#cbc6bb', '#bfa884', '#a08f73']
const BRIGHT = ['#b02a30', '#c07a22', '#2f7387', '#3c5fa8', '#96503b', '#4f7d3a']
const CHILDREN = ['#b3262c', '#2f6f8a', '#c98a24', '#6a3f7a', '#2f6a4a', '#c4587a', '#2f4f9a', '#d05a2a', '#3a4a5a', '#7a2a3a', '#4a8a8a', '#8a4a9a', '#1f2a3d', '#d8c8a0', '#5a6a2f', '#9a3a6a', '#2b2b2d']
const KNITS = ['#2b2d33', '#3a3a3e', '#4c4840', '#31466b', '#2f5a44', '#7f8b96', '#d9d2c4', '#8c4a5e', '#6e1f2a', '#8a7a62', '#5a4636', '#a3262a', '#c08a2f']
const CHILD_KNITS = ['#c0392e', '#d0a840', '#3a6ab0', '#e0d8cc', '#8a4a9a', '#2f7a5a', '#d06a8a', '#3a3a4e']
const TROUSERS = ['#33363f', '#3a3a3f', '#3b4356', '#34425c', '#4a5a75', '#403c38', '#5a5853', '#54432f', '#46503f', '#2b2b30']
const SHOES = ['#1b1715', '#2c221c', '#3d2819', '#5a3c24', '#22242a', '#6a4a2a', '#4a4a4e']
const BAGS = ['#1f2126', '#5a3a22', '#2c3a5a', '#6e2a2a', '#4a5236', '#8a6a42', '#77777c']

const COATS = {
  child: [[1, CHILDREN]],
  older: [[6, DARK], [5, MUTED], [1, LIGHT]],
  adult: [[5, DARK], [4.5, MUTED], [1.2, LIGHT], [1.6, BRIGHT]],
}

const STYLE = { check: 1, hatBand: 2, scarfBand: 4, pack: 8, bag: 16, cup: 32, bright: 64, calm: 128, noHat: 256, noScarf: 512, vest: 1024, noHair: 2048, wrapped: 4096, candle: 8192, lantern: 16384, apron: 32768, room: 65536, seated: 131072 }
/** The clips of somebody on a seat with a back. A sledge has none. */
const SEATED = /^(sit|dine|sip|bite|reins|drive)/
export const isSeated = ({ clip }) => SEATED.test(clip)

function weighted(groups, random) {
  let left = random() * groups.reduce((sum, [weight]) => sum + weight, 0)
  return random.pick(groups.find(([weight]) => (left -= weight) <= 0)?.[1] ?? groups[0][1])
}

function carried({ extras = [], age, sex }, random) {
  const share = { child: [0.35, 0], older: [0.05, sex === 'female' ? 0.45 : 0.12], adult: [0.2, sex === 'female' ? 0.3 : 0.1] }[age]
  const roll = random()
  if (roll < share[0]) return extras.includes('pack') ? 'pack' : null
  return roll < share[0] + share[1] && extras.includes('bag') ? 'bag' : null
}

/** `worn` maps the coats of other people with this character to their distance. When all are taken, copies in one coat are far apart. */
function coatFor(age, worn, random) {
  const free = COATS[age].map(([weight, coats]) => [weight, coats.filter((c) => !worn.has(c))]).filter(([, coats]) => coats.length)
  if (free.length) return weighted(free, random)
  return [...worn].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0]
}

/** Clothes and hair for one person. */
export function dress(character, random, { worn = new Map(), carries = true } = {}) {
  const { age, hair, check } = character
  const knits = age === 'child' ? CHILD_KNITS : KNITS
  const look = {
    coat: coatFor(age, worn, random), hat: random.pick(knits), scarf: random.pick(knits), trousers: random.pick(TROUSERS), shoes: random.pick(SHOES),
    hair: random.pick(hair ?? ['#3a2a1c']), bag: random.pick(BAGS), carried: carries ? carried(character, random) : null,
    check: Boolean(check) && random() < 0.3, hatBand: random() < 0.25, scarfBand: random() < 0.3,
  }
  // On some characters the hat or the headscarf is part of the head.
  if (character.hairIs) look.hair = look[character.hairIs]
  return look
}

const packed = (hex) => parseInt(hex.slice(1), 16)

/**
 * Eight numbers for the shader: seven colours of 24 bits, and the bits of STYLE. An `apron` has the colour of the scarf, and somebody `seated` has no tail, because it would go through the back of the seat.
 */
export function packLook({ coat, hat, scarf, trousers, shoes, hair, bag, carried: item, ...style }, cup, light, seated) {
  let bits = (cup ? STYLE.cup : 0) + (seated ? STYLE.seated : 0) + (STYLE[light] ?? 0)
  for (const name of ['check', 'hatBand', 'scarfBand', 'noHat', 'noScarf', 'vest', 'noHair', 'wrapped', 'candle', 'lantern', 'apron']) if (style[name]) bits += STYLE[name]
  if (item) bits += STYLE[item]
  return [...[coat, hat, scarf, trousers, shoes, hair, bag].map(packed), bits]
}
