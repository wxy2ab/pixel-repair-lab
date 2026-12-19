import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

// A plan includes a public event number, not the enemy's future HP.
// Buffer the attack and its audit record together. Planning an economic
// order or a support move must never label that action as an attack.
export function choice(P,s,a){
  const u=s.units.find(t=>t.id===a.id),v=s.units.find(t=>t.id===a.target)
  const odds=u&&v&&P.preview(s,u.id,v.id,a.attack)
  if(!odds)return
  const {kill,dealt,loss,taken}=P.exchangeOdds(u,v,odds)
  return 100*kill+dealt-24*loss-.35*taken
}
export function partner(P,s,a,score){
  const shooter=s.units.find(t=>t.id===a.id),target=s.units.find(t=>t.id===a.target)
  const field=publicField(P,s)
  let best=score+.25,action
  for(const u of s.units){
    if(u.id===shooter.id||u.hp<=0||u.side||u.type==='leader'||u.acted||u.guard||u.z||u.transport||!u.mp)continue
    if(Math.min(P.distance(shooter,u),P.distance(target,u))>u.mp+3)continue
    for(const p of P.moves(s,u.id,false)){
      if(!p.cost||p.z||p.cost>u.mp||!field.safe(p)||!p.path.every(field.safe))continue
      if(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p))continue
      const ally={...u,x:p.x,y:p.y}
      if(P.distance(ally,shooter)>2&&P.distance(ally,target)>1)continue
      const board={...s,units:s.units.map(z=>z.id===u.id?ally:z)}
      const expected=choice(P,board,a)
      if(!Number.isFinite(expected))continue
      const value=expected-.1*p.cost
      if(value>best){best=value;action=P.v11Orders.move(u,p)}
    }
  }
  return action
}
export function improve(P,s,a,mode){
  const {lesson,item,craft,build}=P.v11Orders,u=s.units.find(t=>t.id===a.id)
  if(!u)return
  const equip=k=>P.usable(s,u,k)?item(u,k,'equip'):!s.bag[k]&&craft(s,k)
  const tonic=()=>!u.tonic&&(P.usable(s,u,'hawkbrew')?item(u,'hawkbrew'):!s.bag.hawkbrew&&craft(s,'hawkbrew'))
  const basics=()=>lesson(s,u,'flurry')||lesson(s,u,'focus')||(!u.gear||u.gear==='boots')&&equip('prism')||
    u.gear&&lesson(s,u,'temper')
  if(mode==='aim'){
    return lesson(s,u,'sight')||u.gear!=='trueglass'&&equip('trueglass')||tonic()||lesson(s,u,'aimcraft')||
      basics()||!u.training?.discipline&&build(s,'academy',3,1)
  }
  if(mode==='force'){
    return basics()||tonic()||lesson(s,u,'aimcraft')||lesson(s,u,'sight')||
      !u.training?.skill&&build(s,'academy',1,1)||!u.training?.discipline&&build(s,'academy',3,1)
  }
  if(mode==='forge'){
    const good=['drakeplate','emberseal','lionheart','daystar'].includes(u.gear)
    return !good&&(equip('emberseal')||build(s,'forge',3,1))||
      u.gear&&lesson(s,u,'temper')||lesson(s,u,'flurry')||tonic()
  }
}
export function intervene(M,ctx,create,q){
  const P=masked(visible(M))
  const pending=[]
  const policy=create({...ctx,notify:e=>pending.push(e)})
  const flush=()=>{for(const e of pending)ctx.notify(e);pending.length=0}
  let shots=0,used=false
  return live=>{
    const main=policy(live)
    let attack,steps=0,moved=false
    return {next(v=live){
      if(!attack){
        const a=main.next(v)
        if(!used&&a.kind==='attack'&&P.v4Visible(v).units.some(t=>t.id===a.target&&t.side&&t.type==='leader')){
          if(++shots===q.shots){used=true;attack=a}
        }
        if(!attack){flush();return a}
      }
      if(steps++<20){
        const s=P.v4Visible(v),before=choice(P,s,attack)
        if(Number.isFinite(before)){
          const move=q.mode==='pair'&&!moved&&partner(P,s,attack,before)
          if(move)moved=true
          const action=move||improve(P,s,attack,q.mode==='pair'?'force':q.mode)
          if(action){
            ctx.notify({stage:'exchange',action,why:q.mode,before,round:v.round})
            return action
          }
        }
      }
      const a=attack
      attack=null
      flush()
      return a
    }}
  }
}
