// Compare unused mobility against holding. Keep the forecast separate
// from the legal move overlay. Each zone has two endpoints, not a midpoint.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'
import {reverseField} from './mistvale-evolution-rendezvous-field.mjs'

export function reservePlan(M,live,prediction,returning=null){
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const {zones,chance}=prediction,step=zones[0].step
  const allies=s.units.filter(u=>u.side===0&&!u.guard&&u.hp>0&&!(u.z??0))
  const lord=allies.find(u=>u.type==='leader')
  if(!lord||s.phase!=='playing'||s.side!==0)return null
  const ready=allies.filter(u=>u!==lord&&!u.acted&&u.mp>0&&
    (!returning||returning.includes(u.id)))
  if(ready.length<(returning?1:2))return null
  const visible=s.units.filter(u=>u.side>0&&!u.guard&&u.hp>0&&!(u.z??0))
    .map(u=>({u,r:M.stats(u)}))
  const tiles=(map.layers?.[0]??map).tiles,known=p=>!s.fog||M.explored(s,{x:p.x,y:p.y,z:0})
  const weight=zones.map(t=>Math.max(.015,t.utility)**1.4)
  const total=weight.reduce((a,b)=>a+b,0)
  const average=xs=>xs.reduce((a,v,i)=>a+v*weight[i],0)/total
  const risk=p=>visible.reduce((n,{u,r})=>n+(d(u,p)<=r.reach?3:d(u,p)<=r.mp+r.reach?1:0),0)
  const point=p=>({x:p.x,y:p.y,z:0})
  const units=ready.map(u=>{
    const r=M.stats(u),front=['line','armor'].includes(M.formation(u)),hp=u.hp/r.hp
    const turns=average(zones.map(t=>d(u,t.own)/r.mp))
    const merit=1.4*hp+.45*r.reach+.13*u.mp-Math.max(0,turns-step)-.16*turns
    return {u,r,front,hp,merit}
  }).filter(t=>t.hp>=.55).sort((a,b)=>b.merit-a.merit).slice(0,5)
  const choices=[]
  for(const {u,r,front,hp} of units){
    const oldRisk=risk(u)
    const moves=landings(M,s,u.id,{root:true}).filter(p=>!p.hold&&!p.special&&!p.z&&tiles[p.y][p.x]!=='w')
    if(!moves.length)continue
    const cover=p=>u.transport?0:M.groundPower(u,tiles[p.y][p.x])
    const oldCover=cover(u),reach=r.reach
    const fields=zones.map(t=>{
      const goals=[point(t.own),...M.neighbors(t.own.x,t.own.y,0)].filter(p=>
        p.x>=0&&p.y>=0&&p.x<map.w&&p.y<map.h&&known(p)&&tiles[p.y][p.x]!=='w'&&d(p,t.foe)>0)
      // When a target is in fog use only geometric distance. No latent
      // terrain, unit, loot or threat is queried to price that endpoint.
      const field=goals.length?reverseField(M,s,u,goals,{traffic:false}):null
      function travel(p){
        const line=Math.max(0,d(p,t.own)-1)
        const real=field?.cost(p)
        const left=Number.isFinite(real)?Math.min(real,line*2+3):line*1.3
        const exposure=Math.max(0,reach-d(p,t.foe))
        const range=Math.max(0,d(p,t.foe)-reach)
        const late=Math.max(0,left-(step-1)*r.mp)
        return .6*left+.4*range+.45*late+(front?.12:.85)*exposure
      }
      const start=travel(u)
      return p=>start-travel(p)
    })
    const scored=[]
    for(const p of moves){
      const afterRisk=risk(p)
      if(afterRisk>oldRisk+(front?2:1))continue
      const gains=fields.map(f=>f(p)),progress=average(gains),worst=Math.min(...gains)
      if(progress<=0||gains[0]<-1)continue
      const terrain=cover(p),delta=terrain-oldCover
      const support=allies.filter(t=>t.id!==u.id&&d(t,p)<=2).length
      const score=chance*(.75*progress+.25*worst)+.045*delta+
        .24*Math.min(2,support)+.3*hp-(front?.78:1.28)*(afterRisk-oldRisk)
      if(score<.65)continue
      const a={kind:'move',id:u.id,...point(p)}
      scored.push({a,p,front,reach,score,gains,progress,worst,terrain,delta,
        support,threat:afterRisk,exposure:afterRisk-oldRisk,hp,menu:moves.length})
    }
    scored.sort((a,b)=>b.score-a.score)
    // Diverse landings per unit. Preserve a move near each candidate zone.
    const keep=scored.slice(0,4)
    for(const j of zones.keys()){
      let best
      for(const p of scored)if(!best||p.gains[j]>best.gains[j])best=p
      if(best&&!keep.includes(best))keep.push(best)
    }
    choices.push(...keep)
  }
  if(!choices.length)return null
  const pairs=[]
  for(const a of choices){
    if(returning)pairs.push({a,b:null,score:a.score,spread:0,formation:0})
    for(const b of choices){
      if(a.a.id===b.a.id)continue
      const spread=d(a.p,b.p)
      if(!spread||spread>3)continue
      if(b.p.path.some(t=>!d(t,a.p)))continue
      const mixed=a.front!==b.front
      const ordered=mixed&&zones.every(t=>a.front?d(a.p,t.foe)<=d(b.p,t.foe):d(b.p,t.foe)<=d(a.p,t.foe))
      const formation=.7*mixed+.55*ordered+.45*(spread===1)
      const joint=average(zones.map((_,j)=>Math.min(a.gains[j],b.gains[j])))
      const score=a.score+b.score+formation+.35*joint-.26*(spread-1)
      if(score>1.7)pairs.push({a,b,score,spread,formation})
    }
  }
  pairs.sort((a,b)=>b.score-a.score)
  if(!pairs.length)return null
  const standing=evaluateMatrix(matrix(M,s)).features
  let best
  for(const pair of pairs.slice(0,5)){
    const {a,b}=pair
    let next=place(s,a.a.id,a.p)
    if(b){
      const p=landings(M,next,b.a.id).find(t=>!t.special&&!t.hold&&!d(t,b.a))
      if(!p)continue
      next=place(next,b.a.id,p)
    }
    const after=evaluateMatrix(matrix(M,next)).features
    const danger=after.danger-standing.danger,offense=after.offense-standing.offense
    if(danger>Math.max(0,offense))continue
    const merit=pair.score-.45*danger+.12*offense
    if(!best||merit>best.merit)best={...pair,merit,danger,offense}
  }
  if(!best)return null
  const {a,b,spread,formation,merit,danger,offense}=best
  const members=b?[a,b]:[a]
  const mean=k=>members.reduce((sum,m)=>sum+m[k],0)/members.length
  const own=zones[0].own
  const x={players:s.gold.length,round:s.round,fog:+!!s.fog,city:+!!map.rules.city,
    limited:+!!M.townLimits(s).actions,leaders:+(map.rules.victory==='leaders'),visible:visible.length,
    army:allies.length,ready:ready.length,chance,step,rank:zones[0].score,init:zones[0].init,
    margin:zones[0].utility-(zones[1]?.utility??0),home:d(own,lord),
    fronts:new Set(zones.map(t=>t.side)).size,uncertainty:average(zones.map(t=>d(t.own,own))),
    primaryKnown:+known(own),choices:pairs.length,orders:members.length,spread,formation,merit,
    danger,offense,progress:mean('progress'),worst:mean('worst'),support:mean('support'),
    health:mean('hp'),terrain:mean('terrain'),delta:mean('delta'),range:mean('reach'),
    threat:mean('threat'),exposure:mean('exposure'),mobility:mean('menu')}
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid public reserve input')
  return {x,actions:members.map(t=>t.a),gains:members.map(t=>t.gains)}
}
