import { AWAKE_LINE } from '../wake/stages.js'

/** Seconds that a line stays, and until it comes again when the player has not found the place. */
const [STAYS, AGAIN] = [11, 75]
/** This close to the place, in metres, the player sees it, and the line does not come again. */
const CLOSE = 14
const LAND = 'You are above the place. Look down and fly to the ground'

/** Decides which line about the way the player reads at each moment. */
export class Lead {
  #left = STAYS
  #quiet = 0
  #turn = null
  #line = null
  text = ''

  /** Shows where to go now, also when the player asks for it. */
  tell() {
    this.#left = STAYS
    this.#quiet = 0
    this.#line = null
  }

  /**
   * `turn` is the stage to which the way leads, `isNext` tells that the player comes from the place before it, `away` is the metres to it,
   * `isHere` tells that the offer of the place is on the screen or would be, and `isFlying` tells that the player cannot use the key. `isBusy` is true in the first seconds of a wave, which may have `news` to tell.
   */
  update(dt, { turn, isNext = false, away = Infinity, isHere = false, isFlying = false, isBusy = false, news = '' }) {
    if (isBusy) {
      this.text = news
      return this.tell()
    }
    if (turn !== this.#turn) this.tell()
    this.#turn = turn
    this.#left -= dt
    this.#quiet += dt
    if (turn && this.#quiet > AGAIN && away > CLOSE) this.tell()
    // The words stay the same while the player reads them.
    this.#line ??= !turn ? AWAKE_LINE : isNext ? turn.lead : turn.elsewhere
    if (turn && isHere) this.text = isFlying ? LAND : ''
    else this.text = this.#left > 0 ? this.#line : ''
  }
}

/** The line at the top of the picture, and the button in the menu that shows it again. */
export function createLeadLine(lead) {
  const line = Object.assign(document.createElement('p'), { id: 'lead' })
  line.setAttribute('role', 'status')
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    #lead { position: fixed; left: 50%; top: 17vh; width: max-content; max-width: min(620px, calc(100vw - 32px)); margin: 0; padding: 10px 22px; transform: translateX(-50%); border-radius: 8px; background: #10172ac4; font: 500 24px/1.3 Alegreya, Georgia, serif; text-align: center; text-wrap: balance; color: #ffe2b4; opacity: 0; transition: opacity .8s; pointer-events: none; }
    .ready #lead.shown { opacity: 1; }
    @media (max-height: 480px) { #lead { top: auto; bottom: 122px; font-size: 19px; } }` }))
  document.body.append(line)
  const button = Object.assign(document.createElement('button'), { type: 'button', id: 'where-next', textContent: 'Where next?' })
  button.addEventListener('click', () => {
    lead.tell()
    button.blur()
  })
  document.querySelector('#menu').append(' ', button)
  let shown = ''
  return () => {
    if (lead.text === shown) return
    shown = lead.text
    // The old words stay while the line fades.
    if (shown) line.textContent = shown
    line.classList.toggle('shown', Boolean(shown))
  }
}
