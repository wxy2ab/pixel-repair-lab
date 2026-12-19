// Time-to-improvement heads estimate P(strict gain AND fits the budget).
// No suffix length or terminal is visible to the scheduler before payment.
import {boost} from './mistvale-evolution-inlet-harbor-pair-continue.mjs'
import {estimate} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {family,features,orders,improves,situation,search} from './mistvale-evolution-inlet-shoal-policy.mjs'
const bounds=[.125,.25,.375,.5,.625,.75,.875,1,1.25,1.5,2]
const code=(arms,k)=>arms.map(a=>+(a===k))
function target(b,y,paid){
  const remain=(y.actions-paid)/b.actions
  return [Math.min(1,remain/2),...bounds.map(t=>+(improves(b,y)&&remain<=t))]
}
export function fit(rows,old){
  const arms=[...new Set(Object.values(old.groups).flatMap(t=>t.arms))].sort()
  const start={},progress=[]
  for(const [k,ts] of Map.groupBy(rows,t=>family(t.c))){
    const keys=old.groups[k].arms
    start[k]=[false,true].map(win=>boost(ts.filter(t=>t.results.base.win===win).map(t=>{
      const b=t.results.base
      return {x:situation(t.c,b),w:3/t.c.n,y:keys.flatMap(a=>target(b,t.results[a],0))}
    }),{rounds:48,step:.09,depth:2,prior:8}))
  }
  for(const win of [false,true]){
    const data=[]
    for(const t of rows){
      const b=t.results.base
      if(b.win!==win)continue
      const keys=old.groups[family(t.c)].arms
      for(const k of keys){
        for(const p of t.paths[k]){
          if(p.spent>=2*b.actions||win&&p.round>b.rounds)break
          data.push({x:features(t.c,b,t.paths.base,p).concat(code(arms,k)),
            w:6/t.c.n/keys.length,y:target(b,t.results[k],p.spent)})
        }
      }
    }
    progress.push(boost(data,{rounds:44,step:.1,depth:3,prior:14}))
  }
  return {arms,start,progress}
}
export function value(y,left){
  if(left<=0)return 0
  let probability=0,last=0
  for(const [j,t] of bounds.entries()){
    const next=Math.max(probability,y[j+1])
    if(t>=left){
      probability+=(next-probability)*(left-last)/(t-last)
      break
    }
    last=t;probability=next
  }
  return probability/(.25+Math.min(left,2*y[0]))**.6
}
export function execute(control,model,c,b,ref,rule,run){
  const cap=2*b.actions,group=family(c),old=control.old,entry=old.groups[group],keys=entry.arms
  const order=orders(entry,c,b),log=[],best=[],used=new Set()
  let spent=0,champion=b
  function finish(k,y){
    if(!improves(champion,y))return false
    best.push(k);champion=y
    return true
  }
  // A conservative variant preserves all original trials and results.
  // A successful search used to leave the rest of its budget untouched.
  if(rule.keep){
    const first=search(old,c,b,ref,control.rule,(k,left,stop)=>{
      const r=run(k,left,stop)
      if(r.y)finish(k,r.y)
      return r
    })
    spent=first.spent
    for(const t of first.log){log.push(t);used.add(t.k)}
    if((best[0]??null)!==first.hit)throw Error('Original hit changed')
    if(!first.hit||spent===cap)return {...first,best}
  }
  const y=estimate(model.start[group][+b.win],situation(c,b)),width=bounds.length+1
  const rates=Object.fromEntries(keys.map((k,j)=>[k,y.slice(width*j,width*(j+1))]))
  function priorities(left){
    const available=order.filter(t=>!used.has(t.k))
    if(!rule.reorder)return available
    return available.sort((a,z)=>value(rates[z.k],left)-value(rates[a.k],left))
  }
  while(spent<cap&&used.size<keys.length){
    const remaining=cap-spent
    const {k}=priorities(remaining/b.actions)[0]
    used.add(k)
    let offset=0,reason=''
    const stop=p=>{
      if(reason||p.spent<=offset||p.spent>remaining)throw Error('Invalid paid prefix')
      offset=p.spent
      if(champion.win&&p.round>champion.rounds)reason='late'
      else if(p.spent<remaining&&used.size<keys.length&&rule.cut){
        const left=(remaining-p.spent)/b.actions
        const featuresNow=features(c,b,ref,p).concat(code(model.arms,k))
        const v=estimate(model.progress[+b.win],featuresNow)
        const next=priorities(left)[0].k
        if(value(v,left)<rule.cut*value(rates[next],left))reason='switch'
      }
      return !!reason
    }
    const {paid,y:result}=run(k,remaining,stop)
    if(!(Number.isSafeInteger(paid)&&paid>=offset&&paid>0&&paid<=remaining))throw Error('Bad bill')
    spent+=paid
    if(reason){
      if(result||paid!==offset)throw Error('Result after interruption')
    }else if(!result){
      if(paid!==remaining)throw Error('Missing finish')
      reason='cap'
    }else{
      if(result.actions!==paid)throw Error('Unpaid terminal')
      reason=finish(k,result)?'hit':'miss'
    }
    log.push({k,paid,reason})
  }
  return {spent,hit:best[0]??null,best,log}
}
