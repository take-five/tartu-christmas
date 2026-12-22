// The checks for descriptions in data/, where a person writes each fact with its source.
export const number = (low, high) => ({ test: (v) => Number.isFinite(v) && v >= low && v <= high, say: `a number from ${low} to ${high}` })
export const oneOf = (names) => ({ test: (v) => names.includes(v), say: `one of ${names.join(', ')}` })
export const listOf = (type) => ({ list: type })
/** A list, or something else that is not a list. */
export const listOr = (type, other) => ({ list: type, other })
export const text = { test: (v) => typeof v === 'string' && v.length > 0, say: 'a text' }
export const yes = { test: (v) => v === true, say: 'true, or the field is left out' }
export const colour = { test: (v) => /^#[0-9a-f]{6}$/.test(v), say: 'a colour such as #c26a55' }
export const place = { test: (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite), say: 'a place [x, z] on the map' }

/** Fields that only people read. The page does not load them. */
const NOTES = new Set(['source', 'sources', 'address', 'length'])

/** Lists where a value differs from its type. A field of a type with `!` is required. */
export function shape(value, type, path, problems) {
  if (type.test) return void (type.test(value) || problems.push(`${path} is ${JSON.stringify(value)}, and it must be ${type.say}`))
  if (type.other && !Array.isArray(value)) return shape(value, type.other, path, problems)
  if (type.list) {
    if (!Array.isArray(value)) return void problems.push(`${path} must be a list`)
    return value.forEach((item, i) => shape(item, type.list, `${path}[${i}]`, problems))
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return void problems.push(`${path} must have fields`)
  if (type.any) return Object.entries(value).forEach(([key, item]) => shape(item, type.any, `${path}.${key}`, problems))
  const at = (key) => (path ? `${path}.${key}` : key)
  for (const [key, item] of Object.entries(value)) {
    if (key === 'source') shape(item, text, at(key), problems)
    else if (key.endsWith('!') || !type[key]) problems.push(`${at(key)} is an unknown field`)
    else shape(item, type[key], at(key), problems)
  }
  for (const key of Object.keys(type)) if (key.endsWith('!') && !(key.slice(0, -1) in value)) problems.push(`${at(key.slice(0, -1))} is missing`)
}

/** Lists each source that has no entry in `sources`. `whole` is the name of the described thing in a message. */
export function sources(value, known, whole, problems, path = '') {
  if (!value || typeof value !== 'object') return
  if (typeof value.source === 'string' && value.source !== 'guess' && !known.has(value.source)) problems.push(`${path || whole} has the source "${value.source}", which is not in sources`)
  for (const [key, item] of Object.entries(value)) if (key !== 'sources') sources(item, known, whole, problems, Array.isArray(value) ? `${path}[${key}]` : path ? `${path}.${key}` : key)
}

/** The description without the fields that only people read. */
export function packed(value) {
  if (Array.isArray(value)) return value.map(packed)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).filter(([key]) => !NOTES.has(key)).map(([key, item]) => [key, packed(item)]))
}
