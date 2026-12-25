import test from 'node:test'
import assert from 'node:assert/strict'
import { HalfFloatType, RGBAFormat, RGBFormat, UnsignedInt101111Type } from 'three'
import { gainAt, lightMap } from '../src/light/Ambient.js'
import { LightField } from '../src/light/LightField.js'
import { LightWindow } from '../src/light/LightWindow.js'
import { packColour, unpackColour } from '../src/light/packLight.js'
import { regionsOf } from '../src/light/regions.js'
import { rng } from '../src/random.js'

const FINE = { cell: [1, 1, 1], height: 32 }
const COARSE = { cell: [4, 2, 4], height: 16 }

test('a picture for reflections has the levels that the filter of three.js writes, in the format of the device', () => {
  const small = { type: UnsignedInt101111Type, format: RGBFormat }
  const { texture, depthBuffer } = lightMap(512, small)
  assert.deepEqual(texture.mipmaps.map(({ width }) => width), [512, 256, 128, 64, 32, 16, 8])
  assert.deepEqual([texture.type, texture.format, texture.isPMREMTexture, depthBuffer], [small.type, small.format, true, false])
  assert.equal(lightMap(256, { type: HalfFloatType, format: RGBAFormat }).texture.type, HalfFloatType)
})

const random = rng(7)
const street = (count, x0 = -200, x1 = 260) => Array.from({ length: count }, () => ({
  x: x0 + random() * (x1 - x0), y: 0.5 + Math.floor(random() * 9), z: -160 + random() * 320, c: [5 + random() * 30, 8, 3], radius: 6 + random() * 14,
}))

function windowAt(options, x, z, lights, groundAt) {
  const w = new LightWindow(options, groundAt)
  w.add(lights)
  w.moveTo(x, z)
  w.fill()
  return w
}
/** deepEqual would print millions of numbers. */
const assertSame = (a, b) => assert.ok(Buffer.from(a.buffer).equals(Buffer.from(b.buffer)))
const value = (w, x, y, z) => unpackColour(w.colour[w.offsetAt(x, y, z)])

for (const [name, options] of Object.entries({ fine: FINE, coarse: COARSE })) {
  test(`${name} window moved in steps equals a window computed at the end position`, () => {
    const lights = street(120)
    const moved = windowAt(options, -90, 40, lights)
    for (let i = 0; i <= 60; i++) {
      moved.moveTo(-90 + i * 3, 40 - i * 2)
      moved.fill()
    }
    const direct = windowAt(options, 90, -80, lights)
    assert.ok(direct.colour.some((v) => v > 0))
    assert.deepEqual(moved.colour, direct.colour)
    assert.deepEqual(moved.direction, direct.direction)
  })

  test(`${name} window has its earlier values after lights are added and removed`, () => {
    const w = windowAt(options, 0, 0, street(60))
    const [colour, direction] = [w.colour.slice(), w.direction.slice()]
    const extra = street(40)
    w.add(extra)
    w.fill()
    assert.notDeepEqual(w.colour, colour)
    w.remove(extra)
    w.fill()
    // Each block is summed again from its lights, so the tolerance is zero.
    assert.deepEqual(w.colour, colour)
    assert.deepEqual(w.direction, direction)
  })
}

test('a light at negative coordinates is brightest in its own cell', () => {
  const at = [-300.5, 4.5, -513.5]
  const w = windowAt(FINE, -310, -500, [{ x: at[0], y: at[1], z: at[2], c: [1.6, 0.8, 0.4], radius: 10 }])
  assert.deepEqual(value(w, ...at).map((v) => +v.toFixed(3)), [2, 1, 0.5])
  // Cell -301 is in slot 211, and cell -514 is in slot 254.
  assert.equal(w.offsetAt(...at), 211 + 256 * (4 + 32 * 254))
  assert.deepEqual(value(w, at[0] + 2, at[1], at[2]), value(w, at[0] - 2, at[1], at[2]))
  assert.deepEqual(value(w, at[0] + 11, at[1], at[2]), [0, 0, 0])
})

test('light close to a lamp is limited and keeps its colour, and light at a normal distance does not change', () => {
  const lamp = { x: 0.5, y: 3.5, z: 0.5, c: [44, 17, 3.3], radius: 20 }
  const w = windowAt(FINE, 0, 0, [lamp])
  const light = [0, 1, 2, 3, 4, 6].map((d) => value(w, 0.5 + d, 3.5, 0.5))
  const brightness = light.map(([r, g, b]) => r * 0.3 + g * 0.6 + b * 0.1)
  for (const [r, g, b] of light) assert.ok(Math.abs(g / r - 17 / 44) < 0.004 && Math.abs(b / r - 3.3 / 44) < 0.004)
  assert.ok(brightness.every((v, i) => i === 0 || v < brightness[i - 1]), `${brightness}`)
  assert.ok(brightness[0] < 3.6 && brightness[1] > 3, `${brightness}`)
  const plain = (d) => (44 * (1 - d ** 2 / 400) ** 2) / (d ** 2 + 0.8)
  for (const [i, d] of [[4, 4], [5, 6]]) assert.ok(Math.abs(light[i][0] / plain(d) - 1) < 0.002)
})

test('a packed colour is almost the same, from the weakest light to the strongest', () => {
  assert.deepEqual(unpackColour(packColour(0, 0, 0)), [0, 0, 0])
  for (const colour of [[2, 1, 0.5], [3.6, 1.4, 0.27], [0.001, 0.0007, 0.0001], [0.9999, 0.9999, 0.9999], [511.9, 3, 1]]) {
    unpackColour(packColour(...colour)).forEach((v, i) => assert.ok(Math.abs(v - colour[i]) <= Math.max(...colour) / 511, `${v} ${colour[i]}`))
  }
})

test('neighbour cells on both sides of the wrap border are neighbours in the world', () => {
  const w = windowAt(FINE, 0, 0, [{ x: 0, y: 4.5, z: 0.5, c: [8, 4, 2], radius: 10 }])
  assert.equal(w.offsetAt(-0.5, 0, 0) - w.offsetAt(0.5, 0, 0), 255)
  assert.deepEqual(value(w, -0.5, 4.5, 0.5), value(w, 0.5, 4.5, 0.5))
})

test('a step of 8 m makes one strip dirty, and a budget fills it in parts', () => {
  const w = windowAt(FINE, 0, 0, street(60))
  w.moveTo(8, 0)
  assert.equal(w.dirty.size, 32)
  const filled = []
  w.fill(0, (block) => filled.push(block))
  assert.equal(filled.length, 1)
  assert.equal(w.dirty.size, 31)
})

test('height is measured from the local ground', () => {
  const lights = street(60)
  const flat = windowAt(FINE, 0, 0, lights)
  const raised = windowAt(FINE, 0, 0, lights.map((l) => ({ ...l, y: l.y + 32 })), () => 32)
  assert.deepEqual(raised.colour, flat.colour)
})

test('the light of another place is made in small steps, and is sent only when the player is there', () => {
  const lights = [...street(60), ...street(40, 900, 1300)]
  const sent = []
  const [field, direct] = [new LightField({ initTexture: (texture) => sent.push(texture) }), new LightField()]
  for (const f of [field, direct]) f.addLights('a', lights)
  field.follow(0, 0)
  const drawn = () => field.levels.flatMap(({ volumes }) => volumes.map((v) => v.drawn.value))
  const before = drawn()
  let gone = 0
  for (const texture of before) texture.addEventListener('dispose', () => gone++)
  let steps = 0
  for (const _ of field.prepare(1100, 0)) {
    steps++
    field.follow(1, 0)
  }
  assert.ok(steps > 1000, `${steps}`)
  const isSame = (a, b) => a.length === b.length && a.every((texture, i) => texture === b[i])
  assert.ok(isSame(drawn(), before) && gone === 0)
  field.follow(1100, 0)
  field.follow(1100, 0)
  assert.ok(sent.length === 4 && isSame(drawn(), sent) && gone === 4)
  direct.follow(1100, 0)
  field.levels.forEach(({ window }, i) => {
    assert.ok(window.colour.some((v) => v > 0))
    assertSame(window.colour, direct.levels[i].window.colour)
    assertSame(window.direction, direct.levels[i].window.direction)
  })
})

test('a second preparation ends the first one', () => {
  const [field, direct] = [new LightField({ initTexture() {} }), new LightField()]
  const lights = street(80, -200, 1300)
  for (const f of [field, direct]) f.addLights('a', lights)
  const [first, second] = [field.prepare(1100, 0), field.prepare(300, 0)]
  for (let i = 0; i < 5; i++) first.next()
  second.next()
  assert.equal(first.next().done, true)
  assert.ok(field.preparing)
  for (const _ of second);
  assert.equal(field.preparing, null)
  field.follow(300, 0)
  direct.follow(300, 0)
  field.levels.forEach(({ window }, i) => assertSame(window.colour, direct.levels[i].window.colour))
})

test('a tile replaces its own lights, and other tiles keep theirs', () => {
  const field = new LightField()
  const snapshot = () => {
    field.follow(1000, 1000)
    field.follow(0, 0)
    return field.levels.map(({ window }) => window.colour.slice())
  }
  const [a, b] = [street(30), street(30)]
  field.addLights('a', a)
  const onlyA = snapshot()
  field.addLights('b', b)
  field.addLights('b', b)
  const both = snapshot()
  assert.notDeepEqual(both, onlyA)
  field.removeLights('unknown')
  assert.deepEqual(snapshot(), both)
  field.removeLights('b')
  assert.deepEqual(snapshot(), onlyA)
})

/** The memory of a graphics card for the textures of the light. A texture arrives whole at its first use, and later in regions. */
function createCard() {
  const held = new Map()
  const card = {
    held,
    writes: [],
    draw(field) {
      for (const { volumes } of field.levels) for (const { drawn: { value } } of volumes) {
        if (held.get(value)?.version === value.version) continue
        held.set(value, { version: value.version, data: value.image.data.slice() })
      }
    },
    copyTextureToTexture(source, target, { min, max }) {
      card.writes.push(target)
      if (!held.has(target)) return
      const { data, width, height } = source.image
      for (let z = min.z; z < max.z; z++) for (let y = min.y; y < max.y; y++) {
        const size = data.length / (width * height * source.image.depth)
        const from = size * (min.x + width * (y + height * z))
        held.get(target).data.set(data.subarray(from, from + size * (max.x - min.x)), from)
      }
    },
  }
  return card
}

test('a walk changes one texture of the light in a frame, in few pieces, and the card has all light at the end', () => {
  const card = createCard()
  const field = new LightField(card)
  field.addLights('a', street(150))
  field.follow(0, 0)
  card.draw(field)
  let [frames, most] = [0, 0]
  const step = (x, z) => {
    card.writes = []
    field.follow(x, z)
    card.draw(field)
    assert.ok(new Set(card.writes).size <= 1)
    most = Math.max(most, card.writes.length)
    if (card.writes.length) frames++
  }
  for (let i = 0; i < 300; i++) {
    if (i === 100) field.addLights('b', street(60))
    step(i * 0.17, i * 0.05)
  }
  for (let i = 0; i < 60; i++) step(51, 15)
  assert.ok(most <= 48, `${most} pieces`)
  assert.ok(frames < 120, `${frames} frames`)
  for (const { window, volumes } of field.levels) for (const [i, name] of ['colour', 'direction'].entries()) {
    assert.ok(window[name].some((v) => v > 0))
    assertSame(card.held.get(volumes[i].drawn.value).data, window[name])
  }
})

test('squares join to rectangles that cover each one once', () => {
  assert.deepEqual(regionsOf([0, 32, 64, 1, 33, 65], 32), [[0, 0, 2, 3]])
  assert.deepEqual(regionsOf([5, 5, 69], 32), [[5, 0, 6, 1], [5, 2, 6, 3]])
  const slots = Array.from({ length: 300 }, () => Math.floor(random() * 1024))
  const covered = regionsOf(slots, 32).flatMap(([i0, k0, i1, k1]) => {
    const inside = []
    for (let i = i0; i < i1; i++) for (let k = k0; k < k1; k++) inside.push(i + 32 * k)
    return inside
  })
  assert.deepEqual(covered.sort((a, b) => a - b), [...new Set(slots)].sort((a, b) => a - b))
})

test('the nearest lamp is found across blocks, and weak lights do not count', () => {
  const field = new LightField()
  field.addLights('a', [{ x: -40, y: 5, z: 3, c: [44, 20, 5], radius: 20 }, { x: 5, y: 2, z: 3, c: [5, 4, 3], radius: 9 }])
  assert.equal(field.nearestLamp(0, 3, 70), 40)
  assert.equal(field.nearestLamp(200, 3, 70), 70)
  field.removeLights('a')
  assert.equal(field.nearestLamp(0, 3, 70), 70)
})

test('the ambient light grows only far from lamps', () => {
  assert.deepEqual([0, 15].map(gainAt), [1, 1])
  assert.ok(gainAt(30) > 1 && gainAt(30) < gainAt(45))
  assert.equal(gainAt(300), gainAt(45))
})
