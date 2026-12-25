// node tools/shopWindows/shops.mjs <town.json>
// Writes src/data/shops.json: the place and the kind of the shops and cafés of Tartu in OpenStreetMap. The file has no names.
import { readFileSync, writeFileSync } from 'node:fs'

const KIND = {
  shop: {
    clothes: 'clothes', second_hand: 'clothes', boutique: 'clothes', baby_goods: 'clothes', fabric: 'clothes', tailor: 'clothes', curtain: 'clothes', sports: 'clothes',
    shoes: 'bags', bag: 'bags', leather: 'bags', books: 'books', stationery: 'books', bakery: 'bakery', pastry: 'bakery', confectionery: 'bakery', chocolate: 'bakery',
    florist: 'flowers', garden_centre: 'flowers', chemist: 'pharmacy', medical_supply: 'pharmacy', beauty: 'beauty', cosmetics: 'beauty', perfumery: 'beauty', massage: 'beauty',
    optician: 'optics', hairdresser: 'hair', alcohol: 'wine', wine: 'wine', beverages: 'wine',
    supermarket: 'grocery', convenience: 'grocery', deli: 'grocery', greengrocer: 'grocery', butcher: 'grocery', kiosk: 'grocery', health_food: 'grocery', tea: 'grocery', coffee: 'cafe', cheese: 'grocery', seafood: 'grocery', general: 'grocery',
    gift: 'gifts', craft: 'gifts', art: 'gifts', antiques: 'gifts', interior_decoration: 'gifts', houseware: 'gifts', toys: 'gifts', jewelry: 'gifts', watches: 'gifts', frame: 'gifts', music: 'gifts',
  },
  amenity: { cafe: 'cafe', ice_cream: 'cafe', restaurant: 'restaurant', fast_food: 'restaurant', pub: 'pub', bar: 'bar', biergarten: 'pub', nightclub: 'bar', pharmacy: 'pharmacy' },
}
// The local metres of the project.
const [LON, LAT] = [26.7225, 58.3801]
const local = ({ lat, lon }) => [(lon - LON) * 111320 * Math.cos((LAT * Math.PI) / 180), -(lat - LAT) * 111412]

const { elements } = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const nodes = new Map(elements.filter((e) => e.type === 'node').map((e) => [e.id, e]))
const middle = (e) => {
  if (e.lat !== undefined) return e
  if (e.center) return e.center
  const points = e.geometry ?? e.nodes?.map((id) => nodes.get(id)).filter(Boolean) ?? []
  if (!points.length) return null
  return { lat: points.reduce((sum, p) => sum + p.lat, 0) / points.length, lon: points.reduce((sum, p) => sum + p.lon, 0) / points.length }
}
const shops = elements.flatMap((e) => {
  const kind = KIND.shop[e.tags?.shop] ?? KIND.amenity[e.tags?.amenity]
  const place = kind && middle(e)
  if (!place) return []
  return [[...local(place).map((v) => Number(v.toFixed(1))), kind]]
})
writeFileSync(new URL('../../src/data/shops.json', import.meta.url), `[\n${shops.map((s) => JSON.stringify(s)).join(',\n')}\n]\n`)
console.log(`${shops.length} places`)
