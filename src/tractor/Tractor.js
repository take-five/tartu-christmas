import * as THREE from 'three'
import { FAR } from '../people/levels.js'
import { advance, createMotion } from '../people/playback.js'
import { compile, pause } from '../render/loading.js'
import { bodiesOf } from './bodies.js'
import { SHEET, TURNING, bodyMaterial, createState, glassMaterial, groundLight } from './material.js'
import { BRUSH, RADIUS, bodyGeometry, glassGeometry } from './model.js'
import { Round } from './Round.js'
import { placeAt } from './route.js'
import { DRIVER, TRACTOR } from './size.js'
import { DRY, showTrail, trailGeometry, trailMaterial } from './trail.js'

const WHO = { id: 'm4', scale: 0.97, look: { coat: '#2c3e5c', hat: '#23262b', scarf: '#3a3a3e', trousers: '#2b2d33', shoes: '#1b1715', hair: '#4a3a2a', bag: '#1f2126', vest: true } }
/** The tractor comes and goes at the first distance from the player, or at the second one when the player looks away. In metres. */
const [UNSEEN, BEHIND] = [110, 45]
/** The ends of the bristles are this much faster than the tractor. */
const SWEEP = 5
/** Circles that the player can't enter: [ahead, left, radius]. */
const COLLIDERS = [[-0.85, 0, 0.62], [-0.1, 0, 0.62], [0.65, 0, 0.55], [1.7, -0.42, 0.36], [1.7, 0.42, 0.36]]

/** A small tractor with a brush and an orange lamp that clears Küüni. It makes a round, stays away for some minutes and comes back. */
export class Tractor {
  people = []
  bodies = []
  colliders = []
  heard = []
  state = createState()
  /** The place of the brush on the way, and the length of the wet strip behind it. */
  strip = { value: new THREE.Vector2(0, 1) }

  constructor({ renderer, scene, camera, field, city, random, people }) {
    Object.assign(this, { renderer, scene, camera, field, ground: city.terrain.ground, everybody: people, round: new Round(random) })
  }

  update(dt, player) {
    const { round } = this
    const people = this.everybody()
    const awayFrom = ({ x, z }) => Math.hypot(x - player.x, z - player.z)
    const isHidden = (place) => awayFrom(place) > UNSEEN || (awayFrom(place) > BEHIND && people?.drawing.sees(place.x, this.ground(place.x, place.z) + 1, place.z) === false)
    const isNear = () => !round.isAway && awayFrom(round.place) < FAR
    round.update(dt, isNear() ? this.#othersOf(people, player) : [], isHidden)
    this.#show(dt, isNear())
  }

  async prepare() {
    await (this.making ??= this.#build())
  }

  hide() {
    this.group.visible = false
  }

  /** Everybody whom the driver has to see. */
  #othersOf(people, player) {
    if (!people) return [player]
    const own = new Set(this.bodies)
    return [player, ...people.others, ...people.guests.bodies.filter((body) => !own.has(body))]
  }

  #show(dt, isShown) {
    if (isShown) {
      this.driver ??= this.#hire()
      this.making ??= this.#build()
    }
    if (!this.group) return
    this.group.visible = isShown
    if (!isShown) {
      Object.assign(this, { people: [], bodies: [], colliders: [], heard: [] })
      return
    }
    const { round, driver } = this
    const { x, z, heading } = round.place
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    const at = (ahead, left = 0) => ({ x: x + sin * ahead + cos * left, z: z + cos * ahead - sin * left })
    const y = this.ground(x, z)
    this.tractor.position.set(x, y, z)
    this.tractor.rotation.y = heading
    this.#turn(dt, heading)
    const brush = round.s + BRUSH.at[2]
    this.strip.value.set(brush, Math.max(1, Math.min(DRY, round.driven)))
    showTrail(this.trail.geometry, brush)
    if (driver) {
      Object.assign(driver, at(DRIVER.z), { y: y + DRIVER.floor, floor: y + DRIVER.floor, heading })
      advance(driver.motion, driver.character.clips, dt, 0)
    }
    this.people = driver ? [driver] : []
    this.bodies = bodiesOf(round.place)
    this.colliders = COLLIDERS.map(([ahead, left, r]) => ({ ...at(ahead, left), r }))
    this.heard = [{ key: 'tractor', kind: 'tractor', x, y: y + 0.9, z, speed: round.speed }]
  }

  #turn(dt, heading) {
    const { state: { spin, steer, beam }, round } = this
    const way = round.speed * dt
    const more = (value, by) => (value + by) % (Math.PI * 2)
    // The brush stands still while the tractor waits, so nobody gets snow on their shoes.
    spin.value.set(more(spin.value.x, way / RADIUS.rear), more(spin.value.y, way / RADIUS.front), more(spin.value.z, (way * SWEEP) / RADIUS.brush))
    beam.value = more(beam.value, (dt / TURNING) * Math.PI * 2)
    const turn = placeAt(round.s + TRACTOR.axle, 0.1).heading - heading
    steer.value = Math.atan2(Math.sin(turn), Math.cos(turn))
  }

  /** Works in small steps, because the whole tractor makes a frame late. */
  async #build() {
    const { field, state } = this
    const body = await bodyGeometry(pause)
    await pause()
    const { aside, behind, ahead } = SHEET
    const sheet = new THREE.PlaneGeometry(aside * 2, behind + ahead, 10, 14).rotateX(-Math.PI / 2).translate(0, 0, (ahead - behind) / 2)
    const tractor = new THREE.Group()
    tractor.add(new THREE.Mesh(body, bodyMaterial(field, state)), new THREE.Mesh(glassGeometry(), glassMaterial(field)), new THREE.Mesh(sheet, groundLight(field, state)))
    const trail = new THREE.Mesh(trailGeometry(), trailMaterial(field, this.strip))
    // The shader puts the strip on the ground, so its real bounds are not known here.
    trail.frustumCulled = false
    const group = new THREE.Group()
    group.add(tractor, trail)
    await pause()
    await compile(this.renderer, group, this.camera, this.scene)
    this.scene.add(group)
    Object.assign(this, { tractor, trail, group })
  }

  #hire() {
    const character = this.everybody()?.characters.find(({ id }) => id === WHO.id)
    if (!character?.levels) return undefined
    return { character, look: WHO.look, scale: WHO.scale, width: 1, speed: 0, isGuest: true, inside: true, acts: { walk: 'drive', idle: 'drive', talk: 'drive' }, motion: createMotion('drive') }
  }
}
