// node tools/fronts/walls.mjs <id or address>...
// Prints the walls of a house with their numbers, lengths and heights, and the start of a file for data/fronts.
import { loadCity, measureHouse } from './houses.mjs'

const SIDES = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const facing = ([x, z]) => SIDES[Math.round(Math.atan2(x, -z) / (Math.PI / 4) + 8) % 8]
const m = (v) => v.toFixed(1)

const city = loadCity()
for (const wanted of process.argv.slice(2)) {
  const found = city.buildings.filter((b) => String(b.id) === wanted || `${b.street} ${b.number}` === wanted)
  // Outside the detailed centre the number of the house is the only way to find it.
  if (!found.length && measureHouse(city, Number(wanted))) found.push({ id: Number(wanted) })
  if (!found.length) console.log(`The map has no ordinary house ${wanted}. A well-known building has its own module in src/landmarks.`)
  for (const { id } of found) {
    const house = measureHouse(city, id)
    console.log(`\n${house.address}, id ${id}, base at ${house.base.toFixed(2)} m, ${house.measured ? 'measured roof' : 'no measured roof: give roof.eave'}`)
    house.walls.forEach((w) => {
      const place = [w.left, w.right].map((p) => p.map(m).join(', ')).join(' to ')
      const height = w.tops.length ? `top at ${w.tops.map((t) => `${m(t.y0)}-${m(t.y1)}`).join(' ')}` : 'height unknown'
      console.log(`  ringPoint ${w.ringPoint}: ${w.length.toFixed(2)} m, faces ${facing(w.normal)}, from left (${place}), ground ${m(w.soil)} to ${m(w.highest)}, ${height}${w.shared ? ', against another house' : ''}${w.street ? ', on a street' : ''}`)
    })
    const walls = house.walls.flatMap((w) => (w.street && !w.shared ? [{ ringPoint: w.ringPoint, length: Number(w.length.toFixed(1)), windows: [] }] : []))
    console.log(JSON.stringify({ id, address: house.address, sources: {}, walls }))
  }
}
