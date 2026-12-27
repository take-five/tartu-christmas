/**
 * The light model of three.js for a surface that is no metal. It gives almost the same colours with less work, because the reflection of such a
 * surface is grey: one number stands for three, and the second half of the formula for metal is not needed.
 */
export const DULL = /* glsl */ `
  /** The share of the light from all sides that the surface reflects. */
  float dullShare( vec2 dfg ) {
    float once = 0.04 * dfg.x + dfg.y, rest = 1.0 - dfg.x - dfg.y;
    const float MEAN = 0.04 + 0.96 * 0.047619;
    return once + once * MEAN / ( 1.0 - rest * MEAN ) * rest;
  }
  void dullDirect( const in IncidentLight lamp, const in vec3 normal, const in vec3 toEye, const in PhysicalMaterial material, inout ReflectedLight sum ) {
    float dotNL = saturate( dot( normal, lamp.direction ) );
    if ( dotNL == 0.0 ) return;
    vec3 middle = normalize( lamp.direction + toEye );
    float dotVH = saturate( dot( toEye, middle ) );
    float edge = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
    float fresnel = 0.04 * ( 1.0 - edge ) + edge;
    float alpha = pow2( material.roughness );
    float dotNV = saturate( dot( normal, toEye ) );
    // Hammon's form of the shadowing needs no roots, and the difference is far below one step of the picture.
    float shine = fresnel * D_GGX( alpha, saturate( dot( normal, middle ) ) ) * 0.5 / max( mix( 2.0 * dotNL * dotNV, dotNL + dotNV, alpha ), 1e-6 );
    vec3 light = dotNL * lamp.color;
    sum.directSpecular += light * ( shine * material.multiScatteringCompensation.x );
    sum.directDiffuse += light * material.diffuseContribution * ( RECIPROCAL_PI * ( 1.0 - fresnel ) );
  }
  #undef RE_Direct
  #undef RE_IndirectDiffuse
  #undef RE_IndirectSpecular
  #define RE_Direct( lamp, position, normal, toEye, coatNormal, material, sum ) dullDirect( lamp, normal, toEye, material, sum )
  #define RE_IndirectDiffuse( light, position, normal, toEye, coatNormal, material, sum ) sum.indirectDiffuse += light * material.diffuseContribution * ( RECIPROCAL_PI * ( 1.0 - dullShare( material.dfg ) ) )
  #define RE_IndirectSpecular( light, coatLight, position, normal, toEye, coatNormal, material, sum ) sum.indirectSpecular += light * dullShare( material.dfg )
`
