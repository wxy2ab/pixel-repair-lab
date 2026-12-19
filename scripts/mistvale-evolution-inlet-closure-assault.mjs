// One public turn. Proposed landings and exchanges are estimates only.
// After every real command discard the plan, keeping only the target id
// and which fighter just moved. No economy transactions or training slots.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {assign,lanes,publicField} from './mistvale-evolution-detach-lanes.mjs'
import {barrage} from './mistvale-evolution-cairn-damage.mjs'

const ground=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const front=(P,u)=>['armor','line'].includes(P.formation(u))
const gain=f=>f.dealt+24*f.kill-.45*f.taken-22*f.loss
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const from=(s,a)=>Object.create(s,{units:{value:s.units.map(u=>u.id===a.id?a:u)}})

// Stats and adjacent allies may change the best weapon. Evaluate the
// proposed fighter on the board, not simultaneously at two positions.
function exchange(P,s,a,t){
  const board=from(s,a),gap=P.distance(a,t)
  let best
  for(const [attack,w] of P.stats(a).attacks.entries()){
    if(gap>w.reach)continue
    const f=P.exchangeOdds(a,t,P.forecast(board,a,t,w))
    if(!best||gain(f)>gain(best))best={...f,attack}
  }
  return best
}
function formation(P,s,t,own,field,rush,previous,repositioned){
  const chief=own.find(u=>u.type==='leader')
  const pool=[]
  for(const e of lanes(P,s,t,field,true)){
    const u=own.find(x=>x.id===e.id)
    if(!u||e.loss>(rush ? .35 : .12))continue
    if(e.p.hold&&!P.preview(s,e.id,t.id,e.attack))continue
    if(!e.p.hold){
      if(repositioned.has(e.id))continue
      if(!e.p.path.length||!e.p.cost||e.p.cost>u.mp||own.some(v=>v!==u&&!P.distance(v,e.p)))continue
      if(chief&&front(P,u)&&P.distance(chief,u)===1&&s.units.some(v=>v.side&&ground(v)&&
        (!s.fog||P.explored(s,v))&&P.canScreen(v,chief,u)))continue
    }
    const gap=P.distance(e.p,t),near=gap===1
    const helpers=own.filter(v=>v!==u&&P.distance(v,e.p)===1)
    const support=Number(helpers.some(v=>front(P,v)))+Number(helpers.some(v=>P.stats(v).heal>0))
    const action=e.p.hold?null:P.v11Orders.move(u,e.p)
    const at=e.p.hold?u:{...u,x:e.p.x,y:e.p.y,mp:u.mp-e.p.cost}
    const value=e.dealt+9*e.kill-(rush ? .15 : .75)*e.taken-(rush?12:30)*e.loss+
      .7*support+.65*Number(e.p.hold)-.15*e.p.cost+.45*Number(near===rush)
    if(value>0)pool.push({...e,u,at,near,support,action,value})
  }
  // Hungarian assignment prevents counting the same cell or shooter twice.
  const shots=assign(pool)
  for(const e of shots){
    // A flexible fighter must not take the only cell of its partner.
    const options=pool.filter(v=>v.id===e.id).length
    const urgency=options===1?2:0
    e.priority=e.value+urgency+(e.id===previous?5:0)+
      (rush?8*Number(e.near)+3*Number(!!e.action):8*Number(!e.near)+4*Number(!e.action))
  }
  return shots.sort((a,b)=>b.priority-a.priority||a.id-b.id).slice(0,5)
}
function supplies(P,s,t,own,shots,rush){
  // Allocate each held item at most once. Prefer a charge centred on a
  // support unit if it reaches more shooters, even when it cannot attack.
  const pool=s.commands?.[0],options=[]
  if(pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost){
    const lift=new Map(shots.map(e=>{
      const f=exchange(P,s,{...e.at,order:'charge'},t)
      return [e.id,{e,f,extra:gain(f)-gain(e)}]
    }))
    function consider(board,move){
      for(const u of own){
        const affected=P.recipients(board,u.id,'charge').map(v=>lift.get(v.id)).filter(h=>h?.extra>0)
        if(move&&!affected.some(h=>h.e.id===move.id))continue
        const bonus=sum(affected,h=>h.extra)
        if(bonus>=(rush?1:2)&&(rush||affected.length>=2))
          options.push({bonus,affected,action:move?.action??{kind:'order',id:u.id,order:'charge'}})
      }
    }
    consider(s)
    // Move a participant before issuing charge only if the resulting
    // formation earns a bigger benefit. No future arrival counts now.
    if(shots.length>1)for(const e of shots)if(e.action)consider(from(s,e.at),e)
  }
  for(const e of shots)for(const item of ['prism','hawkbrew']){
    if(!s.bag?.[item]||!P.usable(s,e.u,item))continue
    const equip=item==='prism'
    if(equip?e.u.gear&&(e.u.gear!=='boots'||e.action):e.u.tonic)continue
    const a=equip?{...e.at,gear:item}:{...e.at,tonic:{item,until:s.round+1}}
    const f=exchange(P,s,a,t)
    if(!f)continue
    const bonus=gain(f)-gain(e)
    if(bonus>=(rush?1:2))options.push({bonus,affected:[{e,f}],action:P.v11Orders.item(e.u,item,equip?'equip':'use')})
  }
  return options.sort((a,b)=>b.bonus-a.bonus)
}
// Sum conditional mean damage only as a gate. It is not a kill
// probability. Count a phoenix's second life and prefer actual lethal
// first hits. For a repeated attack use the combat distribution itself.
function assess(P,s,t,own,field,rush,previous,horn,repositioned){
  const shots=formation(P,s,t,own,field,rush,previous,repositioned)
  const need=t.hp+(t.gear==='phoenix'?Math.ceil(P.stats({...t,gear:undefined}).hp/2):0)
  const first=shots[0],one=shots.find(e=>e.kill>=.82)
  if(one)return {t,e:one,score:90+gain(one)}
  const cutoff=rush ? .42 : .60
  const total=sum(shots,e=>e.dealt),enough=total>=need||shots.some(e=>e.kill>=cutoff)
  const score=total-.5*sum(shots,e=>e.taken)-20*sum(shots,e=>e.loss)
  if(first&&(rush||!enough)){
    const options=supplies(P,s,t,own,shots,rush)
    for(const opt of options){
      const boosted=total+sum(opt.affected,h=>h.f.dealt-h.e.dealt)
      if(boosted<need&&!opt.affected.some(h=>h.f.kill>=cutoff))continue
      if(enough&&opt.bonus<4)continue
      return {t,action:opt.action,score:score+opt.bonus}
    }
    // A formation order and one held item may jointly cross the lethal
    // threshold. Simulate both on the same fighter to avoid double-counting
    // capped damage. Only issue the first legal command and replan.
    const team=options.find(o=>o.action.kind==='order'||o.action.kind==='move')
    if(team)for(const kit of options.filter(o=>o.action.item)){
      const h=kit.affected[0],charged=team.affected.find(x=>x.e===h.e)
      let damage=total+sum(team.affected,x=>x.f.dealt-x.e.dealt)
      if(charged){
        const a={...h.e.at,order:'charge'}
        if(kit.action.item==='prism')a.gear='prism'
        else a.tonic={item:'hawkbrew',until:s.round+1}
        damage+=exchange(P,s,a,t).dealt-charged.f.dealt
      }else damage+=h.f.dealt-h.e.dealt
      if(damage>=need)return {t,action:team.action,score:score+team.bonus+kit.bonus}
    }
  }
  if(enough&&first)return {t,e:first,score}
  if(!rush||!horn||!s.bag?.skyhorn)return
  // Never spend a horn on a hypothetical hit. Once spent, a fighter
  // may only shoot from its current cell, with the actual remaining HP.
  for(const u of own){
    if(!u.acted||u.type==='leader'||!P.usable(s,u,'skyhorn')||!field.safe(u)||
       !field.safe(t)||P.distance(u,t)>P.stats(u).reach||!P.sight(s,u,t,field.tiles))continue
    const a={...u,acted:false,mp:0,hp:Math.min(P.stats(u).hp,u.hp+12)}
    const f=exchange(P,s,a,t)
    if(f&&f.loss<=.3&&(f.kill>=.42||total+f.dealt>=need))
      return {t,score:score+gain(f),action:P.v11Orders.item(u,'skyhorn','use')}
  }
  for(const e of shots.slice(0,2)){
    const f=barrage(P,from(s,e.at),e.at,t,e.attack,1)
    if(f.loss<=.3&&(f.kill>=.42||total-e.dealt+f.dealt>=need))
      return {t,e,score:score+gain(f)-gain(e)}
  }
}
export function assault(M,ctx,base,method){
  if(method!=='volley'&&method!=='rush')throw Error('Unknown assault method')
  const P=masked(visible(M)),rush=method==='rush'
  return live=>{
    let driver,aim,previous,horn=true,count=0
    const repositioned=new Set()
    function suggest(v){
      const s=P.v4Visible(v)
      if(s.side||s.phase!=='playing'||s.round!==live.round)return
      const targets=s.units.filter(t=>t.side&&t.type==='leader'&&ground(t)&&
        (aim==null||t.id===aim)&&(!s.fog||P.explored(s,t)))
      if(!targets.length)return
      const own=s.units.filter(u=>!u.side&&ground(u))
      if(!own.some(u=>u.type==='leader'))return
      const field=publicField(P,s)
      const best=targets.map(t=>assess(P,s,t,own,field,rush,previous,horn,repositioned))
        .filter(Boolean).sort((a,b)=>b.score-a.score)[0]
      if(!best)return
      const {t,e,action}=best
      aim=t.id
      if(action){
        if(action.item==='skyhorn')horn=false
        if(action.kind==='move'){previous=action.id;repositioned.add(action.id)}
        return action
      }
      previous=e.id
      if(e.action){
        repositioned.add(e.id)
        return e.action
      }
      if(P.preview(s,e.id,t.id,e.attack))return {kind:'attack',id:e.id,target:t.id,attack:e.attack}
    }
    return {next(v=live){
      if(!driver&&count<16){
        const action=suggest(v)
        if(action){
          count++
          ctx.notify({stage:'assault',why:method,action,round:v.round})
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
