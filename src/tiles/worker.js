import { City } from '../city/City.js'
import { wearMap } from '../city/wear.js'
import { buildTile } from './buildTile.js'

const WEAR_PX = { near: 768, far: 192 }
let city

self.onmessage = ({ data }) => {
  if (data.map) {
    city = new City(JSON.parse(data.map), data.heights)
    return
  }
  const { tx, tz, near, job } = data
  const tile = buildTile(tx, tz, near, city)
  const wear = wearMap(near ? WEAR_PX.near : WEAR_PX.far, city, tx, tz, near)
  const buffers = Object.values(tile.parts).flatMap(({ arrays }) => Object.values(arrays).map((a) => a.buffer))
  self.postMessage({ job, wear, ...tile }, [wear.buffer, ...buffers])
}
