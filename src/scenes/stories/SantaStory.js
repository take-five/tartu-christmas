import { Step } from './Step.js'

/** Where the player stands for the picture, metres to the right and forward of Santa. It is beside the parent who takes one. */
const SPOT = [-0.62, 2.75]
/** The player gets the offer inside this distance, in metres, and in front of Santa. */
const REACH = 7
/** Seconds that Santa needs to look at the player and to raise a hand. */
const POSES = 1.3
/** Seconds between two things that the family does. */
const NEXT = [6, 12]

/** A parent takes pictures of the children with Santa, and Santa also looks into the camera of the player. */
export class SantaStory {
  #step = null
  #left = 0
  #next = 5
  #isBusy = false

  constructor(group, { walker, photos } = {}) {
    Object.assign(this, { group, walker, photos })
    const [santa, first, second, parent] = group.members
    Object.assign(this, { santa, children: [first, second], parent })
  }

  get offers() {
    const { santa, walker } = this
    if (this.#isBusy || !walker) return []
    const ahead = (walker.x - santa.x) * Math.sin(santa.facing) + (walker.z - santa.z) * Math.cos(santa.facing)
    if (ahead < 1) return []
    return [{ x: santa.x, z: santa.z, reach: REACH, text: 'take a picture with Santa', act: () => this.#begin() }]
  }

  #begin() {
    const { group, walker, santa } = this
    this.#isBusy = true
    this.#left = POSES
    this.#step = new Step(walker, group.place(SPOT), { x: santa.x, y: santa.y + 1.15, z: santa.z })
  }

  update(dt) {
    if (this.#step) return this.#pose(dt)
    if ((this.#next -= dt) > 0) return
    const { random } = this.group
    this.#next = random.range(...NEXT)
    this.santa.pose = random() < 0.35 ? 'pose-sackWave' : 'pose-sack'
    this.parent.pose = random() < 0.7 ? 'pose-photo' : 'pose-look'
    const [inner, outer] = this.children
    inner.pose = random.pick(['idle_a', 'idle_b'])
    outer.pose = random() < 0.4 ? 'pose-wave' : random.pick(['idle_a', 'idle_b'])
  }

  #pose(dt) {
    const { walker, santa, children, group } = this
    if (this.#step.update(dt)) this.#left -= dt
    for (const p of [santa, ...children]) p.facing = Math.atan2(walker.x - p.x, walker.z - p.z)
    santa.pose = 'pose-sackWave'
    // The hand of the other child would be in front of this one.
    children[1].pose = 'pose-wave'
    if (this.#left > 0) return
    this.#step = null
    this.#take().finally(() => {
      for (const p of [santa, ...children]) p.facing = group.spot.heading + (p.faces ?? 0)
      this.#next = 4
      this.#isBusy = false
    })
  }

  #take() {
    return this.photos.take({ caption: 'Jõuluvana on Raekoja plats. “Häid jõule!”', file: 'tartu-jouluvana.jpg' })
  }
}
