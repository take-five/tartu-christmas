import { leftToRight } from '../parts/frames.js'

// Outlines from the 3D building model. The corners go from left to right for a person outside.
/** The house of 1895 on Vanemuise street, with a ridge along the street. */
export const OLD = [[-297.3, 674.9], [-320.5, 693.9], [-308.7, 708.4], [-294.3, 696.5], [-285.5, 689.4]]
/** The white wing with the entrance. */
export const WHITE_WING = [[-277.2, 662], [-295.5, 677.1], [-285.6, 688.6], [-266.1, 671.9]]
/** End of the long wing on the street, with a gable. */
export const HEAD = [[-272.8, 654.3], [-279.2, 659.6], [-271.3, 669.2], [-264.9, 663.9]]
export const LONG_WING = [[-240.2, 695.8], [-265.8, 664.6], [-270.6, 668.5], [-245, 699.7]]
/** The store for the archives, with pale panels. */
export const ARCHIVE = [[-285.6, 717.2], [-274.6, 730.8], [-241.7, 703.7], [-259.6, 681.9], [-280.1, 699.6], [-284.9, 704.6], [-279, 711.8]]
/** The glass hall between the old house and the archive. */
export const LINK = [[-294.3, 696.5], [-280.7, 713.2], [-279, 711.8], [-284.9, 704.6], [-280.1, 699.6], [-289.2, 692.3]]
/** The low roof between all parts. */
export const COURT = [[-289.2, 692.3], [-280.1, 699.6], [-259.6, 681.9], [-270.6, 668.5], [-285.6, 688.6]]

export const Y = { foot: 21.2, eaves: 34.6, ridge: 38.19, white: 32.4, whiteRidge: 35.13, head: 34.75, headRidge: 36.18, archive: 36.3, link: 33.2, court: 29 }

const [, , REAR_LEFT, REAR_RIGHT] = OLD
export const WALLS = {
  street: leftToRight(OLD[0], OLD[1]),
  end: leftToRight(OLD[1], OLD[2]),
  rear: leftToRight(REAR_LEFT, REAR_RIGHT),
  side: leftToRight(OLD[4], OLD[0]),
  white: leftToRight(WHITE_WING[0], WHITE_WING[1]),
  head: leftToRight(HEAD[0], HEAD[1]),
  headSide: leftToRight(HEAD[3], HEAD[0]),
  headRear: leftToRight(HEAD[1], HEAD[2]),
  headBack: leftToRight(HEAD[2], HEAD[3]),
  long: leftToRight(LONG_WING[0], LONG_WING[1]),
  longEnd: leftToRight(LONG_WING[3], LONG_WING[0]),
  link: leftToRight(LINK[0], LINK[1]),
  /** Where the long wing is one metre behind its head. */
  gap: leftToRight(LONG_WING[1], LONG_WING[2]),
  archiveYard: leftToRight(ARCHIVE[0], ARCHIVE[1]),
  archiveSouth: leftToRight(ARCHIVE[1], ARCHIVE[2]),
  archiveEast: leftToRight(ARCHIVE[2], LONG_WING[3]),
}
/** Middle of the entrance along the white wing. */
export const DOOR = 21.3
