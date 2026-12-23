/** The line on the screen during a ride, and the keys of a passenger. */
export class RideLine {
  #shown = ''
  #key = Object.assign(document.createElement('span'), { className: 'key', textContent: 'E: ' })

  constructor(ride) {
    this.ride = ride
    this.line = document.querySelector('#carriage')
    this.line.addEventListener('click', () => {
      ride.getOff()
      this.line.blur()
    })
    addEventListener('keydown', (e) => {
      if (!this.isFresh && e.repeat === false && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('dialog[open]')) {
        if (e.code === 'KeyE') ride.getOff()
        else if (e.code === 'Space' && ride.isOn) ride.flyOff()
      }
    })
  }

  /** The press that takes the seat does not leave it again. It counts until the next frame. */
  board() {
    this.isFresh = true
  }

  update() {
    this.isFresh = false
    const { text } = this.ride
    if (this.#shown === text) return
    this.#shown = text
    // A touch screen has no keys, and the page hides the name of the key there.
    this.line.replaceChildren(...(text.startsWith('E: ') ? [this.#key, text.slice(3)] : [text]))
    this.line.hidden = !text
  }
}
