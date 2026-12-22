import test from 'node:test'
import * as houseboat from '../src/landmarks/houseboat.js'
import { loadCity } from './centre.js'
import { checkLandmark } from './support/landmark.js'

test('the houseboat floats inside its mapped outline', () => {
  const { ring } = loadCity().landmarks.find((l) => l.id === houseboat.ids[0])
  checkLandmark(houseboat, { ring, water: -5 }, { top: 2.4, budget: 6000 })
})
