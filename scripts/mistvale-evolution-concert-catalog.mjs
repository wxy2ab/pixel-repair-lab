import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,book as concert} from './mistvale-evolution-concert-games.mjs'
import {book as rescue,catalog} from './mistvale-evolution-concert-rescue.mjs'
import {book as repeat} from './mistvale-evolution-concert-repeat.mjs'
import {book as watch} from './mistvale-evolution-concert-watch.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([import.meta.url,...['crossfire-index','pivot-elite','fork-play','concert-games',
  'concert-rescue','concert-repeat','concert-watch','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
export function run(prior,verify=false){
  assert.match(prior,/^[a-f0-9]{64}$/)
  function read(dir,key,field='rows',hash='hash'){
    const d=join(home,'..',dir,key),plan=get(d,'plan'),rows=get(d,field)
    assert.equal(digest(plan),key)
    assert.equal(digest(rows),get(d,'summary')[hash])
    return {plan,rows}
  }
  const snapshot=read('adapt/catalog',catalog),extra=snapshot.plan.extra
  const original=read('sequence/bank',prior)
  const changes=read('adapt/comparison',extra,'seats','scores')
  let merged=original.rows
  const history=[],trials={}
  const include=(mode,rows,links)=>{
    const before=totals(merged),next=add(merged,rows)
    merged=next.merged
    const after=totals(merged)
    assert.equal(before.won+next.added.length,after.won)
    history.push({mode,links,won:after.won,attempts:after.attempts-before.attempts,
      more:after.witnesses-before.witnesses,added:next.added})
  }
  include('adapt',changes.rows,[extra])
  for(const [mode,start,load] of [['concert',33,concert],['shelter',33,rescue],['repeat',33,repeat],['watch',34,watch]]){
    const blocks=Array.from({length:43-start},(_,j)=>load(start+j))
    const rows=blocks.flatMap(t=>t.rows)
    include(mode,rows,blocks.map(t=>[t.key,t.summary.hash]))
    trials[mode]=rows
  }
  for(const t of snapshot.rows){
    const result=merged.find(r=>id(t)===id(r))
    const known=new Set(result.wins.map(w=>w.score.hash))
    assert.ok(t.wins.every(w=>known.has(w.score.hash)))
  }
  const first=trials.concert.filter(t=>t.point)
  const shifts=trials.shelter.filter(t=>t.index<=40)
  const retry=trials.repeat.flatMap(t=>Object.values(t.trials))
  const look=trials.watch.filter(t=>t.town===0)
  const active=trials.watch.filter(t=>t.trials.watch?.log.length)
  const count=t=>Object.values(t.trials)
  const rates={
    group:report(trials.concert,['base','form','pass']),
    groupChanged:first.length,groupMoved:first.filter(t=>t.point.proposal.best.move).length,
    shelter:report(trials.shelter.filter(t=>t.index>=41),['base','shelter']),
    endangered:{seats:shifts.length,changed:shifts.filter(t=>t.point).length,gained:shifts.filter(t=>t.wins.length).length},
    rescue:{seats:trials.repeat.length,runs:retry.length,changed:retry.filter(a=>a.log.length).length,
      later:trials.repeat.filter(t=>count(t).some(u=>u.last>t.round)).length,
      wins:trials.repeat.filter(t=>t.wins.length).map(id)},
    watch:report(trials.watch,['base','watch']),
    unlimited:report(look,['base','watch']),
    afterPilot:report(look.filter(t=>t.index>=35),['base','watch']),
    watchChanged:active.length,
    triggers:trials.watch.filter(t=>t.trials.watch).length,
    flips:active.filter(t=>!t.results.base.win&&t.results.watch.win).map(id),
    drops:active.filter(t=>t.results.base.win&&!t.results.watch.win).map(id),
    repairs:Object.values(trials).flat().flatMap(count).reduce((n,t)=>n+t.repairs,0)
  }
  const plan={revision,prior,catalog,history,rates:digest(rates)}
  const key=digest(plan),dir=join(home,'catalog',key)
  write(dir,'rates',rates,verify)
  write(dir,'cases',trials,verify)
  const csv=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file']
  for(const t of merged){
    const seen=new Set()
    for(const {arm,score:s,witnessed:w} of t.wins){
      const {request,game,link}=packed(join(root,w.path))
      assert.equal(link,w.link)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,t.terrain)
      assert.deepEqual(terminal(game.data,t.seat),s)
      assert.ok(s.win&&!s.timeout&&!seen.has(s.hash))
      seen.add(s.hash)
      csv.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
        +(arm===t.fastest),+(arm===t.safest),s.hash,w.path].join(','))
    }
  }
  const content=csv.join('\r\n')+'\r\n',file=join(dir,'wins.csv')
  const summary={key,hash:digest(merged),csv:digest(content),...totals(merged),
    cases:digest(trials),rates:plan.rates,history,players:[2,3,4].map(players=>
      ({players,...totals(merged.filter(t=>t.players===players))}))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',merged,verify)
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),content)
  else writeFileSync(file,content,{flag:'wx'})
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({...summary,history:history.map(({links,...t})=>t)}))
  return summary
}
if(import.meta.main)run(process.argv[2],process.argv.includes('--verify'))
