import { createMotion } from '../people/playback.js'
import { rng } from '../random.js'
import { Sledding } from './Sledding.js'
import { place } from './site.js'
import { Sleds } from './sleds.js'
import { slopeAt } from './slope.js'
import { createTracks } from './tracks.js'

const MIDDLE = place(20, 0)
/** People come when the player is this near to the slope, and go at the second distance, in metres. They are transparent there. */
const [COME, GO] = [190, 215]
/** The sleds of the first moment have been moving for this long, in steps of a tenth of a second. */
const WARM_UP = 400
/** Steps of the warm-up in one frame. All of them made the first picture of the place late. */
const AT_ONCE = 40
/** The choice of a person takes time, so only this many come in one frame. */
const PER_FRAME = 2
/** Up to 17 people are in one view here, so they get the simpler models nearer to the player than others, in metres. */
const STEPS = [7, 20]

/** The children with sleds and their parents. They exist only while the player is near. */
export class Hill {
  /** The people that can be drawn. */
  people = []
  sledding = null

  constructor({ scene, field, terrain, cast }) {
    Object.assign(this, { cast, ground: terrain.ground, sleds: new Sleds(scene, field), tracks: createTracks(field, terrain) })
    scene.add(this.tracks)
  }

  /** Children who ride now, with the speed `v` of the sled in m/s. */
  get riding() {
    return this.people.filter((p) => p.stage === 'ride')
  }

  update(dt, player) {
    const far = Math.hypot(player.x - MIDDLE[0], player.z - MIDDLE[1])
    this.tracks.visible = far < COME
    if (far > GO) {
      this.sledding = null
      this.people = []
    } else if (far < COME && !this.sledding) {
      this.sledding = new Sledding({ ground: this.ground, random: rng(2212) })
      this.cold = WARM_UP
    }
    if (!this.sledding) return
    if (this.cold > 0) {
      for (let i = 0; i < AT_ONCE; i++) this.sledding.update(0.1, player)
      this.cold -= AT_ONCE
      return
    }
    const missing = this.sledding.people.slice(this.people.length, this.people.length + PER_FRAME)
    for (const p of missing) {
      const isChild = p.order !== undefined
      const who = this.cast.choose(p, { child: isChild, rides: isChild, adult: !isChild, carries: false })
      // A clip that starts at zero would move the hands of two people together.
      Object.assign(p, who, { steps: STEPS, motion: createMotion(who.acts.idle, Math.random() * who.character.clips[who.acts.idle].duration) })
      this.people.push(p)
    }
    this.sledding.update(dt, player)
    for (const p of this.people) p.slope = slopeAt(this.ground, p.x, p.z, p.heading)
  }

  draw(eye) {
    this.sleds.update(this.people.filter((p) => p.sled), this.ground, eye)
  }
}
