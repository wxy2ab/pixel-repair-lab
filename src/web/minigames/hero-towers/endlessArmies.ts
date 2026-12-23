import { seeded } from './maps'
import { tx, type Difficulty, type Text, type WaveDef } from './types'

/** Troops in one group use the same road. Delays give faster troops a chance
 * to catch the heavy front line, or leave a window to break up a fusion. */
type Squad = [kind: string, delay: number, count?: number]
interface Order { name: Text; counter: Text; squad: Squad[]; veteran: Squad; guard: string; drop?: [number,number] }
const orders: Order[] = [
  {
    name: tx('重盾推进', 'Shield wall'),
    counter: tx('用快箭破格挡，让法师穿透盾阵。', 'Strip guards with arrows, then use magic against the shields.'),
    squad: [['knight',0,2],['ironvanguard',.8],['absorbguard',1.6]], veteran:['aegis',0], guard:'knight',
  },
  {
    name: tx('翼骑俯冲', 'Diving lancers'),
    counter: tx('留出对空火力，打断翼骑的加速号令。', 'Keep air cover ready and interrupt the lancer’s rally.'),
    squad: [['gargoyle',0],['cloudlancer',.9],['bat',1.7,2]], veteran:['wyvern',.4], guard:'gargoyle',
  },
  {
    name: tx('熔岩合流', 'Molten confluence'),
    counter: tx('先杀前面的泥怪，别让火怪追上它。', 'Kill the leading mudling before the emberling catches up.'),
    squad: [['mudling',0],['emberling',2.4],['hexhunter',1],['orc',.3]], veteran:['magmabrute',0], guard:'ironvanguard',
  },
  {
    name: tx('帷幕射阵', 'Veiled volley'),
    counter: tx('用物理攻击击破猎法者，眩晕专注中的弩手。', 'Shoot the hunter with physical attacks and stun focused archers.'),
    squad: [['orc',0],['crossbow',.6,2],['hexhunter',1.5]], veteran:['wardweaver',1], guard:'crossbow',
  },
  {
    name: tx('净火攻城', 'Cleansing siege'),
    counter: tx('趁号手蓄力时打断，随后点燃石像身后的部队。', 'Interrupt the horn, then burn the troops behind the golem.'),
    squad: [['golem',0],['siegecaller',1.2],['legionary',1.9,2]], veteran:['hurler',.5], guard:'orc',
  },
  {
    name: tx('疾风突阵', 'Gale charge'),
    counter: tx('先控住风旗先锋，给狼群经过的弯道留减速。', 'Stop the banner carrier and slow the pack on the bend.'),
    squad: [['windbanner',0],['wolf',1.7,2],['boarrider',.6]], veteran:['drummer',0], guard:'boarrider',
  },
  {
    name: tx('再生护卫', 'Regenerating guard'),
    counter: tx('打断净化，用灼烧或毒伤压制再生。', 'Interrupt the cleanse and suppress regeneration with burns or poison.'),
    squad: [['troll',0],['medic',.9],['bloodlord',.4],['orc',1]], veteran:['mosshulk',0], guard:'troll',
  },
  {
    name: tx('亡者归阵', 'Grave host'),
    counter: tx('先击杀召唤师，再清理不断增援的骷髅。', 'Focus the conjurer before clearing the summoned skeletons.'),
    squad: [['skeleton',0,2],['summoner',.7],['wraith',1.9]], veteran:['warlock',.9], guard:'wraith',
  },
  {
    name: tx('断法重锤', 'Arcane blockade'),
    counter: tx('先用单体火力点掉折域术士，再集火投掷巨人。', 'Pick off the weaver with direct hits, then target the hurler.'),
    squad: [['hurler',0],['wardweaver',.8],['terracotta',1.1,2]], veteran:['hexhunter',1.2], guard:'terracotta',
  },
  {
    name: tx('暮影狂袭', 'Dusk assault'),
    counter: tx('让督军掉到半血后再交眩晕，阻止战吼。', 'Save the stun for the marshal’s warcry below half health.'),
    squad: [['duskmarshal',0],['ironvanguard',.5],['orc',1,2]], veteran:['siegecaller',1], guard:'bloodlord',
  },
  {
    name: tx('雷狱疾行', 'Storm runners'),
    counter: tx('雷抗前排掩护冲锋，换用火焰并封住路口。', 'Use fire on the shock-resistant front and block the junction.'),
    squad: [['stormchief',0],['absorbguard',.7],['boarrider',1.5,2]], veteran:['windbanner',0], guard:'knight',
  },
  {
    name: tx('破阵蛛潮', 'Brood breach'),
    counter: tx('蛛群抗毒又会分裂，留范围火力清小蜘蛛。', 'Use area attacks on the hatchlings of poison-resistant spiders.'),
    squad: [['drummer',0],['spider',1,2],['tidepriest',.6]], veteran:['aegis',0], guard:'skeleton',
  },
]

// Late raids keep a supporting squad on the road. Only the guards parachute
// in, and the transport always telegraphs their landing before they can act.
const raid: Order = {
  name: tx('敌后空降', 'Behind the lines'),
  counter: tx('后段留拦截，空降弩手落地后立刻贴身打断专注。', 'Keep blockers in reserve and engage the dropped archers before they focus.'),
  squad:[['boarrider',0,2],['windbanner',0],['drummer',1]], veteran:['ironvanguard',.6],
  guard:'crossbow', drop:[.34,.5],
}
const breach: Order = {
  name: tx('封塔突围', 'Tower lockdown'),
  counter: tx('集火封塔的暗巫，再用快箭击破折域术士。', 'Focus the tower-disabling warlock, then shoot the weaver.'),
  squad:[['aegis',0],['wardweaver',1],['warlock',1.4],['siegecaller',1.8]], veteran:['absorbguard',.4],
  guard:'wraith',
}
const ambush: Order = {
  name: tx('飞骑夹攻', 'Sky pincer'),
  counter: tx('翼骑正面突击，骑手在中段空降。留住减速保护城门。', 'Lancers lead as boar riders drop halfway down the road. Save slows for the gate.'),
  squad:[['wyvern',0],['cloudlancer',.7],['gargoyle',.5,2]], veteran:['hexhunter',0],
  guard:'boarrider', drop:[.38,.54],
}

// The old quadratic reaches 34.36× by wave 100. Keep space for more bodies,
// coordinated casts and bosses, then keep climbing beyond the first century.
export function endlessHealth(number: number) {
  const n = number - 1
  return 1 + .045 * n + .00068 * n * n
}

// Pay for the first specialisations sooner. Crowded late waves already supply
// a large bounty, especially where a formation spawns more units.
export function endlessPay(number: number, difficulty: Difficulty) {
  // Prevent denser hard and expert columns from becoming a gold bonus.
  const density = difficulty === 'expert' ? .13 : difficulty === 'hard' ? .06 : 0
  const discount = density * Math.min(1, Math.max(0, (number - 30) / 40))
  return Math.max(.42, 1.35 - .0115 * Math.max(0, number - 12)) * (1 - discount)
}

/** A seed fixes a deck, not a single repeating boss escort. Draw a different
 * combination each round; adding an order never rerolls the map or the boss. */
export function deployOrders(def: WaveDef, number: number, seed: number, lanes: number, lead: number, scale: number) {
  const available = number < 31 ? 8 : orders.length
  const rng = seeded(seed ^ Math.imul(1 + Math.floor((number - 21) / available), 0x4e671))
  const deck = orders.slice(0, available)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = deck[i]
    deck[i] = deck[j]
    deck[j] = swap
  }
  const waves = number < 36 ? 1 : number < 61 ? 2 : number < 86 ? 3 : number < 111 ? 4 : 5
  const start = (number - 21) % available
  const attacks = Array.from({ length:waves }, (_, i) => deck[(start + i) % available])
  // Give each new tactic a predictable debut, then weave it into changing
  // squads. Never take the lead slot away from the seeded rotation.
  if (number >= 91 && number % 5 === 1) attacks[waves-1] = ambush
  else if (number >= 71 && (number === 71 || number % 5 === 2)) attacks[waves-1] = breach
  else if (number >= 51 && (number % 5 === 1 || number % 5 === 4)) attacks[waves-1] = raid
  const first = attacks[0]
  // On boss waves the escorts close ranks, with simultaneous pressure on two roads.
  const interval = number % 5 === 0 ? 4 : number % 5 === 4 ? 5.5 : 23 / Math.max(1, waves - 1)
  def.plan = {
    name: first.name, counter: first.counter,
    attacks: attacks.map(({ name, counter }, i) => ({
      name, counter, path: (lead + i) % lanes, delay: 2 + i * interval,
    })),
  }
  // Infantry fills the remaining slots, so a new officer never causes a
  // headcount spike. Spread the largest ranks between successive assaults.
  const total = Math.min(96, Math.floor((number - 2) * .85)) + Math.floor(Math.max(0, number - 20) * 2.15 * scale)
  const veteran = number >= 46
  for (const [i, attack] of attacks.entries()) {
    const {path, delay:t} = def.plan.attacks[i]
    let left = Math.ceil((total - i) / waves)
    for (const [kind, delay, count = 1] of veteran ? [...attack.squad, attack.veteran] : attack.squad) {
      def.groups.push({ kind, path, count, gap:.65, delay:t + delay })
      left -= count
    }
    // Convert a few of the light ranks into regular guards that complement
    // this order. These units pay full bounty and use their own abilities.
    if (number >= 41) {
      // Mounted drops can take two gate lives each. Start with three riders
      // and add one per appearance instead of landing a full file immediately.
      const count = attack === ambush ? Math.min(7, 3 + Math.floor((number - 91) / 5))
        : Math.min(8, 1 + Math.floor((number - 41) / 10))
      def.groups.push({ kind:attack.guard, path, count, delay:t + .65, gap:.8,
        ...(attack.drop ? {drop:attack.drop} : {ranks:2}) })
      left -= count
    }
    const infantry = ['pikeling','scarab','gremlin','rat','slime']
    const kind = infantry[(number + i + lead) % infantry.length]
    def.groups.push({ kind, path, count:left, gap:.52, ranks:6, delay:t + 1.8, horde:true })
  }
}
