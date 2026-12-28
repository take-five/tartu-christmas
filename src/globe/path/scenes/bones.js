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
