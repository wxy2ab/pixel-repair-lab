// One intervention. At a choice of legal attackers, put one other unit
// first. The old driver resumes as soon as that move+attack has finished.
// Enemy information comes only from the acting player's public view.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {milestones,previous} from './mistvale-evolution-expedition-games.mjs'
import {setup as prior} from './mistvale-evolution-expedition-end-games.mjs'
import {options,endgame} from './mistvale-evolution-expedition-end-policy.mjs'
import {open} from './mistvale-v138-ffa.mjs'
const revision=version([import.meta.url,'mistvale-evolution-expedition-end-policy.mjs',
  'mistvale-evolution-expedition-end-games.mjs'])

export function choices(M,v,a,spec){
  if(a.kind!=='attack')return []
  const s=M.v4Visible(v),c=M.v7Context(s)
  const lord=c.ranked.find(z=>z.lord?.id===a.target)?.lord
  if(!lord)return []
  const seen=new Set([a.id]),alternatives=[]
  for(const p of options(M,v,c,lord,spec)){
    if(seen.has(p.u.id))continue
    seen.add(p.u.id)
    const {u,from,attack,out,counter,here}=p
    const move=here?null:{kind:'move',id:u.id,x:from.x,y:from.y,z:from.z??0}
    const act={kind:'attack',id:u.id,target:a.target,attack}
    alternatives.push({move,act,out,counter})
  }
  return alternatives.slice(0,2)
}

// Only public tactical opportunities, indexed by order of occurrence,
// are used as search parameters. The prefix is for verification only.
function branches(M,job,r,trace,events){
  const g=open(job.proof.row.config),seen=new Set(),result=[]
  const offsets=new Set(events.filter(e=>e.stage==='duel'&&e.action.kind==='attack').map(e=>e.offset))
  let index=0
  try{
    for(const [i,[k,round,a]]of trace.entries()){
      if(!seen.has(k)){
        const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)
      }
      if(offsets.has(i)){
        const v=g.view();v.config.seed=0
        const options=choices(M,v,a,r.policy.spec)
        if(options.length){
          const cut={round,n:i,hash:digest(trace.slice(0,i)),act:a}
          for(let pick=0;pick<options.length;pick++)result.push({index,pick,cut})
          index++
        }
      }
      g.act(a)
    }
    return result
  }finally{g.dispose()}
}

function setup(M){
  const from=prior(),{rows,summary}=read(join(from.dir,'step-4.json'))
  assert.equal(summary.key,from.key)
  assert.equal(summary.hash,digest(rows))
  assert.equal(summary.hash,'67eaee86348d241acfc042f5abfe55f91b52b6f9783af664db8ab6735e717178')
  const targets=[],jobs=[],tasks=[]
  for(const job of from.jobs){
    const r=rows.filter(q=>job.id===q.id&&q.hits.length&&!q.actual.result.win)
      .sort((a,b)=>a.closestHP-b.closestHP||b.actual.survived-a.actual.survived)[0]
    if(!r)continue
    const {data,log,link}=packed(join(from.dir,r.arm,r.id+'.json.gz'))
    assert.equal(link,r.link)
    assert.equal(link,digest([r.key,data,log]))
    const menu=branches(M,job,r,data.trace,data.events)
    if(!menu.length)continue
    jobs.push(job)
    targets.push({id:r.id,seat:job.proof.row.seat,arm:r.arm,parent:link,closestHP:r.closestHP,
      original:r.actual,prefix:r.prefix,marks:r.marks})
    for(const {index,pick,cut}of menu){
      const task={id:r.id,parent:link,arm:'reorder-'+index+'-'+pick,policy:r.policy,index,pick,cut}
      tasks.push({job,task})
    }
  }
  assert.equal(tasks.length,8)
  const plan={revision,previous,prior:from.key,source:summary.hash,targets,tasks:tasks.map(t=>t.task)}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/expedition-end-order',key)
  const all=tasks.map(({job,task})=>({job,task,key:digest([key,task]),file:join(dir,task.arm,task.id+'.json.gz')}))
  return {db:{key,dir,plan,jobs},all}
}

export function interpose(M,ctx,task,log){
  let pending,next,changed=false,index=0
  const base=endgame(M,{...ctx,notify:e=>{pending=e}},task.policy,log)
  return live=>{
    const turn=base(live),round=live.round
    return {next(v=live){
      if(next){
        const a=next
        next=null
        assert.ok(M.preview(M.v4Visible(v),a.id,a.target,a.attack))
        ctx.notify({round,stage:'alternate-shot',action:a})
        return a
      }
      pending=null
      const a=turn.next(v)
      if(!changed&&pending?.stage==='duel'&&a.kind==='attack'){
        const variants=choices(M,v,a,task.policy.spec)
        if(variants.length&&index++===task.index){
          const {move,act,out,counter}=variants[task.pick]
          changed=true
          const action=move??act
          if(move)next=act
          ctx.notify({round,stage:'alternate',action,original:a,out,counter})
          return action
        }
      }
      if(pending)ctx.notify(pending)
      return a
    }}
  }
}
function play(M,{key,job,task}){
  const log=[]
  const data=match(M,job.proof,ctx=>interpose(M,ctx,task,log))
  return {log,data,link:digest([key,data,log])}
}
function inspect(M,origin,{key,job,task,file}){
  const {data,log,link}=packed(file),{seat}=job.proof.row
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  const delta=data.events.find(e=>e.stage==='alternate')
  assert.equal(delta.offset,task.cut.n)
  assert.equal(delta.round,task.cut.round)
  assert.equal(digest(data.trace.slice(0,delta.offset)),task.cut.hash)
  assert.deepEqual(delta.original,task.cut.act)
  assert.notEqual(delta.action.id,task.cut.act.id)
  const {marks,visits}=milestones(M,job,data)
  assert.deepEqual(marks.slice(0,origin.marks.length),origin.marks)
  const hits=visits.filter(t=>t.offset>=origin.prefix.n)
  const closestHP=Math.min(999,...hits.map(t=>t.left))
  assert.ok(hits.some(h=>h.actor===delta.action.id&&h.target===delta.original.target&&
    h.offset===delta.offset+Number(delta.action.kind==='move')))
  return {...task,key,link,actual,marks,visits,hits,closestHP,delta}
}
export async function run({verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const {db,all}=setup(M),{dir,key,plan}=db
    const sealed=repeat||verify||existsSync(join(dir,'summary.json'))
    write(dir,'plan',plan,sealed)
    const rows=[]
    for(const t of all){
      if(!existsSync(t.file)){
        assert.ok(!sealed)
        compress(t.file,play(M,t))
      }
      const origin=plan.targets.find(x=>x.id===t.task.id)
      const r=inspect(M,origin,t)
      if(r.actual.result.win){
        const receipt={key:t.key,link:r.link},name='proof-'+r.arm+'-'+r.id
        if(repeat||!existsSync(join(dir,name+'.json'))){
          assert.ok(repeat||!sealed)
          assert.equal(play(M,t).link,r.link)
          write(dir,name,receipt,sealed)
        }
        assert.deepEqual(read(join(dir,name+'.json')),receipt)
      }
      rows.push(r)
      if(!sealed)console.log(r.id,r.arm,origin.closestHP,r.closestHP,r.actual.result.win)
    }
    const summary={key,n:rows.length,hash:digest(rows),unique:new Set(rows.map(t=>t.actual.result.hash)).size,
      successes:rows.filter(t=>t.actual.result.win).map(t=>[t.id,t.arm,t.link])}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {db,all,rows,summary}
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run(v)
}
