// Both clocks for each direction are compared from the same public R4.
// The player sees no original outcome. Only search may condition on it.
import {programs,steer,relocate} from './mistvale-evolution-inlet-lance-starling-relocate.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
export const family=programs.slice(0,4),arms=family.map(t=>t.name)
export const initial=()=>({maps:0,play:{},search:{},stale:0,explore:0})
export function frame(M,v){
  if(v.round!==4||v.side!==0||!v.fog||v.config.victory!=='leaders'||v.config.sides<3||v.config.townLimits?.actions)return null
  const s=M.v4Visible(v)
  const u=s.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0&&!t.z&&!t.guard&&!t.transport)
  if(!u)return null
  const foes=s.units.filter(t=>t.side&&t.hp>0&&!t.guard&&!t.z&&!t.transport&&M.explored(s,t))
  const risk=p=>foes.some(t=>M.distance(t,p)<=M.stats(t).reach+M.stats(t).mp)
  const routes=family.slice(0,2).map(t=>{
    const p=steer(M,v,t)
    if(!p)return 'wait'
    const allies=s.units.filter(t=>t!==u&&!t.side&&t.hp>0&&!t.guard&&!t.z&&!t.transport)
    const escort=allies.some(t=>M.distance(p,t)<=2)
    return [Number(risk(p)),Number(escort),Number(M.distance(u,p)>=3),Number(p.x===u.x)].join('')
  })
  return {n:v.config.sides,first:+(v.seat===0),city:+(v.config.mode==='city'),
    fog:+(v.config.fog==='all'),seen:+!!foes.length,exposed:+risk(u),routes}
}
function keys(f,i){
  const a=family[i]
  return ['all/'+a.name,'clock/'+a.start+'/risk/'+f.exposed,'lane/'+f.routes[i%2]+'/'+a.start,
    [f.n,f.first,f.fog,a.name].join('/'),[f.city,f.seen,a.name].join('/')]
}
function weight(table,f,i,paid){
  let gain=0,n=0
  for(const k of keys(f,i)){
    const t=table[k]
    if(t){
      gain+=t.value/5
      n+=t.n/5
    }
  }
  return paid?(gain+.5)/(n+3):(gain-.8)/(n+8)
}
export function choose(s,f){
  if(!f)return 'base'
  let top=.02,arm='base'
  for(const [i,k] of arms.entries()){
    const score=weight(s.play,f,i,false)
    if(score>top){top=score;arm=k}
  }
  return arm
}
export function queue(s,f,b){
  if(!f)return []
  const table=s.search[+b.win]??{}
  const list=arms.map((a,i)=>({a,score:weight(table,f,i,true)}))
    .sort((a,b)=>b.score-a.score).map(t=>t.a)
  if(s.stale>=3){
    const start=arms[s.explore%arms.length]
    return [start,...list.filter(t=>t!==start)]
  }
  return list
}
export function train(s,rows){
  const ready=rows.filter(t=>t.f)
  if(!ready.length)return
  if(ready.some(t=>!arms.every(a=>t.results[a]?.actions>0)||!arms.includes(t.order[0])))
    throw Error('Partial board')
  function add(table,key,value,cost){
    const t=table[key]??={value:0,n:0}
    t.value+=value;t.n+=cost
  }
  if(s.stale>=3)s.explore++
  s.stale=ready.some(t=>strict(t.b,t.results[t.order[0]]))?0:s.stale+1
  for(const {f,b,results} of ready){
    const search=s.search[+b.win]??={}
    for(const [i,k] of arms.entries()){
      const y=results[k],fee=Math.min(5,y.actions/b.actions)
      const reward=+y.win- +b.win-.18*(+y.timeout- +b.timeout)
      for(const key of keys(f,i)){
        add(s.play,key,reward,1)
        add(search,key,+strict(b,y),fee)
      }
    }
  }
  s.maps++
}
export function controller(s,forced){
  return (M,ctx,base,record)=>{
    let turn
    return v=>{
      if(v.round===4&&!turn){
        const f=frame(M,v),arm=forced??choose(s,f)
        record({f,arm})
        turn=arm==='base'?base:relocate(family[arms.indexOf(arm)])(M,ctx,base,record)
      }
      return (turn??base)(v)
    }
  }
}
