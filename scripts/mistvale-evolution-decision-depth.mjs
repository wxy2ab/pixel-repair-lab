// Training only. Fill every missing prefix between keeping the original
// policy and committing to up to three consecutive building decisions.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup,block,home} from './mistvale-evolution-horizon-games.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'

const revision=version([import.meta.url,...['horizon-games','horizon-policy','horizon-spend',
  'fork-play','known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/investment',revision)
const tag='investment/'+revision
const file=(j,limit)=>join(dir,'games',j+'-'+limit+'.json.gz')
function source(){
  const env=setup(true),blocks=Array.from({length:24},(_,j)=>block(j,env))
  const rows=blocks.flatMap(b=>b.rows)
  const plan={revision,source:env.key,blocks:blocks.map(b=>b.hash),arm:'growth',limits:[0,1,2,3]}
  return {env,rows,plan,key:digest(plan)}
}
function game(M,{row,pool},limit){
  const {config,seat,terrain,rival}=row
  assert.equal(rival,'v1312')
  const g=open(config)
  try{
    const view=g.view,combat=g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],edits=[]
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const model={memory,weights:pool.champion}
      return v=>horizonTurn(M,M.v1313Turn,v,model,{version:4,tree:{arm:'growth'}},e=>{
        if(e.kind!=='edit')return
        edits.push({offset:trace.length,...e})
        if(edits.length===limit)memory.horizon.arm='keep'
      })
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,result,trace,hash:traceHash(trace),edits}
  }finally{g.dispose()}
}
function collect(db,j,M,locked){
  const task=db.env.plan.tasks[j],{seat}=task,{base,proof}=db.env.get(task)
  const {original,results:{growth}}=db.rows[j]
  assert.deepEqual(terminal(base,seat),original)
  const edits=growth.changes
  assert.ok(edits.length<=3)
  const runs=[{...original,edits:0}]
  let prev=base,complete
  if(edits.length){
    const {input,link}=growth
    assert.equal(input,digest([db.env.key,task,base.hash,'growth']))
    const saved=packed(join(home,'games',input+'.json.gz'))
    assert.equal(link,saved.link)
    assert.equal(link,digest([input,saved.data]))
    assert.equal(growth.hash,saved.data.hash)
    assert.deepEqual(saved.data.events.slice(1),edits)
    complete=saved.data
  }
  for(let limit=1;limit<=3;limit++){
    if(limit>edits.length){runs.push(runs.at(-1));continue}
    let data=complete,link=growth.link
    if(limit<edits.length){
      const path=file(j,limit)
      if(!existsSync(path)){
        assert.ok(!locked,'Missing sealed prefix')
        data=game(M,proof,limit)
        assert.deepEqual(data.edits,edits.slice(0,limit))
        compress(path,{data,link:digest([db.key,j,limit,data])})
      }
      const saved=packed(path)
      data=saved.data
      link=saved.link
      assert.equal(digest([db.key,j,limit,data]),link)
      assert.deepEqual(data.edits,edits.slice(0,limit))
    }
    const e=edits[limit-1],{round,offset}=e
    assert.equal(base.terrain,data.terrain)
    assert.equal(base.combat,data.combat)
    assert.equal(traceHash(prev.trace.slice(0,offset)),traceHash(data.trace.slice(0,offset)))
    assert.deepEqual(prev.trace[offset],[seat,round,e.original])
    assert.deepEqual(data.trace[offset],[seat,round,e.action])
    assert.notDeepEqual(e.action,e.original)
    runs.push({...terminal(data,seat),edits:limit,link})
    prev=data
  }
  assert.equal(runs.at(-1).hash,growth.hash)
  return {...task,j,edits,runs}
}
if(workerData?.startsWith?.(tag+'/')){
  const M=runtime(),db=source()
  assert.equal(workerData,tag+'/'+db.key)
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,({j,locked})=>collect(db,j,M,locked))
}
export function summarize(rows){
  return [0,1,2,3].map(limit=>{
    const count=f=>rows.filter(({runs})=>f(runs[limit],runs[Math.max(limit-1,0)],runs[0])).length
    return {limit,seats:rows.length,reached:count(v=>v.edits===limit),wins:count(v=>v.win),
      timeouts:count(v=>v.timeout),added:count((v,p)=>v.win&&!p.win),lost:count((v,p)=>!v.win&&p.win),
      vsBase:count((v,p,b)=>v.win&&!b.win)-count((v,p,b)=>!v.win&&b.win)}
  })
}
export async function study({threads=4,through=2,verify=false}={}){
  assert.ok([2,3,4].includes(through)&&Number.isSafeInteger(threads)&&threads>0&&threads<=12)
  const release=verify?()=>{}:lock(dir)
  try{
    const db=source(),total=[]
    write(dir,'plan',db.plan,verify)
    for(let players=2;players<=through;players++){
      const name='players-'+players,locked=verify||existsSync(join(dir,name+'.json'))
      const jobs=db.rows.flatMap((r,j)=>r.players===players?[{j,locked}]:[])
      const rows=await batch(new URL(import.meta.url),tag+'/'+db.key,jobs,null,threads)
      assert.equal(rows.length,24*players)
      const result={key:db.key,players,stats:summarize(rows),rows}
      write(dir,name,result,verify)
      total.push(...rows)
      console.log(JSON.stringify({dir,players,stats:result.stats}))
    }
    if(through===4)write(dir,'summary',{key:db.key,hash:digest(total),stats:summarize(total)},verify)
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','through'])if(v[k])v[k]=Number(v[k])
  await study(v)
}
