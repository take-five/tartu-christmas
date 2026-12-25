import { POST_TOP, heightOf, panelsOf } from '../city/barriers.js'
import { Lookup, boxOf } from '../geo/Lookup.js'

/** Only thin fences of iron have posts for a mitten. The others are nets, boards and concrete. */
const isIron = ({ kind, material }) => kind === 'fence' && !/wood|concrete|chain|panel|boards|planks|mesh/.test(material ?? '')

/** The posts of the fences of the centre. A fence is read when the player is near it for the first time. */
export class Posts {
  #known = new Map()

  constructor(city) {
    this.city = city
    this.fences = new Lookup()
    for (const fence of city.barriers) if (isIron(fence)) this.fences.add(fence, boxOf(fence.line))
  }

  #of(fence) {
    if (!this.#known.has(fence)) {
      const posts = []
      for (const { panels } of panelsOf(fence, this.city)) for (const { a, frame } of panels) {
        const [x, y, z] = frame.at(a, heightOf(fence) + POST_TOP)
        posts.push({ x, y, z, r: frame.r, n: frame.n })
      }
      this.#known.set(fence, posts)
    }
    return this.#known.get(fence)
  }

  /** The nearest post within `reach` metres, or null. */
  nearest(x, z, reach) {
    let [best, least] = [null, reach]
    for (const fence of this.fences.at(x, z, reach)) for (const post of this.#of(fence)) {
      const away = Math.hypot(post.x - x, post.z - z)
      if (away < least) [best, least] = [post, away]
    }
    return best
  }
}
