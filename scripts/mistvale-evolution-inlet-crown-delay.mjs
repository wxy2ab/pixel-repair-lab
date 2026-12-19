// Fixed Ford Strike follow-up on the same sealed SEARCH games.
// Unchanged paths are certified by induction over the incumbent's actions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {schedule as previous,root as ford} from './mistvale-evolution-inlet-ford-strike.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {arms,inspect,windowOpen,boundary,controller} from './mistvale-evolution-inlet-crown-delay-policy.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-crown-delay.mjs')])
export const root=join(home,'crown-delay',revision)
export function schedule(){
  const old=previous(),before=get(ford,'summary'),rows=get(ford,'rows')
  eq(digest(before),'7d8b6601bc08742a6ca9fa5ee2af6984b2a928aed0152488a996d6dc31cf1473')
  eq([before.key,digest(rows),old.plan.split],[digest(old.plan),before.hash,'search'])
  const jobs=old.jobs.slice().sort((a,b)=>Number(b.map.i===7332)-Number(a.map.i===7332))
  eq([jobs.length,jobs[0].map.i,rows.length],[24,7332,48])
  const plan={revision,split:'search',engine:environment(),source:digest(before),arms,maps:jobs.map(t=>t.map),
    selection:'Revisit every Ford duel leaders seat. First 7332/0 is a known failure, no case is held out.',
    rule:'Once per match R6-20. The first ordinary attack or end in each turn. No lord diversion.',
    reuse:'Replay and check incumbent, inspect each eligible command until first redirect. Replay 7332/0 both ways even on abstention.',
    objective:'Paired saved/lost vs base and the corresponding early strategy. Strict Pareto improvements on won games.'}
  return {jobs,plan,rows,key:digest(plan)}
}
export function locate(M,mask,map,ref){
  const d=ref.one.data,g=open(map.config)
  const branches=map.seats.map(()=>Object.fromEntries(arms.map(a=>[a,{marks:[],cut:null}])))
  const seen=new Set(),start=new Map()
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),d.repairs],[d.combat,map.terrain,[]])
    for(const [offset,[seat,r,a]] of d.trace.entries()){
      if(r>20)break
      eq([g.side,g.s.round],[seat,r])
      const turn=seat+'/'+r
      if(windowOpen(r)&&!seen.has(turn)){
        if(!start.has(turn)){
          const v=g.view()
          start.set(turn,{offset,visible:v.units.some(t=>t.side&&t.type==='leader'&&t.hp>0&&!t.guard&&!t.z&&!t.transport&&(!v.fog||M.explored(v,t)))})
        }
        if(boundary(a)){
          seen.add(turn)
          const live=g.view()
          live.config.seed=0
          for(const arm of arms){
            const b=branches[seat][arm]
            if(b.cut)continue
            const probe=mask.wrap(v=>({next:()=>inspect(M,v,a,arm)}))
            const mark=probe(live).next(live)
            const step={offset,start:start.get(turn),mark}
            b.marks.push(step)
            if(mark.choice)b.cut={...step,prefix:digest(d.trace.slice(0,offset))}
          }
        }
      }
      assert.ok(g.act(a))
    }
    return branches
  }finally{g.dispose()}
}
export function summarize(rows){
  const stats={n:rows.length,base:rows.filter(t=>t.base.win).length}
  for(const a of arms){
    const count=f=>rows.filter(t=>f(t[a],t.early[a],t.base)).length
    stats[a]={reuse:count(t=>t.reused),launched:count(t=>t.orders>0),fired:count(t=>t.orders===2),
      different:count(t=>t.diff),wins:count(t=>t.y.win),timeouts:count(t=>t.y.timeout),
      saved:count((t,e,b)=>!b.win&&t.y.win),lost:count((t,e,b)=>b.win&&!t.y.win),
      polish:count((t,e,b)=>b.win&&improves(b,t.y)),early:count((t,e)=>e.win),
      restored:count((t,e,b)=>b.win&&!e.win&&t.y.win),forgone:count((t,e,b)=>!b.win&&e.win&&!t.y.win),
      savedVsEarly:count((t,e)=>!e.win&&t.y.win),lostVsEarly:count((t,e)=>e.win&&!t.y.win),
      polishVsEarly:count((t,e)=>e.win&&improves(e,t.y))}
  }
  const found=t=>arms.some(a=>improves(t.base,t[a].y))
  stats.recovered=rows.filter(t=>!t.base.win&&found(t)).length
  stats.polished=rows.filter(t=>t.base.win&&found(t)).length
  stats.extra=rows.filter(t=>found(t)&&!Object.values(t.early).some(y=>improves(t.base,y))).length
  return stats
}
function trial(M,mask,map,seat,arm,dir,key,ref,proof,verify,closed){
  const base=terminal(ref.one.data,seat)
  if(!proof.cut&&!(map.i===7332&&seat===0)){
    assert.ok(proof.marks.every(t=>!t.mark.choice))
    return {arm,reused:true,link:ref.link,y:base,orders:0,diff:null}
  }
  const r=rollout(M,mask,map,seat,arm,dir,key,controller(arm),ref,null,verify,closed)
  const {link,one}=verified(dir,key,map,seat,arm)
  eq([link,one.data.terrain,one.data.repairs],[r.link,map.terrain,[]])
  if(!proof.cut){
    eq([one.data.trace,one.observations,r.orders],[ref.one.data.trace,[],0])
  }else{
    const {offset,mark,prefix}=proof.cut
    eq([digest(one.observations),digest(one.data.trace.slice(0,offset))],[digest([{offset,value:mark}]),prefix])
    eq([one.orders[seat][0].offset,r.diff?.offset],[offset,offset])
    eq(one.data.trace.slice(0,offset),ref.one.data.trace.slice(0,offset))
    assert.ok([1,2].includes(r.orders))
  }
  return {...r,reused:false}
}
export function run(verify){
  const {jobs,plan,rows:prior,key}=schedule(),rows=[]
  const unlock=verify?()=>{}:lock(root)
  let undo,mask,chain=key
  try{
    save(root,'plan',plan,verify)
    console.log(root,key)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(const {map,j,group} of jobs){
      if(!verify&&existsSync(join(root,'STOP')))return
      const ref=artifact(group,j,'base'),dir=join(root,String(map.i))
      eq(check(M,map,ref.one,null),ref.receipt)
      const proof=locate(M,mask,map,ref)
      save(dir,'proof',proof,verify)
      for(const seat of map.seats){
        const name='seat-'+seat,done=existsSync(join(dir,name+'.json'))
        const base=terminal(ref.one.data,seat),old=prior.find(t=>t.i===map.i&&t.seat===seat)
        eq([old.source,old.base],[ref.link,base])
        const early=Object.fromEntries(['direct','brace','screen'].map(a=>[a,old[a].y]))
        const row={i:map.i,seat,base,early,source:ref.link,chain,proof:digest(proof[seat])}
        for(const arm of arms){
          if(!verify&&existsSync(join(root,'STOP')))return
          row[arm]=trial(M,mask,map,seat,arm,dir,key,ref,proof[seat][arm],verify,done)
        }
        save(dir,name,row,verify||done)
        rows.push(row);chain=digest(row)
        console.log(JSON.stringify({n:rows.length,i:row.i,seat,chain,reused:arms.map(a=>row[a].reused)}))
      }
    }
    eq(rows.length,48)
    const summary={key,hash:digest(rows),chain,stats:summarize(rows)}
    save(root,'rows',rows,verify);save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
