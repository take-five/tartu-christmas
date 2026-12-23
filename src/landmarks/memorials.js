import { axes } from './gothic.js'
import { place } from './figures.js'
import * as centre from './memorials/centre.js'
import * as hill from './memorials/hill.js'
import { DARK, GREY, PATINA, RED, groundLamp } from './memorials/parts.js'

/**
 * `turn` is the direction the monument looks: 0 is south, 90 is east. The base lies on the highest ground within `r`,
 * `lamp` is the distance of a small lamp on the ground that shines on the front, or [distance, height of its light],
 * and `block` is the radius that people cannot enter. A monument without it adds its own obstacles.
 */
const MEMORIALS = {
  // Karl Ernst von Baer
  333238657: { turn: 35, r: 2.1, lamp: [4.6, 3], block: 2.1, build: hill.baer },
  // Kristjan Jaak Peterson
  429770735: { turn: 82, r: 2.6, lamp: [4, 2.2], block: 2.6, build: hill.peterson },
  // Willem Reiman
  448306423: { turn: 90, r: 1.2, lamp: [3.4, 2], block: 1.3, build: hill.reiman },
  // Johann Carl Simon Morgenstern
  429770737: { turn: 0, r: 1.2, lamp: [3, 1.6], block: 1.2, build: hill.morgenstern },
  // Johan Skytte
  429770738: { turn: 45, r: 1.2, lamp: [4.6, 0.9], block: 1.1, build: hill.skytte },
  // Friedrich Robert Faehlmann
  429784160: { turn: 192, r: 1.1, lamp: [3, 1.6], block: 1.1, build: hill.pillarBust('faehlmann', { stone: GREY, bronze: DARK, steps: 2, half: 0.42, high: 2.3, scale: 1.55, text: [['FAEHLMANN', 0.4, 0.11, 0.6]] }) },
  // Alexander Schmidt
  444250213: { turn: 90, r: 0.7, lamp: 2.6, block: 0.7, build: hill.pillarBust('schmidt', { stone: RED, bronze: PATINA, steps: 1, half: 0.45, high: 1.9, scale: 1.7, text: [['ALEXANDER', 0.35, 0.09, 0.56], ['SCHMIDT', 0.5, 0.09, 0.45]], plain: true }) },
  // Friedrich Georg Wilhelm von Struve
  429770740: { turn: 180, r: 1.7, lamp: [4, 2], build: hill.struve },
  // Nikolay Pirogov
  429770741: { turn: 162, r: 1, lamp: [3.4, 2.4], block: 1, build: hill.pirogov },
  // Ernst von Bergmann
  9143057565: { turn: 90, r: 2, lamp: [3.4, 1.8], block: 2, build: hill.bergmann },
  // Monument of the Nations
  448306425: { turn: 0, r: 1.7, block: 1.7, build: hill.nations },
  // Michael Andreas Barclay de Tolly
  388188288: { turn: 117, r: 3.4, lamp: [4.4, 3.4], block: 3.7, build: centre.barclay },
  // Gustav II Adolf
  333238656: { turn: 98, r: 1.5, lamp: [3.6, 2.4], block: 1.5, build: centre.gustav },
  // Father and Son
  912036237: { turn: 90, r: 0.9, lamp: 2.8, block: 0.85, build: centre.fatherAndSon },
  // Oscar Wilde and Eduard Vilde
  2418291465: { turn: 146, r: 1.9, build: centre.writers },
  // Kalevipoeg, the monument of the War of Independence
  6043758455: { turn: 10, r: 2.2, lamp: [4.4, 3.2], block: 2.3, build: centre.kalevipoeg },
  // Friedrich Reinhold Kreutzwald
  2408603285: { turn: -79, r: 0.7, lamp: [3, 1.6], block: 0.75, build: centre.kreutzwald },
  // Oskar Luts
  2408603286: { turn: -60, r: 1.5, lamp: 3.4, build: centre.luts },
  // Lydia Koidula and Johann Voldemar Jannsen
  7148720636: { turn: 55, r: 1.5, build: centre.koidulaAndJannsen },
  // Jaan Tõnisson
  2408125973: { turn: -30, r: 0.8, lamp: 3, block: 0.9, build: centre.tonisson },
  // Hugo Treffner
  1184743469: { turn: -71, r: 2, lamp: 3.4, block: 0.8, build: centre.treffner },
  // The 100,000th citizen of Tartu
  2338597398: { turn: -65, r: 0.5, lamp: 3.6, build: centre.citizen },
  // Peeter Põld
  2408550509: { turn: 15, r: 1.8, lamp: 2.8, block: 0.5, build: centre.pold },
  // Eduard Tubin
  1632507024: { turn: 0, r: 1.5, lamp: 2.6, block: 0.6, build: centre.tubin },
}

export const ids = Object.keys(MEMORIALS).map(Number)

export function build(ctx, site) {
  const [x, z] = site.ring[0]
  const { turn, r, block, lamp, build: make } = MEMORIALS[site.id]
  const angle = (turn * Math.PI) / 180
  const around = Array.from({ length: 8 }, (_, k) => site.ground(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r))
  const base = Math.max(...around, site.ground(x, z))
  const f = axes([x, z], -angle, base)
  const near = !site.far
  const low = Math.min(...around) - base - 0.3
  // Matrix for a part at `y`, `out` metres to the front.
  const at = (y, scale = 1, out = 0) => place(...f.at(0, -out, y), angle, scale)
  const m = { ctx, site, x, z, turn, angle, base, f, near, low, at }
  make(m)
  if (lamp) groundLamp(m, ...[lamp].flat())
  if (block) ctx.colliders.push({ x, z, r: block })
}
