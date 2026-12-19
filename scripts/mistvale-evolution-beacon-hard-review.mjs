// Read-only replay for economic comparisons. Account for observed gold
// changes on actual transactions and preserve the action that diverged.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source,home} from './mistvale-evolution-beacon-hard-experiment.mjs'
import {previous as floor,pick,sources} from './mistvale-evolution-circuit-relief-origin.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const receipt='9c8565960bf38db8224f6ff27ea26bd87ce95164668a8dcae4be9dfafd84ed37'
const sum=(list,f)=>list.reduce((s,x)=>s+f(x),0)
function replay(M,job,record,baseline){
  const {seat,config}=job.proof.row,g=open(config),{trace,result}=record.data
  const seen=new Set(),controlled=new Set(record.data.events.filter(e=>e.stage==='beacon').map(e=>e.offset))
  const rounds=[],remnant=new Map()
  let turn
  try{
    for(const [offset,[k,r,a]]of trace.entries()){
      assert.equal(k,g.side)
      assert.equal(r,g.s.round)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){
        remnant.set(k,r);g.remnantTurns[k]++
      }
      let cash,quote
      const track=k===seat&&r>=36
      if(track){
        const s=M.v4Visible(g.view()),own=s.units.filter(t=>!t.side&&!t.guard)
        if(!turn||turn.r!==r){
          turn={r,own:own.length,enemy:s.units.filter(t=>t.side>0&&!t.guard).length,
            hp:sum(own,t=>t.hp),muster:[],sales:[],heals:0,attacks:0,commanderHits:0}
          rounds.push(turn)
        }
        if(a.kind==='attack'){
          turn.attacks++
          if(s.units.find(t=>t.id===a.target)?.type==='leader')turn.commanderHits++
        }
        if(a.item==='daybreak'&&a.kind==='use')turn.heals++
        if(a.op==='sell')quote=M.economy.quote(s,a)?.gold
        cash=s.gold[0]
      }
      g.act(a)
      if(track&&a.op==='sell'){
        const gold=g.s.gold[0]-cash
        assert.equal(gold,quote)
        turn.sales.push({type:a.type,amount:a.amount,gold,forced:controlled.has(offset)})
      }
      if(track&&a.kind==='recruit')turn.muster.push({type:a.type,cost:cash-g.s.gold[0],forced:controlled.has(offset)})
    }
    assert.deepEqual(result,g.result())
  }finally{g.dispose()}
  const summary=list=>{
    const sales=list.flatMap(t=>t.sales),troops=list.flatMap(t=>t.muster)
    return {sold:sales.length,earned:sum(sales,t=>t.gold),recruits:troops.length,cost:sum(troops,t=>t.cost),
      directed:troops.filter(t=>t.forced).length,heals:sum(list,t=>t.heals),
      attacks:sum(list,t=>t.attacks),commanderHits:sum(list,t=>t.commanderHits),
      mix:Object.fromEntries([...Map.groupBy(troops,t=>t.type)].map(([k,v])=>[k,v.length]))}
  }
  const index=trace.findIndex((t,i)=>i>=baseline.length||digest(t)!==digest(baseline[i]))
  const split=index<0?null:{index,before:baseline[index],after:trace[index]}
  return {key:record.arm,link:record.link,split,rounds,result,common:summary(rounds.filter(t=>t.r<=50)),all:summary(rounds)}
}
export function review(verify=false){
  const prior=load(receipt),src=source(),M=runtime(),undo=installKnownForts(M)
  try{
    const base=pick(src.job,sources(load(floor)))
    assert.equal(src.task.parent,base.link)
    const group=[{...base,arm:'original'},{...src,arm:'rush'}]
    for(const arm of ['line-36','sale-36','line-40','sale-40']){
      const ref=prior.attempts.find(t=>t.mode==='beacon-reserve-'+arm),raw=packed(join(root,ref.file))
      assert.equal(raw.link,ref.link)
      assert.equal(raw.link,digest([ref.key,raw.data,raw.log]))
      group.push({...raw,arm})
    }
    const data=group.map(r=>replay(M,src.job,r,src.data.trace))
    const info={receipt,revision:version([import.meta.url]),hash:digest(data)}
    const dir=join(home,'review',digest(info))
    write(dir,'rows',data,verify)
    write(dir,'summary',info,verify)
    console.log(dir)
    for(const t of data)console.log(t.key,t.split?.index,t.common.earned,t.common.recruits,t.common.heals,t.all.recruits)
    return {dir,data}
  }finally{undo()}
}
if(import.meta.main)review(process.argv.includes('--verify'))
