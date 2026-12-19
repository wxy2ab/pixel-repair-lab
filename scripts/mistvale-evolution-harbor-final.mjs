// Append the post-deployment ablation without altering the frozen first
// release, including preserving units, timing and both orders of each fork.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {card} from './mistvale-evolution-toll-compare.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {id,home} from './mistvale-evolution-harbor-games.mjs'
import {book} from './mistvale-evolution-harbor-retain.mjs'
const previous='39a03ddd2dc054e9cfe75b1f8bb19118974c2a6fdffc3e4412aa79322fccf491'
const revision=version([import.meta.url,...['toll-archive','toll-compare','crossfire-index','pivot-elite',
  'harbor-retain','harbor-extend'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function run(verify=false){
  const base=join(home,'archive',previous),s=get(base,'summary'),games=get(base,'games'),origin=get(base,'rows')
  assert.deepEqual([digest(get(base,'plan')),s.key,digest(origin),digest(games)],[previous,previous,s.hash,s.games])
  const db=book(),{merged:rows,added}=add(origin,db.rows)
  const plan={revision,previous,records:digest(s),source:db.key,study:digest(db.summary)}
  const key=digest(plan),dir=join(home,'archive',key)
  write(dir,'plan',plan,verify)
  const tasks=new Map(Array.from({length:10},(_,j)=>design(j+33)).flatMap(d=>d.tasks).map(t=>[id(t),t]))
  const fetch=input(),index=new Map(games.map(g=>[id(g),g]))
  const orders=[['batch','map','seat','players','arm','launch','first_difference_vs_keep','changed','won','turns','losses','repairs','file']]
  let repairs=0,changes=0
  for(const t of db.rows){
    const k=id(t),g=index.get(k),target=tasks.get(k),old=baseline(target,fetch(target)).data
    const prior=g.cards.find(c=>c.name===db.plan.control)
    assert.ok(prior)
    for(const [arm,a] of Object.entries(t.trials)){
      const file=join(db.dir,arm,t.i+'-'+t.seat+'.json.gz')
      const {game,request,link}=packed(file)
      assert.equal(link,a.link)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.hash,traceHash(game.data.trace))
      const q=a.choice.q,c=card(old,game.data,t.seat,t.results[arm],arm,q.start)
      assert.deepEqual(c.first,a.first)
      assert.equal(c.hash===prior.hash,a.diff===-1)
      const w=t.wins.find(w=>w.arm===arm)
      assert.equal(!!w,c.win)
      if(w)assert.deepEqual([w.score,w.witnessed.link],[t.results[arm],link])
      g.cards.push({...c,harbor:true,strategy:{kind:'defense',...q},contact:null,
        control:db.plan.control,launch:q.launch,departure:a.diff<0?null:a.diff})
      repairs+=a.repairs
      changes+=Number(a.diff>=0)
      orders.push([t.index,t.i,t.seat,t.players,arm,q.launch,a.diff<0?'':a.diff+1,Number(a.diff>=0),
        +c.win,c.rounds,c.losses,a.repairs,relative(root,file).replaceAll('\\','/')])
    }
  }
  const wins=[['batch','map','seat','players','arm','rounds','losses','pareto','hash','file']]
  const seats=[['batch','map','seat','players','base','prior','now','wins','fastest','fewest_losses']]
  for(const t of rows){
    const g=index.get(id(t))
    g.solutions=t.wins.length
    seats.push([t.index,t.i,t.seat,t.players,+t.baseline.win,+!!g.earlier,+!!t.wins.length,t.wins.length,t.fastest,t.safest])
    for(const w of t.wins)wins.push([t.index,t.i,t.seat,t.players,w.arm,w.score.rounds,w.score.losses,
      +t.front.includes(w.arm),w.score.hash,w.witnessed.path])
  }
  assert.equal(orders.length,55)
  const csv=Object.fromEntries(Object.entries({seats,wins,orders}).map(([k,v])=>[k,table(dir,k,v,verify)]))
  const pending=rows.filter(t=>!t.wins.length).map(id)
  const history=[...s.history,{key:db.key,n:54,changes,repairs,added,won:totals(rows).won}]
  const summary={key,hash:digest(rows),games:digest(games),pending:digest(pending),csv,history,added:[...s.added,...added],
    all:totals(rows),players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))})),
    count:games.reduce((n,g)=>n+g.cards.length,0)}
  for(const [k,v] of Object.entries({games,rows,pending,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,all:summary.all,count:summary.count,last:history.at(-1)}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
