import { addCoif, addFeltHat, addShortHair } from '../wear/headwear.js'
import { addBelt, addWrap } from '../wear/overcoat.js'
import { addSkirt, coatHem, coatRing } from '../wear/skirt.js'

// Sources: the pages of South Estonia, Tartu-Maarja and Nõo on rahvaroivad.ee, with a text by Ellen Värv of the Estonian National Museum.
// Women: a skirt with vertical stripes, an apron, a white linen coif with silk ribbons, and a large woollen wrap over the shoulders.
// Men: a long black coat, an indigo suit and a black felt hat. The jacket below the wrap is a guess for winter.
const LINEN = { wrapped: true, noHat: true, noScarf: true, noHair: true, trousers: '#d8d2c4', shoes: '#4a3020', hat: '#d9d2c4', scarf: '#d9d2c4', hair: '#5f4028', bag: '#222222' }
const MAN = { noHat: true, coat: '#26262b', trousers: '#2b3a63', shoes: '#1b1715', hat: '#17171a', scarf: '#2f4272', bag: '#222222' }

const WOMEN = [
  { id: 'w8', size: 0.97, coat: '#2f3a55', skirt: 'skirtBlue', ribbon: '#c8812a' },
  { id: 'w9', size: 0.94, coat: '#4a3a30', skirt: 'skirtRed', ribbon: '#8f2430' },
  { id: 'w12', size: 0.99, coat: '#3a3d42', skirt: 'skirtGreen', ribbon: '#2f5a7a' },
]
const MEN = [
  { id: 'm4', size: 1, hair: '#2a1c12' },
  { id: 'm2', size: 0.97, hair: '#6b665f' },
  { id: 'm9', size: 0.99, hair: '#4a3324' },
]

function dressWoman({ skirt, ribbon }) {
  return [
    (outfit, wearer) => {
      const hem = coatHem(wearer)
      const { eye } = wearer.person.character
      // A long coat goes below the skirt, and its lower part would hang over the apron.
      const waist = wearer.joints.Pelvis.origin.y + 0.1
      const isLong = hem + 0.12 < waist - 0.05
      const top = isLong ? waist : hem + 0.12
      addSkirt(outfit, wearer, {
        top, hem: 0.095 * eye, radii: coatRing(wearer, hem, top, isLong ? 0.012 : -0.012), wide: 0.13, pattern: skirt,
        panel: { half: 0.95, pattern: 'apron' },
      })
    },
    (outfit, wearer) => addCoif(outfit, wearer, { ribbon }),
    addWrap,
  ]
}

const dressMan = ({ hair }) => (outfit, wearer) => {
  if (wearer.body.some(({ part }) => part === 'hat')) addShortHair(outfit, wearer, hair)
  const waist = wearer.joints.Pelvis.origin.y + 0.13
  const radii = coatRing(wearer, coatHem(wearer), waist, 0.014)
  addSkirt(outfit, wearer, { top: waist, hem: 0.36, radii, wide: 0.075, pattern: 'wool', colour: '#0c0c0f', repeat: 14, pleat: 0.004, leg: 0.1, front: true })
  addBelt(outfit, wearer, { height: waist, radii: radii.map((r) => r + 0.004) })
  addFeltHat(outfit, wearer)
}

/** Places in the group: [metres behind the first ones, metres to the right of the middle]. */
const PLACES = [[0, -0.42], [0.25, 0.46], [1.5, -0.7], [1.35, 0.1], [1.7, 0.85], [3, -0.3], [2.85, 0.5]]
const ORDER = [WOMEN[0], MEN[0], WOMEN[1], WOMEN[2], MEN[1], MEN[2]]

export const folkDress = {
  name: 'folk dress',
  pace: 0.86,
  members: ORDER.map((who, i) => ({
    id: who.id,
    size: who.size,
    back: PLACES[i][0],
    side: PLACES[i][1],
    ...('skirt' in who ? { hold: 'wrap' } : { walk: 'walk_slow' }),
    look: 'skirt' in who ? { ...LINEN, coat: who.coat } : { ...MAN, hair: who.hair },
    dress: 'skirt' in who ? dressWoman(who) : [dressMan(who)],
  })),
}
