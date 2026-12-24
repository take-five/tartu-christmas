/** The couple looks at a player who is this near and in front of them, and the player can take the phone from nearer. In metres. */
const [NOTICE, REACH] = [8, 3.6]
/** With the phone the player can go this far away. Then the couple gets it back. */
const [FRAMES, TOO_FAR] = [9, 10]
/** Seconds that the couple looks at the picture and waves, and until they ask again. */
const [LOOKS, WAVES, RESTS] = [6, 4, 25]

/** A couple in front of the tree gives the player their phone, and gets it back with a picture. */
export class PhoneStory {
  /** 'waits', 'asks', 'poses', 'looks', 'waves' or 'rests'. */
  state = 'waits'
  #left = 0
  #isTaking = false

  constructor(group, { walker, photos } = {}) {
    Object.assign(this, { group, walker, photos })
    ;[this.man, this.woman] = group.members
  }

  get offers() {
    if (this.#isTaking) return []
    const { x, z } = this.group.spot
    if (this.state === 'asks') return [{ x, z, reach: REACH, text: 'take their phone for a picture of the two', act: () => this.#lend() }]
    if (this.state === 'poses') return [{ x, z, reach: FRAMES, text: 'take the picture', act: () => this.#take() }]
    return []
  }

  #enter(state, seconds = 0) {
    this.state = state
    this.#left = seconds
    this.man.pose = { asks: 'pose-pairGive', looks: 'pose-pairLook', waves: 'pose-pairWave' }[state] ?? 'pose-pair'
    this.woman.pose = state === 'looks' ? 'pose-pairedLook' : 'pose-paired'
    this.man.isPhoneAway = state === 'poses'
  }

  #lend() {
    this.#enter('poses')
    this.photos.hold(true)
  }

  #take() {
    this.#isTaking = true
    this.photos.take({ caption: '“Aitäh! Nii ilus pilt!” The couple thanks you.', file: 'tartu-kuusk.jpg', isPhone: true }).finally(() => {
      this.#isTaking = false
      this.#enter('looks', LOOKS)
    })
  }

  /** The scene is over, or the player has gone somewhere else. */
  end() {
    if (this.state === 'poses' && !this.#isTaking) this.photos.hold(false)
  }

  update(dt) {
    const { walker, group: { spot } } = this
    if (!walker || this.#isTaking) return
    const [dx, dz] = [walker.x - spot.x, walker.z - spot.z]
    const away = Math.hypot(dx, dz)
    const ahead = dx * Math.sin(spot.heading) + dz * Math.cos(spot.heading)
    const isNear = away < NOTICE && ahead > away * 0.4 && !walker.free
    this.#left -= dt
    if (this.state === 'waits' && isNear) this.#enter('asks')
    else if (this.state === 'asks' && !isNear) this.#enter('waits')
    else if (this.state === 'poses' && (away > TOO_FAR || walker.free || walker.seat)) {
      this.photos.hold(false)
      this.#enter('rests', RESTS)
    } else if (this.state === 'looks' && this.#left < 0) this.#enter('waves', WAVES)
    else if (this.state === 'waves' && this.#left < 0) this.#enter('rests', RESTS)
    else if (this.state === 'rests' && this.#left < 0) this.#enter('waits')
  }
}
