import { ANIMALS } from './animals.js'
import { STUDENTS } from './students.js'
import { TOWNSFOLK } from './townsfolk.js'
import { YOUNG } from './young.js'

/** Bodies that differ from the usual one: the width of the hem and of the middle, and [width, height, depth] of the head. */
export const SHAPES = {
  w1: { hem: 1.1, head: [1, 0.98, 1] }, w2: { hem: 1.06, belly: 0.94, head: [0.96, 1.03, 0.98] }, w3: { hem: 0.94, belly: 0.92, head: [1, 1.02, 1] }, w4: { hem: 1.04, belly: 1.08, head: [1.05, 0.95, 1] },
  w5: { hem: 0.96, belly: 0.92 }, w6: { hem: 1.02, belly: 0.86, head: [0.98, 0.97, 1] }, w7: { hem: 1.12, belly: 1.1, head: [1.05, 0.94, 1.02] }, w8: { hem: 1.06, belly: 1.1, head: [0.94, 1.02, 0.98] },
  w9: { hem: 1.02, belly: 1.08 }, w10: { hem: 1, belly: 0.92, head: [0.96, 1.04, 0.98] }, w11: { hem: 0.96, belly: 0.94 }, w12: { hem: 1.3, belly: 0.86 },
  m1: { hem: 0.94, belly: 1.02, head: [1.05, 0.96, 1] }, m2: { hem: 0.92, belly: 1.12, head: [0.93, 1.07, 0.98] }, m3: { hem: 1.1, belly: 1.2, head: [1.05, 1, 1.02] }, m4: { hem: 0.9, belly: 0.9, head: [0.92, 1.06, 0.96] },
  m5: { hem: 1, belly: 1.14, head: [1.04, 0.98, 1] }, m6: { hem: 1, belly: 1.14, head: [1.02, 0.98, 1] }, m8: { hem: 0.88, belly: 0.92, head: [1, 0.96, 0.98] }, m9: { hem: 1.08, belly: 1.14 },
  m10: { hem: 0.94, belly: 0.96, head: [1, 1.02, 0.98] }, m11: { hem: 0.92, belly: 0.9, head: [0.95, 1.06, 0.97] }, m12: { hem: 0.94, belly: 1.12, head: [1.04, 1, 0.98] },
  c4: { hem: 1.12, belly: 0.98 }, c8: { hem: 1.1, belly: 1.06 }, c3: { hem: 1.14, belly: 0.96 }, c5: { hem: 0.92, belly: 0.94 },
}

/** How each figure is sewn, by the number of the person in public/people/manifest.json whose skeleton it uses. */
export const FOLK = { ...TOWNSFOLK, ...STUDENTS, ...ANIMALS, ...YOUNG }
