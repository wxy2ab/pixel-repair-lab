// Prequential expert selection. Only fully scored older pages contribute
// to decisions. The game and replay policies do not share private inputs.
import {family} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {select} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {neutral,fit,forward,route} from './mistvale-evolution-inlet-harbor-pair-train.mjs'
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const live=['shoal','frozen','rolling','cautious','veto','rules']
const solvers=['old','frozen','rolling','both','linked']
export const segment=c=>family(c)==='town'?'town/'+c.goal:family(c)

export function diagnose(rows){
  const recent=Array.from(Map.groupBy(rows,t=>t.batch).values()).slice(-6).flat()
  const enough=recent.length>=36&&new Set(recent.map(r=>r.i)).size>=12
  const players=live.map(k=>{
    const out=(t,a)=>t.results[t.routes[a]]
    const swing=t=>Number(out(t,k).win)-Number(out(t,'shoal').win)
    const saved=sum(recent,t=>+(swing(t)>0)),lost=sum(recent,t=>+(swing(t)<0))
    const time=sum(recent,t=>Number(out(t,k).timeout)-Number(out(t,'shoal').timeout))
    const moves=Array.from(Map.groupBy(recent,t=>t.i).values(),a=>sum(a,swing))
    return {k,saved,lost,time,score:saved-lost-.07*lost-.45*time-.65*Math.sqrt(sum(moves,x=>x*x))}
  }).sort((a,b)=>b.score-a.score)
  const search=solvers.map(k=>{
    const yes=t=>!!t.calls[k].hit
    const hit=sum(recent,t=>+yes(t)),rescue=sum(recent,t=>+(!t.results.base.win&&yes(t)))
    const cost=sum(recent,t=>t.calls[k].spent/t.results.base.actions)
    const delta=recent.filter(t=>yes(t)!==!!t.calls.old.hit).length
    return {k,hit,rescue,cost,score:hit+.12*rescue-.03*cost-.3*Math.sqrt(delta)}
  }).sort((a,b)=>b.score-a.score)
  const player=enough?players[0].k:'shoal',planner=enough?search[0].k:'old'
  return {n:recent.length,player,planner,players,search,stalled:enough&&player==='shoal'}
}
export function feedback(row){
  const actual=row.results[row.routes.auto],prior=row.results[row.routes.shoal]
  const y=row.calls.auto.hit&&row.results[row.calls.auto.hit]
  return {miss:!!(y?.win&&!actual.win),harm:!!(prior.win&&!actual.win)}
}
export function update(initial,closed,names){
  const gates={},history=closed.flatMap(t=>t.rows)
  for(const tag of new Set(initial.map(t=>segment(t.c)))){
    gates[tag]=diagnose(history.filter(t=>segment(t.c)===tag))
  }
  const data=initial.slice(),extra={miss:0,harm:0}
  for(const b of closed){
    for(const [j,r] of b.data.entries()){
      const flag=feedback(b.rows[j])
      data.push(r)
      if(flag.harm||flag.miss){
        extra.harm+=+flag.harm;extra.miss+=+flag.miss
        // Weight only previous mistakes. Exclude abandoned or hypothetical
        // search hits. Keep every other example at least once.
        data.push(r)
        if(gates[segment(r.c)].stalled)data.push(r)
      }
    }
  }
  return {gates,extra,records:initial.length+history.length,weighted:data.length,model:fit(data,names)}
}
function linked(p,b){
  if(b.win||!p.probabilities.length)return p
  const prior=p.probabilities[0].win
  const proposed=p.proposed.map(a=>{
    const y=p.probabilities.find(t=>t.arm===a.k)
    const recovery=y.save/Math.max(.01,1-prior)
    return {...a,p:.65*a.p+.35*recovery}
  })
  return {...p,proposed}
}
export function exercise(state,bundle,control,t,batch){
  const {i,seat,c,group,terrain,results}=t
  const gate=state.gates[segment(c)]
  const fixed=forward(bundle.models.matrix.value,control,t)
  const raw=forward(bundle.models.rules.value,control,t)
  const p=forward(state.model,control,t)
  const choose=(q,rule)=>select(q.probabilities,q.incumbent,rule)
  const routes={base:'base',shoal:p.incumbent,frozen:choose(fixed,neutral),rules:choose(raw,neutral),
    rolling:choose(p,neutral),cautious:choose(p,{mode:'compete',margin:.09,risk:.2,cost:.55}),
    veto:choose(p,{mode:'veto',margin:.025,risk:0,cost:.5})}
  routes.auto=routes[gate.player]
  const calls={old:route(t,p,0,control),frozen:route(t,fixed,1,control),rolling:route(t,p,1,control),
    both:route(t,p,.5,control),linked:route(t,linked(p,results.base),.6,control)}
  calls.auto=calls[gate.planner]
  return {i,seat,c,group,terrain,results,batch,routes,calls}
}
export function summary(rows){
  const all=totals(rows)
  return {...all,miss:sum(rows,t=>+feedback(t).miss),harm:sum(rows,t=>+feedback(t).harm)}
}
