// Occupy the firing cells themselves. Wards reduce damage but cannot
// rule out a succession of attacks. Spend and move only on the live view.
import {destination,formation} from './mistvale-evolution-bastion-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

const pos=p=>({x:p.x,y:p.y,z:p.z??0})
const friends=s=>s.units.filter(u=>!u.side&&u.hp>0&&!u.guard&&!u.transport&&!u.z)
const front=(M,u)=>['line','armor'].includes(M.formation(u))
const lord=s=>friends(s).find(t=>t.type==='leader')
const available=(M,s,u)=>landings(M,s,u.id,{root:true}).filter(t=>!t.hold&&!t.z&&
  !M.defensePreview?.(s,u,t)?.failed)
const step=(u,p)=>({kind:'move',id:u.id,...pos(p)})
function recruit(M,v,s,goal,spec,n){
  const cells=M.recruitCells(v).filter(p=>!p.z&&(!s.fog||M.explored(s,p)))
  if(!cells.length)return
  const options=M.recruitTypes(s).map(type=>{
    const u=M.twilightUnit(s,{type,side:0,branch:0}),r=M.stats(u)
    return {type,cost:r.cost,shield:front(M,u),long:r.reach>=3}
  })
  const value=t=>t.cost-8*(spec.arrows>n?t.long:t.shield)
  const pick=options.sort((a,b)=>value(a)-value(b))[0]
  if(!pick)return
  const dist=p=>M.distance(p,goal)
  const p=cells.sort((a,b)=>dist(a)-dist(b))[0]
  const action={kind:'recruit',type:pick.type,...pos(p)}
  return M.v11Orders.pay(s,action,{gold:pick.cost})
}
function prepare(M,s,u){
  const {craft,lesson}=M.v11Orders
  if(!u.gear){
    if(M.usable(s,u,'cloak'))return {kind:'equip',id:u.id,item:'cloak'}
    const a=!s.bag.cloak&&craft(s,'cloak')
    if(a)return a
  }
  return lesson(s,u,'vigor')
}
export function place(M,s,goal,spec,moved,release){
  const d=M.distance,chief=lord(s)
  const army=friends(s).filter(u=>u.id!==chief.id&&!u.acted&&u.mp&&!moved.has(u.id))
  const gap=d(chief,goal)
  const choices=[]
  if(release&&gap&&chief.mp&&!chief.acted&&!moved.has(chief.id)){
    const alleys=available(M,s,chief).filter(t=>d(t,goal)<gap)
    const dest=alleys.sort((a,b)=>d(a,goal)-d(b,goal)||a.cost-b.cost)[0]
    if(dest)return step(chief,dest)
  }
  for(const u of army){
    const before=d(u,goal),gate=d(u,chief)===1
    const trapped=release&&gap>0&&!moved.has(chief.id)
    if(before<=3&&!gate&&!trapped)continue
    if(before<=3&&release&&!trapped)continue
    for(const p of available(M,s,u)){
      const after=d(p,goal)
      if(!after)continue
      if(!release&&d(chief,p)<=1)continue
      if(trapped&&gate&&d(chief,p)<=1)continue
      if(!gate&&after>=before)continue
      if(before<=3&&!gate&&!trapped&&after>=before)continue
      const keepClose=before<=3&&after>3?-40:0
      const urgency=gate&&(!release||trapped)?80:0
      const armor=after===1&&front(M,u)?spec.guard:0
      const score=urgency+keepClose-12*after+armor+spec.fast*(u.mp-p.cost)+
        (p.x-goal.x)*spec.dx+(p.y-goal.y)*spec.dy
      choices.push({u,p,score})
    }
  }
  const a=choices.sort((a,b)=>b.score-a.score)[0]
  if(a)return step(a.u,a.p)
}
export function muster(M,ctx,spec,log){
  let goal
  return initial=>{
    const r=initial.round
    if(r<spec.start||r>spec.stop)return ctx.fallback(initial)
    const moved=new Set(),start=r===spec.start
    let bought=0,n=0,issued=false
    const release=r>=spec.start+spec.wait
    return {next(v=initial){
      const s=M.v4Visible(v),u=lord(s)
      if(!u)return {kind:'end'}
      goal??=destination(M,s,u,'corner')
      const emit=(action,role)=>{
        if(action.kind==='economy'&&!M.economy.quote(s,action))throw Error('Unquoted purchase')
        if(action.kind==='move')moved.add(action.id)
        if(action.kind==='recruit')bought++
        ctx.notify({round:r,action,stage:'garrison',role,goal})
        issued=true
        return action
      }
      if(++n>100)throw Error('Unbounded garrison')
      if(start||!release){
        const a=friends(s).length<spec.force&&recruit(M,v,s,goal,spec,bought)
        if(a)return emit(a,'recruit')
      }
      if(spec.gear){
        const action=prepare(M,s,u)
        if(action)return emit(action,'equipment')
      }
      const pool=s.commands?.[0]
      if(pool&&!pool.used&&pool.points>=2)return emit({kind:'order',id:u.id,order:'ward'},'ward')
      const move=place(M,s,goal,spec,moved,release)
      if(move)return emit(move,move.id===u.id?'lord':'block')
      log.push({round:r,position:pos(u),bought,moved:[...moved],army:friends(s).length,...formation(M,s,u)})
      return issued?{kind:'end'}:emit({kind:'end'},'hold')
    }}
  }
}
