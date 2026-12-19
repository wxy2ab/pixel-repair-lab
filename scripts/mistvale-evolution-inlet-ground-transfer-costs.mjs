// Labels and resource audit for the archived four arms. None of this
// offline bookkeeping is read by the transfer driver.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {save,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {readLoop,root} from './mistvale-evolution-inlet-ground-transfer-verify.mjs'
import {budget,pairs} from './mistvale-evolution-inlet-ground-transfer-policy.mjs'

const version=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
function board(M,g){
  const v=g.view(),friends=v.units.filter(u=>!u.side&&u.hp>0)
  const ruler=friends.find(u=>u.type==='leader')
  const types={}
  for(const u of friends)types[u.type]=(types[u.type]??0)+1
  return {gold:v.gold[0],stock:v.eco?.stocks?.[0]?{...v.eco.stocks[0]}:null,
    hp:ruler?.hp??0,army:friends.length,near:ruler?friends.filter(u=>M.distance(ruler,u)<=4).length:0,types}
}
export function measure(M,spec,t){
  const {map,seat}=spec,{name,link,one}=t,{data}=one
  const notices=new Map(one.orders[seat].map(e=>[e.offset,e]))
  const g=open(map.config),turns=[],transactions=[],hits=[]
  let previous=-1,round=0,orphan=false
  try{
    g.s.rng=g.s.rng>>>0
    assert.equal(g.s.rng,data.combat)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(previous!==k||round!==r){
        previous=k;round=r
        orphan=!g.s.units.some(u=>!u.side&&u.type==='leader')
        if(orphan)g.remnantTurns[k]++
      }
      const audit=k===seat&&r>=budget.first&&r<=budget.last
      const transaction=audit&&['economy','hireHero','recruit'].includes(a.kind)
      const before=transaction?g.view().gold[0]:null
      if(k===seat&&a.kind==='attack')hits.push({r,offset,id:a.id,target:a.target})
      if(k===seat&&a.kind==='end'&&r<=12)turns.push({r,...board(M,g)})
      assert.ok(g.act(a))
      if(transaction){
        assert.equal(g.side,seat)
        const after=g.view().gold[0]
        const e=notices.get(offset)
        transactions.push({r,offset,a,before,after,cost:before-after,program:e?.stage==='command/open-purchase',
          job:e?.job??null})
      }
      if(g.s.phase==='playing'&&g.side===k&&a.kind!=='end'&&!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true;g.remnantTurns[k]++
      }
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  const sum=xs=>xs.reduce((n,t)=>n+t.cost,0)
  const orders=transactions.filter(t=>t.program)
  const payments=orders.filter(t=>t.a.kind==='recruit'||t.a.kind==='hireHero')
  const hired=payments.filter(t=>t.a.kind==='hireHero'),recruits=payments.filter(t=>t.a.kind==='recruit')
  for(const r of new Set(payments.map(t=>t.r)))assert.ok(payments.filter(t=>t.r===r).length<=budget.purchasesPerTurn)
  const decisions=one.observations.filter(t=>t.value.stage==='decision')
  const release=decisions.find(t=>t.value.decision!=='gather')?.value??null
  const picket=one.orders[seat].filter(t=>t.stage==='command/picket')
  const outcome={rounds:t.y.rounds,win:t.y.win,losses:t.y.losses,actions:t.y.actions,
    survivors:data.result.survivors[seat],structures:data.result.city[seat].buildings,outAt:data.result.outAt}
  const economy={orders:payments.length,heroes:hired.map(t=>t.a.hero),recruits:recruits.map(t=>t.a.type),
    pay:sum(payments),saleGold:-sum(orders.filter(t=>t.a.op==='sell')),programNet:sum(orders),
    spendingNet:sum(transactions),heroGold:sum(hired),recruitGold:sum(recruits)}
  return {name,link,economy,turns,transactions,picket,release,firstAttack:hits[0],outcome}
}
export function audit(verify){
  const {spec,panel}=readLoop(),plan=get(root,'plan'),report=get(root,'summary')
  assert.equal(digest(plan),report.key)
  const M=native(),undo=installKnownForts(M)
  try{
    const records=panel.map(t=>measure(M,spec,t))
    const contrasts=pairs.map(([name,control])=>{
      const trace=k=>panel.find(t=>t.name===k).one.data.trace
      const diff=difference(trace(name),trace(control))
      assert.deepEqual([diff.now[0],diff.was[0]],[spec.seat,spec.seat])
      const prefix=digest(trace(name).slice(0,diff.offset))
      assert.equal(prefix,digest(trace(control).slice(0,diff.offset)))
      return {name,control,diff,prefix}
    })
    save(root,'costs-'+version,{key:report.key,version,records,contrasts},verify)
    for(const t of records)console.log(t.name,t.economy,t.turns.filter(r=>[7,10].includes(r.r)),t.release,t.picket.length,t.outcome)
  }finally{undo()}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
