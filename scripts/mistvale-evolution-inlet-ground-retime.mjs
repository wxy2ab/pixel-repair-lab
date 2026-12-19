// Explore execution timing when the four purchase alternatives and
// first contact plans give no win. Include early wins for strict polishing.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {root as ground} from './mistvale-evolution-inlet-ground-play.mjs'
import {root as source,programs} from './mistvale-evolution-inlet-ground-rescue.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-retime.mjs')])
export const root=join(home,'ground-retime',revision)
export function menu(base,trials){
  const fire=Math.max(3,Math.min(7,base.rounds-2))
  const candidates=[]
  for(const k of ['rider','bow']){
    const t=trials.find(a=>a.q.kind===k)
    if(!t)continue
    const {at}=t.q
    // Shift one element at a time. Share the exact same pre-launch
    // behaviour as the earlier version until the new reserve turn.
    for(const r of [at-1,at+1])candidates.push({kind:k,at:r,save:1})
  }
  for(const axis of [-1,1])candidates.push({kind:'team',axis,fire,
    start:Math.max(1,fire-3),guard:true,size:3,wind:true})
  return candidates
}
export function score(existing,t){
  if(!t.win||existing.some(y=>y.hash===t.hash))return 'miss'
  const wins=existing.filter(y=>y.win)
  if(!wins.length)return 'rescue'
  return wins.every(y=>improves(y,t))?'record':'win'
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const src=get(source,'plan'),orig=get(ground,'plan')
    assert.deepEqual([src.source,orig.split,orig.opponent,orig.engine],[digest(orig),'search',opponent,environment()])
    const p1=get(source,'pair-1'),p2=get(source,'pair-2')
    assert.deepEqual([p1.chain,p2.chain,digest(p2)],[digest(src),digest(p1),
      '2540fc9b4edac4c3c4b89941f850084ae164860db6b102c5af96743134724bf2'])
    const plan={revision,split:'search',parent:digest(p2),jobs:[]}
    for(const [j,page] of [p1,p2].entries())for(const [k,t] of page.records.entries()){
      const {i,seat,trials}=t,dir=join(source,'pair-'+(j+1),''+i),ticket=get(dir,'plan')
      const {map}=ticket
      const initial=get(ground,'map-'+(2*j+k+1)).index
      assert.deepEqual([digest(ticket),map.i,map.seat,ticket.menu,ticket.hashes],
        [t.key,i,seat,programs(initial),initial.record.traces.map(t=>t.hash)])
      if(!trials.length)continue
      const ref=verified(dir,t.key,map,seat,trials[0].arm)
      assert.equal(ref.link,trials[0].link)
      const existing=[...initial.record.traces,...trials.map(t=>t.y)]
      plan.jobs.push({map,combat:ref.one.data.combat,existing,proposals:menu(initial.results.base,trials)})
    }
    const key=digest(plan)
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const rows=[]
    for(const {map,combat,existing,proposals} of plan.jobs){
      const {i,seat}=map,dir=join(root,''+i),entries=[]
      for(const [j,q] of proposals.entries()){
        const driver=(M,ctx,base)=>q.kind==='team'?wings(M,ctx,base,q):rush(M,ctx,base,q)
        const arm=q.kind+'-'+j
        const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,verify)
        const {data,orders}=one
        assert.deepEqual([data.combat,data.repairs],[combat,[]])
        for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
        const y=terminal(data,seat),prior=[...existing,...entries.map(e=>e.y)]
        const effect=score(prior,y)
        if(effect!=='miss'&&!verify)assert.equal(runOne(M,mask,map,seat,arm,dir,key,driver,true,true).link,link)
        const t={i,seat,arm,link,q,y,effect,novel:!prior.some(p=>p.hash===y.hash),orders:orders[seat].length}
        save(dir,arm,t,verify)
        entries.push(t)
        console.log(i,arm,effect,y.rounds,y.losses)
      }
      const index=indexSeat([...existing.map(y=>({stream:'previous',y})),...entries.map(({arm,link,y})=>
        ({stream:'ground-retime',label:arm,link,y}))])
      rows.push({i,seat,entries,frontier:index.frontier,unique:index.traces.length})
      save(dir,'closed',rows.at(-1),verify)
    }
    save(root,'summary',{key,rows},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
