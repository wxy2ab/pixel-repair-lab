// A fixed control group lets old and new versions face the same opponents.
// Run from the repository root. --dir <path> loads a separate game snapshot.
// --samples <n> repeats each balanced schedule. --json prints all breakdowns.
// --specialists runs the separate expansion and positional trials.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

export async function loadRules(dir = 'games/mistvale') {
  for (const name of ['campaign','units','creatures','abilities','heroes','studies','items','economy','engine']) {
    await import(pathToFileURL(resolve(dir,name+'.js')))
  }
  return globalThis.MV
}

// A leading ! selects the Duskborn version of a shared type regardless of seat.
const mages = ['mage','!mage','runist','siren','tempest']
const bows = ['archer','!archer','thornbow']
const healers = ['priest','!priest','dryad','coral','sunwing']
const melee = ['infantry','!infantry','rider','!rider','groveblade','stag','ironwall','miner',
  'smith','tidelance','turtle','falcon','gryphon']
const roster = [...mages,...bows,...healers,...melee]
const family = id => mages.includes(id) ? 'caster' : bows.includes(id) ? 'bow' : healers.includes(id) ? 'healer' : 'melee'
const packages = {
  bare: {},
  gear: { gear:true },
  support: { support:true },
  learned: { learned:true },
  combined: { gear:true, support:true, learned:true },
}
// Two independent base-rank trials keep the three ranks equally weighted
// while testing all four pairings of the promoted branches.
const ranks = [[0,0],[0,0],[1,1],[1,2],[2,1],[2,2]]
const maps = [
  ['plain','.'], ['forest','f'], ['hill','h'], ['bridge','b'], ['wall','c'],
  ['village','v'], ['keep','k'], ['range3','.'], ['slope','.'], ['screen','.'],
]
function arena(M,name,code,from=code) {
  const tiles = Array(8).fill(code.repeat(8))
  tiles[2] = from.repeat(8)
  const chapter = M.chapters.push({
    w:8,h:8,tiles,layers:[{z:0,tiles,w:8,h:8}],mission:'commander',gold:[0,0],limit:20,
    portals:[],loot:[],treasure:{x:0,y:0,z:0},recruits:[],veterans:[],spawns:[],
  })-1
  return { name, chapter }
}
export const arenas = M=>maps.map(([name,code])=>arena(M,name,code,name==='slope'?'h':code))

function play(M,s,action) {
  const events = M.act(s,action)
  if (!events) throw Error('Illegal order: '+JSON.stringify({seed:s.seed,round:s.round,side:s.side,action,units:s.units}))
  return events
}

function fighter(M,s,id,side,branch,field,kit) {
  const type = id.replace('!','')
  const twilight = M.twilightType(type) && id.startsWith('!') !== Boolean(side)
  const gap = field==='range3'?3:field==='contact'?1:2
  const point = field==='screen' ? {x:2+2*side,y:3} : {x:2,y:2+side*gap}
  const u = M.spawn(s,{type,side,twilight,branch,...point,z:0})
  // spawn derives the flag from campaign identity. Here both allegiances
  // fight on either seat, including Duskborn against other Duskborn.
  if (twilight) u.twilight = true
  const magic = !!M.stats(u).attacks[0].magic
  if (kit.gear) u.gear = magic ? 'moonquartz' : 'keenlens'
  if (kit.learned) {
    const candidates = magic ? ['cinderfall','skybolt'] : ['swiftshot','impact']
    const stats = M.affinities(u)
    u.learned = candidates.filter(skill => Object.entries(M.skills[skill].need).every(([k,n])=>stats[k]>=n))
  }
  return u
}

function order(M,s,u,v,attackIndex) {
  const attack = {kind:'attack',id:u.id,target:v.id,attack:attackIndex}
  // Close only as far as needed to use the primary weapon. Both sides
  // follow the same movement policy, with no retreat or kiting.
  const reach = M.stats(u).attacks[attackIndex].reach
  if (M.distance(u,v)>reach) {
    play(M,s,{kind:'move',id:u.id,x:u.x,y:v.y+Math.sign(u.y-v.y)*reach})
  }
  if (!u.learned?.length) return attack
  const p = M.preview(s,u.id,v.id,attackIndex)
  const odds = M.exchangeOdds(u,v,p)
  let best = odds.dealt + 30*odds.kill - .5*(odds.taken + 30*odds.loss)
  let action = attack
  for (const skill of u.learned) {
    const cast = M.skillPreview(s,u.id,skill,v.id)
    if (!cast?.damage) continue
    const score = cast.expected + 30*cast.killChance
    if (score>best) {
      action = {kind:'skill',id:u.id,target:v.id,skill}

      best = score
    }
  }
  return action
}

export function duel(M,{arena,left,right,branches,seed,first,phase,mode,magic=false,ally}) {
  const kit = packages[mode]
  const s = M.newGame(arena.chapter,seed)
  const pair = [left,right].map((id,i)=>fighter(M,s,id,i,branches[i],arena.name,kit))
  const attacks = [magic?M.stats(pair[0]).attacks.findIndex(a=>a.magic):0,0]
  if (ally) M.spawn(s,{type:'infantry',side:0,z:0,...ally})
  if (arena.name==='screen') {
    // Two equally short rays cross here. Both shooters have one friendly
    // guard on a different ray. Only ranged-vs-ranged duels use this field.
    for (const side of [0,1]) M.spawn(s,{type:'infantry',side,x:3,y:2+side,z:0})
  }
  s.side = first
  s.round = phase + (kit.support?1:2)
  if (kit.support) {
    // Give each side a real preparation turn, so SP, durations, and expiry
    // are handled by the engine. Leaders do not attack or heal.
    for (let i=0;i<2;i++) {
      const u = pair[s.side], skill = M.stats(u).attacks[0].magic ? 'manaflow' : 'whetstone'
      const leader = M.spawn(s,{side:u.side,type:'leader',x:u.x,y:u.y+(u.side?1:-1),z:0})
      leader.learned = [skill]
      play(M,s,{kind:'skill',id:leader.id,skill,target:u.id})
      play(M,s,{kind:'end'})
    }
  }
  if ((kit.learned || kit.support) && !M.validStudies(s)) throw Error('Invalid course loadout')
  const rows = pair.map(u=>({hp:u.hp,dealt:0,received:0,strikes:0,hits:0,crit:0,perfect:0,counters:0,casts:0,skillDamage:0}))
  for (let turn=0;turn<16;turn++) {
    const u = pair[s.side], v = pair[1-s.side]
    const events = play(M,s,order(M,s,u,v,attacks[s.side]))
    for (const e of events) {
      if (e.kind!=='strike' && e.kind!=='skill') continue
      const i = e.id===pair[0].id ? 0 : 1
      const row = rows[i]
      if (e.kind==='strike') {
        row.strikes++
        if (e.damage) row.hits++
        if (e.id!==u.id) row.counters++
        if (e.impact==='crit') row.crit++
        if (e.impact==='precision') row.perfect++
      } else {
        row.casts++
        row.skillDamage+=e.damage
      }
      if (!turn) {
        row.dealt += e.damage
        rows[1-i].received += e.damage
      }
    }
    if (!u.hp || !v.hp) break
    play(M,s,{kind:'end'})
  }
  for (const i of [0,1]) {
    rows[i].win = Number(!pair[1-i].hp)
    rows[i].draw = Number(!!pair[0].hp && !!pair[1].hp)
  }
  return rows
}

const totals = () => ({n:0,win:0,draw:0,dealt:0,received:0,strikes:0,hits:0,crit:0,perfect:0,counters:0,casts:0,skillDamage:0})
function add(group,key,row) {
  const t = group[key] ??= totals()
  t.n++
  for (const k in row) if (k!=='hp') t[k] += row[k]
}
function percent(part,total) {
  return total ? +(100*part/total).toFixed(2) : 0
}
function describe(t) {
  return {n:t.n,win:percent(t.win,t.n),draw:percent(t.draw,t.n),
    dealt:+(t.dealt/t.n).toFixed(2),taken:+(t.received/t.n).toFixed(2),
    hit:percent(t.hits,t.strikes),critical:percent(t.crit,t.hits),perfect:percent(t.perfect,t.hits),
    counters:t.counters,casts:t.casts,skillDamage:t.skillDamage}
}

// Hash complete inputs before the engine's LCG. Adjacent LCG seeds have
// nearly identical first rolls. Share streams across builds and loadouts.
function seedFor(index) {
  let n = Math.imul(index+1,0x9e3779b1)
  n = Math.imul(n ^ n>>>16,0x85ebca6b)
  n = Math.imul(n ^ n>>>13,0xc2b2ae35)
  return (n ^ n>>>16)>>>0
}
export function simulate(M,{samples=1,modes=Object.keys(packages),fields=arenas(M)}={}) {
  if (!Number.isSafeInteger(samples) || samples<1) throw RangeError('Expected a positive integer for --samples')
  const result = {}
  for (const mode of modes) {
    if (!Object.hasOwn(packages,mode)) throw Error('Unknown mode '+mode)
    const overall = {}, direct = {}, positions = {}, troops = {}, byBranch = {}, byTarget = {}
    let count = 0
    for (let x=0;x<roster.length;x++) for (let y=0;y<roster.length;y++) {
      const left = roster[x], right = roster[y]
      const kinds = [family(left),family(right)]
      const twoRanged = kinds.includes('caster') && kinds.includes('bow')
      for (const arena of fields) {
        // The screen drill has occupied central hexes. Keep it out of the
        // all-opponents pool and use it exclusively to measure interception.
        const screened = arena.name==='screen'
        if (screened && !twoRanged) continue
        for (const branches of ranks) for (let first=0;first<2;first++) for (let phase=0;phase<4;phase++) {
          for (let sample=0;sample<samples;sample++) {
            const seed = seedFor(count++)
            const rows = duel(M,{arena,left,right,branches,seed,first,phase,mode})
            for (let i=0;i<2;i++) {
              const id = i===0 ? left : right
              const other = i===0 ? right : left
              const kind = kinds[i], row = rows[i]
              if (!screened) {
                add(overall,kind,row)
                add(troops,id,row)
                add(byBranch,id+':'+branches[i],row)
                if (kind==='caster' || kind==='bow') {
                  const role = M.formation({type:other.replace('!',''),branch:branches[1-i]})
                  add(byTarget,kind+' vs '+role,row)
                }
              }
              if (twoRanged) {
                if (!screened) add(direct,kind,row)
                if (kind==='caster') add(positions,arena.name,row)
              }
            }
          }
        }
      }
    }
    const summarize = table=>Object.fromEntries(Object.entries(table).map(([name,t])=>[name,describe(t)]))
    result[mode] = {count, overall:summarize(overall), direct:summarize(direct), positions:summarize(positions),
      troops:summarize(troops), byBranch:summarize(byBranch), byTarget:summarize(byTarget)}
  }
  return result
}

// Expansion tests use only the original defenders. First hold starting
// terrain constant, then pair an opening with its tactical alternative.
export function specialists(M,samples=1) {
  if (!Number.isSafeInteger(samples) || samples<1) throw RangeError('Expected a positive integer for --samples')
  const fields = arenas(M).filter(f=>['plain','forest','hill','bridge','wall','range3'].includes(f.name))
  const summary = {}, tactics = {}
  let count = 0
  for (const left of M.specialistUnits) {
    const row = {}
    let index = 0
    for (const right of roster) for (const field of fields) for (const first of [0,1]) {
      for (let phase=0;phase<4;phase++) for (let branch=0;branch<3;branch++) for (let sample=0;sample<samples;sample++) {
        const seed = seedFor(index++)
        const role = M.formation({type:right.replace('!',''),branch})
        const outcome = duel(M,{arena:field,left,right,branches:[branch,branch],seed,first,phase,mode:'bare'})[0]
        count++
        for (const key of ['overall','rank'+branch,'vs '+role,field.name]) add(row,key,outcome)
      }
    }
    summary[left] = {
      race:M.clans[M.clanOf({type:left,side:0})].name.zh,
      troop:M.stats({type:left,side:0}).name.zh, n:row.overall.n,
      ...Object.fromEntries(Object.entries(row).map(([key,t])=>[key,percent(t.win,t.n)])),
    }
  }
  const field = (from='.',to='.',gap=2)=>arena(M,gap===1?'contact':'plain',to,from)
  const plain = field(), contact = field('.','.',1)
  const nearMe = {x:2,y:1}, nearTarget = {x:3,y:4}
  const drills = [
    ['outrider', plain, plain, {}, {ally:nearTarget}],
    ['lamplancer', contact, contact, {}, {magic:true}, 'armor'],
    ['wispwing', plain, plain, {ally:{x:2,y:5,side:1}}, {}],
    ['gravepike', contact, contact, {}, {ally:nearMe}],
    ['briarbow', plain, field('f')],
    ['rootcaller', contact, field('f','.',1), {}, {}, 'armor'],
    ['boltguard', plain, field('h'), {}, {}, 'wing'],
    ['cinderseer', contact, field('h','.',1), {}, {}, 'armor'],
    ['reefbow', plain, field('w')],
    ['foamrider', contact, field('w','.',1)],
    ['skybow', field('.','h'), field('w','h')],
    // Here the fighter is a Sailbow. Move a Wind Guard behind it, off the ray.
    ['windward', plain, plain, {}, {ally:{...nearMe,type:'windward'}}, 'bow'],
  ]
  for (const [id,before,after,base,variant,targetRole] of drills) {
    const left = id==='windward'?'skybow':id
    const pair = {}
    let index = 0
    for (const right of roster) for (let branch=0;branch<3;branch++) {
      if (targetRole && M.formation({type:right.replace('!',''),branch})!==targetRole) continue
      for (const first of [0,1]) for (let phase=0;phase<4;phase++) for (let sample=0;sample<samples;sample++) {
        const options = {left,right,branches:[branch,branch],seed:seedFor(index++),first,phase,mode:'bare'}
        add(pair,'base',duel(M,{...options,arena:before,...base})[0])
        add(pair,'variant',duel(M,{...options,arena:after,...variant})[0])
        count+=2
      }
    }
    tactics[id] = { target:targetRole??'all', pairs:index,
      before:percent(pair.base.win,index), after:percent(pair.variant.win,index),
      openerBefore:describe(pair.base).dealt, openerAfter:describe(pair.variant).dealt,
      takenBefore:describe(pair.base).taken, takenAfter:describe(pair.variant).taken }
  }
  return {count,summary,tactics}
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const {values} = parseArgs({options:{dir:{type:'string'},samples:{type:'string',default:'1'},
    mode:{type:'string'},json:{type:'boolean'},specialists:{type:'boolean'}}})
  const M = await loadRules(values.dir)
  const report = values.specialists ? specialists(M,Number(values.samples))
    : simulate(M,{samples:Number(values.samples),modes:values.mode?.split(',')})
  if (values.json) console.log(JSON.stringify(report))
  else if (values.specialists) {
    console.log(report.count,'duels. Win rates in percent. Opener damage includes counters.')
    console.table(report.summary)
    console.table(report.tactics)
  }
  else for (const [mode,data] of Object.entries(report)) {
    console.log(mode, data.count, 'duels. Win, draw, hit, critical and perfect are percentages.')
    console.table({...data.overall, 'caster vs bow':data.direct.caster, 'bow vs caster':data.direct.bow})
    console.table(data.positions)
  }
}
