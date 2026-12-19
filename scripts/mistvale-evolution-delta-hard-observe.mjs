// Command-level postmortems. Read only after a complete pass. These
// events are excluded from the input of the real-time controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {follow} from './mistvale-evolution-bay-timing-failure.mjs'
import {book,read} from './mistvale-evolution-delta-hard-index.mjs'
import {home,id} from './mistvale-evolution-delta-hard-games.mjs'

const revision=version([import.meta.url,...['delta-hard-index','bay-timing-failure','bay-data',
  'toll-eval-control','toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function metrics(M,map,d,seat,name){
  const src={proof:{row:{seat,config:map.config,terrain:map.terrain}}}
  const result=follow(M,src,d,{choice:{q:{launch:1}},launch:1},name)
  const {lord,own,incoming,out,rounds}=result,alive=out??rounds
  // Identify replenishments that precede a strike by the same side.
  const opponents=new Set(incoming.map(t=>t.actor))
  const events=incoming.map(e=>{
    let j=e.offset-1,refills=0,horns=0
    while(j>=0){
      const [k,r,a]=d.trace[j--]
      if(k!==e.actor||r!==e.round||a.kind==='end')break
      if(a.kind==='use'&&['tailwind','elixir'].includes(a.item))refills++
      if(a.kind==='use'&&['skyhorn','hourglass'].includes(a.item))horns++
    }
    return {...e,refills,horns}
  })
  const early=events[0]?.round??null,hit=own[0]?.round??null
  return {name,hash:result.hash,won:result.win,timeout:result.timeout,rounds,alive,lord,early,hit,
    kills:own.filter(e=>e.removed).length,multiple:opponents.size>1,
    horn:events.some(e=>e.horns>0),refill:events.some(e=>e.refills>0),
    incoming:events,own,removed:result.removed}
}
const count=(rows,f)=>rows.filter(f).length
export function summarize(rows){
  const range=rows.map(t=>t.alive).sort((a,b)=>a-b)
  return {n:rows.length,wins:count(rows,t=>t.won),timeout:count(rows,t=>t.timeout),
    medianAlive:range[Math.floor(range.length/2)]??null,
    reached:count(rows,t=>t.hit!==null),enemyKilled:count(rows,t=>t.kills),killThenLose:count(rows,t=>t.kills&&!t.won),
    noAttack:count(rows,t=>!t.hit),third:count(rows,t=>t.third>0),multiple:count(rows,t=>t.multiple),
    firstSeven:count(rows,t=>t.early===7),firstNine:count(rows,t=>t.early===9),
    eliminatedByNine:count(rows,t=>!t.won&&t.removed&&t.alive<=9),
    horn:count(rows,t=>t.horn),refill:count(rows,t=>t.refill),
    otherLoss:count(rows,t=>t.otherLoss),weakShot:count(rows,t=>t.weakShot),repeated:count(rows,t=>t.repeated)}
}
export function run(verify=false){
  const g=book(),M=native(),inputs=g.studies[0].plan.inputs,cache=new Map()
  const plan={revision,key:g.key,archive:digest(g.summary)}
  const key=digest(plan),dir=join(home,'review',key),closed=verify||existsSync(join(dir,'summary.json'))
  const rows=[],csv=[['batch','map','seat','players','arm','win','out_or_end','first_in','first_out','kills','elixir',
    'horn','crossfire','others_fighting','observed_loss','repriced','same_as_previous','hash']]
  const group=(ts,fn)=>Object.fromEntries([...Map.groupBy(ts,fn)].map(([k,values])=>[k,summarize(values)]))
  console.log(JSON.stringify({key,n:inputs.length+g.trials.length}))
  for(const [j,t] of inputs.entries()){
    const {i,index,seat,players}=t
    if(!cache.has(index))cache.set(index,data(index))
    const db=cache.get(index),map=db.maps.find(m=>m.i===i)
    const base=db.load(map,seat,'base')
    assert.equal(base.link,t.base)
    const arena=open(map.config)
    const commanders=new Set(arena.s.units.filter(t=>t.type==='leader').map(u=>u.id))
    arena.dispose()
    assert.equal(commanders.size,players)
    function collect(name,one,prior){
      const {data:d}=one,r=metrics(M,map,d,seat,name)
      assert.equal(d.combat,t.combat)
      const before=r.removed?.offset??d.trace.length
      const third=count(d.trace,([k,h,a],offset)=>k!==seat&&offset<before&&a.kind==='attack'&&commanders.has(a.target)&&a.target!==r.lord)
      const obs=one.observations.map(t=>t.value)
      const otherLoss=obs.some(t=>t.stage==='decision'&&t.ranked.some(e=>e.suffered>0))
      const weakShot=obs.some(t=>t.stage==='quote'&&t.ready)
      const repeated=!!prior?.repeated.length
      rows.push({i,index,seat,players,...r,third,otherLoss,weakShot,repeated})
      csv.push([index,i,seat,players,name,+r.won,r.alive,r.early,r.hit,r.kills,+r.refill,+r.horn,
        +r.multiple,third,+otherLoss,+weakShot,+repeated,r.hash])
    }
    collect('base',base.one)
    for(const study of g.studies)for(const trial of study.rows.filter(r=>id(r.j)===id(t))){
      const saved=g.trials.find(r=>r.link===trial.link)
      assert.ok(saved)
      const part=read(study,trial)
      assert.deepEqual(part.map,map)
      collect(trial.j.arm,part.one,saved)
    }
    console.log((j+1)+'/'+inputs.length)
  }
  const baseline=rows.filter(t=>t.name==='base'),trials=rows.filter(t=>t.name!=='base')
  assert.equal(rows.length,380)
  write(dir,'plan',plan,closed)
  const summary={key,hash:digest(rows),csv:table(dir,'review',csv,closed),controls:group(baseline,t=>t.players),
    arms:group(trials,t=>t.name),players:group(trials,t=>t.players),novel:summarize(trials.filter(t=>!t.repeated))}
  for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,closed)
  console.log(JSON.stringify({key,controls:summary.controls,novel:summary.novel}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
