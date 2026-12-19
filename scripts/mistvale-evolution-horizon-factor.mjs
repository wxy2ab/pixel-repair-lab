// Paired 2 x 2 intervention on 7-56. Keep the same round-16 opportunity
// in both arms even where the original route would first hire earlier.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {stagePath,digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'
import {dir as rescue} from './mistvale-evolution-horizon-rescue.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'

const id='7-56',revision=version([import.meta.url,'mistvale-evolution-horizon-games.mjs',
  'mistvale-evolution-horizon-rescue.mjs'])
const home=join(root,'training/mistvale/evolution')
export const dir=join(home,'horizon-prefix',id,revision)
const tag='horizon-factor/'+revision
function source(){
  const river=join(home,'river'),settings=read(join(river,'config.json'))
  assert.equal(digest(settings),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const previous=read(join(stagePath(river,6),'model.json'))
  assert.equal(digest(previous),read(join(stagePath(river,6),'summary.json')).hashes.model)
  const {row,hash}=packed(join(stagePath(river,7),'search/56.json.gz'))
  assert.equal(hash,digest(row))
  assert.equal(hash,read(join(rescue,'plan.json')).ids.find(t=>t[0]===id)[1])
  assert.deepEqual([row.i,row.rival,row.root.win],[56,'previous',false])
  assert.equal(row.root.hash,traceHash(row.trace))
  const entry=n=>read(join(rescue,'step-'+n+'-8.json'))
  const early=entry(3).results.find(t=>t?.id===id),target=entry(4).results.find(t=>t?.id===id)
  assert.deepEqual(early.steps,[{arm:'growth',from:1}])
  assert.deepEqual(target.steps,[...early.steps,{arm:'hire',from:16}])
  assert.equal(early.input,digest([entry(3).key,id,hash,row.root.hash,early.steps]))
  assert.equal(target.input,digest([entry(4).key,id,hash,early.result.hash,target.steps]))
  assert.ok(entry(4).newWins.includes(id)&&entry(4).confirmed.includes(target.link))
  return {row,previous,weights:settings.baseline,early,target,
    plan:{id,revision,hash,previous:digest(previous),champion:digest(settings.baseline),
      early:early.link,target:target.link,steps:target.steps,masks:['base','growth','hire','both']}}
}
function simulate(M,{row,previous,weights,plan},mask,stream){
  const {config,terrain,seat}=row
  const game=open(config)
  try{
    const combat=game.s.rng=(game.s.rng+Math.imul(stream,0x9e3779b9))>>>0,view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],edits=[]
    const players=config.races.map((_,k)=>{
      const model={memory:{},weights:k===seat?weights:previous}
      if(k!==seat)return v=>M.v1313Turn(v,model)
      return v=>{
        const at=v.round<plan.steps[1].from?0:1
        if(v.round===plan.steps[at].from)delete model.memory.horizon
        const arm=mask&(1<<at)?plan.steps[at].arm:'keep'
        return horizonTurn(M,M.v1313Turn,v,model,{version:4,tree:{arm}},e=>{
          if(e.kind==='edit')edits.push({...e,at,offset:trace.length})
        })
      }
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,terrain,trace,result,hash:traceHash(trace),edits}
  }finally{game.dispose()}
}
const file=({mask,stream})=>join(dir,stream+'-'+mask+'.json.gz')
if(workerData===tag){
  const M=runtime(),s=source()
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,job=>{
    const data=simulate(M,s,job.mask,job.stream)
    const link=digest([s.plan,job,data])
    assert.ok(!existsSync(file(job)))
    compress(file(job),{data,link})
    return link
  })
}
export function compare(a,b,at,seat){
  assert.equal(a.combat,b.combat)
  assert.equal(a.terrain,b.terrain)
  if(at)assert.deepEqual(a.edits,b.edits.filter(t=>!t.at))
  const e=b.edits.find(t=>t.at===at)
  if(!e){
    assert.deepEqual(b.trace,a.trace)
    assert.deepEqual(b.result,a.result)
    return false
  }
  assert.deepEqual(b.trace.slice(0,e.offset),a.trace.slice(0,e.offset))
  assert.deepEqual(a.trace[e.offset],[seat,e.round,e.original])
  assert.deepEqual(b.trace[e.offset],[seat,e.round,e.action])
  assert.notDeepEqual(e.original,e.action)
  return true
}
export function summarize(fresh){
  const count=f=>fresh.filter(t=>f(t.runs)).length
  const wins=[0,1,2,3].map(i=>count(r=>r[i].win))
  return {streams:fresh.length,wins,onlyCombined:count(r=>r[3].win&&r.slice(0,3).every(t=>!t.win)),
    lostSingle:count(r=>!r[3].win&&(r[1].win||r[2].win)),
    activated:[0,1,2,3].map(i=>fresh.filter(t=>t.activated[i]).length)}
}
export async function audit({threads=2,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=4)
  const s=source(),{plan,row:{seat}}=s,release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const groups=Array.from({length:9},(_,stream)=>[0,1,2,3].map(mask=>({stream,mask})))
    const todo=groups.flat().filter(t=>!existsSync(file(t)))
    if(todo.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag,todo,null,threads)
    }
    const pairs=[]
    for(const [stream,jobs] of groups.entries()){
      const plays=[],runs=jobs.map(job=>{
        const {data,link}=packed(file(job))
        assert.equal(link,digest([plan,job,data]))
        assert.equal(data.hash,traceHash(data.trace))
        assert.equal(data.terrain,s.row.terrain)
        if(stream)assert.equal(data.combat,(pairs[0].combat+Math.imul(stream,0x9e3779b9))>>>0)
        for(const e of data.edits){
          const step=plan.steps[e.at]
          assert.ok(job.mask&(1<<e.at))
          assert.equal(e.arm,step.arm)
          assert.ok(e.round>=step.from&&e.round<step.from+5)
          assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
        }
        plays.push(data)
        const result=terminal(data,seat)
        if(!stream){
          if(job.mask===0)assert.deepEqual(data.trace,s.row.trace)
          if(job.mask===1||job.mask===3){
            const entry=job.mask===1?s.early:s.target
            assert.deepEqual(result,entry.result)
            assert.deepEqual(data.edits,entry.edits)
          }
        }
        return {...result,link,edits:data.edits.map(t=>[t.round,t.action.type??t.action.hero])}
      })
      const activated=[[0,1,0],[0,2,1],[2,3,0],[1,3,1]].map(([i,j,at])=>compare(plays[i],plays[j],at,seat))
      pairs.push({stream,combat:plays[0].combat,runs,activated})
    }
    const fresh=summarize(pairs.slice(1))
    write(dir,'summary',{plan,pairs,fresh},verify)
    return {dir,original:pairs[0].runs.map(t=>t.win),fresh}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(JSON.stringify(await audit(v)))
}
