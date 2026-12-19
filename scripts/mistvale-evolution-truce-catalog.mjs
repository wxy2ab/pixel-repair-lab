// Stable inventory plus prequential (predict, then fit) and fixed-window
// player scores. No replay with altered randomness enters the inventory.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,book as games} from './mistvale-evolution-truce-games.mjs'
import {prior,origin,paused} from './mistvale-evolution-truce-pause.mjs'
import {book,forecast,retries} from './mistvale-evolution-truce-cycle.mjs'

const revision=version([import.meta.url,...['truce-pause','truce-cycle','truce-games','campaign-stats',
  'crossfire-index','pivot-elite','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
const count=(xs,by)=>Object.fromEntries([...Map.groupBy(xs,by)].map(([k,g])=>[k,g.length]))
const index=xs=>new Map(xs.map(t=>[id(t),t]))
const group=xs=>({all:totals(xs),players:[2,3,4].map(players=>({players,...totals(xs.filter(t=>t.players===players))}))})
function audit(rows,mode){
  const logs=rows.flatMap(t=>t.trials[mode]?.log??[])
  const turns=logs.flatMap(t=>t.turns),updates=logs.flatMap(t=>t.turns.slice(1))
  return {active:logs.length,checks:turns.length,updates:updates.length,
    changed:Object.fromEntries(['intent','redirect','roles','partners'].map(k=>[k,updates.filter(t=>t.change[k]).length])),
    orders:count(turns.flatMap(t=>t.sent),e=>e.reason),repairs:rows.reduce((s,t)=>s+(t.trials[mode]?.repairs??0),0)}
}
function decisions(rows){
  const eligible=rows.filter(t=>t.point)
  return Object.fromEntries([...Map.groupBy(eligible,t=>t.point.proposal.cap?'limited':'unlimited')].map(([k,group])=>{
    const numbers={}
    for(const name of ['base','shield','wait','learned']){
      const s=group.map(t=>t.results[name])
      numbers[name]={wins:s.filter(r=>r.win).length,gained:group.filter(t=>!t.results.base.win&&t.results[name].win).length,
        lost:group.filter(t=>t.results.base.win&&!t.results[name].win).length}
    }
    return [k,{n:group.length,kinds:count(group,t=>t.point.proposal.kind),...numbers}]
  }))
}
function records(end){
  const last=book(end),chain=[],learned=[],panels=[]
  let key=last.key
  for(let n=end;n>=33;n--){
    const dir=join(home,'cycle',key),panel=games(n),plan=get(dir,'plan')
    assert.equal(plan.source,panel.key)
    assert.equal(digest(plan),key)
    chain.unshift(key)
    panels.unshift(panel)
    learned.unshift(get(dir,'rows'))
    key=plan.parent
  }
  assert.equal(key,null)
  const training=chain[2],fixed=get(join(home,'cycle',training),'model')
  const rolling=learned.flat(),results=panels.flatMap(g=>g.rows)
  const lookup=index(results)
  assert.equal(lookup.size,rolling.length)
  const combined=rolling.map(t=>({...lookup.get(id(t)),...t}))
  const forward=panels.slice(3).flatMap(g=>forecast(fixed,g))
  const tested=combined.filter(t=>t.n>35)
  assert.deepEqual(tested.map(id),forward.map(id))
  const test=tested.map((t,j)=>({...t,results:{...t.results,frozen:forward[j].results.learned}}))
  const stats={all:report(rolling,['base','shield','wait','learned']),
    prequential:report(rolling.filter(t=>t.n>33),['base','learned']),
    later:report(test,['base','frozen','learned']),publicModes:count(tested,t=>t.choice),
    fixedModes:count(forward,t=>t.choice),choiceByRule:decisions(combined),
    training,chain,search:{rolling:retries(rolling.filter(t=>t.n>33)),frozen:retries(forward),later:retries(tested)},
    shield:audit(results,'shield'),wait:audit(results,'wait')}
  return {last,stats,combined,panels,forward}
}
function csv(dir,key,lines,verify){
  const text=lines.join('\r\n')+'\r\n',path=join(dir,key+'.csv')
  if(verify||existsSync(path))assert.equal(readFileSync(path,'utf8'),text)
  else writeFileSync(path,text,{flag:'wx'})
  return digest(text)
}
const result=t=>!t?'':t.win?'win':t.timeout?'timeout':'loss'
export function catalog(end,withPause,verify=false){
  assert.ok(Number.isInteger(end)&&end>=36&&end<=42)
  const {last,stats,combined,panels,forward}=records(end)
  const extra=withPause?paused():null
  const plan={revision,prior,end,last:last.key,pause:extra?.key??null,history:panels.map(g=>[g.key,g.summary.hash])}
  const key=digest(plan),dir=join(home,'catalog',key)
  write(dir,'plan',plan,verify)
  const original=origin(),history=[]
  let rows=original
  for(const db of [...panels,...(extra?[extra]:[])]){
    const {merged,added}=add(rows,db.rows)
    rows=merged
    history.push({n:db.plan.n??'pause',added,totals:totals(rows)})
  }
  const base=index(original),pauses=index(extra?.rows??[]),roll=index(combined),fixed=index(forward)
  const seats=['batch,map,seat,players,base,initial_solutions,commit_round,town_limit,trigger,fog,support,cover,hp,threat,away,gold,potion,shield,wait,learned_choice,learned,frozen_choice,frozen,retry_from_base,pause_cuts,pause_winner,solutions,safest,fastest']
  const wins=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file']
  for(const t of rows){
    const before=base.get(id(t)),a=roll.get(id(t)),p=a?.point?.proposal,f=fixed.get(id(t)),q=pauses.get(id(t))
    seats.push([t.index,t.i,t.seat,t.players,result(t.baseline),before.wins.length,p?.round,p?.cap,p?.kind,p?.fog,
      p?.support,p?.cover,p?.hp,p?.threat,p?.away,p?.gold,p?.stored.potion,
      result(a?.results.shield),result(a?.results.wait),a?.choice,result(a?.results.learned),f?.choice,
      result(f?.results.learned),a?.first[0]?.name,q?Object.keys(q.trials).join('|'):'',q?.wins[0]?.arm,t.wins.length,t.safest,t.fastest].join(','))
    for(const {arm,score:s,witnessed:w} of t.wins){
      const {link,game,request}=packed(join(root,w.path))
      assert.equal(link,w.link)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,t.terrain)
      assert.deepEqual(terminal(game.data,t.seat),s)
      assert.ok(s.win&&!s.timeout)
      wins.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
        +(t.fastest===arm),+(t.safest===arm),s.hash,w.path].join(','))
    }
  }
  const summary={key,hash:digest(rows),stats:digest(stats),cases:digest(combined),history,
    seats:csv(dir,'seats',seats,verify),wins:csv(dir,'wins',wins,verify),...group(rows)}
  assert.equal(wins.length,summary.all.witnesses+1)
  for(const [name,data] of Object.entries({rows,stats,cases:combined,summary}))write(dir,name,data,verify)
  console.log(JSON.stringify({key,totals:summary.all,added:history.flatMap(t=>t.added),post35:stats.later.all.arms}))
  return {key,dir,stats,summary}
}
if(import.meta.main)catalog(Number(process.argv[2]),process.argv.includes('--pause'),process.argv.includes('--verify'))
