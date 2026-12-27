import { FIGURES } from './builds.js'

/** The figure that plays each person of public/people/manifest.json. A person keeps the own clips, because the scenes ask for them by name, for example for a rope in the left hand. */
const PLAYED_BY = {
  hedgehog: ['m6', 'w9'],
  townswoman: ['w1', 'w2', 'w7', 'w8', 'w10', 'w12'],
  otter: ['m8', 'w5', 'c2', 'c5'],
  helper: ['c8', 'm7'],
  bear: ['m3', 'm12'],
  owl: ['m2', 'w4'],
  fox: ['w3', 'w6', 'c1', 'c4'],
  student: ['m4', 'm10', 'm11', 'w11', 'c6', 'c3', 'c7'],
  townsman: ['m1', 'm5', 'm9'],
}
const FIGURE_OF = Object.fromEntries(Object.entries(PLAYED_BY).flatMap(([figure, ids]) => ids.map((id) => [id, figure])))

/** Santa is the päkapikk at the height of a man, all in red. He is only in his own scene, and there he needs only these clips. It is not the number of the Santa in the city, because that man also fishes on the river. */
export const SANTA = 'm7'
const SANTA_LOOK = { size: 1.5, isAlone: true, indoors: null, only: /^(walk_a|walk_slow|idle|talk|pose-sack)/, dyes: { coat: ['#55703c', '#a3262a', '#a3262a', '#a3262a'], hat: ['#a82c30'], fur: ['#e8dfd0', '#f4efe6'] } }

/** Who sells and who skates in the crowd. */
const ROLES = { serve: ['hedgehog', 'townswoman', 'bear'], skate: ['otter', 'fox', 'student', 'bear'] }
/** A child is a figure of this size, and the shader gives it a larger head. */
const CHILD = 0.68
/** The height of a real person for a figure of size 1, in metres. The scenes give the heights of children in this measure. */
const TALL = 1.75

/** The entry of the manifest for a figure instead of a real person. Women whom an animal or a student plays have the clips of the men, so one texture of poses is enough for all. */
export function castOf(entry, men) {
  const figure = FIGURE_OF[entry.id]
  const isChild = entry.age === 'child' && figure !== 'helper'
  const { clips, size = 1 } = FIGURES[figure]
  const isOther = entry.age !== 'child' && entry.animations !== clips && entry.id !== SANTA
  const { file, animations, sex, eye } = isOther ? men : entry
  return {
    ...entry, file, animations, sex, eye, clips: isOther ? men.clips : entry.clips, figure,
    // Two people with one face stay apart, see people/cast.js.
    face: figure,
    size: isChild ? CHILD * (entry.size ?? 1) ** 0.5 : figure === 'helper' ? entry.size ?? 1 : size,
    height: isChild ? TALL : entry.height,
    roles: Object.keys(ROLES).filter((role) => ROLES[role].includes(figure)),
    ...(entry.id === SANTA && SANTA_LOOK),
  }
}

/** The size of the figure of a person in the crowd. The scenes list the sizes of real people, and those are factors of it. */
export const sizeOf = (id) => (id === SANTA ? SANTA_LOOK.size : id.startsWith('c') && FIGURE_OF[id] !== 'helper' ? CHILD : FIGURES[FIGURE_OF[id]].size ?? 1)
