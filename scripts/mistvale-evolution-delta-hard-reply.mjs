import {execute,ledger,rank} from './mistvale-evolution-delta-hard-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {convoy} from './mistvale-evolution-harbor-front.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {restrict,duty} from './mistvale-evolution-harbor-retain.mjs'

export const responses={
  bastion:{parent:'citadel',start:3,armor:true,move:false,push:false},
  mirage:{parent:'decoy',start:4,armor:true,move:true,push:false},
  pursuit:{parent:'decoy',start:3,armor:false,move:false,push:true},
  intercept:{parent:'sweep',start:3,armor:false,move:true,push:true},
  reprisal:{parent:'citadel',start:3,armor:true,move:false,push:true},
  ridge:{parent:'citadel',start:4,armor:false,move:true,push:false}
}

// Elixir and Skyhorn share ingredients. Quote the total order against
// the same inventory instead of costing each item independently.
export function cost(P,s,items){
  const need={}
  for(const [name,n] of Object.entries(items)){
    const buy=Math.max(0,n-(s.bag?.[name]??0)),r=P.economy.recipes[name]
    if(!buy)continue
    if(!P.economy.has(s,0,r.need,r.branch,r.level))return Infinity
    for(const [k,m] of Object.entries(r.cost))need[k]=(need[k]??0)+m*buy
  }
  const stock=P.ecoStock(s,0)
  let budget=need.gold??0
  for(const [k,n] of Object.entries(need)){
    if(k==='gold')continue
    const p=P.economy.prices(s,k)
    budget+=Math.min(n,stock[k])*p.sell+Math.max(0,n-stock[k])*p.buy
  }
  return budget
}
export function opening(P,b,ranked){
  const {s,friends,foes}=b,options=[],caps=P.v11Orders.funds(s)
  for(const t of ranked){
    if(!t.seen||!t.suffered&&!t.injured)continue
    const enemy=foes.find(e=>e.u.side===t.side&&e.u.type==='leader')?.u
    if(!enemy)continue
    let best
    for(const u of friends){
      if(u.acted||u.guard||!u.mp)continue
      const r=P.stats(u),distance=P.distance(u,enemy)
      const refills=Math.max(0,Math.ceil((distance-u.mp-r.reach)/Math.max(1,r.mp)))
      if(refills>4||refills&&r.reach<2)continue
      const base=cost(P,s,{elixir:refills})
      if(base+10>caps)continue
      const volley=cost(P,s,{elixir:refills,skyhorn:1})<=caps
      const score=t.score+10*volley-4*refills+.5*t.suffered-.25*enemy.hp
      if(score>(best?.score??-Infinity))best={side:t.side,score,refills,volley,caps,base,cross:t.cross}
    }
    if(best)options.push(best)
  }
  return options.sort((a,b)=>b.score-a.score)[0]
}
function retreat(P,b){
  const {lord,s,friends,foes}=b,d=P.distance
  if(!lord.mp||lord.acted||!foes.length)return
  const field=publicField(P,s)
  const ready=foes.filter(({u,r})=>d(u,lord)<=r.mp*5+r.reach)
  if(!ready.length)return
  let here,best
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.z||p.special&&field.tiles[p.y][p.x]!=='k'||!field.safe(p)||
       !p.hold&&(P.wildAt?.(s,p)||P.defensePreview?.(s,lord,p)))continue
    const adj=friends.filter(u=>d(p,u)===1),line=adj.filter(u=>['armor','line'].includes(P.formation(u)))
    const unit={...lord,x:p.x,y:p.y}
    let danger=0
    for(const {u,r} of ready){
      const screens=line.filter(t=>P.canScreen(u,unit,t)).length
      const waves=Math.max(0,(d(u,p)-r.reach)/Math.max(1,r.mp))
      const force=Math.max(0,...r.attacks.map(a=>a.damage*a.strikes))
      danger+=Math.max(0,6-waves)*(1+force*.06)/(1+screens*.35)
    }
    const score=.65*P.evasion(s,unit)+4*line.length+3*adj.some(t=>P.stats(t).heal>0)-danger
    if(p.hold)here=score
    else if(!best||score>best.score)best={score,p}
  }
  if(best&&here!==undefined&&best.score>here+3)return P.v11Orders.move(lord,best.p)
}
function equip(P,b){
  const {s,lord,foes}=b,{item,craft,lesson,build}=P.v11Orders
  const magic=foes.reduce((sum,{r})=>sum+(r.attacks.some(a=>a.magic)?1:0),0)
  const discipline=magic*2>foes.length?'warding':'ironhide'
  if(lord.hp+10<=P.stats(lord).hp&&P.usable(s,lord,'potion'))return item(lord,'potion')
  if(!lord.tonic&&s.round>=5){
    if(P.usable(s,lord,'veilmist'))return item(lord,'veilmist')
    if(!s.bag.veilmist){
      const a=craft(s,'veilmist',16)
      if(a)return a
    }
  }
  if(!lord.training?.discipline){
    const a=lesson(s,lord,discipline,25)||build(s,'academy',3,1,36)
    if(a)return a
  }
}
export function react(name){
  const q=responses[name]
  if(!q)throw Error('Unknown response')
  return (M,ctx,spec,record)=>{
    const P=masked(visible(M)),base=execute(q.parent)(M,ctx,spec,record)
    let prior=new Map()
    return v=>{
      const round=v.round
      let driver,post=false,steps=0,held=[]
      return {next(live=v){
        const send=(action,reason)=>{
          const e={round,action,stage:'delta-hard',reason}
          record(e);ctx.notify(e)
          return action
        }
        if(!driver&&round>=q.start&&steps++<16){
          const b=situation(P,live)
          if(b){
            if(q.armor){
              const a=equip(P,b)
              if(a)return send(a,'protection')
            }
            if(!post&&q.move){
              post=true
              const a=retreat(P,b)
              if(a){held=[b.lord.id];return send(a,'shelter')}
            }
            if(q.push){
              const rows=rank(P,b,prior),offer=opening(P,b,rows)
              const press=offer&&rows.some(r=>r.side!==offer.side&&r.intruders)
              const ready=offer&&(!press||offer.volley&&offer.cross<2)
              record({stage:'quote',round,offer:offer??null,press:!!press,ready:!!ready})
              if(ready){
                const api=Object.create(P,{v7Context:{value:s=>{
                  const c=P.v7Context(s)
                  return {...c,ranked:c.ranked.filter(t=>t.side===offer.side)}
                }}})
                if(press)held.push(...duty(P,b,true))
                driver=convoy(api,ctx,spec.intent,{start:round,fire:round,span:0,size:5,axis:0},record)(restrict(live,held))
              }
            }
          }
        }
        const view=restrict(live,held)
        driver??=base(view)
        const a=driver.next(view)
        if(a.kind==='end'){
          const now=situation(P,live)
          prior=now?ledger(now):new Map()
        }
        return a
      }}
    }
  }
}
