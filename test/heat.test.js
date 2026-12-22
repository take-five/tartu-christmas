import test from 'node:test'
import assert from 'node:assert/strict'
import { heatViolations } from '../src/budget.js'
import { use } from '../tools/heat/use.mjs'

const reading = (seconds, gpu, cpu, memory, gpuSeconds, processes) => ({ seconds, 'GPU Energy': gpu, 'CPU Energy': cpu, DRAM: memory, DCS: memory, AMCC: memory, gpuSeconds, processes })

test('use per second and per frame between two readings', () => {
  const before = reading(100, 50, 70, 10, 3, { 7: { cpuSeconds: 1, cpuJoules: 2 }, 8: { cpuSeconds: 5, cpuJoules: 5 } })
  const after = reading(110, 150, 270, 20, 8, { 7: { cpuSeconds: 3, cpuJoules: 6 }, 8: { cpuSeconds: 6, cpuJoules: 11 } })
  assert.deepEqual(use(before, after, 500), { fps: 50, gpuMs: 10, cpuMs: 6, gpuWatts: 10, cpuWatts: 1, memoryWatts: 3, computerCpuWatts: 20 })
})

test('a process that started or stopped between the readings is not counted', () => {
  const before = reading(0, 0, 0, 0, 0, { 7: { cpuSeconds: 0, cpuJoules: 0 }, 8: { cpuSeconds: 9, cpuJoules: 9 } })
  const after = reading(1, 0, 0, 0, 0, { 7: { cpuSeconds: 1, cpuJoules: 1 }, 9: { cpuSeconds: 4, cpuJoules: 4 } })
  const { cpuMs, cpuWatts } = use(before, after, 10)
  assert.deepEqual({ cpuMs, cpuWatts }, { cpuMs: 100, cpuWatts: 1 })
})

test('a page that needs too much power or CPU time or draws too often is over the limit', () => {
  const place = 'Market'
  const good = [{ place, state: 'in use', fps: 60, gpuMs: 99, cpuMs: 1, gpuWatts: 1 }, { place, state: 'quiet', fps: 30, gpuMs: 99, cpuMs: 99, gpuWatts: 1 }]
  assert.deepEqual(heatViolations(good), [])
  const bad = [{ ...good[0], cpuMs: 99, gpuWatts: 99 }, { ...good[1], fps: 60 }, { place, state: 'no focus', fps: 10 }]
  assert.deepEqual(heatViolations(bad).map((text) => text.split(' is ')[0]), ['Market, in use: cpuMs', 'Market, in use: gpuWatts', 'Market, quiet: fps', 'Market, no focus: gpuWatts'])
})
