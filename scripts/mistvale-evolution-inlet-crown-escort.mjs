// Anticipate one additional move without knowing whether an opponent
// actually holds a refresh. Do not reserve the same defender twice.
import {landings} from './mistvale-evolution-contact-field.mjs'
export const modes=['wall','withdraw','escort']
const ground=u=>!u.z&&!u.guard&&!u.transport&&u.hp>0
const front=(M,u)=>['line','armor'].includes(M.formation(u))
export function plan(M,v,mode,used){
  if(!modes.includes(mode))throw Error('Unknown escort')
  const s=M.v4Visible(v),d=M.distance
  const units=s.units.filter(t=>ground(t)&&(!s.fog||M.explored(s,t)))
  const own=units.filter(t=>!t.side),chief=own.find(t=>t.type==='leader')
  if(!chief)return null
  const enemies=units.filter(t=>t.side).map(t=>{
    const {mp,reach}=M.stats(t)
    return {t,mp,reach,gap:d(t,chief)-mp-reach}
  })
  const pressure=enemies.filter(e=>e.gap<=Math.max(3,e.mp))
  if(!pressure.length)return null
  const nearest=Math.min(...pressure.map(e=>e.gap))
  const moves=u=>landings(M,s,u.id,{root:true}).filter(t=>!t.hold&&!t.special&&!t.z)
  const tiles=M.mapOf(s).tiles
  const terrain=(u,p)=>M.groundPower(u,tiles[p.y][p.x])
  const line=(f,p)=>d(f.t,p)-f.mp-f.reach
  const screen=(f,p,u)=>M.canScreen(f.t,p,u)
  function safety(p){
    const risk=enemies.reduce((n,f)=>{
      const left=line(f,p)
      const value=left<=0?56-4*left:4*Math.max(0,2+f.mp-left)
      const covered=f.reach>1&&own.some(u=>u!==chief&&screen(f,p,u))
      return n+value*(covered?.68:1)
    },0)
    const support=own.filter(u=>u!==chief&&d(u,p)===1).length
    return -risk+.4*terrain(chief,p)+Math.min(4,support)
  }
  let best
  const consider=(u,p,role,score)=>{
    if(score>1&&(!best||score>best.score)){
      const action={kind:'move',id:u.id,x:p.x,y:p.y,z:0}
      best={role,round:s.round,score,action,nearest,threats:pressure.map(e=>e.t.id)}
    }
  }
  if(mode!=='wall'&&!used.has(chief.id)&&!chief.acted&&chief.mp){
    const stay=safety(chief)
    for(const p of moves(chief)){
      const as={...chief,x:p.x,y:p.y}
      if(Math.min(...enemies.map(f=>line(f,as)))<nearest)continue
      consider(chief,p,'withdraw',safety(as)-stay-.6*p.cost)
    }
  }
  if(mode!=='withdraw')for(const u of own){
    if(u===chief||u.acted||!u.mp||used.has(u.id))continue
    for(const p of moves(u)){
      const gap=d(p,chief)
      if(gap>3)continue
      const dest={...u,x:p.x,y:p.y}
      let gain=0
      for(const f of pressure){
        if(f.reach>1&&screen(f,chief,u))continue
        if(d(p,f.t)+gap!==d(chief,f.t))continue
        if(gap>f.reach&&gap!==1)continue
        const guarded=own.some(q=>q!==u&&q!==chief&&screen(f,chief,q))
        const block=f.reach>1&&screen(f,chief,dest)&&!guarded
        gain+=block?30:gap===f.reach?14:gap===1?9:4
      }
      if(gain)consider(u,p,'wall',gain+.25*terrain(u,p)-p.cost+(front(M,u)?2:0))
    }
  }
  return best??null
}
export function escort(opening,mode){
  return (M,ctx,base,record)=>{
    const prior=opening(M,ctx,base,record)
    let turns=0
    return initial=>{
      const used=new Set()
      let ordinary
      return {next(v=initial){
        if(!ordinary&&used.size<(mode==='withdraw'?1:2)&&(used.size||turns<3)){
          const mark=plan(M,v,mode,used)
          if(mark){
            if(used.has(mark.action.id))throw Error('Repeated defender')
            if(!used.size)turns++
            used.add(mark.action.id)
            record({stage:'escort',mode,...mark})
            ctx.notify({stage:'escort',round:v.round,action:mark.action})
            return mark.action
          }
        }
        ordinary??=prior(v)
        return ordinary.next(v)
      }}
    }
  }
}
