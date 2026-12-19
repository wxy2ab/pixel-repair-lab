// Protect a leader before enemy formations can refill in the same turn.
// Enemies' inventories, specific map identities and future commands are
// never inputs. Distances are envelopes, not predictions of exact paths.
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
const front=(M,u)=>['line','armor'].includes(M.formation(u))
const active=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
const step=(u,p)=>p.hold?u:{...u,x:p.x,y:p.y,mp:u.mp-p.cost}
function read(M,v){
  const s=M.v4Visible(v),d=M.distance
  const allies=s.units.filter(u=>!u.side&&active(u))
  const chief=allies.find(u=>u.type==='leader')
  if(!chief)return
  const threats=s.units.filter(u=>u.side&&active(u)&&(!s.fog||M.explored(s,u))).map(u=>{
    const r=M.stats(u),distance=d(u,chief)
    const bands=(distance-r.reach)/Math.max(1,r.mp)
    return {u,r,bands}
  }).filter(t=>t.bands<=4.25)
  const close=threats.some(t=>t.bands<=1)
  const ranged=threats.filter(t=>t.r.reach>=2||t.r.mobility.fly).length
  const rush=threats.length>=2&&(ranged>0||threats.some(t=>t.bands<=2))
  const alert=close||rush||s.fog&&s.round>=8&&s.round<=10
  return {s,allies,chief,threats,close,rush,alert}
}
function supply(M,state,ring){
  const {s,chief,close}=state,O=M.v11Orders
  if(!chief.gear&&M.usable(s,chief,'cloak'))return {kind:'equip',item:'cloak',id:chief.id}
  if(chief.hp+10<=M.stats(chief).hp&&M.usable(s,chief,'potion'))return {kind:'use',item:'potion',id:chief.id}
  if(M.townBlocked(s,'actions'))return
  if(ring&&!chief.gear&&s.round<=9){
    const cloak=O.build(s,'forge',1)||O.craft(s,'cloak')
    if(cloak)return cloak
  }
  if((ring||s.round>=6)&&!chief.training?.attribute&&(close||s.round<=8)){
    const vigor=O.lesson(s,chief,'vigor')
    if(vigor)return vigor
  }
}
function command(M,{s,chief}){
  const pool=s.commands?.[0]
  if(pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&M.recipients(s,chief.id,'ward').length)
    return {kind:'order',id:chief.id,order:'ward'}
}
function reposition(M,f,ring){
  const {s,chief,allies,threats}=f,field=publicField(M,s),d=M.distance
  if(!field.safe(chief)||chief.acted||!chief.mp)return
  let best
  for(const p of landings(M,s,chief.id,{root:true})){
    if(p.special||!field.safe(p))continue
    const at=step(chief,p),moved=Object.create(s,{units:{value:s.units.map(t=>t===chief?at:t)}})
    const near=allies.filter(u=>u!==chief&&d(u,at)===1)
    const code=field.tiles[p.y][p.x]
    const evade=M.evasion(moved,at)+(at.gear==='cloak'&&code==='f'?14:0)
    let score=.52*evade+2*near.length+3*near.filter(u=>front(M,u)).length+
      (near.some(u=>M.stats(u).heal>0)?4:0)-.18*p.cost
    for(const {u,r} of threats){
      const steps=(d(u,at)-r.reach)/r.mp
      const cover=near.some(a=>M.canScreen(u,at,a))
      score-=(Math.max(0,4-steps)*2.4+(steps<=1?6:0)+(steps<=0?10:0))*(cover?.7:1)
    }
    if(ring&&code==='k')score+=24
    if(!best||score>best.score)best={score,p}
  }
  if(best&&!best.p.hold)return move(chief,best.p)
}
function assemble(M,f,held,limit){
  const {s,allies,chief,threats}=f,d=M.distance,field=publicField(M,s)
  while(held.size<limit){
    let best
    for(const u of allies){
      if(u===chief||u.acted||held.has(u.id)||d(u,chief)>u.mp+1)continue
      const shield=front(M,u),healer=M.stats(u).heal>0
      for(const p of landings(M,s,u.id,{root:true})){
        if(p.special||!field.safe(p)||d(p,chief)!==1)continue
        const at=step(u,p)
        const stops=threats.filter(t=>M.canScreen(t.u,chief,at)).length
        const score=stops*4+Number(shield)*10+Number(healer)*6+u.hp/10-.5*p.cost+
          Number(p.hold)*2+M.groundPower(at,field.tiles[p.y][p.x])*.07
        if(!best||score>best.score)best={score,u,p}
      }
    }
    if(!best)return
    held.add(best.u.id)
    if(!best.p.hold)return move(best.u,best.p)
  }
}
// These soldiers have already been assigned defensive posts. The secondary
// controller receives a planning copy and can still use the rest of its army.
function reserve(v,held){
  if(!held.size)return v
  const units=v.units.map(u=>!u.side&&held.has(u.id)?{...u,acted:true,mp:0}:u)
  return {...v,units}
}
export function shelter(style){
  if(!['ring','refuge'].includes(style))throw Error('Unknown shelter')
  const ring=style==='ring'
  return (M,ctx,base,record)=>v=>{
    if(v.config.victory!=='leaders'||v.round<(ring?3:6)||v.round>13)return base(v)
    const held=new Set()
    let driver,positioned=false,tries=0
    return {next(now=v){
      if(!driver&&tries++<10){
        const f=read(M,now)
        if(f){
          let a=supply(M,f,ring),why='supply'
          if(!a&&f.alert&&now.round>=7){
            const hold=!f.close&&now.round<=11
            if(hold&&!positioned){
              positioned=true
              why='relocate'
              a=reposition(M,f,ring)
            }
            if(hold&&!a){
              why='post'
              a=assemble(M,f,held,ring?3:1)
              if(!a)held.add(f.chief.id)
            }
            if(!a){why='ward';a=command(M,f)}
          }
          if(a){
            ctx.notify({stage:'shelter',why,style,round:now.round,action:a})
            return a
          }
          record({stage:'shelter',style,round:now.round,held:[...held],alert:!!f.alert,
            close:f.close,rush:f.rush,threats:f.threats.length,gear:f.chief.gear??null})
        }
      }
      const side=reserve(now,held)
      driver??=base(side)
      return driver.next(side)
    }}
  }
}
