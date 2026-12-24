// SunneV / Eteru-ThreeJS-VFX Regrowth #577, src/reactions/bloom.js, Apache-2.0.
// Solo growth, pulse, stem, folded petals and pollen ported to GLSL. The pads,
// receptacle, staggered unfurling and pond lighting are specific to Firefly Glen.
export const flowerVertex = /* glsl */`
  attribute vec4 part, bed;
  uniform float uAge, uMotion, uShare;
  varying vec3 vPoint, vShape;
  varying vec2 vLife;
  const float PI = 3.14159265;

  vec3 stem(float u, float h, float spin, float wave) {
    vec2 flex = vec2(.145 * sin(u * 5. + spin), .1 * sin(spin + u * 3.));
    flex += u * vec2(.13 * wave, 0.) + u * uWind.xy * min(uWind.z, 1.) * .036 * uMotion;
    return h * u * vec3(flex.x, 1., flex.y);
  }

  void main() {
    float age = uAge - bed.w, k = max(0., age) * .69;
    float pulse = 1. - smoothstep(0., .37, age);
    float g = smoothstep(.07, .63, k) * smoothstep(0., .7, uShare);
    float spin = bed.w * 8.7, wave = sin(spin + uAge * 1.17) * .26 * uMotion;
    float h = 1.065 * g * 1.04;
    vec3 tip = stem(1., h, spin, wave);
    vec3 p = vec3(0.);
    float kind = part.x, a = spin + part.y, v = position.y;
    vec3 radial = vec3(cos(a), 0., sin(a)), tangent = vec3(-radial.z, 0., radial.x);
    float bloom = smoothstep(.29, .88, k);
    vShape = vec3(kind, position.x, position.y);
    vLife = vec2(part.z, bloom);
    float leafHeight = .085 + part.z * .07 + .011 * sin(uAge * 1.8 + spin + part.z) * uMotion;
    if (kind < -.5) {
      p = radial * (.38 * g * sin(v * 1.57)) + vec3(.015 * g * position.x,
        mix(-.05, leafHeight, v), .015 * g * position.z);
    } else if (kind < .5) {
      float r = (.028 - v * .009 + .06 * smoothstep(.83, 1., v)) * g;
      p = stem(v, h, spin, wave) + vec3(position.x * r, 0., position.z * r);
      p.y -= .04 * (1. - v);
    } else if (kind < 1.5) {
      float spread = smoothstep(.02 + part.z * .16, .55 + part.z * .29, k);
      float radius = mix(.37, .255, part.z) * spread * g;
      p = radial * (.38 * g + radius * position.x) + tangent * radius * position.z;
      p.y = leafHeight + radius * (.29 * v * v + .18 * position.x + .05 * sin(part.w * 7.) * v);
      vShape.y = part.w;
    } else if (kind < 2.5) {
      float inner = part.z, u = position.x;
      float delay = part.w * .62 + inner * .50;
      float unfold = smoothstep(.29, .88, k - delay);
      float pale = smoothstep(.42, .80, k - delay);
      // From an upright cupped bud, hinge the outer petals down first.
      float tilt = .16 + unfold * mix(1.21, .73, inner) + .045 * cos(a * 3. + uAge * .95 * uMotion);
      float width = pow(max(.00002, sin(PI * v)), .73) * (.68 + .5 * v);
      float length_ = mix(.745, .50, inner) * (.53 + unfold * .47) * (1. + .045 * cos(a * 4.));
      float side = u * width * mix(.221, .184, inner) * (.57 + .43 * unfold);
      float fold = (.28 * sin(v * 4.1) - .14 * u*u * width) * length_ * .74;
      float reach = .049 + sin(tilt) * length_ * v + cos(tilt) * fold;
      float lift = cos(tilt) * length_ * v - sin(tilt) * fold;
      p = tip + g * (radial * reach + tangent * side + vec3(0., lift - .022 + inner * .029, 0.));
      vLife.y = pale;
    } else if (kind < 4.5) {
      p = tip + position * g * (.48 + .52 * bloom);
      if (kind < 3.5) vShape.yz = position.xz;
    } else if (kind < 5.5) {
      // Glimpse the seed through the surface before the stem breaks water.
      float r = (.046 + .051 * pulse) * (1. - smoothstep(.21, .72, k));
      p = vec3(0., .046, 0.) + position * vec3(r, 1.34 * r, r);
    } else {
      float u = clamp((k - .42 - part.w * .42) / 1.31, 0., 1.);
      float width = (.18 + .45 * part.z) * (.5 + u);
      p = tip + vec3(width * cos(a + u * 3.), 1.9 * u * (1. - u) + u * part.z * .56, width * sin(a + u * 3.));
      p.xz += .08 * uWind.xy * u;
      float r = (.006 + .016 * part.z) * sin(u * PI);
      p += vec3(r, r * 1.9, r) * position;
    }
    vec3 local = vec3(bed.x, 0., bed.y) + p * bed.z;
    vPoint = (modelMatrix * vec4(local, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.);
    if (age < 0. || (g < .002 && kind < 4.5)) gl_Position = vec4(2., 2., 2., 1.);
  }`

export const flowerFragment = /* glsl */`
  uniform float uShare;
  varying vec3 vPoint, vShape;
  varying vec2 vLife;
  void main() {
    float kind = vShape.x, u = vShape.y, v = vShape.z;
    vec3 normal_ = normalize(cross(dFdx(vPoint), dFdy(vPoint)));
    float sun = abs(dot(normal_, uSun));
    vec3 light = .62 * uSky + (.19 + .36 * sun) * uSunCol + .105;
    vec3 color;
    if (kind < 1.5) {
      float vein = kind < .5 ? .6 : pow(max(0., cos(u * 16.)), 15.);
      color = mix(vec3(.018,.196,.092), vec3(.13,.47,.203), .45 * v + .26 * vein);
      if (kind > .5) color += vec3(.14,.22,.037) * smoothstep(.94, 1., v);
      color *= light + .21 * uNight;
    } else if (kind < 2.5) {
      float side = abs(u);
      float vein = exp(-side * 36.) + .18 * pow(max(0., cos(v * 48. - side * 4.)), 12.);
      float rim = smoothstep(.83, 1., side);
      float blush = smoothstep(.46, 1., v) * .67 + .27 * rim + .14 * vLife.x;
      vec3 ivory = mix(vec3(.86,.21,.34), vec3(1.,.785,.705), vLife.y);
      color = mix(ivory, vec3(.95,.085,.268), clamp(blush, 0., 1.));
      color *= .57 + .52 * smoothstep(.02, .65, v) + .09 * vein;
      color *= light + uNight * vec3(.49,.18,.22);
      color += vec3(.56,.206,.04) * (1. - smoothstep(0., .57, v));
    } else {
      color = mix(vec3(.92,.174,.007), vec3(1.29,.60,.072), kind < 3.5 ? .85 : smoothstep(.2,.6,vLife.x));
      // The shallow pits in the flat seed head catch a little shade.
      if (kind < 3.5) {
        vec2 cell = fract(vShape.yz * 18. + .5) - .5;
        color *= .55 + .45 * smoothstep(.11,.22,length(cell));
      }
      color *= (light + .28 + uNight * .32) * (kind >= 4.5 ? 1.32 : 1.);
    }
    lay(color, smoothstep(0., .57, uShare), 1.);
  }`
