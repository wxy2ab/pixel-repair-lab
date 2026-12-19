import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {family,opening,live,features,improves,search,situation,orders} from './mistvale-evolution-inlet-shoal-policy.mjs'
const eq=assert.deepEqual
const alternatives=t=>Object.keys(t.results).filter(k=>k!=='base').sort()
const meter=(t,f)=>({v:f(t),w:3/t.c.n,t})
export const kinds=['coarse','local','interact']
export function fit(rows){
  const groups={},check=[]
  for(const [name,rs] of Map.groupBy(rows,t=>family(t.c))){
    const arms=alternatives(rs[0]),player={},first=[]
    for(const t of rs)eq(alternatives(t),arms)
    for(const kind of kinds){
      const data=rs.map(t=>meter(t,r=>opening(r.c,kind)))
      const cost={coarse:22,local:125,interact:420}[kind]
      player[kind]=ridge(data,cost,({t})=>{
        const b=t.results.base
        return arms.flatMap(k=>{
          const y=t.results[k]
          return [+y.win-(+b.win)-.28*(+y.timeout-(+b.timeout)),+(b.win&&!y.win)]
        })
      })
    }
    for(const flag of [false,true]){
      const data=rs.filter(t=>t.results.base.win===flag).map(t=>meter(t,r=>situation(r.c,r.results.base)))
      first.push(ridge(data,100,({t})=>{
        const b=t.results.base
        return arms.flatMap(k=>{
          const y=t.results[k]
          return [+(improves(b,y)&&y.actions<=2*b.actions),Math.min(2,y.actions/b.actions)]
        })
      }))
    }
    groups[name]={arms,live:player,first}
  }
  for(const won of [false,true]){
    const samples=[]
    for(const t of rows){
      const b=t.results.base
      if(b.win!==won)continue
      const arms=alternatives(t)
      for(const k of arms){
        const y=t.results[k]
        const points=t.paths[k].filter(p=>p.spent<2*b.actions&&(!won||p.round<=b.rounds))
        const w=12/(t.c.n*arms.length*Math.sqrt(points.length+1))
        for(const p of points){
          samples.push({v:features(t.c,b,t.paths.base,p),w,y:[
            +(improves(b,y)&&y.actions<=2*b.actions),Math.min(2,(y.actions-p.spent)/b.actions)]})
        }
      }
    }
    check.push(ridge(samples,68,t=>t.y))
  }
  return {groups,check}
}
export function playback(t){
  // The tape reader alone is allowed to inspect whether a finish occurs
  // before the budget boundary. Neither length nor suffix enters search().
  return (k,available,stop)=>{
    for(const p of t.paths[k]){
      if(p.spent>available)break
      if(stop(p))return {paid:p.spent}
    }
    const y=t.results[k]
    return y.actions<=available?{paid:y.actions,y}:{paid:available}
  }
}
export const pair={width:2,cut:0,deadline:false}
export const full={width:9,cut:0,deadline:false}
export const deadline={...full,deadline:true}
export function select(model,rows){
  const players=[],engines=[]
  for(const kind of kinds)for(const margin of [0,.015,.04,.07])for(const risk of [0,.16]){
    const rule={kind,margin,risk}
    const stats={gain:0,lost:0,changed:0,timeout:0,utility:0}
    for(const t of rows){
      const b=t.results.base,y=t.results[live(model.groups,t.c,rule)]
      stats.changed+=+(y.hash!==b.hash)
      stats.gain+=+(y.win&&!b.win);stats.lost+=+(!y.win&&b.win)
      stats.timeout+=+y.timeout-(+b.timeout)
      stats.utility+=(+y.win-(+b.win)-.28*(+y.timeout-(+b.timeout))-.05*+(b.win&&!y.win))*3/t.c.n
    }
    players.push({rule,stats})
  }
  players.sort((a,b)=>b.stats.utility-a.stats.utility||a.stats.changed-b.stats.changed)
  const cache=rows.map(t=>orders(model.groups[family(t.c)],t.c,t.results.base))
  for(const rule of [deadline,...[.25,.5,.75,1,1.35,1.7].flatMap(cut=>[6,12,16].map(from=>({...deadline,from,cut}))) ]){
    const stats={hit:0,rescued:0,spent:0,stops:0}
    for(const [j,t] of rows.entries()){
      const b=t.results.base,r=search(model,t.c,b,t.paths.base,rule,playback(t),cache[j])
      stats.hit+=+!!r.hit;stats.rescued+=+(!b.win&&!!r.hit)
      stats.spent+=r.spent;stats.stops+=r.log.filter(t=>t.reason==='switch').length
    }
    engines.push({rule,stats})
  }
  engines.sort((a,b)=>b.stats.hit-a.stats.hit||a.stats.spent-b.stats.spent)
  return {players,engines,chosen:{live:players[0].rule,search:engines[0].rule}}
}
export function score(model,t,chosen){
  const {i,seat,c,terrain,group,results}=t,b=results.base
  const calls={},routes={base:'base',live:live(model.groups,c,chosen.live)}
  const order=orders(model.groups[family(c)],c,b)
  for(const [name,rule] of Object.entries({pair,full,deadline,switch:chosen.search})){
    calls[name]=search(model,c,b,t.paths.base,rule,playback(t),order)
  }
  return {i,seat,c,terrain,group,results,routes,calls}
}
export function totals(rows){
  const live={},search={}
  for(const key of Object.keys(rows[0].routes)){
    const stats={win:0,gain:0,lost:0,timeout:0,changed:0,turns:0,losses:0}
    for(const t of rows){
      const b=t.results.base,y=t.results[t.routes[key]]
      stats.win+=+y.win;stats.timeout+=+y.timeout;stats.changed+=+(b.hash!==y.hash)
      stats.gain+=+(y.win&&!b.win);stats.lost+=+(!y.win&&b.win)
      if(y.win){stats.turns+=y.rounds;stats.losses+=y.losses}
    }
    live[key]=stats
  }
  for(const key of Object.keys(rows[0].calls)){
    const stats={hit:0,rescue:0,polish:0,spent:0,attempts:0,stops:0,late:0,capped:0}
    for(const t of rows){
      const b=t.results.base,{log,hit,spent}=t.calls[key]
      assert.ok(spent<=b.actions*2&&spent===log.reduce((s,u)=>s+u.paid,0))
      if(hit){
        assert.ok(improves(b,t.results[hit]))
        stats.hit++;stats[b.win?'polish':'rescue']++
      }
      stats.spent+=spent;stats.attempts+=log.length
      for(const u of log){
        if(u.reason==='switch')stats.stops++
        if(u.reason==='late')stats.late++
        if(u.reason==='cap')stats.capped++
      }
    }
    search[key]=stats
  }
  return {n:rows.length,maps:new Set(rows.map(t=>t.i)).size,cap:rows.reduce((n,t)=>n+2*t.results.base.actions,0),live,search}
}
