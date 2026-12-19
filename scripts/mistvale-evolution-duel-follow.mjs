// Retrospective attribution for a sealed pair of continuations. Other
// decisions and the observed HP at each exchange are held fixed. A sum of
// differences in kill odds is not a victory probability or a causal effect.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {controls} from './mistvale-evolution-duel-book.mjs'
import {readGames} from './mistvale-evolution-duel-games.mjs'
import {validate} from './mistvale-evolution-fork-play.mjs'
import {duration} from './mistvale-evolution-duel-duration.mjs'

export const revision=version([import.meta.url,'mistvale-evolution-duel-duration.mjs'])
const epsilon=1e-8
const sum=(a,f)=>a.reduce((s,r)=>s+Number(f(r)),0)
const fraction=(count,n)=>n?count/n:null
const changed=e=>['dealt','taken','kill','loss'].some(k=>Math.abs(e[k])>epsilon)
const arms=['matrix','reset']

function setup(group){
  assert.ok(['train','test','hard'].includes(group),'Expected train, test or hard')
  // Require the paired receipt before opening controls, creating a directory
  // or taking a lock. Importing this file never requires a training archive.
  const games=readGames(group),{b,rows,receipt}=games
  const expected=b.rows.flatMap((r,j)=>r.events.length&&(group==='train'||!r.original.win)?[j]:[])
  assert.deepEqual(rows.map(t=>t.j),expected)
  const dir=join(games.dir,'duration',revision)
  const plan={revision,group,source:digest(receipt),offers:b.hash,controls:b.plan.key,
    paired:rows.length,arms,epsilon}
  return {games,dir,plan}
}

function analyze(M,games,record,row,arm){
  const {j,id,i,seat,players,terrain}=row
  const offer=games.b.rows[j].events[0],{point}=offer
  const a=point.options[arm][0]
  const f=arm==='matrix'?offer.features:offer.before
  if(a.kind!=='skill'){
    assert.equal(a.kind,'attack')
    assert.equal(f.attack,1)
    return null
  }
  const {kind,name}=M.skills[a.skill]
  assert.ok(['buff','debuff'].includes(kind)&&f[kind]===1)
  const {input,data,link}=packed(join(games.dir,'traces',j+'-'+arm+'.json.gz'))
  assert.equal(input,digest([record.base.hash,record.proof,[{point,arm}]]))
  assert.equal(link,digest([input,data]))
  assert.equal(link,row.links[arm])
  assert.deepEqual(validate(record.base,seat,point,arm,data),row[arm])
  const label=duration(M,record,data,point,arm)
  assert.ok(label&&label.affected.length===f.affected)
  const {gain,follow:offense,prevented,cost,power,duration:turns,spCost,healed,cleansed}=f
  assert.ok(Math.abs(gain-offense-prevented)<epsilon)
  const prior={gain,offense,prevented,cost,power,turns,spCost,healed,cleansed}
  // Static gain is the cast minus the spent-action counterfactual. Do not
  // subtract the opportunity cost a second time. Direct healing or cleansing
  // can also affect the static estimate; flag those cases separately.
  const comparable=!healed&&!cleansed
  const different=label.events.filter(changed)
  const noExchange=!label.events.length,unchanged=!noExchange&&!different.length
  const unused=comparable&&!different.length
  const delayedOnly=different.length>0&&different.every(e=>e.round>label.round)
  return {group:games.b.plan.group,id,i,j,seat,players,terrain,arm,kind,name:name.zh,
    original:row.original.hash,hash:data.hash,link,static:prior,...label,
    deviation:label.total.net-gain,noExchange,unchanged,unused,comparable,delayedOnly}
}

function describe(rows){
  const casts=rows.length,n=f=>sum(rows,f),unused=n(t=>t.unused)
  const totals=phase=>Object.fromEntries(['count','dealt','taken','net','kill','loss','lethal']
    .map(k=>[k,n(t=>t[phase][k])]))
  const clean=rows.filter(t=>t.comparable)
  return {casts,noExchange:n(t=>t.noExchange),unchanged:n(t=>t.unchanged),
    unused,unusedRate:fraction(unused,casts),delayedOnly:n(t=>t.delayedOnly),
    directlyAffected:casts-clean.length,skipped:n(t=>t.skipped),
    counters:n(t=>t.events.filter(e=>e.counter).length),
    staticGain:n(t=>t.static.gain),immediate:totals('immediate'),later:totals('later'),total:totals('total'),
    deviation:n(t=>t.deviation),positive:n(t=>t.total.net>epsilon),negative:n(t=>t.total.net< -epsilon),
    pure:{casts:clean.length,unusedRate:fraction(unused,clean.length),
      meanError:fraction(sum(clean,t=>t.deviation),clean.length),
      meanAbsoluteError:fraction(sum(clean,t=>Math.abs(t.deviation)),clean.length),
      overestimated:sum(clean,t=>t.deviation< -epsilon),underestimated:sum(clean,t=>t.deviation>epsilon),
      predictedButUnused:sum(clean,t=>t.static.gain>epsilon&&t.unused),
      missed:sum(clean,t=>t.static.gain<=epsilon&&t.total.net>epsilon)}}
}

export function summarize(rows){
  const by=key=>Object.fromEntries([...new Set(rows.map(key))].sort().map(k=>
    [k,describe(rows.filter(r=>key(r)===k))]))
  return {all:describe(rows),bySkill:by(r=>r.skill),byKind:by(r=>r.kind),
    byArm:by(r=>r.arm),byArmKind:by(r=>r.arm+'/'+r.kind),byArmSkill:by(r=>r.arm+'/'+r.skill)}
}

function examplesOf(rows){
  const choose=f=>rows.filter(t=>t.comparable&&f(t))
    .sort((a,b)=>Math.abs(b.deviation)-Math.abs(a.deviation)).slice(0,5)
    .map(t=>({id:t.id,j:t.j,seat:t.seat,arm:t.arm,round:t.round,offset:t.offset,
      caster:t.caster,target:t.target,skill:t.skill,name:t.name,predicted:t.static.gain,
      immediate:t.immediate.net,later:t.later.net,total:t.total.net,deviation:t.deviation,
      count:t.total.count,unused:t.unused,link:t.link}))
  return {predictedButUnused:choose(t=>t.static.gain>epsilon&&t.unused),
    missed:choose(t=>t.static.gain<=epsilon&&t.total.net>epsilon),
    delayedOnly:choose(t=>t.delayedOnly),overestimated:choose(t=>t.deviation< -epsilon),
    underestimated:choose(t=>t.deviation>epsilon)}
}
function report(dir,plan,rows){
  const examples=examplesOf(rows)
  const summary={group:plan.group,plan:digest(plan),hash:digest(rows),examples:digest(examples),
    stats:summarize(rows)}
  return {dir,plan,rows,examples,summary}
}

// Fast reader for downstream reporting. --verify additionally replays each
// recorded status cast from the opening and checks the full terminal result.
export function readFollow(group='train'){
  const {dir,plan}=setup(group)
  const get=name=>read(join(dir,name+'.json'))
  assert.deepEqual(plan,get('plan'))
  const out=report(dir,plan,get('rows'))
  assert.deepEqual(out.examples,get('examples'))
  assert.deepEqual(out.summary,get('summary'))
  return out
}

export function follow({group='train',verify=false}={}){
  const {dir,plan,games}=setup(group)
  const locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const M=runtime(),db=controls(group),rows=[]
    assert.equal(db.key,plan.controls)
    for(const row of games.rows){
      const record=db.rows[row.j]
      assert.equal(record.id,row.id)
      assert.deepEqual([record.proof.row.seat,record.base.hash,record.base.terrain],
        [row.seat,row.original.hash,row.terrain])
      for(const arm of arms){
        const item=analyze(M,games,record,row,arm)
        if(item)rows.push(item)
      }
    }
    const out=report(dir,plan,rows)
    write(dir,'rows',rows,locked)
    write(dir,'examples',out.examples,locked)
    write(dir,'summary',out.summary,locked)
    return out
  }finally{release()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{group:{type:'string'},verify:{type:'boolean'}}})
  const {dir,summary}=follow(values)
  const {group,hash,stats:{all,byArm}}=summary
  console.log(JSON.stringify({dir,group,hash,all,byArm}))
}
