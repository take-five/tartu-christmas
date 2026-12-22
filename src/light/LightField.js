import * as THREE from 'three'

// The square has more than 100 lamps. WebGL cannot shade that many separate
// lights per pixel, so all of them are added into one 3D grid at load time.
// Each cell stores the summed colour and the average direction to the light.
// Surfaces, people and snowflakes all read the same grid.
const MIN = new THREE.Vector3(-110, 0, -125)
const SIZE = new THREE.Vector3(290, 30, 210)
const CELLS = [290, 30, 210]
const DIFFUSE_SHARE = 0.5

export class LightField {
  lights = []

  uniforms = {
    lfColor: { value: null },
    lfDir: { value: null },
    lfMin: { value: MIN },
    lfSize: { value: SIZE },
  }

  add(x, y, z, colour, intensity, radius = 14) {
    const c = new THREE.Color(colour)
    this.lights.push({ x, y, z, c: [c.r * intensity, c.g * intensity, c.b * intensity], radius })
  }

  bake() {
    const [nx, ny, nz] = CELLS
    const count = nx * ny * nz
    const colour = new Float32Array(count * 4)
    const dir = new Float32Array(count * 4)
    const cell = [SIZE.x / nx, SIZE.y / ny, SIZE.z / nz]
    for (const l of this.lights) {
      const lum = l.c[0] * 0.3 + l.c[1] * 0.6 + l.c[2] * 0.1
      const from = (p, min, size, n) => Math.max(0, Math.min(n - 1, Math.floor((p - min) / size)))
      const [x0, x1] = [from(l.x - l.radius, MIN.x, cell[0], nx), from(l.x + l.radius, MIN.x, cell[0], nx)]
      const [y0, y1] = [from(l.y - l.radius, MIN.y, cell[1], ny), from(l.y + l.radius, MIN.y, cell[1], ny)]
      const [z0, z1] = [from(l.z - l.radius, MIN.z, cell[2], nz), from(l.z + l.radius, MIN.z, cell[2], nz)]
      for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const dx = l.x - (MIN.x + (i + 0.5) * cell[0])
        const dy = l.y - (MIN.y + (j + 0.5) * cell[1])
        const dz = l.z - (MIN.z + (k + 0.5) * cell[2])
        const d2 = dx * dx + dy * dy + dz * dz
        const fade = 1 - d2 / (l.radius * l.radius)
        if (fade <= 0) continue
        const a = (fade * fade) / (d2 + 0.8)
        const o = (i + nx * (j + ny * k)) * 4
        colour[o] += l.c[0] * a
        colour[o + 1] += l.c[1] * a
        colour[o + 2] += l.c[2] * a
        const w = (lum * a) / Math.sqrt(d2 + 1e-4)
        dir[o] += dx * w
        dir[o + 1] += dy * w
        dir[o + 2] += dz * w
        dir[o + 3] += lum * a
      }
    }
    for (let o = 0; o < dir.length; o += 4) {
      const w = dir[o + 3] || 1
      dir[o] /= w
      dir[o + 1] /= w
      dir[o + 2] /= w
    }
    this.uniforms.lfColor.value = volume(colour)
    this.uniforms.lfDir.value = volume(dir)
  }
}

function volume(data) {
  const half = new Uint16Array(data.length)
  for (let i = 0; i < data.length; i++) if (data[i] !== 0) half[i] = THREE.DataUtils.toHalfFloat(data[i])
  const texture = new THREE.Data3DTexture(half, ...CELLS)
  texture.type = THREE.HalfFloatType
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

export const FIELD_PARS = /* glsl */ `
  uniform highp sampler3D lfColor;
  uniform highp sampler3D lfDir;
  uniform vec3 lfMin;
  uniform vec3 lfSize;
`

const FIELD_SHADE = /* glsl */ `
  {
    // Sampling a little in front of the surface keeps light from the far side of a wall out.
    vec3 lfWorldNormal = inverseTransformDirection( normal, viewMatrix );
    vec3 lfAt = ( vWPos + lfWorldNormal * 0.55 - lfMin ) / lfSize;
    vec3 lfC = texture( lfColor, lfAt ).rgb * occlusion;
    vec3 lfD = texture( lfDir, lfAt ).xyz;
    float lfFocus = clamp( length( lfD ), 0.0, 1.0 );
    IncidentLight lfLight;
    lfLight.direction = normalize( ( viewMatrix * vec4( lfD + 1e-5, 0.0 ) ).xyz );
    lfLight.color = lfC * lfFocus;
    lfLight.visible = true;
    // One direction stands for many lamps, so a sharp highlight would be wrong on ice and glass.
    float lfSharp = material.roughness;
    material.roughness = max( lfSharp, 0.38 );
    RE_Direct( lfLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    material.roughness = lfSharp;
    irradiance += lfC * ( ( 1.0 - lfFocus ) * ${DIFFUSE_SHARE} + 0.17 );
    irradiance *= occlusion;
  }
`

/**
 * Makes a standard material read the light field, with optional GLSL inserts.
 * `surface` runs before lighting and may change diffuseColor, roughnessFactor,
 * the view-space `normal` and `occlusion`.
 */
export function lit(material, field, { vertexPars = '', vertex = '', pars = '', surface = '', emissive = '', uniforms = {} } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, field.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${vertexPars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 lfPos = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          lfPos = instanceMatrix * lfPos;
        #endif
        vWPos = ( modelMatrix * lfPos ).xyz;
        ${vertex}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${FIELD_PARS}\n${NOISE}\n${pars}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float occlusion = 1.0;
        ${surface}
        ${emissive}`)
      .replace('#include <lights_fragment_end>', `${FIELD_SHADE}\n#include <lights_fragment_end>`)
  }
  const key = [vertexPars, vertex, pars, surface, emissive].join('|')
  material.customProgramCacheKey = () => key
  return material
}

const NOISE = /* glsl */ `
  float hash21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float vnoise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( hash21( i ), hash21( i + vec2( 1, 0 ) ), f.x ), mix( hash21( i + vec2( 0, 1 ) ), hash21( i + vec2( 1, 1 ) ), f.x ), f.y );
  }
  float fbm( vec2 p ) { return vnoise( p ) * 0.5 + vnoise( p * 2.03 + 7.1 ) * 0.27 + vnoise( p * 4.1 + 3.7 ) * 0.15 + vnoise( p * 8.3 ) * 0.08; }
`
