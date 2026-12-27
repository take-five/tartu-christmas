import { Mixer } from './Mixer.js'
import { createChoice } from '../ui/choice.js'
import { quietFor } from './bellTimes.js'
import { decode, unpack } from './pack.js'

const GESTURES = ['pointerdown', 'pointerup', 'keydown']

const choice = createChoice('tartu-sound')

/**
 * Starts the sounds after the first click or key, because a browser allows none before it, and not before `ready`.
 * Without sound nothing is downloaded. `fetchPack()` loads public/sound.bin. Create it while the page waits for the worker.
 * `world` tells what this world sounds like, see src/stage.js, and `isStill` is for the Mixer.
 */
export class Sound {
  isOn = choice.read() !== 'off'
  /** The first one in a browser stops the page for about 0.2 s, so it is made behind the loading text. */
  context = new AudioContext({ latencyHint: 'interactive' })
  mixer = null

  constructor({ city, fetchPack, ready, world = {}, isStill }) {
    Object.assign(this, { city, fetchPack, ready, world, isStill })
    for (const type of GESTURES) addEventListener(type, () => this.wake(), { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => this.wake())
  }

  /** Runs or stops the audio, as the choice of the player and the state of the tab need it. */
  wake() {
    const plays = this.isOn && !document.hidden
    if (plays && navigator.userActivation && !navigator.userActivation.hasBeenActive) return
    if (!plays) {
      clearTimeout(this.stop)
      this.mixer?.fade(0)
      // The fade needs some time, but a hidden tab stops timers, so it stops at once.
      if (document.hidden) this.context.suspend()
      else this.stop = setTimeout(() => this.context.suspend(), 120)
      return
    }
    clearTimeout(this.stop)
    if (this.context.state !== 'running') this.context.resume().catch(() => {})
    this.mixer?.fade(1, 0.4)
    this.loading ??= this.load().catch((error) => {
      console.warn('The town has no sounds:', error)
      this.loading = null
    })
  }

  async load() {
    await this.ready
    const { leftOut = [], prepare, createParts } = this.world
    const pack = unpack(await this.fetchPack())
    for (const name of leftOut) pack.delete(name)
    const [recorded, made] = await Promise.all([decode(this.context, pack), prepare?.(this.context)])
    this.mixer = new Mixer(this.context, new Map([...recorded, ...(made ?? [])]), this.city, { createParts, isStill: this.isStill })
    if (this.isOn) this.mixer.fade(1, 2)
  }

  /** Seconds until the bell rings. Nobody hears it while the sound is off. */
  get quiet() {
    return this.mixer && this.context.state === 'running' ? quietFor(this.mixer.bell.time) : Infinity
  }

  toggle() {
    this.isOn = !this.isOn
    choice.write(this.isOn ? 'on' : 'off')
    this.wake()
    return this.isOn
  }

  update(dt, scene) {
    if (this.context.state === 'running') this.mixer?.update(dt, scene)
  }
}
