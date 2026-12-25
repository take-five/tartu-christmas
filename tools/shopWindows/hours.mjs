// node tools/shopWindows/hours.mjs <town.json> <name of a shop>
// Prints the opening hours of OpenStreetMap as the lines of a sheet at a door, for `hours` in data/fronts.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
/** The first letters of the days in Estonian. */
const LETTERS = ['E', 'T', 'K', 'N', 'R', 'L', 'P']
const RULE = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)[-,]?)+)? ?(\d\d:\d\d-\d\d:\d\d|off)$/

function daysOf(text) {
  if (!text) return [0, 1, 2, 3, 4, 5, 6]
  return text.split(',').flatMap((part) => {
    const [from, to = from] = part.split('-').map((day) => DAYS.indexOf(day))
    return Array.from({ length: ((to - from + 7) % 7) + 1 }, (_, k) => (from + k) % 7)
  })
}

/** 08:30 is 8:30 and 18:00 is 18, as on most doors. */
const short = (time) => time.replace(/^0/, '').replace(':00', '')

/** Lines such as "E–R 10–18" and "P suletud", or null for hours that a small sheet cannot say. Days without a word in the source have no line. */
export function hoursOf(text) {
  const week = Array(7).fill(null)
  // Some people write a comma between two rules, and then a space and a day follow it.
  for (const rule of text.split(/; ?|, (?=[A-Z])/)) {
    const found = rule.trim().match(RULE)
    if (!found) return null
    for (const day of daysOf(found[1])) week[day] = found[2] === 'off' ? 'suletud' : found[2].split('-').map(short).join('–')
  }
  const lines = []
  for (let from = 0; from < 7; ) {
    let to = from
    while (to < 6 && week[to + 1] === week[from]) to++
    if (week[from]) lines.push(`${LETTERS[from]}${to > from ? `–${LETTERS[to]}` : ''} ${week[from]}`)
    from = to + 1
  }
  return lines
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { elements } = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  for (const { tags } of elements) if (tags?.name === process.argv[3] && tags.opening_hours) console.log(JSON.stringify(hoursOf(tags.opening_hours)))
}
