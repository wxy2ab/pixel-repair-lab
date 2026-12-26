// What a spell leaves on the ground while it lasts: burning earth, a bog of poison, a well that swallows the light, ice, briars and
// hallowed ground. One shader paints them all in one draw call, in flat tones and hard edges like the rest of the world. Each ends
// where the spell ends, so the picture tells the true reach.
import * as THREE from 'three'
import { Marks } from './enemyVfx'

const KIND: Record<string, number> = { poison: 1, darkblast: 2, frostnova: 3, roots: 4, sanctuary: 5, eclipse: 6 }
/** Colour of whatever rises from a field, or fire. */
export const RISES: Record<string, string> = { poison: '#8fae4a', darkblast: '#9b7cf0', frostnova: '#bfe6fa', roots: '#8fae5e', sanctuary: '#ffe7a0', eclipse: '#a88cff' }

const paint = `
  varying vec2 p;
  varying vec4 data;
  varying vec3 ink;
  float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 q){
    vec2 i = floor(q), f = fract(q);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y);
  }
  // x: distance to the nearest seed, y: distance to the border with the next one, zw: that seed.
  vec4 cells(vec2 q){
    vec2 i = floor(q), best = vec2(0.);
    float a = 9., b = 9.;
    for (int u = -1; u <= 1; u++) for (int v = -1; v <= 1; v++) {
      vec2 g = i + vec2(float(u), float(v)), s = g + .15 + .7 * vec2(hash(g), hash(g + 37.));
      float d = distance(q, s);
      if (d < a) { b = a; a = d; best = s; } else if (d < b) b = d;
    }
    return vec4(a, b - a, best);
  }
  void main(){
    float r = length(p);
    if (r > 1.) discard;
    float kind = floor(data.x + .5), seed = data.y, t = data.z;
    float aa = clamp(fwidth(r) * 1.2, .006, .06), a = atan(p.y, p.x);
    vec2 rim = p / max(r, .001);
    float edge = .9 + .1 * noise(rim * 2.7 + seed);
    float body = 1. - smoothstep(edge - aa, edge, r), alpha = 0.;
    vec3 col = vec3(0.);
    if (kind < .5) {
      // Burning earth: soot, with embers glowing in the cracks.
      float gap = cells(p * 3.4 + seed).y;
      float heat = (1. - smoothstep(.05, .2, gap)) * (.5 + .6 * noise(p * 4. + vec2(t * 1.1, -t * .8))) * (1. - smoothstep(.45, .92, r / edge));
      vec3 glow = heat > .62 ? vec3(1., .74, .22) : vec3(.95, .24, .03);
      float lit = smoothstep(.22, .3, heat);
      col = mix(vec3(.045, .026, .022), glow, lit);
      alpha = (1. - smoothstep(edge * .72, edge, r)) * mix(.62, 1., lit);
    } else if (kind < 1.5) {
      // A bog: murky, with scum turning on it and bubbles that swell and burst.
      edge -= .035 + .035 * sin(a * 5. + t * 1.7 + seed);
      body = 1. - smoothstep(edge - aa, edge, r);
      float turn = noise(p * 2.6 + vec2(t * .28, seed)) + .5 * noise(p * 6. - t * .22);
      col = turn > .92 ? vec3(.33, .4, .1) : turn > .7 ? vec3(.2, .27, .07) : vec3(.12, .18, .05);
      vec4 c = cells(p * 4.2 + seed);
      float grow = fract(t * .55 + hash(c.zw)), size = .3 * sqrt(grow), ring = abs(c.x - size);
      if (length((c.zw - seed) / 4.2) < edge - .12) col = mix(col, vec3(.56, .64, .24), (1. - smoothstep(.03, .03 + aa * 4., ring)) * (1. - grow));
      col = mix(vec3(.05, .08, .02), col, 1. - smoothstep(edge - .07, edge - .07 + aa, r));
      alpha = body * .82;
    } else if (kind < 2.5) {
      // A well: arms wind into a black middle.
      float arm = sin(a * 3. + log(r + .04) * 5.5 + t * 5.5);
      col = r < .17 ? vec3(.004, .002, .012) : arm > .72 ? vec3(.47, .33, .9) : arm > .1 ? vec3(.15, .07, .4) : vec3(.04, .016, .12);
      alpha = (1. - smoothstep(.93 - aa, .93, r)) * mix(.88, arm > .1 ? .8 : .3, smoothstep(.5, .92, r));
    } else if (kind < 3.5) {
      // Sheets of ice, each tilted a little differently, broken off at the rim.
      vec4 c = cells(p * 3.6 + seed);
      float in0 = length((c.zw - seed) / 3.6);
      col = mix(vec3(.3, .55, .76), vec3(.78, .92, 1.), hash(c.zw + 3.));
      col = mix(vec3(.95, .99, 1.), col, smoothstep(.03, .03 + aa * 3., c.y));
      alpha = in0 < .86 ? .8 * (1. - smoothstep(1. - aa, 1., r)) : 0.;
    } else if (kind < 4.5) {
      // Briars creeping round in a spiral over dark moss.
      float turn = a / 6.2831853 * 5. + r * 1.9 + .13 * sin(r * 17. + seed);
      float off = abs(fract(turn) - .5) / 5. * 6.2831853 * r;
      float thorn = .055 + .05 * smoothstep(.62, 1., abs(fract(r * 8. + floor(turn) * .37) * 2. - 1.));
      float vine = (1. - smoothstep(thorn - aa, thorn, off)) * step(.12, r) * body;
      col = mix(vec3(.05, .075, .025), off < .024 ? vec3(.34, .46, .16) : vec3(.15, .24, .07), vine);
      alpha = max(vine * .96, body * .42);
    } else if (kind < 5.5) {
      // Hallowed ground: a wheel of light turning slowly inside two rims.
      float spoke = abs(fract(a / 6.2831853 * 8. + t * .06) - .5) / 8. * 6.2831853 * r;
      float ray = (1. - smoothstep(.034, .034 + aa, spoke * (1. + r))) * step(.24, r) * step(r, .7);
      float ring = max(1. - smoothstep(.016, .016 + aa, abs(r - .965)), 1. - smoothstep(.011, .011 + aa, abs(r - .76)));
      float mark = max(ring, max(ray, 1. - smoothstep(.013, .013 + aa, abs(r - .2))));
      col = mix(vec3(.95, .66, .24), vec3(1., .93, .68), mark);
      alpha = max(.24 + .08 * sin(t * 2.6), mark * .92) * (1. - smoothstep(1. - aa, 1., r));
    } else {
      // Eclipse: a black disc inside its corona.
      float flare = .84 + .13 * noise(rim * 3.4 + vec2(t * .9, -t * .6));
      col = r < .76 ? vec3(.008, .004, .022) + vec3(.05, .025, .13) * step(.55, noise(p * 3. + t * .35)) : r < .81 ? vec3(.86, .8, 1.) : vec3(.36, .22, .82);
      alpha = r < .81 ? .86 : (1. - smoothstep(flare - aa, flare, r)) * .85;
    }
    gl_FragColor = vec4(col, alpha * data.w);
    #include <colorspace_fragment>
  }
`

interface Zone { id: number; x: number; z: number; r: number; t: number; dur: number; fx: string }
export class Fields {
  private readonly marks = new Marks(48, true, null, paint)
  private readonly tone = new THREE.Color(1, 1, 1)
  get mesh() { return this.marks.mesh }

  constructor() { this.marks.mesh.renderOrder = 2; this.marks.mesh.name = 'Lasting spells' }
  draw(zones: readonly Zone[]) {
    this.marks.begin()
    zones.forEach((z, i) => {
      const k = z.t / z.dur
      this.marks.put(this.tone, z.x, .06 + i * .002, z.z, z.r * Math.min(1, .6 + z.t * 3), KIND[z.fx] ?? 0, z.id % 97 * 1.37, z.t, Math.min(1, z.t * 8 + .2) * (k > .82 ? (1 - k) / .18 : 1))
    })
    this.marks.end()
  }
  dispose() { this.marks.dispose() }
}
