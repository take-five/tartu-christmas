import { label } from '../ui/label.js'
import { SEATS } from './seats.js'

const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props)
  element.append(...children)
  return element
}
/** Seconds that a short answer to a key stays on the screen. */
const ANSWER = 3.5
const SEAT_KEYS = { KeyD: 1, ArrowRight: 1, KeyW: 1, ArrowUp: 1, KeyA: -1, ArrowLeft: -1, KeyS: -1, ArrowDown: -1 }

/** The list of lines, the board of a stop, and the news on board. */
export class BusPanel {
  constructor({ timetable, rows, ride, goToRide }) {
    Object.assign(this, { timetable, ride, goToRide })
    this.card = document.querySelector('#bus')
    this.title = make('strong')
    this.board = make('ol')
    this.answer = make('p')
    this.use = make('button', { type: 'button', onclick: () => this.press() })
    this.seat = make('button', { type: 'button', onclick: () => ride.changeSeat() })
    label(this.seat, 'Change seat', 'A, D')
    this.card.append(this.title, this.board, this.answer, make('div', {}, this.use, this.seat))
    this.lines = document.querySelector('#lines')
    this.open = document.querySelector('#ride')
    this.open.hidden = false
    this.open.addEventListener('click', () => this.toggle())
    // The two panels of the menu are never open together.
    this.places = [document.querySelector('#go-to'), document.querySelector('#places')]
    this.places[0].addEventListener('click', () => this.toggle(false))
    addEventListener('pointerdown', (e) => {
      if (!this.lines.hidden && !e.target.closest('#menu')) this.toggle(false)
    })
    this.#list(rows)
    addEventListener('keydown', (e) => this.#key(e))
  }

  #list(rows) {
    const byLine = Map.groupBy(rows.map((row) => row.split('|')), ([line]) => line)
    for (const [line, ends] of [...byLine].sort((a, b) => a[0] - b[0])) {
      const row = make('div', {}, make('b', { textContent: line }))
      for (const [, to] of ends) row.append(make('button', { type: 'button', textContent: to, ariaLabel: `Line ${line} to ${to}`, onclick: () => this.#go(line, to) }))
      this.lines.append(row)
    }
  }

  #key(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'KeyE') this.press()
    else if (e.code === 'KeyB') this.toggle()
    else if (e.code === 'Escape' || e.code === 'KeyG') this.toggle(false)
    else if (this.ride.bus && SEAT_KEYS[e.code]) this.ride.changeSeat(SEAT_KEYS[e.code])
    else if (this.ride.bus && e.code === 'Space') this.say('You are on board. Get off at a stop first.')
  }

  async #go(line, to) {
    this.toggle(false)
    if (this.going) return
    this.going = true
    try {
      await this.goToRide(line, to)
      this.places[1].querySelector('[aria-current]')?.removeAttribute('aria-current')
    } finally {
      this.going = false
    }
  }

  toggle(open = this.lines.hidden) {
    // This click also closes the lines, so it comes first.
    if (open && !this.places[1].hidden) this.places[0].click()
    this.lines.hidden = !open
    this.open.setAttribute('aria-expanded', open)
    // The list needs the pointer.
    if (open) document.exitPointerLock?.()
  }

  press() {
    if (this.ride.use()) return this.say('')
    if (this.ride.bus) this.say('The doors open at the next stop.')
  }

  say(text) {
    this.answer.textContent = text
    this.until = performance.now() + ANSWER * 1000
  }

  /** `stop` is the stop near the player, or undefined. */
  update(t, stop) {
    if (this.answer.textContent && performance.now() > this.until) this.answer.textContent = ''
    const { ride } = this
    const { bus, near, news } = ride
    const minute = Math.floor(ride.fleet.clock / 5)
    const key = [bus?.key, near?.key, stop?.id, minute, bus?.open, news?.next, news?.stop, ride.seat, ride.leavesIn].join()
    if (key === this.shown) return
    this.shown = key
    this.card.hidden = !bus && !near && !stop
    this.seat.hidden = !bus
    if (bus) this.#onBoard(bus, news)
    else this.#atStop(near, stop)
  }

  #onBoard(bus, news) {
    this.#set(this.title, news.stop ? `${news.end && bus.next === bus.last ? 'Lõpp-peatus' : 'Peatus'}: ${news.stop}` : `${news.end ? 'Lõpp-peatus' : 'Järgmine peatus'}: ${news.next}`)
    const rows = news.stop && bus.next < bus.last ? [this.ride.leavesIn ? `Leaves in ${this.ride.leavesIn} s` : 'Leaves when the doors are free', `Järgmine peatus: ${news.next}`] : []
    this.board.replaceChildren(...[`Line ${bus.trip.line} to ${bus.trip.to}, ${this.timetable.label(this.ride.fleet.clock)}. ${SEATS[this.ride.seat].name}`, ...rows].map((textContent) => make('li', { textContent })))
    this.use.hidden = false
    this.use.disabled = !bus.open
    label(this.use, bus.open ? 'Get off' : 'Get off at the next stop', 'E')
  }

  #atStop(near, stop) {
    const { fleet } = this.ride
    if (stop) this.#set(this.title, `${this.timetable.names[stop.id]}, ${this.timetable.label(fleet.clock)}`)
    else if (near) this.#set(this.title, `Bus ${near.trip.line} to ${near.trip.to}`)
    const rows = stop ? fleet.departures(stop.id).map(({ line, to, time }) => {
      const minutes = Math.round((time - fleet.clock) / 60)
      return make('li', {}, make('b', { textContent: line }), make('span', { textContent: to }), make('i', { textContent: minutes < 1 ? 'now' : `${minutes} min` }))
    }) : []
    this.board.replaceChildren(...rows)
    this.use.hidden = !near
    this.use.disabled = false
    if (near) label(this.use, `Get on bus ${near.trip.line} to ${near.trip.to}`, 'E')
  }

  /** A screen reader reads the title again only when it changed. */
  #set(element, text) {
    if (element.textContent !== text) element.textContent = text
  }
}
