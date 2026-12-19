// Spend only legal, unused movement after the current controller has
// proposed end. Model approach corridors, not the enemy's private items.
import {landings} from './mistvale-evolution-contact-field.mjs'

const active=u=>!u.z&&!u.guard&&!u.transport&&u.hp>0
export const modes=['evade','cover','relay']
const screen=(M,u)=>['line','armor'].includes(M.formation(u))
export function shelter(M,v,mode){
  if(!modes.includes(mode))throw Error('Unknown defense')
  const s=M.v4Visible(v),d=M.distance
  const field=s.units.filter(u=>active(u)&&(!s.fog||M.explored(s,u)))
  const friends=field.filter(u=>!u.side),lord=friends.find(u=>u.type==='leader')
  if(!lord)return null
  const foes=field.filter(u=>u.side).map(u=>{
    const r=M.stats(u),range=r.mp+r.reach
    return {u,range,reach:r.reach,gap:d(u,lord)-range}
  })
  const near=foes.filter(t=>t.gap<=3)
  if(!near.length)return null
  const board=M.mapOf(s).tiles
  const options=u=>landings(M,s,u.id,{root:true}).filter(p=>!p.hold&&!p.special&&!p.z)
  const tile=(u,p)=>M.groundPower(u,board[p.y][p.x])
  const gap=p=>Math.min(...foes.map(t=>d(t.u,p)-t.range))
  const risk=p=>foes.reduce((score,t)=>{
    const left=d(t.u,p)-t.range
    const danger=left<=0?46-3*left:Math.max(0,5-left)*6
    const block=t.reach>1&&friends.some(f=>f.id!==lord.id&&M.canScreen(t.u,p,f))
    return score+danger*(block?.72:1)
  },0)
  const note=(u,p,score,role)=>({role,score,action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}})
  const picks=[]
  if(mode!=='cover'&&!lord.acted&&lord.mp){
    // Direct range outranks a terrain bonus. Outside that band, prefer
    // fortified or covered cells over running to an exposed edge.
    const before=risk(lord),ground=tile(lord,lord)
    for(const p of options(lord)){
      const t={...lord,x:p.x,y:p.y}
      if(gap(t)<=gap(lord))continue
      const gain=before-risk(t)+.5*(tile(lord,t)-ground)-p.cost
      if(gain>1)picks.push(note(lord,p,gain,'evade'))
    }
  }
  if(mode!=='evade'){
    for(const u of friends){
      if(u.id===lord.id||u.acted||!u.mp)continue
      const front=screen(M,u)
      for(const p of options(u)){
        const dist=d(p,lord)
        if(dist>3)continue
        const t={...u,x:p.x,y:p.y}
        let value=0
        for(const f of near){
          const toward=d(f.u,lord)-d(f.u,t)
          if(toward!==dist||dist>f.reach)continue
          if(M.canScreen(f.u,lord,u))continue
          value+=M.canScreen(f.u,lord,t)?32:dist===f.reach?14:7
        }
        const gain=value+.22*tile(u,p)-p.cost+(front?3:0)
        if(value&&gain>=7)picks.push(note(u,p,gain,'cover'))
      }
    }
  }
  const best=picks.sort((a,b)=>b.score-a.score)[0]
  if(!best)return null
  return {...best,margin:gap(lord),round:s.round,near:near.map(t=>({id:t.u.id,margin:t.gap,reach:t.reach}))}
}
export function defend(opening,mode){
  return (M,ctx,base,record)=>{
    const prior=opening(M,ctx,base,record)
    let remaining=mode==='relay'?4:1
    return v=>{
      const turn=prior(v)
      let end,issued=0
      return {next(live=v){
        const a=end??turn.next(live)
        if(a.kind!=='end'||!remaining||issued>=(mode==='relay'?2:1))return a
        end=a
        const q=shelter(M,live,mode)
        if(!q)return end
        issued++
        remaining--
        record({stage:'shelter',mode,...q})
        ctx.notify({stage:'shelter',action:q.action,round:live.round})
        return q.action
      }}
    }
  }
}
