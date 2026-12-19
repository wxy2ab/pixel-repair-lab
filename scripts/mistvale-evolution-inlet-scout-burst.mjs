// Local commander pressure on public boards, with the actual town quotas.
// Both policies stop after at most two attacks and return control to V13.12.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
import {simulate} from './mistvale-evolution-inlet-scout-quote.mjs'
import {force} from './mistvale-evolution-inlet-scout-live.mjs'

export const tactics=['volley','pursuit']
const active=u=>u.hp>0&&!u.side&&!u.guard&&!u.acted&&!u.z&&!u.transport&&u.type!=='leader'
export function strike(k,target){
  if(!tactics.includes(k))throw Error('Unknown contact tactic')
  const pursuit=k==='pursuit'
  return (M,ctx,base)=>{
    const P=visible(M),{craft,lesson,move,item,funds}=P.v11Orders
    return first=>{
      let limit=0,driver,shots=0,refills=0,usedHorn=false
      const sent=new Set(),moved=new Set()
      function order(v){
        if(shots===2)return
        const s=P.v4Visible(v),t=s.units.find(u=>u.id===target&&u.hp>0&&u.side&&u.type==='leader')
        if(!t||!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return
        const c=P.v7Context(s)
        const step=(action,why)=>{
          ctx.notify({stage:'sortie',k,why,action,target,round:s.round,cash:funds(s),refills,shots})
          return action
        }
        const supply=(u,type,mode='use')=>P.usable(s,u,type)?item(u,type,mode):!s.bag[type]&&craft(s,type)
        const spent=c.line.find(u=>u.acted&&sent.has(u.id)&&P.inReach(s,u,t,c.range.get(u).reach))
        if(spent&&!usedHorn){
          const a=supply(spent,'skyhorn')
          if(a){if(a.kind==='use')usedHorn=true;return step(a,'reactivate')}
        }
        const hit=salvos(P,s,c,t,v,{safe:!pursuit})
        if(hit){
          const {u,p,attack}=hit
          if(p!==u)return step(move(u,p),'aim')
          const pool=s.commands[0]
          if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
            return step({kind:'order',id:u.id,order:'charge'},'charge')
          if(!sent.has(u.id)){
            const power=lesson(s,u,'flurry')||lesson(s,u,'focus')||
              (pursuit&&!s.bag.skyhorn&&craft(s,'skyhorn'))||
              (!u.tonic&&supply(u,'hawkbrew'))||
              ((!u.gear||u.gear==='boots')&&supply(u,'prism','equip'))||
              (u.gear&&u.gear!=='boots'&&lesson(s,u,'temper'))
            if(power)return step(power,'power')
          }
          if(!P.preview(s,u.id,t.id,attack))return
          shots++;sent.add(u.id)
          return step({kind:'attack',id:u.id,target:t.id,attack},'strike')
        }
        if(!pursuit||refills>=3)return
        const candidates=c.line.filter(active).map(u=>{
          const r=c.range.get(u)
          const gap=P.distance(u,t)-r.reach
          return {u,r,gap,cost:(gap-u.mp)/Math.max(1,r.mp)}
        }).filter(b=>b.gap>0&&b.cost<=3-refills)
        candidates.sort((a,b)=>a.cost-b.cost+.2*(b.r.reach-a.r.reach))
        for(const {u,r} of candidates){
          const a=P.usable(s,u,'tailwind')?item(u,'tailwind'):supply(u,'elixir')
          if(u.mp&&!moved.has(u.id)){
            const p=approach(P,v,c,u,t,0,0)
            moved.add(u.id)
            if(p)return step(p,'approach')
          }
          if(u.mp<r.mp&&a){
            if(a.kind==='use'){
              refills++
              if(a.item==='tailwind')moved.clear()
              else moved.delete(u.id)
            }
            return step(a,'refill')
          }
        }
      }
      return {next(v=first){
        if(!driver&&limit++<88){
          const a=order(v)
          if(a)return a
        }
        driver??=base(v)
        return driver.next(v)
      }}
    }
  }
}
export function window(M,v){
  if(v.round<3||v.round>36||v.side||v.phase!=='playing')return
  const foes=v.units.filter(t=>t.side&&t.type==='leader'&&t.hp>0&&!t.z)
  if(!foes.length)return
  const us=v.units.filter(active)
  if(!us.length)return
  const P=visible(M),s=P.v4Visible(v)
  const mobility=!!(s.bag.elixir||s.bag.tailwind||P.v11Orders.craft(s,'elixir'))
  const budgets=us.map(u=>({u,r:P.stats(u)}))
  const options=[]
  for(const t of foes){
    const gap=Math.min(...budgets.map(({u,r})=>(P.distance(u,t)-u.mp-r.reach)/Math.max(1,r.mp)))
    if(gap>(mobility?3:0))continue
    const choices={}
    for(const k of tactics){
      if(k==='volley'&&gap>0)continue
      const q=simulate(P,v,strike(k,t.id))
      if(!q.shots.length)continue
      const value=force(q)
      if(!Number.isFinite(value))throw Error('Invalid contact forecast')
      if(value>=.35)choices[k]={value:+value.toFixed(5),q}
    }
    if(Object.keys(choices).length){
      const best=Object.values(choices).sort((a,b)=>b.value-a.value)[0].value
      const chief=v.units.find(u=>!u.side&&u.type==='leader')
      if(!chief)return
      const near=foes.filter(u=>P.distance(chief,u)<=10).length
      options.push({target:t.id,round:s.round,best,choices,near,hp:chief.hp,foes:foes.length})
    }
  }
  return options.sort((a,b)=>b.best-a.best)[0]
}
export function runTactic(select){
  return (M,ctx,base,record)=>{
    let decided=false
    return v=>{
      if(!decided){
        const w=window(M,v)
        if(w){
          decided=true
          const k=select(v.config,w)
          record({w,k})
          if(k!=='base'){
            if(!w.choices[k])throw Error('Unavailable tactic')
            return strike(k,w.target)(M,ctx,base)(v)
          }
        }
      }
      return base(v)
    }
  }
}
