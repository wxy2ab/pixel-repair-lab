// Command-level accounting only. Omniscient army totals here describe
// the replay after it is sealed. No policy imports this module.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,parents} from './mistvale-evolution-sentry-hard-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-sentry-hard-games.mjs'])
const opening='cbeae7886f975479c144c7b9e7db44a4acf22c97a80933aa70bf212e799e2d06',next='38bb2a55e8f5f17ad8b412f4f040af7c46a318aef4955b6df478274a8ad9e739'
const id='8-92'
const total=(xs,f)=>xs.reduce((v,x)=>v+f(x),0)
export function healing(before,after){
  const hp=new Map(before.map(u=>[u.id,u.hp]))
  const delta=after.filter(t=>hp.has(t.id)&&t.hp>hp.get(t.id)).map(t=>({id:t.id,amount:t.hp-hp.get(t.id)}))
  return {units:delta.length,hp:total(delta,t=>t.amount),delta}
}
function task(key,arm){
  const path=join(home,key),rows=read(join(path,'rows.json'))
  assert.equal(digest(read(join(path,'plan.json'))),key)
  assert.equal(digest(rows),read(join(path,'summary.json')).hash)
  const row=rows.find(t=>t.id===id&&t.arm===arm)
  const {data,log,link}=packed(join(path,arm,id+'.json.gz'))
  assert.equal(link,row.link)
  assert.equal(link,digest([row.key,data,log]))
  return {data,link,arm}
}
export function review(M,proof,src){
  const {config,seat}=proof.row,g=open(config),{trace,result}=src.data
  assert.equal(traceHash(trace),src.data.hash)
  const rounds=[],seen=new Set(),remnant=new Map(),medals=[]
  const own=()=>g.s.units.filter(u=>!u.side&&u.hp>0&&!u.guard).map(u=>({id:u.id,hp:u.hp}))
  let turn
  try{
    for(const [i,[k,r,a]]of trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){
        g.remnantTurns[k]++;remnant.set(k,r)
      }
      const track=k===seat&&r>=22
      if(track&&turn?.round!==r){
        const state=g.result()
        turn={round:r,offset:i,survivors:state.survivors,hp:state.hp,losses:state.losses,
          lordHP:state.lordHP,cash:g.s.gold[0],sales:0,income:0,recruits:[],paid:0,ward:0,skills:0,
          restore:0,crafted:0,attacks:0,oil:0}
        rounds.push(turn)
      }
      const balance=g.s.gold[0]
      const use=track&&a.kind==='use'&&a.item==='daybreak'
      const before=use?own():null
      g.act(a)
      if(!track||a.kind==='end')continue
      if(use){
        const healed=healing(before,own())
        medals.push({round:r,offset:i,...healed})
        turn.oil++
        turn.restore+=healed.hp
      }
      if(a.kind==='recruit'){turn.recruits.push(a.type);turn.paid+=balance-g.s.gold[0]}
      if(a.kind==='attack')turn.attacks++
      if(a.kind==='skill')turn.skills++
      if(a.kind==='order'&&a.order==='ward')turn.ward++
      if(a.op==='craft'&&a.type==='daybreak')turn.crafted++
      if(a.op==='sell'){turn.income+=g.s.gold[0]-balance;turn.sales++}
    }
    assert.deepEqual(g.result(),result)
  }finally{g.dispose()}
  function summary(list){
    const counters=['income','sales','paid','ward','skills','attacks','crafted','oil','restore']
    const mix=Object.fromEntries([...Map.groupBy(list.flatMap(t=>t.recruits),t=>t)].map(([k,v])=>[k,v.length]))
    return {...Object.fromEntries(counters.map(k=>[k,total(list,t=>t[k])])),recruits:total(list,t=>t.recruits.length),mix}
  }
  return {arm:src.arm,link:src.link,result,rounds,medals,early:summary(rounds.filter(t=>t.round<34)),
    common:summary(rounds.filter(t=>t.round>=34&&t.round<=40)),late:summary(rounds.filter(t=>t.round>=34))}
}
export function account(verify=false){
  const seed=parents()[id],M=runtime(),undo=installKnownForts(M)
  try{
    const group=[{...seed,arm:'steady'},task(opening,'salvo'),task(opening,'wing'),task(next,'recover'),task(next,'clash')]
    const rows=group.map(t=>review(M,seed.job.proof,t))
    const old=group[1].data.trace,win=group[3].data.trace
    const offset=win.findIndex((a,i)=>digest(a)!==digest(old[i]))
    const split={offset,before:old[offset],after:win[offset]}
    assert.ok(rows[3].result.winner===seed.job.proof.row.seat)
    const receipt=read(join(home,next,'proof-recover-8-92.json'))
    assert.equal(receipt.link,group[3].link)
    const summary={revision,opening,next,id,split,receipt,hash:digest(rows)}
    const key=digest(summary),dir=join(home,'account',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,split,old:rows[1].late,win:rows[3].late}))
    return {rows,summary,key}
  }finally{undo()}
}
if(import.meta.main)account(process.argv.includes('--verify'))
