import * as THREE from 'three'
import { LightList } from './LightList.js'
import { regionsOf } from './regions.js'
import { ACROSS, BLOCK, BLOCKS, LightWindow } from './LightWindow.js'
import { TERRAIN_UV, TerrainWindow } from './TerrainWindow.js'

// The city has far more lamps than WebGL can shade one by one, so all of them
// are added into 3D grids. Surfaces, people and snowflakes all read these grids.
// One grid for the city would need 2.3 GB, so two windows follow the viewer.
const FINE = { cell: [1, 1, 1], height: 32 }
const COARSE = { cell: [4, 2, 4], height: 16, samples: [2, 1, 2] }
const DIFFUSE_SHARE = 0.5
// Both ends must stay one block (8 m, 32 m) inside the half width of their window (128 m, 512 m).
const BLEND = [100, 120]
const END = [420, 480]
const FRAME_BUDGET_MS = 2
const TERRAIN_BUDGET_MS = 1
/** The weakest street lamp or park lamp has a power of 26. */
const LAMP = 20
/** Changed light is sent after this many pictures, also when more is being computed. The window has room for this delay on a bus. */
const LONGEST_DELAY = 12

export class LightField extends LightList {
  tiles = new Map()
  /** The preparation that runs now, or null. */
  preparing = null
  isPrepared = false
  /** Changed parts of the light that wait for a frame: { volume, regions, height }. */
  sending = []

  uniforms = {
    lfCentre: { value: new THREE.Vector2() },
    lfBlend: { value: new THREE.Vector2(...BLEND) },
  }

  /** `noise` is the number of layers of the noise in the surfaces, 4 or 2. With `matte`, rough surfaces have no reflections. */
  constructor(renderer, terrain, { noise = 4, matte = false } = {}) {
    super()
    Object.assign(this, { noise, matte })
    const groundAt = terrain?.ground
    if (terrain) {
      this.terrain = new TerrainWindow(terrain.bed)
      Object.assign(this.uniforms, { lfTerrain: { value: this.terrain.texture }, lfWater: { value: terrain.level } })
    }
    this.levels = [['Fine', FINE], ['Coarse', COARSE]].map(([name, options]) => {
      const window = new LightWindow(options, groundAt)
      const volumes = [['Color', window.colour], ['Dir', window.direction]].map(([kind, data]) => {
        const drawn = this.uniforms[`lf${kind}${name}`] = { value: volume(data, window.height) }
        return { source: volume(data, window.height), drawn, next: null }
      })
      return { window, volumes, changed: new Set(), age: 0 }
    })
    this.renderer = renderer
  }

  addLights(tileKey, lights) {
    this.removeLights(tileKey)
    this.tiles.set(tileKey, lights)
    for (const { window } of this.levels) window.add(lights)
  }

  removeLights(tileKey) {
    const lights = this.tiles.get(tileKey)
    if (!lights) return
    this.tiles.delete(tileKey)
    for (const { window } of this.levels) window.remove(lights)
  }

  /** Metres to the nearest street or park lamp, and at most `reach`. Candles, garlands and lit windows do not count. */
  nearestLamp(x, z, reach) {
    let nearest = reach
    for (const light of this.levels[1].window.around(x, z, reach)) if (Math.max(...light.c) >= LAMP) nearest = Math.min(nearest, Math.hypot(light.x - x, light.z - z))
    return nearest
  }

  followTerrain(x, z) {
    const { terrain, renderer } = this
    if (!terrain) return
    if (terrain.moveTo(x, z) > 1) {
      terrain.fill()
      terrain.texture.needsUpdate = true
    } else if (terrain.dirty.size) {
      terrain.fill(TERRAIN_BUDGET_MS, (i, k, size) => {
        const region = new THREE.Box2(new THREE.Vector2(i, k), new THREE.Vector2(i + size, k + size))
        renderer.copyTextureToTexture(terrain.source, terrain.texture, region, region.min)
      })
    }
  }

  /**
   * Computes the light and the ground of another place in small steps, before a jump to it, and sends the light to new textures.
   * The picture has those of the present place until then. All 25 MB in one frame made it late, so a step that yields true
   * wants the rest of its frame. The first `follow` after the last step has to be at x, z. A newer preparation ends an older one.
   */
  *prepare(x, z) {
    const mine = (this.preparing = {})
    const windows = [this.terrain, ...this.levels.map(({ window }) => window)].filter(Boolean)
    for (const window of windows) {
      window.moveTo(x, z)
      for (const _ of window.filling()) {
        yield
        if (this.preparing !== mine) return
      }
    }
    for (const { window, volumes } of this.levels) for (const v of volumes) {
      v.next?.dispose()
      v.next = volume(v.source.image.data, window.height)
      this.renderer.initTexture(v.next)
      yield true
      if (this.preparing !== mine) return
    }
    this.preparing = null
    this.isPrepared = true
  }

  #showPrepared() {
    this.sending = []
    if (this.terrain) this.terrain.texture.needsUpdate = true
    for (const { volumes } of this.levels) for (const v of volumes) {
      v.drawn.value.dispose()
      v.drawn.value = v.next
      v.next = null
    }
    this.isPrepared = false
  }

  /** Call once per frame. A walk is spread over frames. A jump is filled at once, because the light there would be wrong. */
  follow(x, z) {
    this.uniforms.lfCentre.value.set(x, z)
    if (this.preparing) return
    if (this.isPrepared) this.#showPrepared()
    this.followTerrain(x, z)
    const end = performance.now() + FRAME_BUDGET_MS
    for (const level of this.levels) {
      const { window, volumes, changed } = level
      if (window.moveTo(x, z) > 1) {
        window.fill()
        changed.clear()
        for (const { drawn } of volumes) drawn.value.needsUpdate = true
      } else if (window.dirty.size && performance.now() < end) {
        window.fill(end - performance.now(), (slot) => changed.add(slot))
      }
    }
    this.#send()
  }

  /**
   * Sends changed light to one texture. A driver for a tablet can copy a whole texture of 8 MB when a part of it changes
   * while the picture before still reads it. So the changes are collected, and one frame changes one texture.
   */
  #send() {
    if (!this.sending.length) for (const level of this.levels) {
      const { window, volumes, changed } = level
      level.age = changed.size ? level.age + 1 : 0
      if (!changed.size || (window.dirty.size && level.age < LONGEST_DELAY)) continue
      const regions = regionsOf(changed, BLOCKS)
      for (const volume of volumes) this.sending.push({ volume, regions, height: window.height })
      changed.clear()
      level.age = 0
    }
    const next = this.sending.shift()
    if (!next) return
    const { volume: { source, drawn }, regions, height } = next
    for (const [i0, k0, i1, k1] of regions) {
      const region = new THREE.Box3(new THREE.Vector3(i0 * BLOCK, 0, k0 * BLOCK), new THREE.Vector3(i1 * BLOCK, height, k1 * BLOCK))
      this.renderer.copyTextureToTexture(source, drawn.value, region, region.min)
    }
  }
}

/**
 * copyTextureToTexture uploads from memory only if its source was never used
 * for drawing. Each volume is therefore two textures that share one array.
 */
function volume(data, height) {
  const texture = new THREE.Data3DTexture(data, ACROSS, height, ACROSS)
  if (data instanceof Uint32Array) Object.assign(texture, { format: THREE.RGBFormat, type: THREE.UnsignedInt5999Type })
  // three.js does not find this format from the type.
  else Object.assign(texture, { type: THREE.ByteType, internalFormat: 'RGBA8_SNORM' })
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  // Repeat makes the filter read the right neighbour across the wrap border.
  texture.wrapS = texture.wrapR = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

const size = ({ cell, height }) => `vec3( ${[cell[0] * ACROSS, cell[1] * height, cell[2] * ACROSS].map((v) => v.toFixed(1)).join(', ')} )`

export const FIELD_PARS = /* glsl */ `
  uniform highp sampler3D lfColorFine;
  uniform highp sampler3D lfDirFine;
  uniform highp sampler3D lfColorCoarse;
  uniform highp sampler3D lfDirCoarse;
  uniform vec2 lfCentre;
  uniform vec2 lfBlend;
  struct FieldLight { vec3 color; vec3 dir; };
  uniform highp sampler2D lfTerrain;
  uniform float lfWater;
  /** Terrain height, below the water level in the river. */
  float lfBed( vec2 xz ) { return textureLod( lfTerrain, ${TERRAIN_UV}, 0.0 ).r; }
  /** Height of the ground or the water. */
  float lfGround( vec2 xz ) { return max( lfWater, lfBed( xz ) ); }
  FieldLight fieldAt( vec3 worldPos ) {
    vec3 p = vec3( worldPos.x, worldPos.y - lfGround( worldPos.xz ), worldPos.z );
    float away = distance( p.xz, lfCentre );
    float far = smoothstep( lfBlend.x, lfBlend.y, away );
    FieldLight here = FieldLight( vec3( 0.0 ), vec3( 0.0 ) );
    if ( far < 1.0 ) {
      vec3 at = p / ${size(FINE)};
      here.color = textureLod( lfColorFine, at, 0.0 ).rgb * ( 1.0 - far );
      here.dir = textureLod( lfDirFine, at, 0.0 ).xyz * ( 1.0 - far );
    }
    if ( far > 0.0 ) {
      vec3 at = p / ${size(COARSE)};
      here.color += textureLod( lfColorCoarse, at, 0.0 ).rgb * far * ( 1.0 - smoothstep( ${END[0]}.0, ${END[1]}.0, away ) );
      here.dir += textureLod( lfDirCoarse, at, 0.0 ).xyz * far;
    }
    return here;
  }
`

/** The light of the lamps as one lamp, `lfLight`. `colour` is its light. */
const oneLamp = (colour) => /* glsl */ `
    vec3 lfD = lfHere.dir;
    float lfFocus = clamp( length( lfD ), 0.0, 1.0 );
    IncidentLight lfLight;
    lfLight.direction = normalize( ( viewMatrix * vec4( lfD + 1e-5, 0.0 ) ).xyz );
    lfLight.color = ${colour} * lfFocus;
    lfLight.visible = true;
    // One direction stands for many lamps, so a sharp highlight would be wrong on ice and glass.
    float lfSharp = material.roughness;
    material.roughness = max( lfSharp, 0.38 );
    RE_Direct( lfLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    material.roughness = lfSharp;
`

/** `neutral` is the share of white in the light of the lamps, with the same brightness. */
const fieldShade = (neutral) => /* glsl */ `
  {
    // Sampling a little in front of the surface keeps light from the far side of a wall out.
    vec3 lfWorldNormal = inverseTransformDirection( normal, viewMatrix );
    FieldLight lfHere = fieldAt( vWPos + lfWorldNormal * 0.55 );
    vec3 lfC = lfHere.color * occlusion;
    ${neutral ? `lfC = mix( lfC, vec3( dot( lfC, vec3( 0.2126, 0.7152, 0.0722 ) ) ), ${neutral.toFixed(2)} );` : ''}
    ${oneLamp('lfC')}
    irradiance += lfC * ( ( 1.0 - lfFocus ) * ${DIFFUSE_SHARE} + 0.17 );
    irradiance *= occlusion;
  }
`
/** Surfaces smoother than the first number, or darker than the second one, show the lamps although their light was computed before. */
const [POLISHED, BLACK] = ['0.6', '0.08']
/** Highlights are this much stronger than those of one lamp, because `dir` is a mean and has no small bright spot. Chosen by eye. */
const HIGHLIGHT = '3.0'
/** The reflections and the highlights of a place with light that was computed before, `lfBaked`. */
const BAKED_SHINE = /* glsl */ `
    // The reflections are pictures of the street, and a dark corner has none.
    float lfSeen = min( 1.0, dot( lfBaked.rgb, vec3( 0.3, 0.6, 0.1 ) ) * 2.0 );
    radiance *= lfSeen;
    vec3 lfTint = material.diffuseColor;
    if ( material.roughness < ${POLISHED} || max( lfTint.r, max( lfTint.g, lfTint.b ) ) < ${BLACK} ) {
      FieldLight lfHere = fieldAt( vWPos );
      // The computed light has the diffuse part already.
      vec3 lfDiffuse = reflectedLight.directDiffuse;
      ${oneLamp(`lfHere.color * lfSeen * ${HIGHLIGHT}`)}
      reflectedLight.directDiffuse = lfDiffuse;
    }
`
/** `baked` gives the light that was computed before, as rgb, and 1 for a place that has it.
 * That place needs no light from the sky, and the lamps only for highlights on polished and on black things. A `matte` one has none. */
const shadeWith = (neutral, baked, matte) => (baked ? /* glsl */ `
  vec4 lfBaked = ${baked};
  if ( lfBaked.a > 0.5 ) {
    irradiance = lfBaked.rgb * PI;
    ${matte ? '' : BAKED_SHINE}
  } else ${fieldShade(neutral)}` : fieldShade(neutral))

/** Replaces the light model of a rough surface. Its reflections are weak, and they cost about as much as the rest of the light. */
const MATTE = /* glsl */ `
  #undef RE_Direct
  #undef RE_IndirectDiffuse
  #undef RE_IndirectSpecular
  #define RE_Direct( light, position, normal, viewDir, coatNormal, material, reflected ) reflected.directDiffuse += saturate( dot( normal, light.direction ) ) * light.color * BRDF_Lambert( material.diffuseContribution )
  #define RE_IndirectDiffuse( irradiance, position, normal, viewDir, coatNormal, material, reflected ) reflected.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution )
`
/** Glass, ice, water and metal are smoother than this. */
const ROUGH = 0.5
const isMatte = ({ roughness, metalness }, field) => Boolean(field.matte) && roughness >= ROUGH && !metalness

/**
 * Makes a standard material read the light field, with optional GLSL inserts.
 * `surface` runs before lighting and may change diffuseColor, roughnessFactor,
 * the view-space `normal` and `occlusion`. `field.pars` replaces FIELD_PARS, as in rooms/material.js, and `field.dull` the light model of what is no metal. `neutral` makes the light of the lamps less orange, from 0 to 1.
 * `baked` is an expression for light that was computed before, see rooms/baked.js.
 */
export function lit(material, field, { vertexPars = '', vertex = '', pars = '', surface = '', emissive = '', uniforms = {}, neutral = 0, baked = '' } = {}) {
  const matte = isMatte(material, field)
  const dull = (!material.metalness && field.dull) || ''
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
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${field.pars ?? FIELD_PARS}\n${NOISE}\n${FBM[field.noise ?? 4]}\n${pars}`)
      .replace('#include <lights_physical_pars_fragment>', (chunk) => chunk + (matte ? MATTE : dull))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float occlusion = 1.0;
        ${surface}
        ${emissive}`)
      .replace('#include <lights_fragment_end>', `${field.isDark ? '' : shadeWith(neutral, baked, matte)}\n#include <lights_fragment_end>`)
  }
  const key = [field.pars, vertexPars, vertex, pars, surface, emissive, matte, dull, neutral, baked].join('|')
  // src/stats measures the picture without the lamps.
  material.customProgramCacheKey = () => (field.isDark ? `dark|${key}` : key)
  return material
}

export const NOISE = /* glsl */ `
  float hash21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float vnoise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( hash21( i ), hash21( i + vec2( 1, 0 ) ), f.x ), mix( hash21( i + vec2( 0, 1 ) ), hash21( i + vec2( 1, 1 ) ), f.x ), f.y );
  }
`
// Both have the same mean and the same spread, because the surfaces compare the noise with fixed limits.
export const FBM = {
  4: 'float fbm( vec2 p ) { return vnoise( p ) * 0.5 + vnoise( p * 2.03 + 7.1 ) * 0.27 + vnoise( p * 4.1 + 3.7 ) * 0.15 + vnoise( p * 8.3 ) * 0.08; }',
  2: 'float fbm( vec2 p ) { return vnoise( p ) * 0.5 + vnoise( p * 2.03 + 7.1 ) * 0.32 + 0.09; }',
}
