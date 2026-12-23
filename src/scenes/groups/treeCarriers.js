import { addTree } from '../wear/loads.js'

export const treeCarriers = {
  name: 'tree carriers',
  pace: 0.95,
  isTied: true,
  isStiff: true,
  members: [
    { id: 'm12', size: 0.98, back: 0, side: 0, hold: 'carry', look: { coat: '#6b3036', hat: '#3a3a3e', scarf: '#8a7a62', trousers: '#34425c', shoes: '#3d2819', hair: '#3d2a1c', bag: '#1f2126' } },
    { id: 'w3', size: 1, back: 2.05, side: 0, hold: 'carry', look: { coat: '#57636b', hat: '#d9d2c4', scarf: '#2f5a44', trousers: '#33363f', shoes: '#2c221c', hair: '#3d2a1c', bag: '#1f2126' } },
  ],
  dress(outfit) {
    addTree(outfit, outfit.wearers, 'R')
  },
}
