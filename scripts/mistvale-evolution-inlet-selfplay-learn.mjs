// One bounded ridge regressor for signed change of winner, two for
// offline recovery and refinement. A search-selected label is not an
// unbiased observation of the live decision. Keep the training sets apart.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {alternatives,features} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {live,value} from './mistvale-evolution-inlet-selfplay-policy.mjs'

export function fit(history,dry){
  function head(pool,label){
    return pool.length?ridge(pool,20,t=>[label(t)])[0]:null
  }
  const liveRows=history.filter(t=>t.unconditional)
  for(const t of history){
    assert.ok(t.w>0&&t.v.length===33&&t.v.every(Number.isFinite))
    assert.ok([0,1].includes(t.better)&&[-1,0,1].includes(t.delta))
  }
  return {count:history.length,publicCount:liveRows.length,margin:.04,
    live:head(liveRows,t=>t.delta),rescue:head(history.filter(t=>!t.won),t=>t.better),
    refine:head(history.filter(t=>t.won),t=>t.better),wide:dry>=3}
}
export function select(model,c,events,won,j,seat){
  const options=[]
  let online
  for(const [ordinal,e] of events.entries()){
    const proposal=live(model,c,e)
    for(const k of alternatives(e)){
      const t={ordinal,k},v=features(c,e,k)
      if(!online&&k===proposal)online=t
      options.push({t,v})
    }
  }
  if(!options.length)return []
  // A live candidate (or a rotating outcome-blind exploratory probe)
  // is chosen before consulting whether the reference eventually won.
  const probe=online??options[(j*7+seat*11)%options.length].t
  const chosen=[{...probe,route:online?'live':'probe'}]
  const w=won?model.refine:model.rescue
  const ranked=options.map(({t,v})=>({...t,score:value(w,v)})).sort((a,b)=>b.score-a.score)
  function add(t,route){
    if(t&&!chosen.some(a=>a.ordinal===t.ordinal&&a.k===t.k))chosen.push({ordinal:t.ordinal,k:t.k,route})
  }
  add(ranked[0],won?'refine':'rescue')
  if(model.wide){
    // On a plateau probe another phase before spending more on this one.
    add(ranked.find(t=>chosen.every(a=>Math.abs(events[t.ordinal].round-events[a.ordinal].round)>=3))??
      ranked.find(t=>chosen.every(a=>t.ordinal!==a.ordinal||t.k!==a.k)),'explore')
  }
  return chosen
}
export function label(c,event,trial,b,n){
  const {ordinal,k,y,route}=trial
  const unconditional=route==='probe'||route==='live'
  return {ordinal,k,route,unconditional,v:features(c,event,k),w:3/c.sides/(unconditional?1:Math.max(1,n-1)),
    won:b.win,delta:+y.win-Number(b.win),better:+improves(b,y),
    preference:b.win===y.win?Number(improves(b,y))-Number(improves(y,b)):+y.win-Number(b.win)}
}
export function summarize(rows){
  const s={seats:rows.length,opportunities:0,branches:0,orders:0,base:0,live:0,changed:0,gain:0,loss:0,
    saved:0,refined:0,rejected:0,better:0}
  for(const r of rows){
    const {b,trials}=r,test=trials.find(t=>t.route==='live'),y=test?.y??b
    s.base+=+b.win;s.live+=+y.win;s.changed+=+!!test;s.gain+=+(!b.win&&y.win);s.loss+=+(b.win&&!y.win)
    s.opportunities+=r.events.length;s.branches+=trials.length
    for(const t of trials){
      s.orders+=t.y.actions
      s.rejected+=+(!improves(b,t.y))
    }
    if(trials.some(t=>improves(b,t.y))){
      s.better++
      if(b.win)s.refined++
      else s.saved++
    }
  }
  return s
}
export function diagnosis(current,previous){
  const dry=current.better?0:(previous?.dry??0)+1
  const bad=current.loss>current.gain?(previous?.bad??0)+1:0
  const total={...current}
  if(previous)for(const key of Object.keys(total))total[key]+=previous.total[key]
  return {dry,bad,total,next:dry>=3?'expand':bad>=2?'tighten':'standard'}
}
