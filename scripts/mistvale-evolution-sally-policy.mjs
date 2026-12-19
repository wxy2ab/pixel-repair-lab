// The scoring API receives an active-player board only. No sampled rolls or
// live map lookups along an unexplored direction. Conditions are checked
// again after each order, including the first attack of a two-shot plan.
import {truce} from './mistvale-evolution-truce-play.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

export const modes={
  bolt:{start:2,earliest:4,limit:10,width:2,max:3,reserve:6,threshold:.44,blind:true},
  brace:{start:3,earliest:5,limit:10,width:3,max:3,reserve:18,threshold:.62,blind:false}
}
const active=u=>!u.acted&&!u.guard&&!u.z&&!u.transport&&u.hp>0
const keys=['wood','stone','gem','crystal','metal']
const credit=(s,k)=>s.bag[k]??0
const amt=n=>n>=5?5:n>=3?3:1
// Reserve the union of materials, including repeated uses of the same item.
// A sale may use only stock beyond that union. Do not pre-craft later items.
export function market(M,s,items){
  const E=M.economy,stock=M.ecoStock(s,0),demand={}
  for(const [k,n] of Object.entries(items)){
    const r=E.recipes[k]??E.courses[k]
    const count=n-(E.recipes[k]?credit(s,k):0)
    if(count<=0)continue
    if(!r||!E.has(s,0,r.need,r.branch,r.level))return null
    for(const [a,b] of Object.entries(r.cost))demand[a]=(demand[a]??0)+b*count
  }
  let cash=s.gold[0]-(demand.gold??0),sell,buy,margin=cash
  for(const k of keys){
    const gap=(demand[k]??0)-(stock[k]??0),rate=E.prices(s,k)
    margin-=gap*(gap>0?rate.buy:rate.sell)
    if(gap>0){
      cash-=gap*rate.buy
      buy??={kind:'economy',op:'buy',type:k,amount:amt(gap)}
    }
    if(gap<0&&(!sell||rate.sell*amt(-gap)>sell.value))
      sell={value:rate.sell*amt(-gap),count:-gap,k,rate:rate.sell}
  }
  if(margin<0)return null
  const trade=cash<0?{kind:'economy',op:'sell',type:sell.k,amount:amt(Math.min(sell.count,Math.ceil(-cash/sell.rate)))}:buy
  return {margin,trade,demand}
}
function first(M,s,u,type,budget){
  const E=M.economy,isItem=!!E.recipes[type]
  if(isItem&&credit(s,type))return M.usable(s,u,type)?M.v11Orders.item(u,type,type==='prism'?'equip':'use'):null
  const a={kind:'economy',type,op:isItem?'craft':'train'}
  if(!isItem)a.id=u.id
  if(E.quote(s,a))return a
  if(budget.trade&&E.quote(s,budget.trade))return budget.trade
  return null
}
const key=p=>p.x+'/'+p.y
// Movement into a hostile village ends a leg. Keep only normal cells when
// projecting a further leg; pickup, captures and defenses need a live view.
export function advance(M,s,u,t,field,max){
  const r=M.stats(u),goal=t.goal,d=M.distance,seen=new Map()
  const quality=p=>d(p,goal)*10+.2*(p.cost??0)
  let beam=[{at:u}],nearest,shots=[]
  const fire=(p,leg)=>{
    if(!t.lord||d(p,t.lord)>r.reach||!field.safe(t.lord)||!M.sight(s,p,t.lord,field.tiles))return
    shots.push({...leg,p})
  }
  fire(u,{doses:0})
  for(let i=0;i<=max&&!shots.length&&beam.length;i++){
    let next=[]
    for(const node of beam){
      const actor=i?{...u,x:node.at.x,y:node.at.y,mp:r.mp}:u
      if(!actor.mp){
        next.push({at:u});continue
      }
      const board=i?Object.create(s,{units:{value:s.units.map(v=>v===u?actor:v)}}):s
      for(const p of M.routes(board,actor,null,false,field.safe).values()){
        if(!p.cost||p.z||!M.canStand(board,p,actor)||M.wildAt?.(board,p)||M.defensePreview?.(board,actor,p))continue
        const id=key(p)
        if(seen.has(id))continue
        const step={at:p,move:i?node.move:p,doses:i}
        seen.set(id,i)
        if(!nearest||quality(p)<quality(nearest.at))nearest=step
        fire(p,step)
        if(field.tiles[p.y][p.x]!=='v'&&d(p,goal)<d(actor,goal))next.push(step)
      }
    }
    next.sort((a,b)=>quality(a.at)-quality(b.at))
    beam=next.slice(0,4)
  }
  return {nearest,shots,advance:nearest&&d(nearest.at,goal)<d(u,goal)?nearest.move:null}
}
function boost(M,s,u,k){
  const copy={...u,training:{...u.training}}
  for(const item of k){
    if(item==='prism')copy.gear=item
    else if(item==='hawkbrew')copy.tonic={item,until:s.round+1}
    else copy.training[M.economy.courses[item].slot]=item
  }
  return copy
}
function charge(M,s){
  const pool=s.commands?.[0]
  return pool&&!pool.used&&pool.points>=M.commandTypes.charge.cost
}
export function forecast(M,s,u,lord,p,kit){
  let a=boost(M,s,u,kit)
  a.x=p.x;a.y=p.y
  if(charge(M,s))a.order='charge'
  const board=Object.create(s,{units:{value:s.units.map(v=>v===u?a:v)}})
  let best
  for(const [attack,w] of M.stats(a).attacks.entries()){
    if(w.reach<M.distance(a,lord))continue
    const battle=M.forecast(board,a,lord,w)
    const f=M.exchangeOdds(a,lord,battle)
    const power=M.expected(battle.attacker)
    const score=50*f.kill+f.dealt+.12*power-.45*f.taken-25*f.loss
    if(!best||score>best.score)best={...f,attack,score,power}
  }
  return best
}
function options(M,s,u){
  const kits=[[]]
  for(const k of ['flurry','focus','prism','temper','hawkbrew']){
    if(k==='prism'&&u.gear&&u.gear!=='boots'||k==='hawkbrew'&&u.tonic)continue
    const slot=M.economy.courses[k]?.slot
    if(slot&&u.training?.[slot])continue
    if(k==='temper'&&u.gear!=='prism'&&!kits.at(-1).includes('prism'))continue
    if(!market(M,s,{[k]:1}))continue
    if(k==='focus'&&kits.at(-1).includes('flurry'))continue
    kits.push([...kits.at(-1),k])
  }
  return kits
}
// The second attack is a forecast. Recompute on the actual remaining HP,
// and do not spend a horn unless the defender survives.
export function select(M,s,u,t,shots,mode){
  if(!shots.length)return
  const lord=t.lord,repeat=Number(u.acted)
  const spots=shots.map(e=>({...e,f:forecast(M,s,u,lord,e.p,[])})).filter(e=>e.f).sort((a,b)=>b.f.score-a.f.score)
  let best
  for(const leg of spots.slice(0,2))for(const kit of (repeat?[[]]:options(M,s,u))){
    const f=kit.length?forecast(M,s,u,lord,leg.p,kit):leg.f
    if(!f)continue
    for(const twice of [0,1]){
      const items={elixir:leg.doses,skyhorn:twice+repeat}
      for(const k of kit)items[k]=1
      const budget=market(M,s,items)
      if(!budget)continue
      const success=twice?Math.min(1,f.kill+(1-f.kill)*(1-f.loss)*Math.max(0,Math.min(1,2*f.power/lord.hp-.55))):f.kill
      const score=105*success+.5*f.dealt-.6*f.taken-25*f.loss+.15*budget.margin-.6*leg.doses
      if(!best||best.score<score)best={leg,f,kit,twice,budget,items,score,success}
    }
  }
  return best
}
function route(M,s,c,focus,width){
  const rated=[]
  for(const t of c.ranked){
    if(!t.goal)continue
    const rows=c.line.filter(u=>!u.guard&&!u.z&&!u.transport&&u.hp>0&&M.stats(u).reach>=2)
      .map(u=>{
        const r=c.range.get(u),d=M.distance(u,t.goal)
        const value=Math.max(...r.attacks.map(w=>(w.strikes+1)*(w.damage+3)+3*w.reach))+1.5*r.mp-12*d/r.mp
        return {u,r,d,value}
      }).sort((a,b)=>b.value-a.value)
    if(!rows.length)continue
    rated.push({t,rows:rows.slice(0,width),score:rows[0].value+16*(t.side===focus)+(t.lord?28-.4*t.lord.hp:0)})
  }
  return rated.sort((a,b)=>b.score-a.score)[0]
}
export function sally(M,ctx,spec,record=()=>{}){
  return command(M,ctx,spec,record,modes.bolt)
}
export function command(M,ctx,spec,record,mode){
  const base=truce(M,ctx,spec.intent,()=>'base')
  let focus
  return live=>{
    const round=live.round
    if(round<mode.start||round>mode.limit||M.townLimits(live).actions||M.mapOf(live).rules.victory!=='leaders')return base(live)
    let driver,n=0,fired=new Set(),walked=new Set(),spent=0
    function step(v){
      const s=M.v4Visible(v)
      if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return
      const c=M.v7Context(s),target=route(M,s,c,focus,mode.width)
      if(!target)return
      const {t,rows}=target,field=publicField(M,s)
      focus=t.side
      const send=(a,reason,extra={})=>{
        if(!a)return
        const e={round,stage:'sally',reason,action:a,side:t.side,seen:!!t.lord,...extra}
        record(e);ctx.notify(e);return a
      }
      const go=round>=mode.earliest
      const choices=[],walks=[]
      for(const {u,r,d} of rows){
        if(!field.safe(u)||u.acted&&!fired.has(u.id))continue
        if(u.acted&&(!t.lord||d>r.reach))continue
        const max=go&&t.lord?Math.max(0,mode.max-spent):0
        const line=u.acted?{shots:[{p:u,doses:0}]}:advance(M,s,u,t,field,max)
        if(t.lord&&field.safe(t.lord)&&(!u.acted||M.sight(s,u,t.lord,field.tiles))){
          const pick=select(M,s,u,t,line.shots,mode)
          if(pick)choices.push({...pick,u})
        }
        if(!u.acted&&!walked.has(u.id)&&line.advance)walks.push({u,p:line.advance})
      }
      const paid=choices.filter(o=>!o.leg.doses||o.success>=mode.threshold&&o.budget.margin>=mode.reserve)
        .sort((a,b)=>b.score-a.score)[0]
      function move(u,p,why){
        walked.add(u.id)
        const legal=M.moves(v,u.id,false).find(a=>!a.z&&a.x===p.x&&a.y===p.y&&a.path.every(field.safe))
        if(legal)return send(M.v11Orders.move(u,p),why)
      }
      if(paid){
        const {u,leg,kit,budget,f,success,twice}=paid
        const stats={success,twice,margin:budget.margin,kill:f.kill,hp:t.lord.hp,actor:u.id}
        if(leg.move&&!walked.has(u.id))return move(u,leg.move,'position')
        const type=u.acted?'skyhorn':leg.doses?'elixir':null
        if(type){
          if(type==='elixir'&&u.mp>=M.stats(u).mp)return
          const a=first(M,s,u,type,budget)
          if(a?.kind==='use'){walked.delete(u.id);if(type==='elixir')spent++}
          return send(a,type,stats)
        }
        if(!M.preview(s,u.id,t.lord.id,f.attack))return
        if(charge(M,s))return send({kind:'order',id:u.id,order:'charge'},'surge',stats)
        if(kit.length)return send(first(M,s,u,kit[0],budget),'strength',stats)
        fired.add(u.id)
        return send({kind:'attack',id:u.id,target:t.lord.id,attack:f.attack},'strike',stats)
      }
      for(const {u,p} of walks){
        const a=move(u,p,'stage')
        if(a)return a
      }
      if(!t.lord&&go&&mode.blind&&!spent){
        for(const {u,r,d} of rows){
          if(!active(u)||u.mp>=r.mp||d>r.mp+r.reach||!walked.has(u.id))continue
          const b=market(M,s,{elixir:1,flurry:+!u.training?.skill,prism:+!u.gear,hawkbrew:+!u.tonic,skyhorn:1})
          if(!b||b.margin<mode.reserve)continue
          const a=first(M,s,u,'elixir',b)
          if(a?.kind==='use'){spent++;walked.delete(u.id)}
          return send(a,'scout',{margin:b.margin})
        }
      }
    }
    return {next(v=live){
      if(!driver&&n++<72){
        const a=step(v)
        if(a)return a
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
