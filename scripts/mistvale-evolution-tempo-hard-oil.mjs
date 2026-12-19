// One town action can be the entire turn's budget. Save the purchase
// as an action in its own right and request another quote next turn.
import {version} from './mistvale-evolution-jobs.mjs'
import {parseArgs} from 'node:util'
import {run as shrine,build,id} from './mistvale-evolution-tempo-hard-shrine.mjs'
import {design} from './mistvale-evolution-tempo-hard-games.mjs'
import {branch} from './mistvale-evolution-tempo-hard-phase.mjs'
import {heading} from './mistvale-evolution-tempo-hard-pivot.mjs'
import {experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {front,order,support} from './mistvale-evolution-rally-field-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
const revision=version([import.meta.url,...['tempo-hard-games','tempo-hard-phase','tempo-hard-pivot',
  'tempo-hard-shrine','sentry-hard-games','rally-field-policy','outrider-wing'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function provision(M,s,keep){
  if(!s.eco||s.bag.daybreak)return
  const index=s.eco.sites.findIndex(t=>t&&!t.side&&t.type==='sanctum'&&t.branch===2)
  if(index<0)return
  const E=M.economy,site=s.eco.sites[index],level=E.siteLevel(site)+1
  const upgrade=level<=4
  const action=upgrade?{kind:'economy',op:'upgrade',type:'sanctum',index,branch:2}:
    {kind:'economy',op:'craft',type:'daybreak'}
  const cost=upgrade?E.rankOf({type:'sanctum',level,branch:2}).cost:E.recipes.daybreak.cost
  if(E.quote(s,action))return {action,cost,level:level-1}
  const stock=M.ecoStock(s,0)
  for(const [type,n] of Object.entries(cost)){
    if(type==='gold'||stock[type]>=n)continue
    const gap=n-stock[type]
    for(const amount of [5,3,1]){
      if(amount>gap)continue
      const purchase={kind:'economy',op:'buy',type,amount}
      const q=E.quote(s,purchase)
      if(q&&s.gold[0]+q.gold>=keep)return {action:purchase,paid:-q.gold,level:level-1}
    }
  }
}
export function mobilize(M,c,moved,axis){
  const goal=heading(M,c,axis)?.goal
  if(!goal)return []
  const d=M.distance
  const free=c.line.filter(u=>!u.acted&&!u.guard&&!u.transport&&!u.z&&u.mp>0&&!moved.has(u.id)&&
    !c.meta.get(u)?.reach&&c.range.get(u).reach>=3)
  return free.sort((a,b)=>d(a,goal)-d(b,goal)).map(u=>({goal,u}))
}
export function march(M,s,c,moved){
  const bank=s.commands?.[0]
  if(!bank||bank.used||bank.points<M.commandTypes.march.cost)return
  const choices=[]
  for(const u of c.units){
    const n=M.recipients(s,u.id,'march').filter(t=>moved.has(t.id)&&!t.acted&&t.mp<c.range.get(t).mp).length
    if(n)choices.push({n,action:{kind:'order',order:'march',id:u.id}})
  }
  return choices.sort((a,b)=>b.n-a.n)[0]
}
export function relief(M,ctx,model,{controller,start,spec},log){
  const prior=build(M,ctx,model,controller.phase,log)
  return v=>{
    if(v.round<start||v.round>=start+spec.span)return prior(v)
    const moved=new Set(),served=new Set()
    let driver,trade=false,ordered=false,drank=false
    const send=(action,reason,detail)=>{
      const e={stage:'sentry',round:v.round,reason,action,...detail}
      ctx.notify(e);log.push(e)
      return action
    }
    return {next(live=v){
      if(!driver){
        const s=M.v4Visible(live),c=front(M,s)
        if(spec.oil&&!trade){
          trade=true
          const q=provision(M,s,0)
          if(q){const {action,...more}=q;return send(action,'supply',more)}
        }
        if(spec.oil&&!drank&&M.usable(s,c.chief,'daybreak')){
          const hp=c.units.reduce((n,u)=>n+Math.min(20,Math.max(0,c.meta.get(u).hurt)),0)
          if(hp>=spec.oil||c.meta.get(c.chief).hurt>=18){
            drank=true
            return send(M.v11Orders.item(c.chief,'daybreak'),'restore',{hp})
          }
        }
        if(spec.axis&&v.round<=start+3){
          if(moved.size<6){
            for(const {goal,u}of mobilize(M,c,moved,spec.axis)){
              const a=approach(M,live,c,u,goal,0,1)
              if(a){moved.add(u.id);return send(a,'march-lead',{side:goal.side})}
            }
          }
          if(!ordered){
            const q=march(M,s,c,moved)
            if(q){ordered=true;return send(q.action,'march',{n:q.n})}
          }
        }
        if(spec.cover){
          if(!ordered){
            ordered=true
            const q=order(M,s,c,1)
            if(q)return send(q.action,'priority')
          }
          if(served.size<3){
            const q=support(M,s,c,served)
            if(q){served.add(q.id);return send(q,'boost')}
          }
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}
export function run(opts={}){
  const prior=shrine({verify:true})
  const roots={[id]:branch(prior,id,'shrine','phase')}
  const plans={oil:{oil:42},near:{oil:42,axis:'near'},strong:{oil:42,axis:'strong'},cover:{oil:32,cover:true}}
  const choices=Object.entries(plans).map(([arm,spec])=>({id,arm,start:15,spec:{span:28,...spec}}))
  return experiment(design(roots,choices,revision),relief,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
