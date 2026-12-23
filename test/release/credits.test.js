import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const page = read('index.html')
const between = (start, end) => page.slice(page.indexOf(start), page.indexOf(end, page.indexOf(start)))
const panel = between('<dialog id="credits"', '</dialog>')
const footer = between('<footer>', '</footer>')
const thirdParty = read('THIRD_PARTY.md')

test('the map credits are visible without a click', () => {
  assert.match(footer, /<a href="https:\/\/www\.openstreetmap\.org\/copyright"[^>]*>OpenStreetMap contributors<\/a>/)
  assert.match(footer, /Maa- ja Ruumiamet/)
})

test('the credits panel and THIRD_PARTY.md name each source with its licence', () => {
  const sources = {
    OpenStreetMap: /opendatacommons\.org\/licenses\/odbl/,
    'Republic of Estonia Land and Spatial Development Board': /geoportaal\.maaruum\.ee\/opendata-licence/,
    'Building Registry': /we found no licence for it[\s\S]*remove it on request[\s\S]*github\.com\/take-five\/tartu-christmas\/issues/i,
    'public transport register': /agri\.ee/,
    'Poly Haven': /polyhaven\.com\/license/,
    Rocketbox: /MIT/,
    FLEURS: /creativecommons\.org\/licenses\/by\/4\.0/,
    BigSoundBank: /CC0/,
    Corsica_S: /CC0/,
    'three.js': /MIT/,
    Alegreya: /SIL Open Font License/,
  }
  for (const [name, licence] of Object.entries(sources)) {
    for (const text of [panel, thirdParty]) {
      assert.ok(text.includes(name), name)
      assert.match(text, licence, name)
    }
  }
})

test('both name every author of the clothes', () => {
  const clothes = [...read('public/people/CREDITS.md').matchAll(/^- "(.+?)" by (.+?)\. (https:\S+)\. /gm)]
  assert.equal(clothes.length, 11)
  for (const [, title, author, link] of clothes) {
    for (const text of [panel, thirdParty]) for (const part of [title, author, link]) assert.ok(text.includes(part), part)
  }
})

test('the panel separates the project from the places, and the MIT licence from other material', () => {
  assert.match(panel, /private hobby project/)
  assert.match(panel, /not connected with/)
  for (const text of [panel, thirdParty, read('README.md')]) assert.match(text, /MIT licence covers only our own code/)
})

test('the page loads nothing from other hosts', () => {
  const loaded = [...page.matchAll(/<(?:link|script|img)[^>]*(?:href|src)="(https?:[^"]+)"|url\((https?:[^)]+)\)/g)]
  assert.deepEqual(loaded.map((m) => m[1] ?? m[2]), [])
  const fonts = [...page.matchAll(/url\(\.\/(fonts\/[^)]+)\)/g)].map((m) => m[1])
  assert.deepEqual(fonts.map((f) => f.slice(6)).sort(), readdirSync(new URL('../../public/fonts', import.meta.url)).sort())
})

test('the full licence texts and the notices beside the data are there', () => {
  const texts = ['Copyright © 2010-2026 three.js authors', 'Arseny Kapoulkine', 'Copyright (c) 2020 Microsoft', 'The Alegreya Project Authors', 'The Alegreya Sans Project Authors', 'SIL OPEN FONT LICENSE Version 1.1']
  for (const text of texts) assert.ok(thirdParty.includes(text), text)
  assert.equal(read('public/THIRD_PARTY.txt'), thirdParty)
  for (const path of ['public/DATA_LICENCE.txt', 'data/LICENCE.txt', 'src/data/LICENCE.txt']) assert.match(read(path), /ODbL/, path)
  assert.match(read('src/data/LICENCE.txt'), /remove it on request/)
  assert.ok(existsSync(new URL('../../LICENSE', import.meta.url)))
  assert.equal(JSON.parse(read('package.json')).license, 'MIT')
})
