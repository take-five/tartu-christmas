import * as THREE from 'three'
import { sides } from '../../places/bones.js'

const vec = (...p) => new THREE.Vector3(...p)

/** The places of the bones of the squirrel in the model of tools/globe/figures/squirrel.py. Its tail goes up behind its back. */
export const SQUIRREL_REST = {
  Body: vec(0, 0.12, -0.02), Head: vec(0, 0.5, 0.02), Tail0: vec(0, 0.12, -0.17), Tail1: vec(0, 0.36, -0.36), Tail2: vec(0, 0.68, -0.34),
  ...sides({ UpperArm: [0.12, 0.42, 0.06], Forearm: [0.185, 0.3, 0.13], Hand: [0.085, 0.34, 0.245], Foot: [0.1, 0.08, 0], Lid: [0.098, 0.7, 0.128], Ear: [0.095, 0.82, -0.02] }),
}

/** The places of the bones of the ghost in the model of tools/globe/figures/monk.py. It has no feet. */
export const MONK_REST = {
  Body: vec(0, 0.6, 0), Hem: vec(0, 0.6, 0), Neck: vec(0, 1.06, 0), Head: vec(0, 1.12, 0), Cup: vec(0, 0.9, 0.37),
  ...sides({ UpperArm: [0.19, 0.95, 0.02], Forearm: [0.285, 0.76, 0.13], Hand: [0.108, 0.84, 0.315] }),
}

/** The places of the bones of the gingerbread man in the model of tools/globe/figures/ginger.py. The long end of his scarf hangs behind him. */
export const GINGER_REST = {
  Body: vec(0, 0.27, 0), Chest: vec(0, 0.34, 0), Head: vec(0, 0.5, 0), Eyes: vec(0, 0.628, 0.04), Smile: vec(0, 0.545, 0.04), Oh: vec(0, 0.545, 0.04), Scarf0: vec(-0.035, 0.49, -0.058), Scarf1: vec(-0.055, 0.375, -0.084),
  ...sides({ UpperArm: [0.085, 0.432, 0], Forearm: [0.155, 0.451, 0], Thigh: [0.06, 0.235, 0], Calf: [0.083, 0.142, 0], Brow: [0.056, 0.685, 0.04] }),
}

/**
 * The places of the bones of a mouse in the model of tools/globe/figures/mouse.py. Its instruments and the shelf stand beside it there.
 * The hats are above it, and `HAT` is the top of its head, where a hat goes. An instrument has its bone where a hand, the chin or the mouth holds it.
 */
export const HAT = [0, 0.8, 0]
export const MOUSE_REST = {
  Body: vec(0, 0.12, 0), Head: vec(0, 0.52, 0.01), Tail0: vec(0, 0.1, -0.17), Tail1: vec(0.025, 0.055, -0.42), Tail2: vec(0.08, 0.2, -0.6),
  Beret: vec(-0.6, 1.4, 0), Bowler: vec(-0.2, 1.4, 0), Bobble: vec(0.2, 1.4, 0), Ribbon: vec(0.6, 1.4, 0),
  Violin: vec(0.75, 0.1, 0.5), Bow: vec(1.05, 0.1, 0.5), Bass: vec(-0.95, 0.1, 0.3), Trumpet: vec(0.75, 0.7, 0.2), Drum: vec(1.4, 0.3, 0), Shelf: vec(0, 0.3, -1.4),
  ...sides({ UpperArm: [0.12, 0.42, 0.05], Forearm: [0.21, 0.29, 0.1], Hand: [0.1, 0.33, 0.255], Foot: [0.095, 0.08, 0], Lid: [0.095, 0.77, 0.12], Ear: [0.12, 0.79, -0.02], Stick: [1.25, 0.6, 0.1] }),
}

/** The places of the bones of the porch in the model of tools/globe/figures/porch.py, which has half its size. Its back is at z = 0, and the posts stand at z = 0.33. */
export const PORCH_REST = { Frame: vec(0, 0, 0.16), Roof: vec(0, 1.12, 0.2), Snow: vec(0.03, 1.55, 0.37), ...sides({ Post: [0.3, 0.55, 0.33], Lamp: [0.425, 1.175, 0.41] }) }
