// The support move has value even when the supporting unit never fires.
// Recompute the ordinary engine combat forecast with both proposed positions.
// Used only before the first intervention, so the initial trajectory can be
// identified by replaying the frozen incumbent.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {surge,plans} from './mistvale-evolution-inlet-lance-bank.mjs'
import {windowOf} from './mistvale-evolution-inlet-lance-contact.mjs'
const at=(u,p)=>u.x===p.x&&u.y===p.y
const moved=(u,p)=>({...u,x:p.x,y:p.y})
export function opposite(p,t){
  const x=2*t.x-p.x
  return {x,y:2*(t.y-(t.x>>1))-(p.y-(p.x>>1))+(x>>1)}
}
function landings(P,v,s,u,lord){
  return P.moves(v,u.id,true).filter(p=>!p.z&&P.distance(p,lord)===1&&
    P.inReach(s,p,lord,1)&&!P.wildAt(s,p)&&!P.defensePreview(s,u,p)?.failed)
}
export function pincer(P,v,event){
  if(event?.stage!=='lance'||!event.quote)return
  const s=P.v4Visible(v),c=P.v7Context(s)
  const lord=c.ranked.find(t=>t.side===event.focus)?.lord
  if(!lord||lord.z)return
  const {head}=windowOf(P,v,c,lord)
  if(!head||head.u.id!==event.action.id)return
  const u=head.u,r=c.range.get(u)
  if(head.taken<u.hp*.45||!r.attacks.some(w=>w.range==='melee'))return
  const slots=[u,...landings(P,v,s,u,lord)].filter(p=>P.distance(p,lord)===1)
  if(!slots.length)return
  let best
  for(const helper of c.line){
    if(helper.id===u.id||helper.type==='leader'||helper.hp<=0||!helper.mp||
       helper.guard||helper.acted||helper.transport||helper.z||P.distance(helper,lord)>helper.mp+1||
       !c.range.get(helper).attacks.some(w=>w.range==='melee'))continue
    for(const back of landings(P,v,s,helper,lord)){
      const front=slots.find(p=>at(p,opposite(back,lord)))
      if(!front)continue
      const a=moved(u,front),h=moved(helper,back)
      const units=s.units.map(t=>t.id===u.id?a:t.id===helper.id?h:t)
      const projection=Object.create(s,{units:{value:units}})
      for(const [attack,w] of r.attacks.entries()){
        if(w.range!=='melee')continue
        const bare=P.exchangeOdds(a,lord,P.forecast(s,a,lord,w))
        const offer=P.exchangeOdds(a,lord,P.forecast(projection,a,lord,w))
        if(offer.dealt<bare.dealt+1||offer.kill<.3||offer.taken>head.taken*.25)continue
        const score=offer.dealt+offer.kill*lord.hp*.65-.65*offer.taken-5*offer.loss
        const original=head.dealt+head.kill*lord.hp*.65-.65*head.taken-5*head.loss
        if(score<=original||score<=(best?.score??-Infinity))continue
        best={id:u.id,target:lord.id,aid:helper.id,attack,score,
          front:{x:front.x,y:front.y},back:{x:back.x,y:back.y},
          before:bare.kill,kill:offer.kill,taken:offer.taken,damage:offer.dealt,originalTaken:head.taken}
      }
    }
  }
  return best
}
export function coupled(build){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),normal=build(M,ctx,base,record)
    let first=true,buffer=null
    const notify=e=>{if(first&&e.stage==='lance')buffer=e;else ctx.notify(e)}
    const ordinary=surge(()=>normal,plans.volley)(M,{...ctx,notify},base,record)
    return initial=>{
      const old=ordinary(initial)
      let plan,event,stage=0,fallback
      function issue(action,why){
        ctx.notify({...event,why,action,pincer:plan})
        return action
      }
      function advance(v){
        const s=P.v4Visible(v),find=id=>s.units.find(t=>t.id===id)
        const u=find(plan.id),h=find(plan.aid),t=find(plan.target)
        if(!u||!h||!t||u.acted||!at(h,plan.back)||t.side!==event.focus)return
        if(!at(u,plan.front)){
          if(stage!==1||!u.mp)return
          const p=landings(P,v,s,u,t).find(q=>at(q,plan.front))
          if(!p)return
          stage++
          return issue(P.v11Orders.move(u,p),'join')
        }
        const fc=P.preview(s,u.id,t.id,plan.attack)
        if(!fc)return
        const odds=P.exchangeOdds(u,t,fc)
        if(odds.kill<.3||odds.taken>plan.originalTaken*.25)return
        stage=3
        return issue({kind:'attack',id:u.id,target:t.id,attack:plan.attack},'fire')
      }
      return {next(v=initial){
        if(!plan){
          const a=old.next(v)
          if(!first||!buffer)return a
          first=false
          event=buffer;buffer=null
          plan=pincer(P,v,event)
          if(!plan){ctx.notify(event);return a}
          stage=1
          const h=P.v4Visible(v).units.find(u=>u.id===plan.aid)
          return issue(P.v11Orders.move(h,{...plan.back,z:0}),'support')
        }
        if(!fallback&&stage<3){
          const a=advance(v)
          if(a)return a
        }
        fallback??=normal(v)
        return fallback.next(v)
      }}
    }
  }
}
