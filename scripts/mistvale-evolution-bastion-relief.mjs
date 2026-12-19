// Preserve the complete verified formation prefix. The relief controller
// operates only after arrival, using current visible attackers and allies.
import {muster,place} from './mistvale-evolution-bastion-muster.mjs'
import {formation} from './mistvale-evolution-bastion-policy.mjs'
import {boost} from './mistvale-evolution-joint-boost.mjs'

export function volley(M,s){
  const all=[]
  for(const unit of s.units.filter(u=>u.hp>0&&!u.side&&!u.guard&&!u.acted)){
    for(const target of M.targets(s,unit.id)){
      const foe=s.units.find(t=>t.id===target)
      if(!foe||s.fog&&!M.explored(s,foe))continue
      const range=M.stats(unit)
      for(let attack=0;attack<range.attacks.length;attack++){
        const shot=M.preview(s,unit.id,target,attack)
        if(!shot)continue
        const value=M.expected(shot.attacker)-.4*M.expected(shot.defender)+
          50*(foe.type==='leader')+2*M.stats(foe).reach+8*(unit.type!=='leader')
        all.push({unit,value,action:{kind:'attack',id:unit.id,target,attack}})
      }
    }
  }
  return all.sort((a,b)=>b.value-a.value)[0]
}
function prep(M,s,mode){
  const {build,craft,lesson,item}=M.v11Orders
  const q=volley(M,s)
  if(q){
    const u=q.unit
    if(mode!=='plain'){
      const ammo=lesson(s,u,'flurry')||(!u.gear&&(M.usable(s,u,'prism')?item(u,'prism','equip'):
        !s.bag.prism&&craft(s,'prism')))||(!u.tonic&&(M.usable(s,u,'hawkbrew')?item(u,'hawkbrew'):
        !s.bag.hawkbrew&&craft(s,'hawkbrew')))
      if(ammo)return ammo
    }
    return q.action
  }
  const chief=s.units.find(t=>!t.side&&t.type==='leader')
  if(!chief)return
  const p=s.commands?.[0]
  if(p&&!p.used&&p.points>=2)return {kind:'order',id:chief.id,order:'ward'}
  if(mode==='reserve'||mode==='project'){
    const a=build(s,'sanctum',4,1)||build(s,'forge',2,1)
    if(a)return a
    if(mode==='project'){
      const type=M.mapOf(s).rules.project
      const a={kind:'economy',op:'project',type:type==='either'?'trade':type}
      if(type&&type!=='off'&&M.economy.quote(s,a))return a
    }
  }
}
export function relief(M,ctx,{policy,step},log){
  const open=muster(M,ctx,policy,log)
  const march=boost(M,ctx,null)
  return initial=>{
    const t=initial.round-policy.stop
    if(t<=0)return open(initial)
    const spec=step[t-1]
    if(!spec)return ctx.fallback(initial)
    if(spec==='march')return march(initial)
    if(spec==='supply')return M.v13SupplyTurn(initial,ctx.fallback(initial))
    const driver=spec==='refill'?ctx.fallback(initial):null
    const moved=new Set()
    let done=false,n=0
    return {next(v=initial){
      if(++n>220)throw Error('Unbounded defense')
      if(!done){
        if(driver){
          const a=driver.next(v)
          if(a.kind!=='end')return a
        }else if(spec!=='freeze'){
          const a=prep(M,M.v4Visible(v),spec)
          if(a){
            ctx.notify({round:v.round,stage:'counter',action:a})
            return a
          }
        }
        done=true
      }
      const s=M.v4Visible(v),lord=s.units.find(t=>!t.side&&t.type==='leader')
      if(lord){
        const a=place(M,s,lord,policy,moved,true)
        if(a){
          moved.add(a.id)
          ctx.notify({round:v.round,stage:'repair',action:a})
          return a
        }
        log.push({round:v.round,moved:[...moved],...formation(M,s,lord)})
      }
      return {kind:'end'}
    }}
  }
}
