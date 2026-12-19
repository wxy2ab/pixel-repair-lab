// Offline search only. An incumbent supplies a starting policy, not commands
// the new game is allowed to copy. Recompute the next frontier after a win.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {root as trial,schedule as parent} from './mistvale-evolution-inlet-crown-trial.mjs'
import {root as delay} from './mistvale-evolution-inlet-crown-delay.mjs'
import {driver,proposal,arms} from './mistvale-evolution-inlet-crown-command.mjs'
import {inspect,arms as late,controller,boundary,windowOpen} from './mistvale-evolution-inlet-crown-delay-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-crown-revisit.mjs')])
export const root=join(home,'crown-revisit',revision)
const eq=assert.deepEqual, budget=5
const present=(d,k)=>existsSync(join(d,k+'.json'))
export function strongest(items){
  const wins=items.filter(t=>t.y.win).sort((a,b)=>a.y.rounds-b.y.rounds||a.y.losses-b.y.losses)
  return wins[0]??items.find(t=>t.source==='grid'&&t.name==='base')
}
export function setup(){
  const set=parent(),pilot=get(trial,'pilot'),end=get(delay,'summary')
  eq([pilot.key,end.key],[digest(set.plan),digest(get(delay,'plan'))])
  const jobs=[],plans=[]
  const subset=set.jobs.slice(0,24).filter(t=>t.map.config.townLimits?.actions)
  subset.sort((a,b)=>Number(b.map.i===7335)-Number(a.map.i===7335))
  for(const {map,group} of subset){
    const grid=get(group.dir,'rows')
    for(const seat of map.seats){
      const j=grid.findIndex(t=>t.i===map.i&&t.seat===seat),t=grid[j]
      eq([t.group,group.plan.tasks[j].i,group.plan.tasks[j].seat],['leaders/limited/2',map.i,seat])
      const items=Object.entries(t.results).map(([name,y])=>({source:'grid',name,y,link:t.links[name],opening:name,steps:[]}))
      for(const [source,dir,names] of [['delay',delay,late],['trial',trial,arms]]){
        const r=get(join(dir,String(map.i)),'seat-'+seat)
        eq([r.i,r.seat,r.base,r.source],[map.i,seat,t.results.base,t.links.base])
        for(const name of names){
          const {link,y,diff}=r[name]
          items.push({source,name,link,y,opening:'base',steps:diff?[{name,round:diff.now[1]}]:[]})
        }
      }
      eq(items.length,10)
      const start=strongest(items)
      const spec={i:map.i,seat,items,start}
      jobs.push({spec,group,map,j})
      plans.push(spec)
    }
  }
  eq(jobs.length,32)
  const plan={revision,engine:environment(),split:'search',budget,opponent:set.plan.opponent,
    pilot:digest(pilot),delay:digest(end),stamps:set.plan.stamps.slice(0,4),plans,
    selection:'All limited pilot duel seats. Shortest archived win then fewest losses, base when none. Revisit only later rounds. No DEV.',
    acceptance:'Keep a win over a nonwin or a strict Pareto improvement in rounds and losses. Retain every failed attempt.'}
  return {jobs,plan,key:digest(plan)}
}

// Only the opening and the round/arm choices are supplied to gameplay.
// Buffer opening notifications in case the order is replaced.
export function compose(group,opening,steps){
  const byRound=new Map(steps.map(t=>[t.round,t.name]))
  eq(byRound.size,steps.length)
  return (M,ctx,base,record)=>{
    const notes=[]
    const prior=actor(group,opening,{})(M,{...ctx,notify:e=>notes.push(e)},base,record)
    return v=>{
      const name=byRound.get(v.round)
      let replaced=false
      const notify=e=>{replaced=true;ctx.notify(e)}
      const factory=name&&(late.includes(name)?controller(name):driver(name))
      const policy=factory?factory(M,{...ctx,notify},prior,record):prior
      const turn=policy(v)
      return {next(live=v){
        replaced=false
        const a=turn.next(live)
        if(!replaced)for(const e of notes)ctx.notify(e)
        notes.length=0
        return a
      }}
    }
  }
}

// Locate alternatives on the last accepted trace. Later events never enter
// the per-round controller, including the opponent's response to this move.
export function opportunities(M,mask,map,seat,data,after){
  const g=open(map.config),choices=[],started=new Set(),reviewed=new Set()
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[k,round,a]] of data.trace.entries()){
      if(round>30)break
      eq([g.side,g.s.round],[k,round])
      if(k===seat&&round>after){
        const first=!started.has(round),review=windowOpen(round)&&boundary(a)&&!reviewed.has(round)
        started.add(round)
        if(review)reviewed.add(round)
        if(first||review){
          const v=g.view()
          v.config.seed=0
          mask.wrap(live=>({next(){
            if(first){
              const mark=proposal(M,live,a,true,'rush')
              if(mark)choices.push({name:'rush',round,offset,mark})
            }
            if(review)for(const name of late){
              const mark=inspect(M,live,a,name)
              if(mark.choice)choices.push({name,round,offset,mark})
            }
          }}))(v).next(v)
        }
      }
      assert.ok(g.act(a))
    }
    return choices
  }finally{g.dispose()}
}
export function prioritize(choices){
  const groups=Object.groupBy(choices,t=>t.name)
  const rush=groups.rush??[],brace=groups.brace??[],direct=groups.direct??[]
  rush.sort((a,b)=>b.mark.prob-a.mark.prob)
  brace.sort((a,b)=>b.mark.choice.score-a.mark.choice.score)
  // Alternate roles and rounds. A losing first execution cannot exhaust
  // the strategy's other opportunities.
  const out=[]
  for(let k=0;k<Math.max(rush.length,direct.length,brace.length);k++)
    for(const t of [rush[k],direct[k],brace[k]])if(t)out.push(t)
  return out
}

function search(M,mask,job,key,verify){
  const {spec,group,map,j}=job,{i,seat,start}=spec
  const dir=join(root,String(i)),name='seat-'+seat,done=present(dir,name)
  const source=start.source==='delay'?delay:trial
  let ref=start.source==='grid'?artifact(group,j,start.name)
    :verified(join(source,String(i)),digest(get(source,'plan')),map,seat,start.name)
  eq([ref.link,terminal(ref.one.data,seat)],[start.link,start.y])
  eq(check(M,map,ref.one,start.source==='grid'&&start.name==='base'?null:seat),ref.receipt)
  const steps=start.steps.slice(),attempts=[],reviews=[]
  let current=start.y,queue
  for(let q=1;q<=budget;q++){
    if(!queue){
      queue=prioritize(opportunities(M,mask,map,seat,ref.one.data,steps.at(-1)?.round??0))
      reviews.push({parent:ref.link,choices:queue.slice()})
    }
    if(!queue.length)break
    const {name:arm,round,offset,mark}=queue.shift(),next={name:arm,round}
    const play=compose(domain(map.config),start.opening,[...steps,next])
    const result=rollout(M,mask,map,seat,'pass'+q,dir,key,play,ref,null,verify,done)
    const item=verified(dir,key,map,seat,result.arm),{one}=item
    eq([item.link,result.diff?.offset,one.data.repairs],[result.link,offset,[]])
    eq(one.data.trace.slice(0,offset),ref.one.data.trace.slice(0,offset))
    assert.ok(one.observations.some(e=>e.offset===offset&&digest(e.value.mark??e.value)===digest(mark)))
    const accepted=strict(current,result.y)
    attempts.push({parent:ref.link,before:current,next,offset,...result,accepted})
    if(accepted){
      steps.push(next)
      ref=item
      current=result.y
      queue=null
    }
  }
  const row={i,seat,start,attempts,reviews,steps,best:current,link:ref.link}
  save(dir,name,row,done||verify)
  return row
}
export function summarize(rows){
  const count=f=>rows.filter(f).length
  const attempts=rows.flatMap(r=>r.attempts)
  return {n:rows.length,before:count(t=>t.start.y.win),after:count(t=>t.best.win),
    attempts:attempts.length,accepted:attempts.filter(t=>t.accepted).length,
    polished:count(t=>t.start.y.win&&strict(t.start.y,t.best)),
    rescued:count(t=>!t.start.y.win&&t.best.win),
    repeated:count(t=>t.attempts.filter(a=>a.accepted).length>1),
    harmed:count(t=>t.start.y.win&&!t.best.win),rejectedLoss:attempts.filter(t=>t.before.win&&!t.y.win).length}
}
export function run(n,verify){
  const {plan,key,jobs}=setup(),rows=[]
  assert.ok(Number.isInteger(n)&&n>=1&&n<=jobs.length)
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(const job of jobs.slice(0,n)){
      if(!verify&&existsSync(join(root,'STOP')))return
      const {i,seat}=job.spec,d=join(root,String(i)),file='seat-'+seat
      const row=!verify&&present(d,file)?get(d,file):search(M,mask,job,key,verify)
      eq([row.i,row.seat,row.start],[i,seat,job.spec.start])
      rows.push(row)
      save(root,'done-'+rows.length,{i,seat,key,hash:digest(row)},verify)
      console.log(JSON.stringify({i,seat,...summarize(rows)}))
    }
    if(n===jobs.length){
      const stats=summarize(rows)
      eq(stats.harmed,0)
      save(root,'rows',rows,verify)
      save(root,'summary',{key,rows:digest(rows),stats},verify)
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
