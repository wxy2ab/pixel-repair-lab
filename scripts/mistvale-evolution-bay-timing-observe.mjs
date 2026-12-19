// Independent audit of the public decision point at the start of each turn.
// The original scheduled date, a chosen attack, using a stock item, and
// executing an actual hit order are four distinct observations.
import assert from 'node:assert/strict'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {assign,outlook,departure} from './mistvale-evolution-bay-timing-policy.mjs'
import {gate} from './mistvale-evolution-bay-timing-refuge.mjs'
import {duty} from './mistvale-evolution-harbor-retain.mjs'

export function review(M,proof,game,trial){
  const {data}=game,{q}=trial.choice,{seat}=proof.row
  let launched=null,first=null,pressed=null,paired=null
  const turns=[]
  scan({proof,base:{...data,win:data.result.winner===seat}},({round,first:opening,view,action})=>{
    if(round<q.start||round>=q.start+q.span)return
    if(!opening&&round!==launched)return
    const P=masked(visible(M)),b=situation(P,view)
    if(!b)return
    if(opening){
      const x=outlook(P,view,b,q)
      if(x.threats&&pressed===null)pressed=round
      const refuge=q.policy==='refuge'
      const reason=launched?null:(refuge?gate:departure)(q,x)
      if(reason){launched=round;first=x}
      const {ids,save}=assign(P,b,q,x,launched)
      const quorum=x.finish||x.hit?1:q.policy==='reserve'?3:q.policy==='counter'?2:1
      if(refuge){
        const alarm=!x.finish&&!!(x.threats||x.nearby&&round>=5)
        turns.push({x,reason,launched,ids:alarm?duty(P,b,true):[],alarm,quorum:x.hit?1:2})
      }else turns.push({x,reason,launched,ids,save,quorum})
    }
    if(action.kind==='end'&&round===launched){
      const near=b.friends.filter(u=>P.distance(u,b.lord)===1)
      paired={guard:near.some(u=>['armor','line'].includes(P.formation(u))),
        heal:near.some(u=>P.stats(u).heal>0),hp:b.lord.hp}
    }
  },['turn','end'])
  assert.deepEqual(turns,game.decisions)
  assert.equal(launched,trial.launch)
  assert.equal(turns.find(e=>e.reason)?.reason??null,trial.reason)
  const uses=data.trace.filter(([k,h,a])=>k===seat&&a.kind==='use'&&a.item==='tailwind').map(([,h])=>h)
  assert.deepEqual(uses,trial.uses)
  const early=uses.filter(r=>r>=q.start&&r<q.start+q.span)
  const defensive=game.log.filter(e=>e.reason==='defend-wind').map(e=>e.round)
  assert.equal(new Set(defensive).size,defensive.length)
  for(const r of defensive){
    assert.ok(turns.some(e=>e.x.round===r&&e.alarm))
    assert.ok(uses.includes(r))
  }
  assert.deepEqual(early.filter(r=>!launched||r<launched),defensive.filter(r=>!launched||r<launched))
  const attacks=game.log.filter(e=>e.action.kind==='attack'&&['opening','second','confirm'].includes(e.reason))
  assert.ok(attacks.every(e=>launched!==null&&e.round>=launched))
  const out=data.result.outAt[seat],alive=out??data.result.rounds
  return {planned:q.launch,launched,reason:trial.reason,first,pressed,turns:turns.length,
    guarded:turns.filter(e=>e.ids.length).length,reserved:turns.filter(e=>e.save).length,
    paired,out,alive,uses,defensive,firstWind:uses[0]??null,onLaunch:uses.filter(r=>r===launched).length,
    attacks:attacks.length,firstAttack:attacks[0]?.round??null}
}
const count=(ts,test)=>ts.filter(test).length
const sum=(ts,fn)=>ts.reduce((n,t)=>n+fn(t),0)
export function totals(ts){
  const paired=ts.filter(t=>t.paired)
  return {n:ts.length,won:count(ts,t=>t.win),timeout:count(ts,t=>t.timeout),turns:sum(ts,t=>t.turns),
    changedVsControl:count(ts,t=>t.diff!==null),repairs:sum(ts,t=>t.repairs),
    earlier:count(ts,t=>t.launched!==null&&t.launched<t.planned),same:count(ts,t=>t.launched===t.planned),
    later:count(ts,t=>t.launched>t.planned),never:count(ts,t=>t.launched===null),
    deadline:count(ts,t=>t.reason==='deadline'),observed:count(ts,t=>t.reason&&t.reason!=='deadline'),
    stockBefore:count(ts,t=>t.first?.wind>0),used:count(ts,t=>t.uses.length>0),
    onLaunch:count(ts,t=>t.onLaunch),attacked:count(ts,t=>t.attacks),defensive:count(ts,t=>t.defensive?.length),
    atRisk:count(ts,t=>t.first?.threats),retained:count(ts,t=>t.guarded>0),saved:count(ts,t=>t.reserved),
    formation:{paired:paired.length,guard:count(paired,t=>t.paired.guard),heal:count(paired,t=>t.paired.heal)},
    aliveVsControl:{longer:count(ts,t=>t.delta>0),same:count(ts,t=>t.delta===0),shorter:count(ts,t=>t.delta<0)},
    historical:count(ts,t=>t.historical.length>0),duplicate:count(ts,t=>t.repeats.length>0),
    novel:count(ts,t=>!t.repeats.length&&!t.historical.length)}
}
export function aggregate(rows){
  const by=fn=>Object.fromEntries([...Map.groupBy(rows,fn)].map(([k,v])=>[k,totals(v)]))
  return {all:totals(rows),arms:by(t=>t.arm),players:by(t=>t.players),reason:by(t=>t.reason??'none'),
    duplicates:rows.filter(t=>t.repeats.length||t.historical.length).map(({i,seat,arm,historical,repeats})=>
      ({i,seat,arm,historical,repeats}))}
}
