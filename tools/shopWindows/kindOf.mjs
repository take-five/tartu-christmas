const KIND = {
  shop: {
    clothes: 'clothes', second_hand: 'clothes', boutique: 'clothes', baby_goods: 'clothes', fabric: 'clothes', tailor: 'clothes', curtain: 'clothes', sports: 'clothes',
    shoes: 'bags', bag: 'bags', leather: 'bags', books: 'books', stationery: 'books', bakery: 'bakery', pastry: 'bakery', confectionery: 'bakery', chocolate: 'bakery',
    florist: 'flowers', garden_centre: 'flowers', medical_supply: 'pharmacy', beauty: 'beauty', cosmetics: 'beauty', chemist: 'beauty', perfumery: 'beauty', massage: 'beauty',
    optician: 'optics', hairdresser: 'hair', alcohol: 'wine', wine: 'wine', beverages: 'wine',
    supermarket: 'grocery', convenience: 'grocery', deli: 'grocery', greengrocer: 'grocery', butcher: 'grocery', kiosk: 'grocery', health_food: 'grocery', tea: 'grocery', coffee: 'cafe', cheese: 'grocery', seafood: 'grocery', general: 'grocery',
    gift: 'gifts', craft: 'gifts', art: 'gifts', antiques: 'gifts', interior_decoration: 'gifts', houseware: 'gifts', toys: 'gifts', jewelry: 'gifts', watches: 'gifts', frame: 'gifts', music: 'gifts',
  },
  amenity: { cafe: 'cafe', ice_cream: 'cafe', restaurant: 'restaurant', fast_food: 'fast', pub: 'pub', bar: 'bar', biergarten: 'pub', nightclub: 'bar', pharmacy: 'pharmacy' },
}

/** The kind of a shop or a café from its tags in OpenStreetMap, or undefined for other things. A chemist in Estonia sells cosmetics and no medicine. */
export function kindOf({ shop, amenity, name = '', cuisine = '' }) {
  const kind = KIND.shop[shop] ?? KIND.amenity[amenity]
  if (!['fast', 'restaurant', 'bar', 'cafe'].includes(kind)) return kind
  const [first] = cuisine.split(';')
  if (/pizza|pitsa/i.test(name) || (kind === 'fast' && first === 'pizza')) return 'pizza'
  if (/sushi/i.test(name)) return 'sushi'
  if (kind === 'fast' && (/kebab/i.test(name) || first === 'kebab')) return 'kebab'
  if (kind === 'fast' ? /wok/i.test(name) || ['asian', 'chinese'].includes(first) : kind === 'cafe' && first === 'chinese') return 'wok'
  // Some cafés and juice bars have the tag of fast food, and no burgers.
  if (kind === 'fast' && (/kohvik/i.test(name) || first === 'smoothie')) return 'cafe'
  return kind
}
