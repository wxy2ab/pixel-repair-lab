// Only the SEARCH optimizer has access to the already paid parent.
// There are two alternatives, so learn a signed preference within the
// position. A large common intercept cannot change their ordering.
import {menu,vector} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {effects} from './mistvale-evolution-inlet-lance-harbor-effect.mjs'
import {dot} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {better,update} from './mistvale-evolution-inlet-lance-market-learn.mjs'

export function create(shared){
  const {keys,mean,scale}=shared
  const head=()=>{
    const w=Array(keys.length+3).fill(0)
    return {w,C:w.map((_,i)=>w.map((_,j)=>i===j?1/(i<3?40:125):0)),count:0,dry:0}
  }
  return {stats:{keys,mean,scale},rescue:head(),polish:head()}
}
export function options(state,{view,x}){
  const b=view.incumbent
  if(!menu.includes(b))throw Error('Missing common-prefix parent')
  const e=effects(view,x)
  return menu.filter(a=>a!==b).map(arm=>{
    const f=vector(state.stats,e[arm]).slice(1)
    return {arm,z:[...menu.map(t=>+(arm===t)),...f]}
  })
}
function head(s,b){return b.win?s.polish:s.rescue}
export function rank(state,choices,scores,b){
  const h=head(state,b)
  const rows=choices.map(({arm,z})=>{
    const radius=Math.sqrt(Math.max(0,dot(z,h.C.map(t=>dot(z,t)))))
    const value=dot(h.w,z),live=scores.both[arm]
    return {arm,value,live,radius,score:value+live*(b.win?.18:.75)+radius*(h.dry>=4?.6:.04)}
  })
  const top=f=>rows.slice().sort((a,b)=>f(b)-f(a))[0].arm
  return {explore:h.dry>=4,prior:top(r=>scores.prior[r.arm]),live:top(r=>r.live),trained:top(r=>r.score),rows}
}
export function complete(results){
  for(const a of menu){
    const t=results[a]
    if(typeof t?.win!=='boolean'||typeof t.timeout!=='boolean'||!Number.isSafeInteger(t.actions)||t.actions<=0||
      !Number.isFinite(t.losses)||!Number.isFinite(t.rounds))throw Error('Incomplete triple')
  }
}
export function feedback(state,choices,b,ys,decision,weight=1){
  complete(ys)
  const h=head(state,b)
  if(decision)h.dry=better(b,ys[decision.trained])?0:h.dry+1
  const gain=t=>+better(b,t)
  const [left,right]=choices
  const diff=left.z.map((n,k)=>n-right.z[k])
  const label=gain(ys[left.arm])-gain(ys[right.arm])
  update(h,diff,label,weight)
}
// Equal command budgets. An unfinished second game has no outcome.
// Keep strictly better wins only, including a second possible improvement.
export function replay(b,ys,first,cap){
  complete(ys)
  if(!menu.includes(first)||first===b||!menu.includes(b)||!Number.isSafeInteger(cap)||cap<1)throw Error('Invalid retry')
  let best=ys[b],spent=0,hits=0,completed=0
  for(const a of [first,menu.find(k=>k!==b&&k!==first)]){
    const t=ys[a],bill=Math.min(cap-spent,t.actions)
    spent+=bill
    if(bill<t.actions)break
    completed++
    if(better(best,t)){best=t;hits++}
  }
  return {cap,spent,completed,hit:+(hits>0),rescue:+(!ys[b].win&&best.win),polish:+(ys[b].win&&hits>0),
    twice:+(hits===2),best:best.hash}
}
