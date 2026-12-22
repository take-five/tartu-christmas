import { Mixer } from './Mixer.js'
import { decode, unpack } from './pack.js'

const KEY = 'tartu-sound'
const GESTURES = ['pointerdown', 'pointerup', 'keydown']

/** A page inside another page may not have a storage. Then the choice lasts until the page is closed. */
const storage = {
  read() {
    try { return localStorage.getItem(KEY) } catch { return null }
  },
  write(value) {
    try { localStorage.setItem(KEY, value) } catch { /* The choice is not kept. */ }
  },
}

/**
 * Starts the sounds after the first click or key, because a browser allows none before it, and not before `ready`.
 * Without sound nothing is downloaded. `fetchPack()` loads public/sound.bin. Create it while the page waits for the worker.
 */
export class Sound {
  isOn = storage.read() !== 'off'
  /** The first one in a browser stops the page for about 0.2 s, so it is made behind the loading text. */
  context = new AudioContext({ latencyHint: 'interactive' })
  mixer = null

  constructor({ city, fetchPack, ready }) {
    Object.assign(this, { city, fetchPack, ready })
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
    const sounds = await decode(this.context, unpack(await this.fetchPack()))
    this.mixer = new Mixer(this.context, sounds, this.city)
    if (this.isOn) this.mixer.fade(1, 2)
  }

  toggle() {
    this.isOn = !this.isOn
    storage.write(this.isOn ? 'on' : 'off')
    this.wake()
    return this.isOn
  }

  update(dt, scene) {
    if (this.context.state === 'running') this.mixer?.update(dt, scene)
  }
}
