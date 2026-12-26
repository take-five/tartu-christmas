import * as THREE from 'three'
import { lit } from '../../light/LightField.js'

/** The goods of the market. The first number of `surf` tells how a part shines: matt, satin, gloss or metal, as in tools/market/models.py. */
export const createGoodsMaterial = (field) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), field, {
  vertexPars: 'attribute vec2 surf;\nvarying float vShine;',
  vertex: 'vShine = surf.x;',
  pars: 'varying float vShine;',
  surface: /* glsl */ `
    roughnessFactor = vShine < 0.5 ? 0.92 : vShine < 1.5 ? 0.55 : vShine < 2.5 ? 0.2 : 0.3;
    metalnessFactor = vShine > 2.5 ? 0.85 : 0.0;
  `,
})
