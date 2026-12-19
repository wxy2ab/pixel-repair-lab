// A completed loss can expose an approach from well beyond a normal
// move. No unseen bag or seed is an input to a new landing choice.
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
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {setup,unpack} from './mistvale-evolution-pressure-hard.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-hard','contact-field',
  'lineup-games','rendezvous-play','known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='pressure-raid/'+revision
const pos=u=>({x:u.x,y:u.y,z:u.z??0})
export function choose(M,v,unit,ray){
  const s=M.v4Visible(v),map=M.mapOf(s),d=M.distance
  const army=s.units.filter(t=>t.hp>0&&!t.side&&t.id!==unit.id&&!t.guard)
  const terrain=p=>(map.layers?.[0]??map).tiles[p.y][p.x]
  const candidates=[]
  for(const p of landings(M,s,unit.id,{root:true})){
    if(p.special||p.hold||p.z||terrain(p)==='w')continue
    const u={...unit,...pos(p)},adj=army.filter(t=>d(t,u)===1)
    const shield=adj.filter(t=>M.canScreen(ray,u,t)).length
    const slots=M.neighbors(p.x,p.y,0).filter(t=>t.y>=0&&t.x>=0&&t.y<map.tiles.length&&t.x<map.tiles[t.y].length)
    const close=slots.filter(t=>!army.some(a=>!d(a,t))).length
    const guard=adj.filter(t=>['line','armor'].includes(M.formation(t))).length
    const heal=Math.max(0,...adj.map(t=>M.stats(t).heal??0))
    const cover=M.groundPower(u,terrain(p)),evade=M.evasion(s,u)
    const score=4*shield+2*guard+heal*.5+.08*evade+cover*.1-close+Math.min(7,d(ray,p))
    assert.ok(Number.isFinite(score))
    candidates.push({action:{kind:'move',id:unit.id,...pos(p)},cover,evade,guard,shield,heal,close,score})
  }
  const top=[]
  while(candidates.length&&top.length<5){
    const merit=c=>c.score+1.8*Math.min(4,...top.map(t=>d(t.action,c.action)))
    candidates.sort((a,b)=>merit(b)-merit(a))
    top.push(candidates.shift())
  }
  return top
}
export function identify(M,job){
  const {seat,config}=job.proof.row,trace=job.base.trace
  const g=open(config),s=g.s,seen=new Set()
  let last=null
  try{
    assert.equal(s.rng>>>0,job.base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),job.base.terrain)
    for(const [offset,[k,r,a]] of trace.entries()){
      assert.equal(k,g.side)
      assert.equal(r,s.round)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat&&a.kind==='end'){
        const u=s.units.find(t=>!t.side&&t.hp>0&&t.type==='leader')
        if(u&&!u.acted&&u.mp){
          const hits=[]
          for(const [n,,b] of trace.slice(offset+1)){
            if(n===seat)break
            if(b.target===u.id&&(b.kind==='attack'||b.kind==='skill'&&M.skills[b.skill].kind==='attack'))hits.push(b)
          }
          if(hits.length>=2){
            const actor=hits[0].id
            const steps=[]
            for(const [n,,b] of trace.slice(offset+1)){
              if(n===seat)break
              if(b.id===actor)steps.push(b)
              if(b===hits.at(-1))break
            }
            const moves=steps.filter(b=>b.kind==='move')
            const ray=moves.at(-1)
            if(ray){
              const v=g.view()
              v.config.seed=0
              const unit=v.units.find(t=>t.id===u.id)
              last={offset,round:r,leader:unit.id,actor,hits:hits.length,from:pos(unit),ray:pos(ray),
                moves:moves.length,items:steps.filter(b=>b.kind==='use').map(t=>t.item),
                candidates:choose(M,v,unit,ray)}
            }
          }
        }
      }
      g.act(structuredClone(a))
    }
    return last
  }finally{g.dispose()}
}
export function reroute(M,job,plan,option){
  const data=match(M,job.proof,ctx=>initial=>{
    const driver=ctx.fallback(initial)
    if(initial.round!==plan.round)return driver
    let done=false
    return {next(s=initial){
      if(done)return {kind:'end'}
      const a=driver.next(s)
      if(a?.kind!=='end')return a
      const action=option.action
      ctx.notify({round:s.round,action,stage:'leader'})
      done=true
      return action
    }}
  })
  validate(job,plan,option,data)
  return data
}
export function validate(job,plan,option,data){
  const {seat}=job.proof.row
  check(job,data)
  assert.equal(data.events.length,1)
  assert.equal(data.events[0].offset,plan.offset)
  assert.deepEqual(data.trace[plan.offset],[seat,plan.round,option.action])
  assert.equal(job.base.trace[plan.offset][2].kind,'end')
  return outcome(data,seat)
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
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),base=read(join(db.folder,'summary.json')),M=runtime(),undo=installKnownForts(M)
  assert.equal(base.hash,digest(db.jobs.map(unpack)))
  const pool=db.jobs.filter(t=>base.none.includes(t.job.id)&&t.job.proof.row.config.victory==='leaders')
  const tasks=[]
  try{
    for(const {job} of pool)tasks.push({id:job.id,plan:identify(M,job)})
  }finally{undo()}
  assert.ok(tasks.length&&tasks.every(t=>t.plan?.candidates.length))
  const meta={revision,base:base.hash,tasks},key=digest(meta)
  const folder=join(db.folder,'raid',key)
  const jobs=tasks.flatMap(({id,plan},k)=>plan.candidates.map((option,j)=>({job:pool[k].job,option,plan,
    key:digest([key,id,j]),file:join(folder,'games',id+'-'+j+'.json.gz')})))
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  function load(t){
    const {data,link}=packed(t.file)
    assert.equal(link,digest([t.key,data]))
    return {id:t.job.id,option:t.option,link,actual:validate(t.job,t.plan,t.option,data)}
  }
  try{
    write(folder,'plan',meta,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return repeat?load(t).actual.result.win:!existsSync(t.file)
    })
    console.log(JSON.stringify({folder,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(load),summary={key,hash:digest(rows),tried:rows.length,
      scores:tasks.map(({id,plan})=>({id,round:plan.round,items:plan.items,
        survived:rows.filter(t=>t.id===id).map(t=>t.actual.survived)})),
      won:rows.filter(t=>t.actual.result.win).map(t=>t.id)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
