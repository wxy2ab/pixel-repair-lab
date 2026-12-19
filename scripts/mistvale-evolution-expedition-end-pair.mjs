// Stack two independently beneficial order changes. A second branch
// delays an exposed shot for the last unspent ally if supplies permit it.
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
import {setup as original} from './mistvale-evolution-expedition-end-games.mjs'
import {interpose,choices} from './mistvale-evolution-expedition-end-order.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
const prior='fb897ccaff8414a8d885563e2f4f07a823e17079dea1c349dbf360d0c344ce79'
const revision=version([import.meta.url,'mistvale-evolution-expedition-end-order.mjs',
  'mistvale-evolution-expedition-end-policy.mjs'])

export function catchUp(M,v,s,c,a,spec){
  const ally=c.line.filter(u=>u.id!==a.id&&u.hp>0&&!u.acted&&!u.guard&&!u.transport&&!u.z)
  if(ally.length!==1||!s.bag.tailwind)return
  const lord=c.ranked.find(t=>t.lord?.id===a.target)?.lord
  if(!lord||s.fog&&!M.explored(s,lord))return
  const u=ally[0],r=c.range.get(u)
  if(M.distance(u,lord)>u.mp+r.reach+r.mp*s.bag.tailwind)return
  const move=approach(M,v,c,u,lord,0,spec.axis)
  if(move)return move
  if(u.mp<r.mp&&M.usable(s,c.chief,'tailwind'))return M.v11Orders.item(c.chief,'tailwind')
}
function pair(M,ctx,task,log){
  let e
  const run=interpose(M,{...ctx,notify:z=>{e=z}},task,log)
  return live=>{
    const turn=run(live),round=live.round
    let began=false,done=false,next,wait=0
    return {next(v=live){
      if(next){
        const a=next
        next=null
        assert.ok(M.preview(M.v4Visible(v),a.id,a.target,a.attack))
        ctx.notify({round,action:a,stage:'follow-up'})
        return a
      }
      e=null
      const a=turn.next(v)
      if(e?.stage==='alternate')began=true
      if(began&&e?.stage==='duel'&&a.kind==='attack'){
        const z=choices(M,v,a,task.policy.spec)[0]
        if(z&&(!done&&task.again||wait)){
          done=true
          wait=0
          const action=z.move??z.act
          if(z.move)next=z.act
          ctx.notify({round,action,stage:'follow',original:a})
          return action
        }
        if(task.delay&&!z&&e.counter>0&&wait<8){
          const s=M.v4Visible(v),c=M.v7Context(s)
          const action=catchUp(M,v,s,c,a,task.policy.spec)
          if(action){
            wait++
            ctx.notify({round,action,stage:'catch',original:a})
            return action
          }
        }
      }
      if(e)ctx.notify(e)
      return a
    }}
  }
}

function setup(){
  const source=join(root,'training/mistvale/evolution/expedition-end-order',prior)
  const get=name=>read(join(source,name+'.json'))
  const old=get('plan'),summary=get('summary'),rows=get('rows')
  assert.equal(prior,digest(old))
  assert.equal(prior,summary.key)
  assert.equal(summary.hash,digest(rows))
  const remaining=old.targets.filter(z=>!rows.some(r=>r.id===z.id&&r.actual.result.win))
  const records=remaining.flatMap(o=>{
    const upgrades=rows.filter(t=>t.id===o.id&&t.closestHP<o.closestHP)
    if(upgrades.length<2)return []
    const a=upgrades[0],b=upgrades[1]
    assert.equal(b.index,a.index+1)
    const {data,link,log}=packed(join(source,a.arm,a.id+'.json.gz'))
    assert.equal(link,a.link)
    assert.equal(link,digest([a.key,data,log]))
    const prefix={n:b.cut.n,hash:digest(data.trace.slice(0,b.cut.n))}
    return [{...o,parent:a.link,secondary:b.link,origin:a.arm,closestHP:a.closestHP,index:a.index,pick:a.pick,
      policy:a.policy,record:o.prefix,prefix}]
  })
  assert.equal(records.length,1)
  const db=original()
  const jobs=db.jobs.filter(j=>records.some(t=>j.id===t.id))
  const plan={revision,previous,prior,targets:records}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/expedition-end-pair',key)
  return {key,plan,jobs,dir}
}
function play(M,{job,task,key}){
  const log=[]
  const data=match(M,job.proof,ctx=>pair(M,ctx,task,log))
  return {data,log,link:digest([key,data,log])}
}
export async function run({verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{key,plan,dir}=db,job=db.jobs[0],t=plan.targets[0]
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,sealed)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const all=[],rows=[]
    for(const [again,delay]of [[true,false],[false,true],[true,true]]){
      if(rows.some(r=>r.actual.result.win))break
      const task={id:t.id,arm:'pair-'+rows.length,parent:t.parent,policy:t.policy,index:t.index,pick:t.pick,again,delay}
      const file=join(dir,task.arm,t.id+'.json.gz')
      const item={job,task,key:digest([key,task]),file}
      if(!existsSync(file)){
        assert.ok(!sealed)
        compress(file,play(M,item))
      }
      const {link,data,log}=packed(file)
      assert.equal(link,digest([item.key,data,log]))
      const actual=outcome(data,t.seat)
      assert.deepEqual(check(job,data),actual.result)
      assert.equal(digest(data.trace.slice(0,t.prefix.n)),t.prefix.hash)
      const {marks,visits}=milestones(M,job,data)
      assert.deepEqual(marks.slice(0,t.marks.length),t.marks)
      const hits=visits.filter(h=>h.offset>=t.record.n)
      const closestHP=Math.min(999,...hits.map(h=>h.left))
      const events=data.events.filter(e=>['alternate','catch','follow','follow-up'].includes(e.stage))
      if(actual.result.win){
        const receipt={key:item.key,link},name='proof-'+task.arm+'-'+task.id
        if(repeat||!existsSync(join(dir,name+'.json'))){
          assert.ok(repeat||!sealed)
          assert.equal(play(M,item).link,link)
          write(dir,name,receipt,sealed)
        }
        assert.deepEqual(read(join(dir,name+'.json')),receipt)
      }
      all.push(item)
      rows.push({...task,key:item.key,link,actual,marks,visits,hits,closestHP,events})
      if(!sealed)console.log(t.id,task.arm,closestHP,hits.map(h=>h.actor),events.map(e=>e.stage))
    }
    const summary={key,n:rows.length,hash:digest(rows),unique:new Set(rows.map(r=>r.actual.result.hash)).size,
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
