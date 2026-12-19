// Keep both order changes. A town can still craft another prism after
// buying a gem, a wind and flurry. Choose an unspent field unit or leave
// the item to the next eligible shooter.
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
const prior='f215f41b5ee849e276ddff2159a1ef23196b4e1332ec9cc3bc7fe9a463e73edf'
const revision=version([import.meta.url,'mistvale-evolution-expedition-end-pair.mjs','mistvale-evolution-expedition-end-order.mjs',
  'mistvale-evolution-expedition-end-policy.mjs'])

export function recipient(M,s,c,mode){
  if(mode==='next')return
  const target=c.ranked.find(t=>t.lord)?.lord
  if(!target||s.fog&&!M.explored(s,target))return
  const units=c.line.filter(u=>u.hp>0&&!u.guard&&!u.acted&&!u.transport&&!u.z&&!u.gear&&M.usable(s,u,'prism'))
  const range=u=>c.range.get(u).reach
  const weight=u=>{
    const d=M.distance(u,target)
    return mode==='rear'?d+range(u)*12:mode==='short'?d-range(u)*12:-d-range(u)*12
  }
  return units.sort((a,b)=>weight(b)-weight(a))[0]
}
function pair(M,ctx,task,log){
  let e
  const run=interpose(M,{...ctx,notify:z=>{e=z}},task,log)
  return live=>{
    const turn=run(live),round=live.round
    let began=false,done=false,next,hits=0,bought=false,given=false
    return {next(v=live){
      if(began&&hits>=2&&(!bought||!given)){
        const s=M.v4Visible(v)
        if(!bought){
          bought=true
          const action=M.v11Orders.craft(s,'prism')
          if(action?.op==='craft'){
            ctx.notify({round,action,stage:'spare'})
            return action
          }
        }
        if(!given){
          given=true
          const u=recipient(M,s,M.v7Context(s),task.mode)
          if(u){
            const action=M.v11Orders.item(u,'prism','equip')
            ctx.notify({round,action,stage:'assign'})
            return action
          }
        }
      }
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
      if(began&&a.kind==='attack')hits++
      if(began&&e?.stage==='duel'&&a.kind==='attack'){
        const z=choices(M,v,a,task.policy.spec)[0]
        if(z&&!done){
          done=true
          const action=z.move??z.act
          if(z.move)next=z.act
          ctx.notify({round,action,stage:'follow',original:a})
          return action
        }
      }
      if(e)ctx.notify(e)
      return a
    }}
  }
}

function setup(){
  const source=join(root,'training/mistvale/evolution/expedition-end-pair',prior)
  const get=name=>read(join(source,name+'.json'))
  const old=get('plan'),summary=get('summary'),rows=get('rows')
  assert.equal(prior,digest(old))
  assert.equal(prior,summary.key)
  assert.equal(summary.hash,digest(rows))
  assert.equal(summary.hash,'9bc2d3bc7072a4e8a9cf143830fe48f2db96381bc0c356d71ff9ff32107be0b7')
  const t=old.targets[0],r=rows.find(q=>q.again&&!q.delay)
  const {data,link,log}=packed(join(source,r.arm,r.id+'.json.gz'))
  assert.equal(link,r.link)
  assert.equal(link,digest([r.key,data,log]))
  const n=r.hits[1].offset+1
  const prefix={n,hash:digest(data.trace.slice(0,n))}
  const records=[{...t,parent:link,origin:r.arm,closestHP:r.closestHP,prefix}]
  const jobs=original().jobs.filter(j=>j.id===t.id)
  const plan={revision,previous,prior,targets:records}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/expedition-end-supply',key)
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
    for(const mode of ['next','rear','short','near']){
      if(rows.some(r=>r.actual.result.win))break
      const task={id:t.id,arm:'spare-'+mode,mode,parent:t.parent,policy:t.policy,index:t.index,pick:t.pick}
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
      assert.equal(data.trace[t.prefix.n][2].type,'prism')
      assert.equal(data.trace[t.prefix.n][2].op,'craft')
      const {marks,visits}=milestones(M,job,data)
      assert.deepEqual(marks.slice(0,t.marks.length),t.marks)
      const hits=visits.filter(h=>h.offset>=t.record.n)
      const closestHP=Math.min(999,...hits.map(h=>h.left))
      const events=data.events.filter(e=>['alternate','spare','assign','follow','follow-up','enhance'].includes(e.stage))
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
