import { rng } from '../random.js'
import { SERVED } from './tableware/things.js'

/** Seconds from one sip or bite until the next one is due. It comes with the next change of the pose, so 15 to 40 s lie between two. */
const RESTS = [15, 26]
/** The share of the changes in which somebody with company explains something with both hands. */
const EXPLAINS = 0.3
/** Two people at one table sit at most this far apart, in metres. */
const TABLE_FOR_TWO = 1.8
const random = rng(2512)

/** What somebody has on the table. `names` are those of SERVED, and `top` is the height of the table. */
export function mealOf(names, top) {
  const things = names.map((name) => SERVED[name])
  return { things, moves: things.map(({ vessel }) => (vessel ? 'sip' : 'bite')), top, rests: random.range(3, RESTS[1]) }
}

/** Gives everybody with a meal the person on the other side of the table as `company`. */
export function seatTogether(people) {
  const diners = people.filter(({ act }) => act === 'dine')
  for (const p of diners) {
    const isOpposite = (q) => {
      const [dx, dz] = [q.x - p.x, q.z - p.z]
      const far = Math.hypot(dx, dz)
      return q !== p && far < TABLE_FOR_TWO && Math.abs(q.y - p.y) < 1 && dx * Math.sin(p.heading) + dz * Math.cos(p.heading) > far * 0.6
    }
    p.company = diners.find(isOpposite) ?? null
  }
}

/** The move that somebody at a table makes now instead of a new pose, or null. Two people at a table do not do the same at once. */
export function nextBout({ meal, company, character: { clips } }) {
  const isFree = (move) => move in clips && company?.motion.clip !== move
  if (meal?.rests < 0) {
    const move = random.pick(meal.moves)
    if (isFree(move)) {
      meal.rests = random.range(...RESTS)
      return move
    }
  }
  return company && random() < EXPLAINS && isFree('dine-explain') ? 'dine-explain' : null
}
