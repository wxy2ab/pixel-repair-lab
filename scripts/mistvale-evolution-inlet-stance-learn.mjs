import assert from 'node:assert/strict'
import {choices,select,dot,width} from './mistvale-evolution-inlet-stance-policy.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const fixed=x=>+x.toFixed(6)
const outcome=(b,y)=>[+(!b.win&&y.win),+(b.win&&!y.win),
  +(b.win&&improves(b,y)),+(y.win&&improves(y,b))]
const features=(c,b,e)=>c.v.concat([e.round/b.rounds,b.rounds/40,
  Math.min(b.losses/50,2),+b.timeout,e.offset/b.actions])
export function fit(history,diag){
  const ready=history.filter(t=>t.causal)
  const heads=ready.length?ridge(ready,20,t=>t.outcome):null
  const cautious=diag.bad>=2
  const model={heads,mix:fixed(ready.length/(ready.length+24)),penalty:cautious?2:1.25,
    margin:cautious?.045:.02}
  const ranks=[false,true].map(won=>{
    const samples=history.filter(t=>t.won===won).map(t=>({...t,v:t.x}))
    return samples.length?ridge(samples,16,t=>[t.improved-.6*t.outcome[1]-.15*t.outcome[3],
      Math.min(2,t.cost)]):null
  })
  return {model,ranks,wide:diag.dry>=3}
}

// The admission decision is made in temporal order. The first opportunity
// is always paired, regardless of any later on-board decision.
export function plan(events,b,weights){
  const ranks=weights.ranks[+b.win]
  let live
  const pool=[]
  for(const [position,e] of events.entries()){
    const c=!live&&select(weights.model,e)
    for(const item of choices(e)){
      const x=features(item,b,e)
      const [gain,cost]=ranks?.map(w=>dot(x,w))??[0,1]
      const score=fixed(gain-.075*Math.max(.1,cost)+item.prior)
      const key={position,index:item.index,limit:item.limit}
      const p={...key,round:e.round,offset:e.offset,x,score,v:item.v}
      pool.push(p)
      if(c&&item.index===c.index&&item.limit===c.limit)live=p
    }
  }
  if(!pool.length)return null
  const main=pool[0]
  const same=t=>t.position===main.position&&t.index===main.index
  const paired=pool.filter(same)
  assert.deepEqual(paired.map(t=>t.limit),[4,1])
  const sorted=pool.slice().sort((a,b)=>b.score-a.score)
  const diverse=t=>Math.abs(t.round-main.round)>=3
  const later=(live&&!same(live)&&live)||(weights.wide&&sorted.find(diverse))||sorted.find(t=>!same(t))
  return {live:live??null,paired,later:later??null,top:sorted[0]}
}

export function labels(rows){
  const out=[]
  for(const row of rows){
    const {i,seat,b,trials}=row
    for(const t of trials){
      const {v,x,y}=t
      assert.ok(v.length===width&&x.length===width+5&&x.every(Number.isFinite))
      const causal=t.kind!=='search'
      // An exact alias has the same utility for both time horizons.
      // The paired experiment, including aliases, receives one seat weight.
      out.push({i,seat,v,x,won:b.win,causal,w:3/rows.length*(t.kind==='pair'?.5:1),outcome:outcome(b,y),
        improved:+improves(b,y),cost:y.actions/b.actions})
    }
  }
  return out
}

export function advance(diag,rows){
  const now={seats:rows.length,active:0,base:0,live:0,single:0,repeat:0,pairedChanges:0,
    rescued:0,lost:0,better:0,worse:0,found:0,saved:0,refined:0,again:0,missed:0,aliases:0,
    delayed:0,ranked:0,earliest:0,ordered:0,orders:0,games:0,relocated:0}
  for(const r of rows){
    const {b,y,trials}=r
    const [rescued,lost,better,worse]=outcome(b,y)
    now.base+=+b.win;now.live+=+y.win;now.active+=+!!r.live
    now.rescued+=rescued;now.lost+=lost;now.better+=better;now.worse+=worse
    const [repeat,single,later]=trials
    now.single+=+(single?.y??b).win;now.repeat+=+(repeat?.y??b).win
    if(!repeat)continue
    now.pairedChanges+=+(repeat.link!==single.link)
    if(later?.kind==='search')now.delayed++
    if(later?.kind==='search'&&improves(b,later.y)&&!improves(b,single.y)&&!improves(b,repeat.y))now.again++
    if(trials.some(t=>improves(b,t.y))){
      now.found++
      if(!b.win)now.saved++
      else now.refined++
      now.missed+=+!improves(b,y)
    }
    for(const t of trials){
      if(t.alias){now.aliases++;continue}
      now.games++;now.orders+=t.y.actions;now.relocated+=t.edits.length
    }
    // Compare only the paired horizons, both fully observed on this seat.
    const ranked=repeat.score>=single.score?repeat:single
    now.ordered++
    now.ranked+=+improves(b,ranked.y);now.earliest+=+improves(b,single.y)
  }
  const total={...now}
  for(const k in total)total[k]+=diag.total?.[k]??0
  return {bad:!now.active?diag.bad:now.lost>now.rescued?diag.bad+1:0,
    dry:!now.ordered?diag.dry:now.found?0:diag.dry+1,now,total}
}
