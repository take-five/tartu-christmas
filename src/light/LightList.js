import { Color } from 'three'

/** Lamps in the form that the light field takes. */
export class LightList {
  lights = []

  add(x, y, z, colour, intensity, radius = 14) {
    const c = new Color(colour)
    this.lights.push({ x, y, z, c: [c.r * intensity, c.g * intensity, c.b * intensity], radius })
  }
}
