// Save a turn of discretionary outlay for a coordinated strike. Keep
// commerce legal and reconsider immediately when a threat moves into range.
import {convoy,front,supply} from './mistvale-evolution-harbor-front.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {escort,sector} from './mistvale-evolution-harbor-shield.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'

export function budget(P,c,aim){
  const {s,range}=c
  const candidates=aim.force.map(({u,gap})=>{
    const r=range.get(u)
    const doses=Math.max(0,Math.ceil((gap-r.reach-u.mp)/r.mp))
    const attack=supply(P,s,'elixir',doses)+(u.gear==='prism'?0:supply(P,s,'prism'))+
      (u.tonic?0:supply(P,s,'hawkbrew'))
    return {u,doses,attack}
  })
  const cash=P.v11Orders.funds(s)
  const horn=supply(P,s,'skyhorn')
  const assault=(candidates[0]?.attack??Infinity)+Math.min(horn,candidates[1]?.attack??Infinity)
  // Do not treat selling a crystal twice as feasible. Re-quote each
  // actual purchase separately, keeping a margin for training and trades.
  return {cash,assault,margin:cash-assault-18}
}

export function reserve(M,ctx,intent,q,record=()=>{}){
  const P=masked(M),prior=truce(M,ctx,intent,()=>'base')
  const {lesson,build,item,craft}=P.v11Orders
  const release=convoy(M,ctx,intent,{...q,start:q.fire},record)
  return live=>{
    const round=live.round
    if(P.townLimits(live).actions||round<q.start)return prior(live)
    if(round>=q.fire)return release(live)
    const sent=new Set()
    let driver,n=0
    function choose(v){
      const b=situation(P,v)
      if(!b||b.direct)return
      const {s,lord}=b,c=P.v7Context(s),aim=front(P,c,null,q)
      if(!aim||!aim.force.length||aim.t.lord&&aim.force.some(u=>u.turns<=1))return
      const money=budget(P,c,aim)
      const offer=(action,reason)=>action&&{action,reason,round,stage:'harbor',...money}
      // The workshop and a healthy leader take precedence over optional
      // upgrades. No stock is removed from the live position to simulate saving.
      const buy=(!lord.gear&&(P.usable(s,lord,'cloak')?item(lord,'cloak','equip'):craft(s,'cloak')))||
        lesson(s,lord,'vigor')||build(s,'sanctum',4,1)
      if(buy)return offer(buy,'prepare')
      if(q.screen){
        const a=escort(P,b,sector(P,b),sent)
        if(a){sent.add(a.id);return offer(a,'escort')}
      }
      for(const {u} of aim.force){
        if(sent.has(u.id)||!u.mp)continue
        sent.add(u.id)
        const a=approach(P,v,c,u,aim.goal,q.gate,q.axis)
        if(a)return offer(a,'position')
      }
      const pool=s.commands?.[0]
      if(pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(s,lord.id,'ward').length)
        return offer({kind:'order',id:lord.id,order:'ward'},'ward')
      if(money.margin>40&&q.screen){
        const a=lesson(s,lord,'temper',money.assault+18)
        if(a)return offer(a,'reinforce')
      }
      return offer({kind:'end'},'save')
    }
    return {next(v=live){
      if(!driver&&n++<32){
        const e=choose(v)
        if(e){ctx.notify(e);record(e);return e.action}
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}
