import { ringingAt } from '../../sound/bellTimes.js'

/** Calls the visitors of Jaani kirik once in each ringing of its bell, when the player is near enough to meet them. */
export class Service {
  #answered = null

  constructor(scenes) {
    this.scenes = scenes
  }

  /** `time` is the seconds since the start of the visit. */
  update(time) {
    const ringing = ringingAt(time)
    if (ringing === null || ringing === this.#answered) return
    if (this.scenes.call('churchgoers')) this.#answered = ringing
  }
}
