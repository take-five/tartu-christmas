import { CELL, CELLS, REACH } from '../markings/Markings.js'
import { PAVING } from './kinds.js'

const kinds = Object.values(PAVING)
const float = (v) => Number(v).toFixed(4)
const BONDS = ['across', 'grid', 'herringbone']

/**
 * The described paving, calculated from the pieces that Markings.js puts into each cell. It needs `markAt`
 * and `within` of markings/shader.js. The joints are calculated too, because a texture for each kind needs more units than WebGL has.
 */
export const LAID = /* glsl */ `
  const vec3 LAID_COLOUR[${kinds.length}] = vec3[${kinds.length}](${kinds.map((k) => `vec3(${k.colour.map(float).join(', ')})`).join(', ')});
  // Length and width of a stone, half the joint, and the bond.
  const vec4 LAID_STONE[${kinds.length}] = vec4[${kinds.length}](${kinds.map((k) => `vec4(${[...k.stone, k.joint, BONDS.indexOf(k.bond)].map(float).join(', ')})`).join(', ')});
  const float LAID_LINES[${kinds.length}] = float[${kinds.length}](${kinds.map((k) => float(k.mixed ? -1 : k.lines ?? 0)).join(', ')});
  /** 'share' is the part of the pixel with described paving, and 'top' is 1 on a stone and 0 in a joint. */
  struct Laid { vec3 colour; float share; float top; };
  Laid laidAt( vec2 p, vec2 px, vec2 py ) {
    ivec2 cell = clamp( ivec2( floor( p / ${CELL.toFixed(1)} ) ), ivec2( 0 ), ivec2( ${CELLS} - 1 ) );
    vec4 list = markAt( cell.y * ${CELLS} + cell.x );
    int first = int( list.z ), count = int( list.w );
    Laid laid = Laid( vec3( 0.0 ), 0.0, 1.0 );
    if ( count == 0 ) return laid;
    int kind = 0;
    bool found = false;
    vec2 at = vec2( 0.0 ), size = vec2( 1.0 );
    for ( int i = 0; i < count; i ++ ) {
      vec4 ends = markAt( first + i * 2 );
      vec4 form = markAt( first + i * 2 + 1 );
      vec2 way = ends.zw - ends.xy;
      float run = length( way );
      way /= run;
      vec2 q = p - ends.xy;
      vec2 here = vec2( way.x * q.y - way.y * q.x, dot( q, way ) );
      vec2 f = abs( vec2( way.x * px.y - way.y * px.x, dot( px, way ) ) ) + abs( vec2( way.x * py.y - way.y * py.x, dot( py, way ) ) ) + 1e-4;
      vec2 g = min( f, ${(2 * REACH).toFixed(1)} );
      float wide = mix( form.x, form.y, clamp( here.y / run, 0.0, 1.0 ) );
      float part = within( here.y, g.y, 0.0, run ) * within( here.x, g.x, - wide, wide );
      if ( part <= 0.0 ) continue;
      int k = int( form.z );
      laid.colour = mix( laid.colour, LAID_COLOUR[ k ], laid.share > 0.0 ? part : 1.0 );
      laid.share = mix( laid.share, 1.0, part );
      if ( part >= 0.5 || ! found ) { found = true; kind = k; at = here; size = f; }
    }
    if ( laid.share == 0.0 ) return laid;
    vec4 stone = LAID_STONE[ kind ];
    vec2 id, middle, half2 = stone.xy * 0.5;
    if ( stone.w > 1.5 ) {
      // Each stone covers two squares. The place of a square in the diagonal order gives the stone and its direction.
      vec2 square = floor( at / stone.y );
      float order = mod( square.x - square.y, 4.0 );
      id = square - ( order == 1.0 ? vec2( 1.0, 0.0 ) : order == 2.0 ? vec2( 0.0, 1.0 ) : vec2( 0.0 ) );
      bool lies = order < 1.5;
      half2 = lies ? half2 : half2.yx;
      middle = id * stone.y + half2;
    } else {
      float row = floor( at.y / stone.y );
      float shift = stone.w < 0.5 ? 0.5 * mod( row, 2.0 ) : 0.0;
      id = vec2( floor( at.x / stone.x + shift ), row );
      middle = ( vec2( id.x - shift, row ) + 0.5 ) * stone.xy;
    }
    float lines = LAID_LINES[ kind ];
    if ( lines > 0.0 && min( mod( id.x, lines ), mod( id.y, lines ) ) == 0.0 ) laid.colour = mix( laid.colour, vec3( ${PAVING.brown.colour.map(float).join(', ')} ) * 1.5, laid.share );
    if ( lines < 0.0 && hash21( id + 3.0 ) > 0.55 ) laid.colour = mix( laid.colour, vec3( 0.17, 0.172, 0.18 ), laid.share );
    vec2 edge = half2 - abs( at - middle );
    // A joint that is thinner than a pixel gets its share of the pixel, and far away all stones have one tone.
    float blur = max( size.x, size.y );
    float sharp = 1.0 - smoothstep( 0.25, 0.9, blur / min( stone.x, stone.y ) );
    float gap = 1.0 - smoothstep( stone.z, stone.z + max( blur, 0.004 ), min( edge.x, edge.y ) );
    gap *= min( 1.0, 3.0 * stone.z / blur );
    laid.top = 1.0 - gap * sharp;
    laid.colour *= 1.0 + ( 0.55 * hash21( id + 17.0 ) - 0.275 ) * sharp;
    laid.colour *= 1.0 - 0.6 * gap * sharp - 0.07 * ( 1.0 - sharp );
    return laid;
  }
`
