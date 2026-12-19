// Post-hoc engine observations. No hidden state from this audit can enter a controller.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {book as control} from './mistvale-evolution-harbor-retain.mjs'
import {home,id,book as first} from './mistvale-evolution-bay-timing-games.mjs'
import {book as last} from './mistvale-evolution-bay-timing-defend.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['bay-timing-games','bay-timing-defend',
 'known-forts','harbor-retain','toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const anchor='hold-pair'
export function outcome(t){
  if(t.win)return 'won'
  if(t.out===null&&t.timeout)return 'alive-at-timeout'
  if(t.out===null)return 'alive-at-end'
  if(t.launch===null)return 'out-before-launch'
  if(t.own.some(e=>e.removed))return 'out-after-kill'
  if(t.own.length)return 'out-after-attacking'
  return 'out-without-attacking'
}
// Verify the physical seat and world before each command. Count an attack
// as a removal only when the original target is gone immediately afterwards.
export function follow(M,src,data,trial,label){
  const {row}=src.proof,{seat,config}=row
  const g=open(config),uninstall=installKnownForts(M)
  const own=[],incoming=[],used=[],uses=config.races.map(()=>0)
  let removed=null,remnant=false,last=null
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),row.terrain)
    const lord=g.s.units.find(t=>t.type==='leader'&&(t.side+g.side)%uses.length===seat).id
    for(const [offset,[actor,round,a]] of data.trace.entries()){
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      assert.equal(g.s.phase,'playing')
      if(!remnant&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true;g.remnantTurns[actor]++
      }
      if(actor!==last){uses[actor]=0;last=actor}
      if(a.kind==='use'&&a.item==='tailwind'){
        uses[actor]++
        if(actor===seat)used.push(round)
      }
      let event
      if(a.kind==='attack'){
        const target=g.s.units.find(t=>t.id===a.target&&t.type==='leader')
        if(target&&(actor===seat||a.target===lord)){
          event={offset,round,actor,target:a.target,attacker:a.id,hp:target.hp,wind:uses[actor]}
          if(actor===seat)own.push(event)
          else incoming.push(event)
        }
      }
      g.act(a)
      if(event){
        const target=g.s.units.find(t=>t.id===a.target)
        event.removed=!target||target.hp<=0
        event.left=target?.hp??0
      }
      if(!removed&&!g.s.units.some(t=>t.id===lord&&t.hp>0))
        removed={offset,round,actor,kind:a.kind,wind:uses[actor],targeted:a.target===lord}
      if(a.kind==='end'||g.side!==actor){remnant=false;last=null}
    }
    assert.deepEqual(g.result(),data.result)
    assert.notEqual(g.s.phase,'playing')
    const planned=trial.choice.q.launch,launch=label===anchor?
      (data.trace.some(([k,r])=>k===seat&&r===planned)?planned:null):trial.launch
    const t={arm:label,planned,launch,lord,removed,used,own,incoming,out:data.result.outAt[seat],...terminal(data,seat)}
    return {...t,outcome:outcome(t)}
  }finally{uninstall();g.dispose()}
}
const count=(rows,test)=>rows.filter(test).length
function stats(ts){
  const outcomes=Object.fromEntries([...Map.groupBy(ts,t=>t.outcome)].map(([k,v])=>[k,v.length]))
  return {n:ts.length,outcomes,attacked:count(ts,t=>t.own.length),removed:count(ts,t=>t.removed),
    enemyKilled:count(ts,t=>t.own.some(e=>e.removed)),
    ownWind:count(ts,t=>t.used.length),windWithoutAttack:count(ts,t=>t.used.length&&!t.own.length),
    attackedAfterWind:count(ts,t=>t.own.some(e=>e.wind>0)),
    attackedByWind:count(ts,t=>t.incoming.some(e=>e.wind>0)),
    lostToWind:count(ts,t=>t.incoming.some(e=>e.removed&&e.wind>0)),
    lostToDoubleWind:count(ts,t=>t.incoming.some(e=>e.removed&&e.wind>1)),
    lostBeforeStrike:count(ts,t=>t.removed&&!t.own.length),
    opponentMovedFirst:count(ts,t=>t.incoming.length&&(!t.own.length||t.incoming[0].offset<t.own[0].offset)),
    timeout:count(ts,t=>t.timeout)}
}
function summary(rows){
  const newRows=rows.filter(t=>t.arm!==anchor),unique=[]
  for(const group of Map.groupBy(newRows,id).values())for(const ts of Map.groupBy(group,t=>t.hash).values())unique.push(ts[0])
  return {all:stats(newRows),unique:stats(unique),arms:Object.fromEntries([...Map.groupBy(rows,t=>t.arm)].map(([k,v])=>[k,stats(v)]))}
}
export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const main=first(),extra=last(),earlier=control()
  const plan={revision,links:[earlier,main,extra].map(g=>[g.key,digest(g.summary)])}
  const key=digest(plan),dir=join(home,'failure',key),closed=verify||existsSync(join(dir,'summary.json'))
  const fetch=input(),M=runtime(),rows=[],csv=[['batch','map','seat','players','arm','previous','launched','outcome',
    'won','timeout','out_at','used_wind','outgoing','incoming','leader_removed','enemy_wind_at_fall','trace']]
  for(const [j,{t}] of main.selected.entries()){
    const src=fetch(t)
    for(const db of [earlier,main,extra]){
      const r=db.rows.find(r=>id(t)===id(r))
      assert.deepEqual(r.results.base,t.source)
      for(const arm of db===earlier?[anchor]:Object.keys(r.trials)){
        const trial=r.trials[arm],file=join(db.dir,arm,t.i+'-'+t.seat+'.json.gz')
        const {game,request,link}=packed(file)
        assert.equal(link,digest([request,game]))
        assert.equal(link,trial.link)
        assert.deepEqual(terminal(game.data,t.seat),r.results[arm])
        const {i,index,players,seat,terrain}=t
        const v={i,index,players,seat,terrain,link,...follow(M,src,game.data,trial,arm)}
        rows.push(v)
        csv.push([index,i,seat,players,arm,v.planned,v.launch,v.outcome,+v.win,+v.timeout,v.out,v.used.length,v.own.length,
          v.incoming.length,v.removed?.round,v.incoming.find(e=>e.removed)?.wind,v.hash])
      }
    }
    console.log((j+1)+'/'+main.selected.length)
  }
  assert.equal(rows.length,130)
  write(dir,'plan',plan,closed)
  write(dir,'rows',rows,closed)
  const report={key,hash:digest(rows),csv:table(dir,'failures',csv,closed),...summary(rows)}
  write(dir,'summary',report,closed)
  console.log(JSON.stringify({key,all:report.all,unique:report.unique}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
