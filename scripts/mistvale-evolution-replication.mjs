// Learn a single substitution from initial decisions independently in two
// archives. Check it in new whole games, including non-triggering maps.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {empty,schedule,M} from './mistvale-v13-auto-search.mjs'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch,environment,packed,root,version} from './mistvale-evolution-jobs.mjs'
import {strategyMenu} from './mistvale-evolution-support.mjs'
import {examples} from './mistvale-evolution-fit.mjs'
import {history} from './mistvale-evolution-pilot.mjs'
import {forkSeed} from './mistvale-evolution-panels.mjs'

const base=join(root,'training/mistvale/evolution')
const round=x=>Math.round(x*1e7)/1e7
export function compileRule({from,to,hall},stage){
  assert.ok(typeof hall==='boolean'&&from!==to&&[from,to].every(t=>typeof t==='string'&&/^[a-zA-Z]+$/.test(t)))
  const context=['bhall',0,+!hall,+hall]
  const trees=[['bchoice_'+from,0,0,['achoice_'+to,0,0,context]]]
  return {...empty(),stage,strategyLimit:1,heads:{strategy:{margin:.25,trees}}}
}
function evidence(rows){
  const gained=rows.filter(r=>r.swing===1).length,lost=rows.filter(r=>r.swing===-1).length
  const gain=round(rows.reduce((s,r)=>s+r.gain,0))
  const stages=new Set(rows.map(r=>r.stage)).size
  const wins=new Set(rows.filter(t=>t.swing>0).map(t=>t.stage)).size
  return {maps:rows.length,gained,lost,gain,stages,wins}
}
export function replicate(batches){
  const groups=new Map(),boards=new Map()
  for(const {name,stage,rows} of batches){
    assert.ok(['main','river'].includes(name)&&Number.isSafeInteger(stage)&&stage>0)
    for(const t of rows){
      if(t.kind!=='strategy'||!t.rooted||t.at!==0||t.naturalIndex!==0)continue
      assert.ok(Number.isSafeInteger(t.seed)&&t.seed>0&&t.seed<0x80000000,'Expected training map')
      assert.ok(Number.isFinite(t.gain)&&[-1,0,1].includes(t.swing))
      const owner=name+'/'+stage+'/'+t.seat
      if(boards.has(t.seed))assert.equal(boards.get(t.seed),owner,'Map shared between sets')
      boards.set(t.seed,owner)
      const options=strategyMenu(t.b)
      assert.ok(t.choice>0&&options[t.choice]&&Number.isFinite(t.b.hall)&&t.b.hall>=0)
      assert.deepEqual(options[0].x,t.b)
      assert.deepEqual(options[t.choice].x,t.a)
      const rule={from:options[0].name,to:options[t.choice].name,hall:t.b.hall>0}
      const id=JSON.stringify(rule)
      if(!groups.has(id))groups.set(id,{rule,main:new Map(),river:new Map()})
      const group=groups.get(id)[name],row={stage,swing:t.swing,gain:t.gain}
      if(group.has(t.seed))assert.deepEqual(group.get(t.seed),row,'Conflicting root branch')
      group.set(t.seed,row)
      assert.equal(M.v13AutoPick('strategy',options,compileRule(rule,stage)),t.choice)
    }
  }
  // Require support in both archives. This screen ranks hypotheses only.
  // Searching over alternatives biases the estimated gains.
  const tested=[...groups.values()].map(({rule,main,river})=>{
    const a=evidence([...main.values()]),b=evidence([...river.values()])
    const accepted=[a,b].every(r=>r.maps>=12&&r.gain>0&&r.gained-r.lost>=2&&r.wins>=2)
    return {rule,main:a,river:b,accepted,value:Math.min(a.gained-a.lost,b.gained-b.lost)}
  }).sort((a,b)=>+b.accepted-+a.accepted||b.value-a.value||
    (b.main.gain+b.river.gain)-(a.main.gain+a.river.gain))
  return {tested,rule:tested.find(r=>r.accepted)?.rule??null}
}
function train(through){
  const data=[],excluded=new Set()
  for(const name of ['main','river']){
    const dir=name==='main'?join(base,'../q-v13-auto/main'):join(base,'river')
    for(let stage=1;stage<=(name==='main'?5:through);stage++){
      const path=stagePath(dir,stage),book=read(join(path,'summary.json'))
      assert.equal(book.champion,0)
      let rows
      if(name==='main'){
        const archive=history(stage)
        rows=examples(archive.flatMap(t=>t.probe?[t,t.probe]:[t]))
      }else{
        const samples=packed(join(path,'examples.json.gz'))
        assert.equal(digest(samples),book.hashes.data)
        rows=samples.player
      }
      const config=read(join(dir,'config.json'))
      const block=name==='river'?stage+8192:stage
      const seeds=new Set(schedule(config,block,'search').map(t=>t.config.seed))
      for(const t of rows)assert.ok(seeds.has(t.seed))
      for(const seed of seeds)excluded.add(seed)
      for(const t of schedule(config,block,'arena'))excluded.add(t.config.seed)
      data.push({name,stage,rows})
    }
  }
  return {...replicate(data),training:digest(data),excluded}
}
export async function replication({through=2,maps=128,threads=2,verify=false,plan=false}={}){
  for(const [v,max] of [[through,65535],[maps,16384],[threads,16]])assert.ok(Number.isSafeInteger(v)&&v>=1&&v<=max)
  const {rule,tested,training,excluded}=train(through)
  const dir=join(base,'replication','river-'+through+'-'+maps)
  const source=digest([environment(),version(['evolution-replication','evolution-fit','evolution-support',
    'evolution-panels','evolution-pilot','v13-auto-gate','v13-auto-jobs'].map(n=>'mistvale-'+n+'.mjs'))])
  const unlock=verify?()=>{}:lock(dir)
  function record(file,value){
    const path=join(dir,file+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(value),'Changed '+path)
    else save(path,value)
  }
  try{
    const model=rule?compileRule(rule,through):null
    const seed=forkSeed(digest(['replication',training,model]))
    const jobs=schedule({seed,maps},1,'search').map(t=>({...t,rival:'v1312'}))
    for(const t of jobs)assert.ok(!excluded.has(t.config.seed),'Previously used map')
    const config={source,training,through,maps,seed,rule,tested,model,schedule:digest(jobs)}
    record('config',config)
    if(!model)return {complete:true,reason:'no-replicated-branch',tested:tested.length}
    record('model',model)
    if(plan)return {selected:tested[0],tested:tested.length,model,dir}
    const pool={champion:empty(),previous:empty()}
    const tasks=jobs.flatMap(job=>[empty(),model].map((weights,k)=>({type:'play',job,weights,
      file:join(dir,'games',job.i+'-'+k+'.json.gz')})))
    const rows=await batch({tasks,pool,threads,verify:verify||existsSync(join(dir,'summary.json')),
      source:digest(config),progress:(n,total)=>{if(!verify&&n%4===0)console.log(n+'/'+total)}})
    const terrain=new Set()
    const pairs=jobs.map(({i,config,seat})=>{
      const [base,candidate]=rows.slice(2*i,2*i+2)
      assert.equal(base.terrain,candidate.terrain)
      assert.ok(!terrain.has(base.terrain),'Repeated terrain')
      terrain.add(base.terrain)
      for(const t of [base,candidate]){
        assert.equal(t.outcome.hash,digest(t.trace.map(a=>JSON.stringify(a)+'\n').join('')))
        assert.equal(t.outcome.win,t.result.winner===seat)
        assert.equal(t.trace.length,t.result.commands.reduce((n,x)=>n+x,0))
      }
      return {seed:config.seed,sides:config.sides,seat,base:base.outcome,candidate:candidate.outcome}
    })
    const result={complete:true,key:digest(config),games:digest(rows),pairs:digest(pairs),
      changed:pairs.filter(p=>p.base.hash!==p.candidate.hash).length,gate:evaluate(pairs),
      bySides:[2,3,4].map(n=>evaluate(pairs.filter(p=>p.sides===n)))}
    record('pairs',pairs)
    record('summary',result)
    return result
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},maps:{type:'string'},
    threads:{type:'string'},plan:{type:'boolean'},verify:{type:'boolean'}}})
  for(const k of ['through','maps','threads'])if(v[k]!==undefined)v[k]=Number(v[k])
  const result=await replication(v)
  console.log(result.gate??result)
}
