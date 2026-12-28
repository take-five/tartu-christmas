import * as THREE from 'three'

/** The places of the kinds in the model of tools/globe/figures/fish.py. Each one is a bone there, so one file and one picture have all of them. */
export const FISH_REST = { Pike: new THREE.Vector3(0, 1.72, 0), Perch: new THREE.Vector3(0, 1.17, -0.56), Bream: new THREE.Vector3(0, 1.17, 0.56), Catfish: new THREE.Vector3(0, 0.55, 0) }

/** For each kind: how many there are, the length in metres, the half axes of the ways they swim, the metres in a second, the depth below the ice, and the colour of the glow. */
export const KINDS = {
  Pike: { count: 9, size: [3.2, 4.2], way: [[6, 13], [3, 6]], speed: [0.8, 1.3], deep: [1.4, 2], glow: '#9be06a' },
  Perch: { count: 14, size: [2.2, 3], way: [[3, 8], [2, 4.5]], speed: [0.6, 1.1], deep: [1.3, 1.8], glow: '#ffc04a' },
  Bream: { count: 11, size: [2.5, 3.3], way: [[4, 9], [2.5, 5]], speed: [0.45, 0.8], deep: [1.8, 2.4], glow: '#ffa070' },
  // The surprise is the only one of its kind.
  Catfish: { count: 1, size: [6, 6], way: [[15, 15], [7, 7]], speed: [0.55, 0.55], deep: [3.2, 3.2], glow: '#6ab8ff' },
}

/** How the fish move: metres up and down, the share of the angle to the eye that they lean, and how far the tail bends for a fish of 1 m. `bends` is how much the ice bends the light. Water has 1.33, but then fish far away are too flat to read. */
export const SWIM = { sway: 0.12, lean: 0.6, bend: 0.13, bends: 1.18 }
