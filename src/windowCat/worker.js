import { buildCat } from './buildCat.js'

const arrays = buildCat()
self.postMessage(arrays, Object.values(arrays).map(({ buffer }) => buffer))
