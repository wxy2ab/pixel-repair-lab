// Expand every other known ordinary landing in the last intervention
// window, plus the highest-scored earlier alternatives. Reuse the first
// five results at exactly the same prefix, including their losses.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {setup} from './mistvale-evolution-pressure-hard.mjs'
import {choose,reroute,validate} from './mistvale-evolution-pressure-raid.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-hard','pressure-raid','contact-field',
  'known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='pressure-sweep/'+revision
export const raid='66e5d8e02264b9e2cae70a2ba9bd4c2a6d51af1cab033bc538c5a6cefd58e385'
export function initial(db){
  const folder=join(db.folder,'raid',raid),get=k=>read(join(folder,k+'.json'))
  const meta=get('plan'),rows=get('rows'),summary=get('summary')
  assert.equal(digest(meta),raid)
  assert.equal(summary.key,raid)
  assert.equal(summary.hash,digest(rows))
  const games=meta.tasks.flatMap(({id,plan})=>{
    const {job}=db.jobs.find(t=>t.job.id===id)
    return plan.candidates.map((option,j)=>({job,option,plan,key:digest([raid,id,j]),file:join(folder,'games',id+'-'+j+'.json.gz')}))
  })
  assert.deepEqual(games.map(load),rows)
  return {meta,rows,summary,games}
}
function windows(M,job,t){
  const {config,seat}=job.proof.row,g=open(config),out=[],seen=new Set()
  try{
    assert.equal(g.s.rng>>>0,job.base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),job.base.terrain)
    for(const [offset,[k,round,a]] of job.base.trace.entries()){
      if(offset>t.offset)break
      assert.deepEqual([g.side,g.s.round],[k,round])
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat&&a.kind==='end'&&round>=t.round-2){
        const v=g.view()
        v.config.seed=0
        const s=M.v4Visible(v),map=M.mapOf(s)
        const leader=s.units.find(u=>u.id===t.leader&&u.hp>0&&!u.side)
        if(leader&&!leader.acted&&leader.mp){
          const prior=round<t.round
          const options=prior?choose(M,s,leader,t.ray):landings(M,s,t.leader,{root:true})
            .filter(p=>!p.hold&&!p.special&&!p.z&&(map.layers?.[0]??map).tiles[p.y][p.x]!=='w')
            .filter(p=>!t.candidates.some(o=>M.distance(o.action,p)===0))
            .map(p=>({action:{kind:'move',id:t.leader,x:p.x,y:p.y,z:0}}))
          out.push({id:job.id,round,offset,options})
        }
      }
      g.act(structuredClone(a))
    }
    return out
  }finally{g.dispose()}
}
export function build(){
  const db=setup(),base=initial(db),M=runtime(),undo=installKnownForts(M)
  try{
    const tasks=base.meta.tasks.flatMap(({id,plan})=>windows(M,db.jobs.find(t=>t.job.id===id).job,plan))
    const meta={revision,base:base.summary.hash,tasks},key=digest(meta),folder=join(db.folder,'sweep',key)
    const jobs=tasks.flatMap(({id,round,offset,options})=>options.map((option,j)=>({
      job:db.jobs.find(t=>t.job.id===id).job,plan:{round,offset},option,key:digest([key,id,round,j]),
      file:join(folder,'games',[id,round,j].join('-')+'.json.gz')
    })))
    const unique=new Set([...base.games,...jobs].map(t=>digest([t.job.id,t.plan.offset,t.option.action])))
    assert.equal(unique.size,base.games.length+jobs.length)
    return {base,meta,key,folder,jobs}
  }finally{undo()}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,plan,option,key,file})=>{
    const data=reroute(M,job,plan,option),link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{link,data})}
    return link
  })
}
export function load(t){
  const {data,link}=packed(t.file)
  assert.equal(link,digest([t.key,data]))
  return {id:t.job.id,option:t.option,link,actual:validate(t.job,t.plan,t.option,data)}
}
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {base,meta,key,folder,jobs}=build()
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',meta,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return repeat?load(t).actual.result.win:!existsSync(t.file)
    })
    console.log(JSON.stringify({folder,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(load)
    const stats=meta.tasks.map(t=>{
      const set=rows.filter((r,j)=>r.id===t.id&&jobs[j].plan.offset===t.offset)
      return {id:t.id,round:t.round,n:set.length,wins:set.filter(r=>r.actual.result.win).length,
        survived:Math.max(0,...set.map(r=>r.actual.survived))}
    })
    const summary={key,hash:digest(rows),stats,won:rows.filter(r=>r.actual.result.win).map(t=>t.id)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify(summary))
    return {base,folder,jobs,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
