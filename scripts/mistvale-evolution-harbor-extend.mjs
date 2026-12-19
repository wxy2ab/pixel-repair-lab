// Add every trial, including defeats and duplicate command sequences.
// Only unique winning traces enter the Pareto archive.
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
import {book as counter,source} from './mistvale-evolution-harbor-counter.mjs'
import {book as escape} from './mistvale-evolution-harbor-escape.mjs'
import {setup as limitPlan,summarize as limitStats} from './mistvale-evolution-harbor-limited-games.mjs'
import {book as revisit} from './mistvale-evolution-harbor-revisit-games.mjs'
const revision=version([import.meta.url,...['toll-archive','toll-compare','crossfire-index','pivot-elite',
  'harbor-counter','harbor-limited-games','harbor-escape','harbor-revisit-games'].map(n=>'mistvale-evolution-'+n+'.mjs')])

// The signed JSON format serializes the centre line's -0 as 0.
// Compare in that format, then verify every seat and the original counts.
function limited(){
  const g=limitPlan(),dir=join(g.dir,'through-6')
  assert.deepEqual(get(g.dir,'plan'),JSON.parse(JSON.stringify(g.plan)))
  assert.equal(digest(get(g.dir,'plan')),g.key)
  const rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([summary.key,summary.hash,summary.all],[g.key,digest(rows),limitStats(rows)])
  assert.deepEqual(rows.map(id),g.plan.tasks.map(a=>id(a.t)))
  return {...g,rows,summary}
}
export function run(verify=false){
  const base=join(home,'archive',source),prior=get(base,'summary'),games=get(base,'games')
  let rows=get(base,'rows')
  assert.deepEqual([digest(get(base,'plan')),prior.key,digest(rows),digest(games)],[source,source,prior.hash,prior.games])
  const studies=[limited(),counter(),escape(),revisit()]
  const plan={revision,source,records:digest(prior),studies:studies.map(b=>[b.key,digest(b.summary)])}
  const key=digest(plan),dir=join(home,'archive',key)
  write(dir,'plan',plan,verify)
  const tasks=new Map(Array.from({length:10},(_,j)=>design(j+33)).flatMap(d=>d.tasks).map(t=>[id(t),t]))
  const fetch=input(),anchors=new Map(),index=new Map(games.map(g=>[id(g),g]))
  const history=[...prior.history],added=[...prior.added],orders=[
    ['batch','map','seat','players','plan','scheduled','first_change','first_command','won','turns','losses','repairs','file']]
  for(const db of studies){
    const next=add(rows,db.rows)
    rows=next.merged
    added.push(...next.added)
    let n=0,changes=0,repairs=0
    for(const t of db.rows){
      const k=id(t),g=index.get(k),target=tasks.get(k)
      assert.deepEqual(t.results.base,target.source)
      if(!anchors.has(k))anchors.set(k,baseline(target,fetch(target)).data)
      for(const [arm,a] of Object.entries(t.trials)){
        const name=db===studies[0]?'limited-'+arm:arm
        assert.ok(!g.cards.some(c=>c.name===name))
        const file=join(db.dir,arm,t.i+'-'+t.seat+'.json.gz')
        const {game,request,link}=packed(file)
        assert.equal(link,a.link)
        assert.equal(link,digest([request,game]))
        assert.equal(game.data.hash,traceHash(game.data.trace))
        const q=a.choice.q,c=card(anchors.get(k),game.data,t.seat,t.results[arm],name,q.start)
        assert.deepEqual(a.first,c.first)
        const witness=t.wins.filter(w=>w.arm===name)
        assert.equal(witness.length,Number(c.win))
        if(c.win){
          assert.deepEqual(witness[0].score,t.results[arm])
          assert.equal(witness[0].witnessed.link,link)
        }
        const kind=name.startsWith('limited-')?'assault':'defense'
        g.cards.push({...c,strategy:{kind,...q},harbor:true,contact:t.contact?.[arm]??null})
        orders.push([t.index,t.i,t.seat,t.players,name,q.start,c.first?.round,c.first?.offset+1||'',
          +c.win,c.rounds,c.losses,a.repairs,relative(root,file).replaceAll('\\','/')])
        n++;changes+=Number(!!c.first);repairs+=a.repairs
      }
    }
    history.push({key:db.key,n,changes,repairs,added:next.added,won:totals(rows).won})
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
  assert.equal(orders.length-1,162+63+63+81)
  const csv=Object.fromEntries(Object.entries({seats,wins,orders}).map(([k,v])=>[k,table(dir,k,v,verify)]))
  const pending=rows.filter(t=>!t.wins.length).map(id)
  const summary={key,hash:digest(rows),games:digest(games),pending:digest(pending),csv,history,added,all:totals(rows),
    players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))})),
    count:games.reduce((n,g)=>n+g.cards.length,0)}
  for(const [k,v] of Object.entries({games,rows,pending,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,all:summary.all,count:summary.count,history:history.slice(-4)}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
