// node tools/flicker/scan.mjs [far] [gap=0.0025] [tiles=x0,z0,x1,z1] [town] [json=file]
// Lists the lines of the source that make visible surfaces of different looks in one plane.
import { fork } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { TILE } from '../../src/tiles/grid.js'
import { samePlane } from '../../test/support/samePlane.js'
import { rememberSources } from './sources.mjs'

const PROCESSES = 3
/** Surfaces of a neighbour tile count up to this distance from the border. */
const REACH = 15
const words = process.argv.slice(2)
const option = (name, value) => words.find((w) => w.startsWith(`${name}=`))?.slice(name.length + 1) ?? value
const near = !words.includes('far')
const gap = Number(option('gap', 0.0025))
const least = Number(option('least', near ? 0.004 : 0.05))
const [x0, z0, x1, z1] = option('tiles', '-7,-7,6,6').split(',').map(Number)

async function cityOf() {
  if (!words.includes('town')) return (await import('../../test/centre.js')).loadCity()
  const { index, loadTown } = await import('../../test/town/town.js')
  return loadTown(...index.chunks)
}

/** The triangles of a tile that touch a box, as the same arrays with a shorter index. */
function within(part, [a, b, c, d]) {
  const { position, index } = part
  const kept = []
  for (let i = 0; i < index.length; i += 3) {
    const [x, z] = [0, 2].map((k) => [0, 1, 2].map((j) => position[index[i + j] * 3 + k]))
    if (Math.max(...x) >= a && Math.min(...x) <= c && Math.max(...z) >= b && Math.min(...z) <= d) kept.push(i)
  }
  return { ...part, index: Uint32Array.from(kept.flatMap((i) => [index[i], index[i + 1], index[i + 2]])), source: kept.map((i) => part.source?.[i / 3] ?? part.name) }
}

async function scan(part) {
  rememberSources()
  const { buildTile } = await import('../../src/tiles/buildTile.js')
  const city = await cityOf()
  const built = new Map()
  const tile = (tx, tz) => {
    const key = `${tx},${tz}`
    if (!built.has(key)) {
      built.set(key, Object.entries(buildTile(tx, tz, near, city).parts).filter(([n]) => n !== 'bulbs').map(([n, { arrays }]) => [n, { ...arrays, name: n }]))
      if (built.size > 3 * 20) built.delete(built.keys().next().value)
    }
    return built.get(key)
  }
  const found = []
  const share = (x1 - x0 + 1) / PROCESSES
  for (let tx = x0 + Math.round(part * share); tx < x0 + Math.round((part + 1) * share); tx++) for (let tz = z0; tz <= z1; tz++) {
    const box = [tx * TILE - REACH, tz * TILE - REACH, (tx + 1) * TILE + REACH, (tz + 1) * TILE + REACH]
    const parts = []
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const [name, arrays] of tile(tx + i, tz + k)) parts.push([name, within(arrays, box)])
    for (const pair of samePlane(parts, { gap, least })) {
      const [x, , z] = pair.at
      if (Math.floor(x / TILE) !== tx || Math.floor(z / TILE) !== tz) continue
      const who = [pair.a, pair.b].map(({ name, part, i }) => `${name} ${part.source[i / 3]}`).sort().join('  &  ')
      found.push({ who, area: pair.area, gap: pair.gap, at: pair.at.map((v) => Math.round(v * 10) / 10) })
    }
  }
  process.send(found, () => process.exit())
}

function report(found) {
  const sum = new Map()
  for (const { who, area, gap: distance, at } of found) {
    const e = sum.get(who) ?? sum.set(who, { who, area: 0, pairs: 0, largest: 0, gap: 0 }).get(who)
    e.area += area
    e.pairs++
    e.gap = Math.max(e.gap, distance)
    if (area > e.largest) Object.assign(e, { largest: area, at })
  }
  const list = [...sum.values()].sort((a, b) => b.area - a.area)
  console.log(`${found.length} pairs, ${found.reduce((s, { area }) => s + area, 0).toFixed(1)} m², ${list.length} causes`)
  for (const { who, area, pairs, largest, at, gap: distance } of list.slice(0, Number(option('top', 60)))) {
    console.log(`${area.toFixed(2)} m² ${pairs}x largest ${largest.toFixed(2)} gap ${(distance * 1000).toFixed(1)} mm at ${at}\n    ${who.replace('  &  ', '\n    ')}`)
  }
  if (option('json')) writeFileSync(option('json'), JSON.stringify(list))
}

if (process.send) await scan(Number(process.env.PART))
else {
  const parts = Array.from({ length: PROCESSES }, (_, part) => new Promise((done, fail) => {
    const child = fork(fileURLToPath(import.meta.url), words, { env: { ...process.env, PART: String(part) }, serialization: 'advanced' })
    let found = null
    child.on('message', (m) => { found = m })
    child.on('exit', () => (found ? done(found) : fail(new Error(`Part ${part} stopped`))))
  }))
  report((await Promise.all(parts)).flat())
}
