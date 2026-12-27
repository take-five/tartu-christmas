import { City } from '../city/City.js'
import { Markings } from '../city/markings/Markings.js'
import { pavingOf } from '../city/streets/paving.js'
import { wearMap } from '../city/wear.js'
import { addTestRoom } from '../rooms/list.js'
import { globeCity } from '../globe/city.js'
import { detailedModel } from '../statues/detailedModel.js'
import { joinTown } from '../town/wholeCity.js'
import { buildTile } from './buildTile.js'
import { packed } from './pack.js'

const FAR_WEAR = 192
let city
let plain
let nearWear

self.onmessage = ({ data }) => {
  if (data.map) {
    plain = data.plain
    nearWear = data.wear
    if (data.hasTestRoom) addTestRoom()
    const source = { ...JSON.parse(data.map), fronts: JSON.parse(data.fronts), streets: JSON.parse(data.streets) }
    city = data.isGlobe ? globeCity(source, data.heights) : new City(source, data.heights)
    if (data.town && !data.isGlobe) city = joinTown(city, data.town)
    city.markings = new Markings(JSON.parse(data.markings), pavingOf(city.streets))
    return
  }
  // StatueDetails.js runs this file a second time, because the models are in it already and tiles must not wait for them.
  if (data.sculpture) return void self.postMessage(...detailedModel(data.sculpture))
  if (data.chunk) return void city.town.add(...data.chunk, JSON.parse(data.text))
  if (data.drop) return city.town.drop(data.drop)
  const { tx, tz, near, job } = data
  const tile = buildTile(tx, tz, near, city, plain)
  for (const [name, part] of Object.entries(tile.parts)) part.arrays = packed(name, part.arrays)
  const wear = wearMap(near ? nearWear : FAR_WEAR, city, tx, tz, near)
  const marks = city.markings.map(tx, tz)
  const buffers = Object.values(tile.parts).flatMap(({ arrays }) => Object.values(arrays).map((a) => a.buffer))
  self.postMessage({ job, wear, marks, ...tile }, [wear.buffer, ...(marks ? [marks.buffer] : []), ...buffers])
}
