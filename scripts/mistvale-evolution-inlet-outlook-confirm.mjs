// Fresh SEARCH experiments. The plan and model hashes for both seats
// and all eight layouts in a block are written before the first match.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {queue} from './mistvale-evolution-inlet-outlook-confirm-bank.mjs'
import {replay} from './mistvale-evolution-inlet-outlook-data.mjs'
import {jobs} from './mistvale-evolution-inlet-outlook-play.mjs'
import {play} from './mistvale-evolution-inlet-outlook-trial.mjs'
import {arms} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {launch} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {train} from './mistvale-evolution-inlet-outlook-learn.mjs'

import {root as previous,bootstrap} from './mistvale-evolution-inlet-outlook-flow.mjs'
import {block} from './mistvale-evolution-inlet-outlook-revisit.mjs'
import {queue as prior} from './mistvale-evolution-inlet-outlook-bank.mjs'
import {reference,fit,select,compare} from './mistvale-evolution-inlet-outlook-complement.mjs'

const revision=version([...sources('mistvale-evolution-inlet-outlook-confirm.mjs')])
export const root=join(home,'outlook-confirm',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function historyFor(maps){
  const {history,cal,examples,model}=bootstrap(),old=prior(),p=get(previous,'plan'),end=get(previous,'summary')
  assert.deepEqual([p.bank,p.split,p.engine,p.opponent,end.plan],[old.key,'search',environment(),opponent,digest(p)])
  const seen=new Set([...history,...cal,...examples,...old.maps].map(t=>t.terrain))
  for(const m of maps){assert.ok(!seen.has(m.terrain));seen.add(m.terrain)}
  let chain=digest(p)
  for(let b=1;b<=6;b++){
    const sealed=block(b,old.maps,chain)
    chain=sealed.chain
    for(const m of sealed.scheduled){
      const {points,examples:ts}=get(join(sealed.dir,String(m.i)),'rows')
      history.push(points);examples.push(...ts)
    }
  }
  assert.equal(chain,end.chain)
  return {history,cal,examples,model,source:digest(end)}
}
function match(M,mask,map,folder,key,heads,verify){
  const ref=runOne(M,mask,map,null,'base',folder,key,null,verify,verify)
  const points=replay(M,mask,map,ref.one.data)
  const tasks=jobs([points],heads.hazard)
  const picks=tasks.map(t=>select(heads,t.trip,points.base[t.seat]))
  save(folder,'choices',{key,tasks,picks,baseline:ref.link},verify)
  const examples=[]
  for(const job of tasks){
    const {seat}=job,base=points.base[seat],dir=join(folder,'seat-'+seat)
    const decision=picks[seat],results={}
    if(job.trip){
      // Simulate in the precommitted retry order. Finish the panel even
      // on success; the other games are counterfactual labels only.
      const tmp={}
      for(const k of new Set([...decision.order,...arms])){
        tmp[k]=play(M,mask,heads.hazard,map,ref,job,k,dir,key,verify)
      }
      for(const k of arms)results[k]=tmp[k]
    }
    // Re-decision check of every chosen intervention and both seats of
    // the first layout of each block, including a silent baseline.
    const tested=decision.live!=='base'||map.slot===0
    if(tested){
      const y=game(M,mask,map,seat,launch(heads))
      assert.deepEqual([y.data.hash,y.data.repairs],[(results[decision.live]?.y??base).hash,[]])
      assert.equal(y.observations.find(t=>t.value.stage==='choice')?.value.arm??'base',decision.live)
    }
    examples.push({...job,base,decision,results,tested})
  }
  return {points,examples}
}
export function run(limit,mode){
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=48)
  assert.ok(['--verify','--run'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const {maps,key:bank}=queue(),{history,cal,examples,model,source}=historyFor(maps)
    const spec={revision,split:'search',usage:'search coverage replication',reference,source,bank,arms,engine:environment(),
      opponent,block:8,n:48,seats:96}
    console.log(root)
    save(root,'plan',spec,verify)
    let chain=digest(spec)
    const blocks=[],all=[]
    for(let first=0;first<limit;first+=spec.block){
      const b=1+first/spec.block,dir=join(root,'block-'+b)
      const heads=train(history,cal,model,examples,blocks.map(t=>({...t,search:t.ridge.hits})))
      heads.support=fit(examples)
      heads.reset=blocks.length>=2&&blocks.slice(-2).every(t=>t.search<t.reference.hits)
      const scheduled=maps.slice(first,first+spec.block).map((m,slot)=>({...m,slot}))
      const ticket={b,chain,scheduled,heads:digest(heads)},key=digest(ticket)
      const frozen=verify||exists(dir,'plan')
      save(dir,'heads',heads,frozen)
      save(dir,'plan',ticket,frozen)
      if(!frozen)console.log(JSON.stringify({b,key,evidence:heads.player.evidence,examples:heads.examples,
        pause:heads.player.pause,stalled:heads.stalled,threshold:heads.hazard.cuts[heads.hazard.method]}))
      const batch=[]
      for(const m of scheduled){
        const j=first+m.slot+1
        if(j>limit)return
        const folder=join(dir,String(m.i)),name='map-'+j,done=exists(root,name)
        if(!verify&&!done&&existsSync(join(root,'STOP')))return
        const row=done&&!verify?get(folder,'rows'):match(M,mask,m,folder,key,heads,verify)
        save(folder,'rows',row,verify||done)
        const stats=compare(row.examples)
        const page={chain,key,j,i:m.i,rows:digest(row),stats}
        save(root,name,page,verify||done)
        chain=digest(page)
        batch.push(...row.examples)
        history.push(row.points)
        if(!done||j===limit)console.log(JSON.stringify({j,i:m.i,stats,chain}))
      }
      examples.push(...batch);all.push(...batch)
      const report=compare(batch),totals=compare(all)
      const footer={b,chain,key,report,totals}
      save(root,'closed-'+b,footer,verify)
      chain=digest(footer)
      blocks.push(report)
    }
    if(limit===48)save(root,'summary',{plan:digest(spec),chain,blocks,totals:compare(all)},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??48),process.argv[3]??'--run')
