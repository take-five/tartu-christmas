import { middleOf } from './crop.js'

/** Width divided by height of a picture, and the part of the height of the view that the phone shows. */
const ASPECT = 3 / 4
const PHONE = 0.8
/** The longest wait for the next frame, in milliseconds. A page in the background draws none. */
const LATE = 3000

/** Takes pictures of what the player sees, and shows them with buttons to save and to close. The pictures stay in the page. */
export class Photos {
  #wanted = null
  #address = null

  constructor() {
    this.phone = document.querySelector('#phone')
    this.flash = document.querySelector('#flash')
    this.panel = document.querySelector('#photo')
    this.picture = this.panel.querySelector('canvas')
    this.caption = this.panel.querySelector('p')
    this.save = this.panel.querySelector('a')
    // The keys of the game do nothing behind the panel, and Space presses its buttons.
    this.panel.addEventListener('keydown', (e) => e.stopPropagation())
    this.phone.style.setProperty('--share', PHONE)
  }

  /** Shows the edge of a phone around the middle of the view. */
  hold(isHeld) {
    this.phone.hidden = !isHeld
  }

  /** Takes a picture of the next frame. The result resolves when the player closes the panel. `file` is the name for saving,
   * and with `isPhone` the picture has only what the phone shows. */
  async take({ caption, file, isPhone = false }) {
    await new Promise((done) => {
      this.#wanted = { share: isPhone ? PHONE : 1, done }
      setTimeout(done, LATE)
    })
    this.hold(false)
    this.flash.getAnimations().forEach((a) => a.cancel())
    this.flash.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' })
    this.caption.textContent = caption
    this.save.download = file
    await this.#prepareFile()
    document.exitPointerLock?.()
    this.panel.showModal()
    await new Promise((done) => this.panel.addEventListener('close', done, { once: true }))
  }

  /** Call right after a frame is drawn, because the browser clears the canvas after that. */
  develop(view) {
    if (!this.#wanted) return
    const { share, done } = this.#wanted
    this.#wanted = null
    const { x, y, width, height } = middleOf(view, ASPECT, share)
    Object.assign(this.picture, { width, height })
    this.picture.getContext('2d').drawImage(view, x, y, width, height, 0, 0, width, height)
    done()
  }

  async #prepareFile() {
    if (this.#address) URL.revokeObjectURL(this.#address)
    const file = await new Promise((done) => this.picture.toBlob(done, 'image/jpeg', 0.92))
    this.#address = this.save.href = URL.createObjectURL(file)
  }
}
