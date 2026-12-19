// Reopen a failed defence at its first promising counterattack.
// Enemy leader ID and the original timeline are offline labels only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {root as source} from './mistvale-evolution-inlet-ground-line.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-counter.mjs')])
export const root=join(home,'ground-counter',revision)
export function proposals(q,trace,side,chiefs){
  const hit=trace.find(([k,r,a])=>k===side&&r>q.until+1&&a.kind==='attack'&&chiefs.has(a.target))
  if(!hit)return []
  return [hit[1],hit[1]-1].flatMap(at=>['team','bow','rider'].map(kind=>({q,kind,at})))
}
export function driver({q,kind,at}){
  return (M,ctx,base,record)=>{
    const defend=hold(q)(M,ctx,base,record)
    const attack=kind==='team'?wings(M,ctx,base,{start:at,fire:at,axis:0,size:5,wind:true}):
      rush(M,ctx,base,{kind,at,save:0})
    return v=>v.round<at?defend(v):attack(v)
  }
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const prior=get(source,'plan'),{key,pages}=get(source,'summary')
    assert.deepEqual([digest(prior),prior.engine,prior.opponent,prior.split],[key,environment(),opponent,'search'])
    const jobs=[]
    for(const [j,{map,combat,past}] of prior.jobs.entries()){
      const {i,seat}=map,game=open(map.config)
      let chiefs
      try{chiefs=new Set(game.s.units.filter(t=>t.type==='leader'&&t.side!==seat).map(t=>t.id))}
      finally{game.dispose()}
      const rows=pages[j].trials,choices=[]
      if(rows.some(t=>t.y.win))continue
      for(const t of rows){
        const {one,link}=verified(join(source,''+i),key,map,seat,t.arm)
        assert.deepEqual([link,terminal(one.data,seat)],[t.link,t.y])
        if(!t.novel)continue
        for(const p of proposals(t.q,one.data.trace,seat,chiefs))
          choices.push({...p,parent:t.arm,link})
      }
      jobs.push({map,combat,choices,hashes:[...past,...rows.map(t=>t.y)].map(t=>t.hash)})
    }
    const plan={revision,parent:key,split:'search',jobs}
    const stamp=digest(plan)
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native(),results=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(const {map,combat,choices,hashes} of jobs){
      const {i,seat}=map,dir=join(root,''+i),seen=new Set(hashes)
      for(const [j,p] of choices.entries()){
        const arm='counter-'+j,agent=driver(p)
        const parent=verified(join(source,''+i),key,map,seat,p.parent)
        const {one,link}=runOne(M,mask,map,seat,arm,dir,stamp,agent,verify,verify)
        const {orders,data}=one
        assert.deepEqual([data.combat,data.repairs],[combat,[]])
        for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
        const diff=difference(data.trace,parent.one.data.trace)
        if(diff)assert.ok(diff.now[0]===seat&&diff.now[1]>=p.at)
        const y=terminal(data,seat),novel=!seen.has(y.hash)
        if(y.win&&novel&&!verify)assert.equal(runOne(M,mask,map,seat,arm,dir,stamp,agent,true,true).link,link)
        const row={i,seat,arm,p,diff,y,link,novel}
        save(dir,arm,row,verify)
        seen.add(y.hash)
        results.push(row)
        console.log(arm,p.parent,p.kind,p.at,y.win,y.rounds,y.losses,novel)
      }
    }
    save(root,'summary',{stamp,results},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
