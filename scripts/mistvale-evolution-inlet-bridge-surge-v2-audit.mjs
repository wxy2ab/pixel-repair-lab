// Offline-only audit. Read the sealed events, verify links and compare
// actual inventory withdrawals and repeat shots. No simulation or fitting.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {record} from './mistvale-evolution-inlet-book.mjs'
import {supplyNow,hornBudget} from './mistvale-evolution-inlet-bridge-surge-v2-policy.mjs'
const source='2ce7e734a0e8e5f78780bbb5d1f18092183ccb3bdf0941828b5dfbeb0d3096c7'
const home=join(root,'training/mistvale/evolution'),dir=join(home,'inlet-bridge-surge-v2',source)
function unit(){
  const s={bag:{hawkbrew:1}},u={id:22}
  const P={
    usable:()=>true,
    economy:{recipes:{skyhorn:{cost:{gold:21,metal:4,crystal:6}}},prices:(_,k)=>({buy:k==='metal'?4:5})},
    v11Orders:{
      item:(x,k,mode)=>({kind:mode,item:k,id:x.id}),
      craft:(s,k,n)=>{assert.equal(s.bag[k]||0,0);return {k,n}}
    }}
  const reserve=hornBudget(P,s)
  assert.equal(reserve,67)
  assert.deepEqual(supplyNow(P,s,u,'hawkbrew','use',reserve),{kind:'use',item:'hawkbrew',id:22})
  P.usable=()=>false
  assert.equal(supplyNow(P,s,u,'hawkbrew','use',reserve),undefined)
  s.bag={}
  assert.deepEqual(supplyNow(P,s,u,'hawkbrew','use',reserve),{k:'hawkbrew',n:67})
}
export function audit(verify=false){
  unit()
  const p=get(dir,'plan'),s=get(dir,'summary'),rows=get(dir,'rows'),legacy=get(dir,'legacy')
  const {map,seat}=p
  assert.deepEqual([source,s.hash,s.legacyHash,s.n,p.split],[digest(p),digest(rows),digest(legacy),12,'search'])
  const old=verified(join(home,'inlet-bridge-surge-edge',p.edge),p.edge,map,seat,'edge-1')
  assert.equal(p.old,old.link)
  const saved=t=>{
    const {one,receipt,link}=verified(dir,source,map,seat,t.arm),d=one.data
    assert.deepEqual([t.link,t.report.hash,t.result.hash,receipt.hash,d.trace.length,d.combat,d.repairs,d.result.winner===seat],
      [link,d.hash,d.hash,d.hash,receipt.n,p.combat,[],t.result.win])
    for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
    return one
  }
  const trace=saved(rows[0]).data.trace
  assert.deepEqual(trace.slice(0,402),old.one.data.trace.slice(0,402))
  assert.deepEqual(trace[401],[3,6,{kind:'economy',op:'craft',type:'hawkbrew'}])
  assert.deepEqual(trace[402],[3,6,{kind:'use',id:22,item:'hawkbrew'}])
  assert.equal(old.one.data.trace[402][2].kind,'attack')
  const inventory={same:402,made:trace[401],before:old.one.data.trace[402],after:trace[402],next:trace[403]}
  const target={i:map.i,index:map.index,players:map.players,seat,won:[]}
  const details=rows.map(t=>{
    const one=saved(t),trace=one.data.trace
    const events=trace.map(([k,round,a],offset)=>({k,round,offset,a})).filter(e=>e.k===seat)
    const first=t.report.own[0],pre=events.filter(e=>e.offset<(first?.offset??Infinity))
    const priorHorns=pre.filter(e=>e.a.op==='craft'&&e.a.type==='skyhorn')
    const winds=pre.filter(e=>e.a.kind==='use'&&e.a.item==='tailwind')
    const horns=events.filter(e=>e.a.kind==='use'&&e.a.item==='skyhorn')
    const brews=events.filter(e=>e.a.kind==='use'&&e.a.item==='hawkbrew')
    const entry={arm:t.arm,label:t.q.label,hash:t.result.hash,link:t.link,result:t.result,common:t.common,
      crew:[...new Set(pre.filter(e=>e.round===6&&e.a.kind==='move').map(e=>e.a.id))],
      winds:winds.length,priorHorns,horns,brews,ourAttacks:t.report.own,defense:t.report.incoming,
      changes:t.changes,legacy:null}
    if(t.q.hornAt)assert.ok(priorHorns.length)
    if(t.result.win){
      const old=legacy.find(x=>x.arm===t.arm+'-legacy')
      assert.ok(old?.same)
      assert.deepEqual(saved(old),one)
      record(target,p,old,'inlet-bridge-surge-v2','inventory')
      entry.legacy=old.link
    }
    return entry
  })
  assert.equal(target.won.length,new Set(rows.filter(t=>t.result.win).map(t=>t.result.hash)).size)
  const plan={source,script:version([import.meta.url]),legacy:s.legacyHash,rows:s.hash,split:p.split}
  const key=digest(plan),out=join(home,'inlet-bridge-surge-v2-audit',key)
  const summary={key,inventory,target,branches:details.length,distinct:new Set(details.map(t=>t.hash)).size,
    horns:details.filter(t=>t.horns.length).length,early:details.filter(t=>t.priorHorns.length).length,
    details}
  write(out,'plan',plan,verify);write(out,'summary',summary,verify)
  console.log(key,summary.early,summary.horns,target)
}
if(import.meta.main)audit(process.argv.includes('--verify'))
