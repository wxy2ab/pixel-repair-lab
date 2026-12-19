// Keep all 24 post-kill forks in an independent extension. Validate the
// exact first elimination again before crediting an additional victory.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {card} from './mistvale-evolution-toll-compare.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {inspect} from './mistvale-evolution-harbor-hard-games.mjs'
import {home,id} from './mistvale-evolution-bay-timing-games.mjs'
import {book as prior} from './mistvale-evolution-bay-timing-finish.mjs'
import {follow} from './mistvale-evolution-bay-timing-failure.mjs'
import {book as study,branch} from './mistvale-evolution-bay-timing-after-games.mjs'
const revision=version([import.meta.url,...['bay-timing-after-games','bay-timing-after-policy','bay-timing-finish',
 'bay-timing-failure','toll-compare','toll-archive','crossfire-index','pivot-elite'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function setup(){
  const previous=prior(),db=study()
  const plan={revision,previous:previous.key,records:digest(previous.summary),source:db.key,study:digest(db.summary)}
  const key=digest(plan),dir=join(home,'archive',key)
  return {key,dir,plan,previous,db}
}
export function book(){
  const {key,dir,plan}=setup()
  const [summary,rows,games,pending,comparisons]=['summary','rows','games','pending','comparisons'].map(k=>get(dir,k))
  assert.deepEqual(get(dir,'plan'),plan)
  assert.deepEqual([summary.key,summary.hash,summary.games,summary.pending,summary.comparisons],
    [key,digest(rows),digest(games),digest(pending),digest(comparisons)])
  assert.deepEqual(pending,rows.filter(t=>!t.wins.length).map(id))
  assert.deepEqual(summary.all,totals(rows))
  assert.deepEqual(summary.byMode,byMode(comparisons))
  return {dir,key,plan,summary,rows,games,pending,comparisons}
}
function byMode(rows){
  return Object.fromEntries([...Map.groupBy(rows,t=>t.mode)].map(([mode,group])=>{
    const count=test=>group.filter(test).length
    return [mode,{n:group.length,won:count(t=>t.win),issued:count(t=>t.launch),changed:count(t=>t.change),
      longer:count(t=>t.delta>0),shorter:count(t=>t.delta<0),hit:count(t=>t.strikes.length),
      second:count(t=>t.strikes.some(v=>v.removed)),wind:count(t=>t.wind>0),timeout:count(t=>t.timeout)}]
  }))
}
export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,previous,db}=setup()
  const closed=verify||existsSync(join(dir,'summary.json'))
  const {games,summary:s}=previous
  const {merged:rows,added}=add(previous.rows,db.rows)
  assert.deepEqual(added.map(t=>t[0]),db.summary.solved)
  const controls=get(join(home,'failure',db.plan.failure),'rows')
  const M=runtime(),fetch=input(),comparisons=[]
  const orders=[['batch','map','seat','players','prior','mode','kill_round','kill_command','first_difference','launch',
   'second_lord_attacks','further_kills','wind_after_kill','win','timeout','out_at','alive_difference','losses','hash','file']]
  console.log(JSON.stringify({key,n:db.jobs.length}))
  for(const [j,job] of db.jobs.entries()){
    const {t,arm,choice}=job,{pin,q,mode,source}=choice
    const entry=db.rows.find(e=>id(e)===id(t)),trial=entry.trials[arm]
    const g=games.find(r=>id(r)===id(t)),src=fetch(t),old=baseline(t,src).data
    const priorRecord=controls.find(r=>id(r)===id(t)&&r.arm===source)
    assert.equal(priorRecord.link,choice.link)
    assert.deepEqual(priorRecord.own.find(v=>v.removed),pin)
    assert.deepEqual(trial.choice,choice)
    const file=join(db.dir,arm,t.i+'-'+t.seat+'.json.gz'),path=relative(root,file).replaceAll('\\','/')
    const {game,request,link}=packed(file),anchor=packed(job.anchor)
    assert.equal(request,digest([db.key,t,src.proof,src.env.config.policy,choice,arm]))
    assert.deepEqual([link,digest([request,game]),anchor.link,digest([anchor.request,anchor.game])],
      [trial.link,trial.link,choice.link,choice.link])
    assert.equal(anchor.game.data.hash,priorRecord.hash)
    assert.deepEqual(branch(anchor.game.data,game,pin,t.seat),trial.change)
    const score=entry.results[arm]
    assert.deepEqual(inspect(t,old,game,{start:q.start,span:200}),{result:score,first:trial.first,edits:trial.edits})
    const replay=follow(M,src,game.data,trial,arm)
    assert.deepEqual(replay.own.find(e=>e.removed),pin)
    const strikes=replay.own.filter(e=>e.offset>pin.offset)
    const wind=game.data.trace.slice(pin.offset+1).filter(([k,h,a])=>k===t.seat&&a.kind==='use'&&a.item==='tailwind').length
    const c=card(old,game.data,t.seat,score,arm,q.start)
    const w=entry.wins.filter(x=>x.arm===arm)
    assert.equal(w.length,+c.win)
    if(c.win){
      assert.deepEqual(w[0].score,score)
      assert.deepEqual(w[0].witnessed,{link,path,proof:digest(src.proof)})
    }
    if(c.win||game.repairs.length)
      assert.deepEqual(get(join(db.dir,arm),'proof-'+t.i+'-'+t.seat),{arm,link,request,hash:c.hash})
    assert.ok(!g.cards.some(x=>x.name===arm))
    const repeated=g.cards.filter(t=>t.hash===score.hash).map(t=>t.name)
    const out=replay.out,delta=(out??score.rounds)-(priorRecord.out??priorRecord.rounds)
    const metadata={source,mode,pin,change:trial.change,launch:trial.launch}
    g.cards.push({...c,harbor:true,strategy:{kind:'after',...metadata},contact:null})
    const row={i:t.i,index:t.index,seat:t.seat,players:t.players,arm,...metadata,...score,
      strikes,wind,out,delta,repeated,path,link,removed:replay.removed,assessments:game.notes}
    comparisons.push(row)
    orders.push([t.index,t.i,t.seat,t.players,source,mode,pin.round,pin.offset+1,trial.change?.offset+1||'',trial.launch,
      strikes.length,strikes.filter(e=>e.removed).length,wind,+c.win,+c.timeout,out,delta,score.losses,score.hash,path])
    console.log((j+1)+'/'+db.jobs.length)
  }
  const wins=[['batch','map','seat','players','arm','rounds','losses','pareto','hash','file']]
  const seats=[['batch','map','seat','players','base','prior','now','wins','fastest','fewest_losses']]
  for(const t of rows){
    const g=games.find(x=>id(t)===id(x)),before=g.solutions
    g.solutions=t.wins.length
    seats.push([t.index,t.i,t.seat,t.players,+t.baseline.win,+!!before,+!!g.solutions,g.solutions,t.fastest,t.safest])
    for(const w of t.wins)wins.push([t.index,t.i,t.seat,t.players,w.arm,w.score.rounds,w.score.losses,
      +t.front.includes(w.arm),w.score.hash,w.witnessed.path])
  }
  const pending=rows.filter(t=>!t.wins.length).map(id)
  assert.deepEqual(pending,previous.pending.filter(k=>!db.summary.solved.includes(k)))
  const count=games.reduce((n,t)=>n+t.cards.length,0)
  assert.equal(count,s.count+24)
  write(dir,'plan',plan,closed)
  const csv=Object.fromEntries(Object.entries({orders,seats,wins}).map(([k,v])=>[k,table(dir,k,v,closed)]))
  const history=[...s.history,{key:db.key,n:24,changes:db.summary.changed,repairs:db.summary.repairs,added,won:totals(rows).won}]
  const summary={key,hash:digest(rows),games:digest(games),pending:digest(pending),comparisons:digest(comparisons),count,csv,
    history,added:[...s.added,...added],byMode:byMode(comparisons),
    repeated:comparisons.filter(t=>t.repeated.length).map(t=>[id(t),t.arm,t.repeated]),
    all:totals(rows),players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  for(const [k,v] of Object.entries({rows,games,comparisons,pending,summary}))write(dir,k,v,closed)
  console.log(JSON.stringify({key,last:history.at(-1),byMode:summary.byMode,repeated:summary.repeated}))
  return {dir,key,summary,rows,games,pending,comparisons}
}
if(import.meta.main)run(process.argv.includes('--verify'))
