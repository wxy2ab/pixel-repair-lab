// Rebuild public decision windows and compare them to observed attack orders.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {prepare,matrix} from './mistvale-evolution-inlet-ground-intercept-policy.mjs'
import {root} from './mistvale-evolution-inlet-ground-intercept-transfer.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-intercept-transfer-view.mjs')])
export function observe(P,v){
  const b=situation(P,v),round=v.round
  if(!b)return {round,reason:'no-lord'}
  const t=b.foes.find(f=>f.u.type==='leader')
  if(!t)return {round,reason:'no-visible-enemy-leader'}
  const {s,lord}=b,pool=s.commands?.[0]
  const wind=Boolean(P.usable(s,lord,'tailwind')||P.v11Orders.craft(s,'tailwind'))
  const potential=matrix(P,b,t,wind).map(r=>r.id)
  const ready=prepare(P,v,'focus')
  const reason=!pool||pool.used||pool.points<P.commandTypes.charge.cost?'no-command':
    potential.length<2?'not-enough-attackers':!ready?'damage-budget':'ready'
  return {round,reason,wind,potential,gap:P.distance(t.u,lord),points:pool?.points}
}
function audit(P,mask,map,d,t){
  const g=open(map.config),seat=t.seat,views=[],attacks=[],supplies=[]
  const ruler=k=>g.s.units.find(u=>u.type==='leader'&&u.side===k).id
  const ids=[ruler(0),ruler(1)]
  const measure=mask.wrap(v=>{
    views.push(observe(P,v))
    return {next(){throw Error('Read-only observer')}}
  })
  try{
    let last=0
    for(const [k,r,a] of d.trace){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(k===seat&&r>t.q.until&&last!==r&&(!t.signal||r<=t.signal.round)){
        const v=g.view()
        v.config.seed=0
        measure(v)
        last=r
      }
      const target=a.kind==='attack'&&a.target===ids[1-k]
      const hp=()=>g.s.units.find(u=>u.id===a.target)?.hp??0
      const before=target&&hp()
      assert.ok(g.act(a))
      if(target)attacks.push({round:r,ownAttack:k===seat,from:a.id,before,after:hp()})
      if(k===seat&&r===t.signal?.round&&a.kind==='use')supplies.push(a)
    }
    assert.deepEqual(g.result(),d.result)
    assert.equal(views.find(v=>v.reason==='ready')?.round,t.signal?.round)
    return {i:t.i,seat,arm:t.arm,views,attacks,supplies}
  }finally{g.dispose()}
}
export function replay(verify){
  const plan=get(root,'plan'),{key,rows}=get(root,'summary')
  assert.deepEqual([digest(plan),plan.split],[key,'search'])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),P=masked(visible(M)),reports=[]
  try{
    for(const t of rows){
      const {map}=plan.selected.find(j=>j.i===t.i)
      const {one,link}=verified(join(root,''+t.i),key,map,t.seat,t.arm)
      assert.equal(link,t.link)
      const report=audit(P,mask,map,one.data,t)
      reports.push(report)
      console.log(t.i,t.arm,report.views.map(a=>a.reason).join(','),JSON.stringify(report.attacks.filter(a=>a.ownAttack)),report.attacks.find(a=>!a.ownAttack)?.round)
    }
    save(root,'views-'+revision,{key,revision,rows:digest(rows),reports},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)replay(process.argv.includes('--verify'))
