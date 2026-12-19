// Renew a specific failed campaign. Intervention times are training-only.
// The unit, consumable and order are chosen from the active public army.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {press} from './mistvale-evolution-sequence-hard-press.mjs'
import {conserve} from './mistvale-evolution-relief-hard-aim.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {graph} from './mistvale-evolution-detach-hard-planner.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
const revision=version([import.meta.url,...['sequence-hard-press','sequence-hard-wave','sequence-hard-breach',
  'sequence-hard-games','crossfire-hard-policy','detach-hard-planner','relief-hard-aim','rally-field-policy']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])

export function choose(M,s,spec){
  const c=front(M,s)
  const candidates=[]
  for(const lord of c.foes){
    if(lord.type!=='leader')continue
    const seen=new Set()
    for(const t of graph(M,s,s,lord)){
      if(seen.has(t.u.id))continue
      seen.add(t.u.id)
      const group=M.recipients(s,t.u.id,'charge').filter(u=>!u.acted&&
        M.distance(u,lord)<=u.mp*2+M.stats(u).reach)
      const reach=M.distance(lord,t.u)
      candidates.push({id:t.u.id,group:group.map(u=>u.id),score:group.length,reach,target:lord.id})
    }
  }
  const first=candidates.sort((a,b)=>a.reach-b.reach||a.id-b.id)
  return {drug:first[spec.slot],order:first.slice().sort((a,b)=>b.score-a.score)[0]}
}
export function support(M,ctx,model,task,log){
  const prior=press(M,ctx,model,task,log)
  return live=>{
    const {start,spec}=task,dt=live.round-start-spec.delay
    if(dt===0&&spec.save){
      const driver=prior(conserve(live))
      return {next(v=live){return driver.next(conserve(v))}}
    }
    if(dt!==1)return prior(live)
    const {drug,order}=choose(M,M.v4Visible(live),spec)
    let driver,used=false,bought=false,given=false
    return {next(v=live){
      const offer=(a,why,attrs)=>send(ctx,log,v.round,a,why,attrs)
      if(!driver){
        const s=M.v4Visible(v),pool=s.commands?.[0]
        if(spec.save&&order&&!used&&!pool?.used&&pool?.points>=M.commandTypes.charge.cost&&
          M.recipients(s,order.id,'charge').length){
          used=true
          return offer({kind:'order',id:order.id,order:'charge'},'reserve-charge',{group:order.group})
        }
        if(drug&&!given){
          const u=s.units.find(t=>t.id===drug.id)
          const item='hawkbrew'
          if(u&&!u.tonic){
            if(M.usable(s,u,item)){
              given=true
              return offer(M.v11Orders.item(u,item),'precision',{target:drug.target})
            }
            if(!bought&&!s.bag[item]){
              bought=true
              const a=M.v11Orders.craft(s,item,0)
              if(a)return offer(a,'brew',{buyer:u.id})
            }
          }
        }
        driver=prior(v)
      }
      return driver.next(v)
    }}
  }
}
export function run(opts={}){
  const cases=[[false,0],[false,1],[true,-1],[true,0],[true,1]]
  return trials(support,cases.map(([save,slot],j)=>({id:'6-39',arm:'boost-'+j,
    spec:{waves:[[0,2,5],[4,1,6]],delay:19,duration:2,width:3,short:false,axis:0,
      charge:false,keep:1,refill:true,save,slot}})),revision,opts)
}
if(import.meta.main)run(options())
