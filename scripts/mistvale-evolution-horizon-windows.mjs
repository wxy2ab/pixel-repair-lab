// Offline: use losses on the current parent to find a window for the
// *next* program. Online: only its onset and public program are passed in.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setbacks,urgency} from './mistvale-evolution-observe-window.mjs'
import {horizonTurn,situation,proposal} from './mistvale-evolution-horizon-policy.mjs'
import {rank,candidates,context,choice} from './mistvale-evolution-horizon-learn.mjs'

export function sequence(steps){
  return digest(steps.map(t=>[t.from,t.arm]))
}

export function windows(M,record,after){
  const frames=[],offers=[],seen=new Set()
  const {proof:{row:{seat}},base}=record
  scan(record,({offset,round,action,view,first})=>{
    if(round<=after)return
    const s=M.v4Visible(view)
    const chief=s.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
    if(!chief)return
    if(first){
      const ids=s.units.filter(u=>!u.side&&!u.guard&&u.hp>0).map(u=>u.id)
      const danger=s.units.filter(t=>t.side&&M.distance(t,chief)<=M.stats(t).mp+M.stats(t).reach)
      frames.push({round,hp:chief.hp,ids,pressure:Math.min(1,danger.length/3)})
    }
    for(const arm of candidates){
      const key=round+'/'+arm
      if(seen.has(key))continue
      const p=proposal(M,view,action,arm,0)
      if(!p)continue
      seen.add(key)
      offers.push({arm,from:round,offset,original:action,...p})
    }
  },['turn','economy','hireHero','move','recruit'])
  const losses=setbacks(frames,base.result.hp[seat]===0)
  return {offers,losses}
}

// Window selection can back up to untried early orders even after a
// lengthy losing branch. A change in the parent invalidates all timings.
export function prioritize({offers,losses},steps,tried,ratings,pass){
  const pool=[]
  for(const t of offers){
    const {arm,from}=t
    const next=[...steps,{arm,from}]
    if(tried.has(sequence(next)))continue
    const near=['hold','support'].includes(arm)
    const lead=near?0:arm==='growth'?5:2
    const risk=urgency(losses,from,lead)
    const depth=new Set(offers.filter(q=>q.from>from&&q.from<from+5&&
      q.arm===(arm==='escort'?'support':arm)).map(q=>q.from)).size
    const rating=ratings.find(p=>p.arm===arm)?.score??0
    const period=pass%3===0?1/(1+from/6):risk
    const value=rating+.55*period+.045*Math.min(2,depth)
    pool.push({...t,depth,risk,rating,value,steps:next})
  }
  return pool.sort((a,b)=>b.value-a.value||a.offset-b.offset)
}

export function forecast(M,t,search){
  // The pre-play model is queried at the original plan decision. Search
  // can also use the old outcome and the public state of that trajectory.
  let x
  scan(t,({action,view})=>{
    if(x||!view.units.some(u=>!u.side&&u.type==='leader'))return
    if(action.kind==='move'&&!M.v4Visible(view).units.some(u=>u.side&&!u.guard&&u.hp>0&&M.distance(u,action)<=5))return
    x=situation(M,view)
  },['economy','hireHero','move','recruit'])
  const first=x?{x}:null
  const query={available:candidates,context:context({players:t.proof.row.config.races.length,
    original:t.history[0].result,first}),policy:choice(search.gates[search.selection.policy],first)}
  return rank(search.evidence,query,search.selection.order)
}

export function playWindows(M,proof,steps){
  assert.ok(steps.length)
  let last=0
  for(const s of steps){
    assert.ok(Number.isSafeInteger(s.from)&&s.from>last&&candidates.includes(s.arm))
    last=s.from
  }
  const {row:{config,rival,seat,terrain},pool}=proof
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0,view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],edits=[]
    let at=-1
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='previous'||rival==='champion')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      return v=>{
        if(steps[at+1]?.from===v.round){
          at++
          delete memory.horizon
        }
        const gate={version:4,tree:{arm:steps[at]?.arm??'keep'}}
        return horizonTurn(M,M.v1313Turn,v,model,gate,t=>{
          if(t.kind==='edit')edits.push({...t,at,offset:trace.length})
        })
      }
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,terrain,edits,trace,result,hash:traceHash(trace)}
  }finally{game.dispose()}
}

export function validateWindow(base,seat,pick,data){
  const {steps,arm,from,offset,original,action}=pick
  assert.equal(data.combat,base.combat)
  assert.equal(data.terrain,base.terrain)
  const j=steps.length-1
  assert.deepEqual(steps[j],{arm,from})
  const first=data.edits.find(t=>t.at===j)
  assert.ok(first,'No edit in planned window')
  assert.equal(first.round,from)
  assert.equal(first.offset,offset)
  assert.deepEqual(first.original,original)
  assert.deepEqual(first.action,action)
  assert.deepEqual(base.trace[offset],[seat,from,original])
  assert.equal(traceHash(data.trace.slice(0,offset)),traceHash(base.trace.slice(0,offset)))
  assert.deepEqual(data.edits.filter(t=>t.at<j),base.edits??[])
  for(const [i,step] of steps.entries()){
    const edits=data.edits.filter(t=>t.at===i)
    assert.ok(edits.length>0&&edits.length<=3)
    assert.equal(edits[0].round,step.from)
    assert.equal(new Set(edits.map(t=>t.round)).size,edits.length)
    for(const e of edits){
      assert.equal(e.arm,step.arm)
      assert.ok(e.round>=step.from&&e.round<step.from+5&&e.round<(steps[i+1]?.from??Infinity))
      assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
    }
  }
  return terminal(data,seat)
}
