// Forecast prices in units of one root replay. All terms in a price
// forecast are known BEFORE the requested continuation starts.
import assert from 'node:assert/strict'
import {menus} from './mistvale-evolution-rank-repair-policy.mjs'

const cap=x=>Math.min(3,x)
function key(prefix,token,localCount){
  return token==='L'?'L'+localCount:token==='R'&&prefix.program.wind!==undefined?'supply':token
}
function bucket(prefix){
  const size=prefix.root.actions
  const duration=size<750?'short':size<1800?'mid':'long'
  const ratio=prefix.first.cost/size
  return duration+'/'+(ratio<.6?'cheap':ratio<1?'normal':'costly')
}
export function learnPrices(rows){
  const groups={}
  const add=(name,value)=>{
    const group=groups[name]??={n:0,sum:0}
    group.n++
    group.sum+=cap(value)
  }
  for(const row of rows){
    if(row.base.win||!row.prefix.first||row.chain[0].win)continue
    const p=row.prefix
    for(const [arm,t]of [['R',row.economy],['T',row.tactic],
      ...row.chain.slice(1).map((t,i)=>['L'+(1+i),t])]){
      const name=arm.startsWith('L')?arm:key(p,arm,0),ratio=t.cost/p.root.actions
      add(name,ratio)
      add(name+'/'+bucket(p),ratio)
    }
  }
  return groups
}
export function forecast(prices,prefix,token,localCount){
  const name=key(prefix,token,localCount),base=prices[name]
  const prior=base?base.sum/base.n:1
  const local=prices[name+'/'+bucket(prefix)]??{sum:0,n:0}
  return Math.max(1,Math.round(prefix.root.actions*(local.sum+16*prior)/(local.n+16)))
}
// If a whole-game plan would crowd out the next local trial, an optional
// second policy continues the original local chain at the same checkpoint.
// Strict mode never changes the requested schedule. Both may stop early.
export function next(prices,prefix,order,used,spent,rule){
  assert.ok(menus.includes(order)&&used.length<4)
  const k=used.length,local=used.filter(v=>v==='L').length
  const left=3*prefix.root.actions-spent
  if(!k)return {token:'L',order,left}
  const token=order[k],price=forecast(prices,prefix,token,local)
  if(rule.reserve&&token!=='L'&&k<3&&used.every(t=>t==='L')&&
    left<price+rule.reserve*forecast(prices,prefix,'L',local)){
    const fallback=menus[0]
    assert.ok(used.every(t=>t==='L'))
    return {...next(prices,prefix,fallback,used,spent,rule),restored:true}
  }
  return {token:left>=rule.factor*price?token:null,price,left,order}
}
export function metered(row,schedule,prices,rule){
  const out={win:row.base.win,spent:0,tries:0,ceiling:3*row.base.cost,
    stopped:false,overflow:false,restored:false,by:null,receipt:[]}
  if(out.win)return out
  let cursor=0,order=schedule
  const used=[]
  while(used.length<4){
    const decision=next(prices,row.prefix,order,used,out.spent,rule)
    const {token}=decision
    if(decision.restored)out.restored=true
    order=decision.order
    if(!token){out.stopped=true;out.receipt.push(decision);break}
    used.push(token)
    // This is the first read of any field of the new continuation.
    const t=token==='L'?row.chain[cursor++]:token==='R'?row.economy:row.tactic
    if(!t){out.receipt.push({...decision,exhausted:true});continue}
    out.spent+=t.cost;out.tries++
    out.receipt.push({...decision,actual:t.cost})
    if(out.spent>out.ceiling){out.overflow=true;break}
    if(t.win&&(token!=='L'||t.accepted)){
      out.win=true;out.by=token;break
    }
  }
  return out
}
