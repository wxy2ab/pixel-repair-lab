// What buildings and scenery look like from close by: plates with seams, bolts and small lit windows, brushed steel, shells that have grown
// ring by ring, hewn and raw stone, ice, wood. All of it is drawn by rules, in metres, out of what a surface is made of and how far it is to the
// next edge, and fades before it gets finer than the picture.
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { Scene } from '@babylonjs/core/scene'
import { STUFF } from '../art/forge'

/** Two more surfaces that only scenery has, and lights that have grown instead of being built. Their numbers stay clear of those in STUFF. */
const ICE = 28, PLANT = 29, GLAND = 30
const { painted, bare, woven, skin, chitin, crystal, stone, bone, light, wood } = STUFF
/** Rocks, plants and wreckage come out of a library that only knows colours; what they really are is said here. */
const REALLY: Readonly<Record<string, Readonly<Record<number, number>>>> = (() => {
  const all = (to: number, ...from: number[]) => Object.fromEntries(from.map(k => [k, to])), ice = all(ICE, painted, stone, bare), plant = all(PLANT, painted, stone), paint = all(painted, wood, stone), gem = all(crystal, bare)
  return { glacier: ice, icicle: ice, icewall: ice, frozen: { ...ice, [painted]: ICE }, shroom: plant, shrooms: plant, fern: plant, coral: plant, lantern: plant, roots: all(wood, stone), ribs: all(bone, stone), crystal: gem, crystals: gem, crates: paint, bulkhead: paint, girder: paint, mast: paint, capsule: paint, wreckage: all(painted, wood), wrecks: all(painted, wood), 'plinth-human': all(painted, wood) }
})()
/** The last number of every normal says what a corner is made of. */
export function madeAnew(model: string, normal: Int8Array): Int8Array {
  // Whoever wears a shell has no window panes either.
  let grown = false; for (let k = 3; k < normal.length && !grown; k += 4) grown = normal[k] === chitin
  const to = REALLY[model] ?? (grown ? { [light]: GLAND } : null); if (!to) return normal
  const own = normal.slice(); for (let k = 3; k < own.length; k += 4) own[k] = to[own[k]] ?? own[k]
  return own
}

const DICE = 32
let dice: Uint8Array | null = null
const thrown = new WeakMap<Scene, RawTexture3D>()
/** Noise to look up: working it out for every dot of a wall costs three times as much. */
export function diceOf(scene: Scene): RawTexture3D {
  let t = thrown.get(scene)
  if (!t) { dice ??= Uint8Array.from({ length: DICE ** 3 }, () => Math.random() * 256); thrown.set(scene, t = new RawTexture3D(dice, DICE, DICE, DICE, Constants.TEXTUREFORMAT_RED, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE)); t.wrapU = t.wrapV = t.wrapR = Constants.TEXTURE_WRAP_ADDRESSMODE }
  return t
}

/** Wants LIGHT in front of it. */
export const FACADE = /* glsl */`
/** A line of this width where \`d\` is nought. The picture cannot show less than a pixel: a finer line gets paler instead. */
float drawn(float d, float wide, float px) { return smoothstep(max(wide, px), max(wide, px) * .3, abs(d)) * min(1., 1.5 * wide / px); }
/** The normal of a surface that is \`high\` metres higher here than next to it. */
vec3 raised(vec3 n, vec3 at, float high) { vec3 a = dFdx(at), b = dFdy(at), u = cross(b, n), w = cross(n, a); float det = dot(a, u); return normalize(abs(det) * n - sign(det) * (dFdx(high) * u + dFdy(high) * w)); }
/** A wall of plates or blocks: where inside its own one this spot lies, and a number for that one. */
vec2 laid(vec2 g, out float id) { g.x += mod(floor(g.y), 2.) * .5; id = hash2(floor(g) + 3.7); return fract(g) - .5; }
vec2 flat_(vec3 b, vec3 a) { return a.y > .75 ? b.xz : a.x > a.z ? b.zy : b.xy; }
float faced(vec3 v) { return max(0., dot(normalize(vNormal), v)); }
/** Two waves do for the mottling of whatever has grown, in the simplest picture. The others have better ones. */
float mottled(vec3 b, float seed) {
  #ifdef DIRECT
  return .5 + .25 * (sin(b.x * 3.1 + b.y * 1.3 + seed * 9.) + sin(b.z * 2.7 - b.y * 2.1 + seed * 5.));
  #else
  return .5;
  #endif
}
/** What rules alone can draw, plates and blocks with their joints, and how a surface shines and glows. From afar and in the simplest picture there is no more
 *  than this, and what is drawn from close by passes into it as \`near\` gets less. \`there\` says whether the picture is fine enough for a joint. */
void plain(int stuff, vec3 b, vec3 a, vec3 v, float edge, float px, float there, float seed, float low, float power, vec3 tone, inout vec3 base, inout float gloss, inout float glow, inout vec3 shine) {
  a = abs(a);
  #ifdef DIRECT
  // Sheets of bare metal are larger. Close by they are brushed instead, here one only sees where they meet.
  if (stuff == ${painted} || stuff == ${bare}) {
    vec2 size = stuff == ${painted} ? vec2(1.06, .68) : vec2(1.7, 1.1); float id; vec2 f = laid(flat_(b, a) / size + seed * 3., id), to = (.5 - abs(f)) * size;
    base *= mix(1., (.82 + .22 * id) * (1. - .6 * drawn(min(to.x, to.y), .009, px)), there);
  #else
  if (stuff == ${painted}) {
    vec2 size = vec2(1.06, .68); float id; vec2 f = laid(flat_(b, a) / size + seed * 3., id), to = (.5 - abs(f)) * size;
    float room = smoothstep(.1, .12, edge); base *= mix(1., .82 + .22 * id, room * there) * (1. - .6 * there * max(drawn(min(to.x, to.y), .009, px) * room, drawn(edge - .1, .007, px)));
    float pane = step(.84, id) * smoothstep(.6, .3, a.y) * smoothstep(.14, .15, edge) * smoothstep(px, -px, max(abs(f.x * size.x) - .2, abs(f.y * size.y) - .042)); shine += mix(vec3(1.05, .74, .42), tone, .35) * pane * (.225 + .275 * fract(id * 61.)) * power; base *= 1. - pane * .8;
    #endif
  } else if (stuff == ${stone}) {
    if (dot(base, vec3(.3, .5, .2)) > .36) {
      vec2 size = vec2(1.14, .47); float id; vec2 f = laid(flat_(b, a) / size, id), to = (.5 - abs(f)) * size; base *= mix(1., (.86 + .2 * id) * (1. - .55 * drawn(min(to.x, to.y), .013, px) * smoothstep(.06, .08, edge)), there);
    } else {
      gloss *= .6;
      #ifdef DIRECT
      // Crooked joints stand in for cracks.
      vec2 q = flat_(b, a), size = vec2(1.7, 1.2); float id; vec2 f = laid((q + .24 * sin(q.yx * 2.7 + seed * 9.)) / size, id), to = (.5 - abs(f)) * size; base *= mix(1., (.8 + .4 * id) * (1. - .55 * drawn(min(to.x, to.y), .012, px)), there);
      #endif
    }
    return;
  }
  if (stuff == ${light}) { float pink = max(0., min(base.r, base.b) - base.g); base = mix(base, vec3(dot(base, vec3(.3, .5, .2))), min(.6, pink * .9)); glow *= .74 + .28 * faced(v); return; }
  float wide = mottled(b, seed);
  if (stuff == ${skin}) { base *= .652 + .6 * wide; shine += tone * (.021 + .0096 * sin(uTime * 1.5 + wide * 9.)) * power; glow *= .72 + .5 * wide; gloss = max(gloss, .5); }
  else if (stuff == ${chitin}) {
    float side = 1. - faced(v);
    #ifdef DIRECT
    float r = fract(b.y * 1.9 + wide * 1.1); base *= mix(1., (.8 + .34 * r) * (1. - smoothstep(.16, 0., r) * .4), there);
    #endif
    base += vec3(.055, .03, .047) * (side * side * side); gloss = max(gloss, .5);
  }
  else if (stuff == ${crystal}) { glow *= (.5 + .85 * wide) * (.7 + .34 * faced(v)); shine += base * (.036 + smoothstep(.05, 0., edge) * .27); gloss = max(gloss, .8); }
  else if (stuff == ${ICE}) { float frost = smoothstep(.45, .8, a.y * .75 + wide * .5); base = mix(base, vec3(.555, .638, .712), frost * .62); gloss = mix(.78, .25, frost); }
  else if (stuff == ${bone}) base = mix(base, base * vec3(.62, .54, .46), smoothstep(.9, 0., low) * .6) * (.85 + .3 * wide);
  else if (stuff == ${wood}) { float at = flat_(b, a).x / .27; base *= mix(1., (.88 + .24 * hash(floor(at) + 2.)) * (1. - .6 * drawn((.5 - abs(fract(at) - .5)) * .27, .008, px)), there); gloss *= .8; }
  else if (stuff == ${PLANT}) { base *= .75 + .5 * wide; gloss = max(gloss, .32); }
  else if (stuff == ${GLAND}) { glow *= (.4 + .75 * wide) * (.55 + .5 * faced(v)); gloss = .6; }
}
#ifndef DIRECT
uniform highp sampler3D uDice;
float grain(vec3 x) { vec3 i = floor(x), f = x - i; return textureLod(uDice, (i + f * f * (3. - 2. * f) + .5) / ${DICE}., 0.).r; }
/** \`b\`: the spot on the building itself, in metres; \`a\`: which way its face looks; \`edge\`: how far it is to the next edge; \`up\`: how much it stands out in the end. */
void made(int stuff, vec3 b, vec3 a, vec3 v, float edge, float px, float there, float near, float seed, float low, float power, vec3 tone, inout vec3 base, inout float gloss, inout float metal, inout float glow, inout vec3 shine, inout float up) {
  a = abs(a); vec2 q = flat_(b, a); float fine = mix(.5, grain(b * 12.7 + seed * 5.), near), wide = mix(.5, grain(b * 2.1 + seed * 9.), near), rubbed = smoothstep(.04, .003, edge), wall = smoothstep(.6, .3, a.y);
  if (stuff == ${painted}) {
    vec2 size = vec2(1.06, .68); float id; vec2 f = laid(q / size + seed * 3., id), to = (.5 - abs(f)) * size; float room = smoothstep(.1, .12, edge);
    float seam = max(drawn(min(to.x, to.y), .009, px) * room, drawn(edge - .1, .007, px)), bolt = smoothstep(.016 + px * .5, .01, length(to - .06)) * room * min(1., .016 / px), streak = grain(vec3(q.x * 7., b.y * .8, seed * 9.)), chip = smoothstep(.66, .74, fine * .36 + grain(b * 37.) * .3 + rubbed * .42 * smoothstep(.35, .7, wide));
    base *= mix(1., .82 + .22 * id, room * there) * mix(1., (.76 + .3 * mix(wide, streak, wall)) * (.95 + .08 * fine), near); base = mix(base, base * .5 + vec3(.022, .02, .017), wall * (smoothstep(1.5, 0., low) * (.25 + .65 * streak) * .66 + room * smoothstep(.5, .8, streak) * smoothstep(-.1, .5, f.y) * .34) * near);
    base *= 1. - seam * .6 * there; base = mix(base, base * .6 + .035, bolt * .7 * near); base = mix(base, vec3(.3, .315, .34), chip * .8 * near); metal = max(metal, chip * .7 * near); gloss = mix(gloss * mix(1., .7 + .5 * streak, near), .6, chip * near); up = bolt * .004 - seam * .006 - chip * .0015 - rubbed * .01;
    // Here and there somebody is still at work behind a slit of a window.
    float pane = step(.84, id) * wall * smoothstep(.14, .15, edge) * smoothstep(px, -px, max(abs(f.x * size.x) - .2, abs(f.y * size.y) - .042)); shine += mix(vec3(1.05, .74, .42), tone, .35) * pane * (.45 + .55 * fract(id * 61.)) * power * mix(.5, 1., near); base *= 1. - pane * .8; up -= pane * .012;
  } else if (stuff == ${bare}) {
    float line = grain(vec3(b.x * 52., b.y * 4.6, b.z * 52.) + seed); base *= mix(1., (.76 + .34 * line) * (.76 + .44 * wide), near); base = mix(base, base * 1.6 + .035, rubbed * (.3 + .6 * fine) * near); base *= 1. - drawn(edge - .07, .006, px) * .5 * near; gloss *= mix(1., .66 + .5 * wide, near); up = -rubbed * .009;
  } else if (stuff == ${woven}) {
    float fold = grain(vec3(q.x * 5.6, q.y * .9, seed * 13.)), hem = drawn(edge - .04, .006, px); base *= mix(1., (.74 + .44 * fold) * (1. - .4 * hem), near); up = fold * .05;
  } else if (stuff == ${skin}) {
    // Something moves below it, and what runs through its veins shines a little.
    float vein = mix(.16, smoothstep(.075, .012, abs(grain(b * 2.2 + fine * .34 + 5.) - .5)), smoothstep(.015, .3, near)); base *= mix(1., .58 + .46 * wide + .36 * fine, near); base *= 1. - vein * .3; shine += tone * vein * (.13 + .06 * sin(uTime * 1.5 + wide * 9.)) * power; glow *= .72 + .5 * wide; gloss = max(gloss, .5); up = wide * .07 + fine * .012 - vein * .012;
  } else if (stuff == ${chitin}) {
    // Every ring lies over the next one.
    float r = fract(b.y * 1.9 + wide * 1.1 + fine * .1), lip = smoothstep(.16, 0., r), some = hash3(floor(b * 14.) + 7.), pit = smoothstep(.34, .14, length(fract(b * 14.) - .5)) * step(.62, some) * smoothstep(.02, .008, px) * near, sheen = pow(1. - faced(v), 3.);
    base *= mix(1., (.7 + .4 * fine) * (.78 + .36 * r) * (1. - lip * .42) * (1. - pit * .4), near); base = mix(base, base * 1.5 + vec3(.05, .04, .03), rubbed * .55 * near); base += vec3(.1, .055, .085) * sheen * .55; gloss = max(gloss, .5) * (1. - pit * .4); up = r * .034 - pit * .006;
  } else if (stuff == ${crystal}) {
    float inside = mix(.5, grain(b * 3.1 + v * 1.4 + seed * 4.), near), flaw = mix(.12, smoothstep(.05, .01, abs(grain(b * 1.9 - v * .9 + 8.) - .52)), smoothstep(.015, .3, near)); base *= mix(1., .55 + .7 * inside, near); glow *= (.5 + .85 * inside) * (.7 + .34 * faced(v)); shine += base * (flaw * .5 + smoothstep(.05, 0., edge) * .45) * mix(.6, 1., near); gloss = max(gloss, .8);
  } else if (stuff == ${ICE}) {
    // White with frost where the sky reaches it, blue and full of cracks inside.
    float inside = grain(b * 1.7 + v * .8 + seed * 4.), flaw = smoothstep(.045, .008, abs(grain(b * 1.25 - v * .5 + 8.) - .5)), frost = smoothstep(.45, .8, a.y * .75 + fine * .3 + wide * .2); base *= mix(1., .62 + .6 * inside, near); base += vec3(.1, .17, .22) * (flaw * .5 + smoothstep(.07, 0., edge) * .5) * near; base = mix(base, vec3(.6, .69, .77) * (.8 + .25 * fine), frost * .62); gloss = mix(.78, .25, frost); up = inside * .04 + frost * fine * .02;
  } else if (stuff == ${stone}) {
    float old = grain(b * .9 + seed * 5.);
    if (dot(base, vec3(.3, .5, .2)) > .36) {
      // Hewn: courses of blocks, none of them quite like the next.
      vec2 size = vec2(1.14, .47); float id; vec2 f = laid(q / size, id), to = (.5 - abs(f)) * size; float joint = drawn(min(to.x, to.y), .013, px) * smoothstep(.06, .08, edge), chip = smoothstep(.62, .72, fine * .66 + rubbed * .42), run = grain(vec3(q.x * 6., b.y * .7, seed * 3.)) * wall;
      base *= mix(1., (.86 + .2 * id) * (1. - joint * .55), there) * mix(1., (.82 + .28 * old) * (.9 + .16 * fine) * (1. - .26 * run), near); base = mix(base, base * 1.12, chip * .5 * near); up = -joint * .012 - chip * .012 + fine * .003 + (id - .5) * .01;
    } else {
      float crack = smoothstep(.034, .006, abs(grain(b * 1.45 + seed * 6. + 2.) + (fine - .5) * .13 - .47)); base *= mix(1., (.58 + .5 * wide + .22 * old) * (.8 + .4 * fine) * (1. - .6 * crack), near); base = mix(base, base * 1.45 + .012, rubbed * (.3 + .5 * fine) * near); up = wide * .06 + fine * .022 - crack * .035; gloss *= .6;
    }
  } else if (stuff == ${bone}) {
    float line = grain(vec3(b.x * 19., b.y * 2.2, b.z * 19.)); base *= mix(vec3(1), (.74 + .38 * line) * mix(vec3(.82, .72, .56), vec3(1.05), wide), near); base = mix(base, base * vec3(.62, .54, .46), smoothstep(.9, 0., low) * .6); up = line * .01;
  } else if (stuff == ${wood}) {
    float at = q.x / .27, grain = grain(vec3(q.x * 26., q.y * 1.7, floor(at) * 3.1 + seed)), gap = drawn((.5 - abs(fract(at) - .5)) * .27, .008, px); base *= mix(1., (.88 + .24 * hash(floor(at) + 2.)) * (1. - gap * .6), there) * mix(1., .62 + .62 * grain, near); up = grain * .008 - gap * .01; gloss *= .8;
  } else if (stuff == ${PLANT}) {
    float line = grain(vec3(b.x * 15., b.y * 1.5, b.z * 15.) + seed), spot = smoothstep(.62, .7, grain(b * 3.6 + 2.)) * smoothstep(.3, .7, a.y); base *= mix(1., (.68 + .42 * line) * (.8 + .36 * wide), near); base = mix(base, base * 1.35 + .03, spot * .5 * near); up = line * .02 + spot * .02; gloss = max(gloss, .32);
  } else if (stuff == ${GLAND}) {
    // It glows from within, through a skin with darker veins.
    float vein = smoothstep(.09, .01, abs(grain(b * 2.7 + fine * .3 + 3.) - .5)), face = faced(v); glow *= (.4 + .5 * wide + .25 * fine) * (1. - vein * .55 * near) * (.55 + .5 * face); gloss = .6; up = wide * .05 - vein * .01;
  } else if (stuff == ${light}) {
    // Pink is not loud here.
    float pink = max(0., min(base.r, base.b) - base.g); base = mix(base, vec3(dot(base, vec3(.3, .5, .2))), min(.6, pink * .9));
    // A lamp has a frame, and a long one is made of panes.
    vec2 g = q / vec2(.46, .62); float id = hash2(floor(g) + 5.), bar = drawn(min(.23 - abs(fract(g.x) - .5) * .46, .31 - abs(fract(g.y) - .5) * .62), .009, px) * smoothstep(.09, .13, edge), frame = smoothstep(0., .03 + px, edge); glow *= mix(1., (.35 + .65 * frame) * (1. - bar * .6) * (.8 + .3 * id), near) * (.74 + .28 * faced(v)); up = -(1. - frame) * .006;
  }
  up *= near;
}
/** What shots have left: soot, holes with a bright rim, dents. */
float dented(vec3 b, float wear, float seed) { vec3 g = b * 1.3 + seed * 5., cell = floor(g); float some = hash3(cell + 2.), d = length(fract(g) - .5 - (vec3(hash3(cell + 5.), hash3(cell + 9.), hash3(cell + 12.)) - .5) * .5); return smoothstep(.33, .06, d) * step(some, wear * .9); }
#endif
`
