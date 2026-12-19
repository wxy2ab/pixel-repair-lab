// Append-only training archive. Every outcome has a card. Crossfire.add
// credits only distinct winning traces, with one immutable physical seat.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,relative} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {inspect} from './mistvale-evolution-harbor-hard-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {card,diff} from './mistvale-evolution-toll-compare.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {book as hold} from './mistvale-evolution-harbor-retain.mjs'
import {home,id,prior,book as study} from './mistvale-evolution-bay-timing-games.mjs'
import {names,layoutFor} from './mistvale-evolution-bay-timing-policy.mjs'
import {layout as refugeLayout} from './mistvale-evolution-bay-timing-refuge.mjs'
import {review,aggregate} from './mistvale-evolution-bay-timing-observe.mjs'

const revision=version([import.meta.url,...['bay-timing-policy','bay-timing-games','bay-timing-observe',
 'harbor-retain','toll-archive','toll-compare','crossfire-index','pivot-elite','fork-source',
 'harbor-hard-games','bay-timing-refuge'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const control='hold-pair'
function setup(){
  const base=join(home,'../harbor/archive',prior),s=get(base,'summary')
  const db=study(),last=hold(),p=get(base,'plan')
  assert.deepEqual([digest(p),s.key,p.source,p.study],[prior,prior,last.key,digest(last.summary)])
  const plan={revision,previous:prior,records:digest(s),source:db.key,study:digest(db.summary),control}
  const key=digest(plan),dir=join(home,'archive',key)
  return {key,dir,plan,base,db,last,s}
}
const tally=rows=>({all:totals(rows),players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))})
export function book(){
  const g=setup(),{dir,key,plan}=g
  const [summary,games,rows,pending,comparisons]=['summary','games','rows','pending','comparisons'].map(k=>get(dir,k))
  assert.deepEqual(get(dir,'plan'),plan)
  assert.deepEqual([summary.key,summary.games,summary.hash,summary.pending,summary.comparisons],
    [key,digest(games),digest(rows),digest(pending),digest(comparisons)])
  assert.deepEqual(summary.timing,aggregate(comparisons))
  assert.deepEqual(pending,rows.filter(t=>!t.wins.length).map(id))
  assert.deepEqual({all:summary.all,players:summary.players},tally(rows))
  return {...g,summary,games,rows,pending,comparisons}
}
function readControl(last,t,origin){
  const saved=last.rows.find(r=>id(t)===id(r))
  const {game,request,link}=packed(join(last.dir,control,t.i+'-'+t.seat+'.json.gz'))
  assert.deepEqual([link,digest([request,game])],[saved.trials[control].link,link])
  const score=terminal(game.data,t.seat)
  assert.deepEqual(score,saved.results[control])
  assert.equal(score.hash,origin.cards.find(c=>c.name===control).hash)
  return game.data
}
export function compare(M,db,src,t,old,reference,entry,g,arm,seen,town){
  const {i,index,seat,players}=t,trial=entry.trials[arm],{choice}=trial,{q}=choice
  const file=join(db.dir,arm,i+'-'+seat+'.json.gz'),path=relative(root,file).replaceAll('\\','/')
  const {game,request,link}=packed(file)
  assert.deepEqual(q,arm==='timing-refuge'?refugeLayout(town,players):layoutFor(town,players,arm.slice('timing-'.length)))
  assert.equal(request,digest([db.key,t,src.proof,src.env.config.policy,choice,arm]))
  assert.equal(link,trial.link)
  assert.equal(link,digest([request,game]))
  const score=entry.results[arm],repairs=game.repairs.length
  assert.equal(trial.repairs,repairs)
  assert.deepEqual(inspect(t,old,game,q),{result:score,edits:trial.edits,first:trial.first})
  const c=card(old,game.data,seat,score,arm,q.start)
  assert.deepEqual(c.first,trial.first)
  const witnesses=entry.wins.filter(w=>w.arm===arm)
  assert.equal(witnesses.length,Number(c.win))
  if(c.win){
    assert.deepEqual(witnesses[0].score,score)
    assert.deepEqual(witnesses[0].witnessed,{path,proof:digest(src.proof),link})
  }
  if(c.win||repairs)assert.deepEqual(get(join(db.dir,arm),'proof-'+i+'-'+seat),{arm,link,request,hash:c.hash})
  const measures=review(M,src.proof,game,trial)
  const delta=measures.alive-(reference.result.outAt[seat]??reference.result.rounds)
  const change=diff(reference.trace,game.data.trace,seat)
  assert.equal(change===null,reference.hash===c.hash)
  assert.ok(!g.cards.some(k=>k.name===arm))
  const historical=[g.original,...g.cards].filter(k=>k.hash===c.hash).map(k=>k.name)
  const repeats=[]
  for(const [name,other] of seen){
    const first=diff(other.trace,game.data.trace,seat)
    assert.equal(!first,other.hash===c.hash)
    if(!first)repeats.push(name)
  }
  seen.set(arm,game.data)
  const timing={planned:q.launch,launched:measures.launched,reason:measures.reason,firstWind:measures.firstWind,
    firstAttack:measures.firstAttack,control,change}
  const archived={...c,harbor:true,strategy:{...q,kind:'timing',nominal:q.launch,launch:measures.launched},
    ...timing,launch:measures.launched,contact:null}
  return {archived,row:{i,index,players,seat,town,arm,path,link,proof:digest(src.proof),
    seed:src.proof.row.config.seed,combat:game.data.combat,rival:src.proof.row.rival,terrain:t.terrain,
    ...score,repairs,firstChange:c.first,...measures,delta,diff:change,historical,repeats}}
}
export function run(verify=false,extra=null){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,base,db,last,s}=extra??setup()
  const closed=verify||existsSync(join(dir,'summary.json'))
  const games=get(base,'games'),origin=get(base,'rows'),waiting=get(base,'pending')
  assert.deepEqual([digest(games),digest(origin),digest(waiting)],[s.games,s.hash,s.pending])
  assert.deepEqual(waiting,origin.filter(t=>!t.wins.length).map(id))
  const {merged:rows,added}=add(origin,db.rows)
  assert.deepEqual(added.map(t=>t[0]),db.summary.solved.filter(k=>waiting.includes(k)))
  if(!extra)assert.deepEqual(db.rows.map(id),origin.filter(t=>waiting.includes(id(t))&&games.find(g=>id(g)===id(t)).town>0).map(id))
  else assert.deepEqual(db.rows.map(id),study().rows.map(id))
  const M=runtime(),fetch=input(),index=new Map(games.map(g=>[id(g),g]))
  const comparisons=[]
  const orders=[['batch','map','seat','players','arm','scheduled','launched','reason','first_threat','first_wind',
    'first_attack','change_vs_hold_pair','win','timeout','rounds','alive_vs_hold_pair','losses','repairs',
    'same_as_archive','same_as_now','trace','file']]
  console.log(JSON.stringify({key,source:db.key,n:db.summary.n}))
  for(const [j,entry] of db.rows.entries()){
    const {t,town}=db.selected[j],src=fetch(t),old=baseline(t,src).data,g=index.get(id(t))
    assert.deepEqual([g.town,g.solutions,entry.results.base],[town,origin.find(r=>id(r)===id(t)).wins.length,t.source])
    assert.deepEqual(Object.keys(entry.trials),extra?['timing-refuge']:names.map(k=>'timing-'+k))
    const reference=readControl(last,t,g),seen=new Map()
    const append=[]
    for(const arm of Object.keys(entry.trials)){
      const {archived,row:r}=compare(M,db,src,t,old,reference,entry,g,arm,seen,town)
      append.push(archived)
      comparisons.push(r)
      orders.push([r.index,r.i,r.seat,r.players,r.arm,r.planned,r.launched,r.reason,r.pressed,
        r.firstWind,r.firstAttack,r.diff?.offset+1||'',+r.win,+r.timeout,r.rounds,r.delta,r.losses,r.repairs,
        r.historical.join('|'),r.repeats.join('|'),r.hash,r.path])
    }
    g.cards.push(...append)
    console.log((j+1)+'/'+db.rows.length)
  }
  const wins=[['batch','map','seat','players','arm','rounds','losses','pareto','hash','file']]
  const seats=[['batch','map','seat','players','base','prior','now','wins','fastest','fewest_losses']]
  for(const t of rows){
    const g=index.get(id(t)),before=g.solutions
    g.solutions=t.wins.length
    seats.push([t.index,t.i,t.seat,t.players,+t.baseline.win,+!!before,+!!g.solutions,g.solutions,t.fastest,t.safest])
    for(const w of t.wins)wins.push([t.index,t.i,t.seat,t.players,w.arm,w.score.rounds,w.score.losses,
      +t.front.includes(w.arm),w.score.hash,w.witnessed.path])
  }
  const n=comparisons.length,timing=aggregate(comparisons),{repairs,duplicate}=timing.all
  assert.equal(n,extra?26:78)
  assert.equal(n-duplicate,db.summary.unique)
  assert.equal(n,orders.length-1)
  const pending=rows.filter(t=>!t.wins.length).map(id)
  assert.deepEqual(pending,waiting.filter(k=>!db.summary.solved.includes(k)))
  const changes=comparisons.filter(t=>t.firstChange).length
  assert.equal(changes,db.rows.flatMap(t=>Object.values(t.trials)).filter(t=>t.first).length)
  const history=[...s.history,{key:db.key,n,changes,repairs,added,won:totals(rows).won}]
  const count=games.reduce((n,g)=>n+g.cards.length,0)
  assert.equal(count,s.count+n)
  write(dir,'plan',plan,closed)
  const csv=Object.fromEntries(Object.entries({seats,wins,orders}).map(([k,v])=>[k,table(dir,k,v,closed)]))
  const summary={key,hash:digest(rows),games:digest(games),pending:digest(pending),csv,history,
    added:[...s.added,...added],...tally(rows),count,comparisons:digest(comparisons),timing}
  for(const [k,v] of Object.entries({games,rows,pending,comparisons,summary}))write(dir,k,v,closed)
  console.log(JSON.stringify({key,all:summary.all,count,last:history.at(-1),timing:timing.all}))
  return extra?{key,dir,plan,summary,rows,games,pending,comparisons}:book()
}
if(import.meta.main)run(process.argv.includes('--verify'))
