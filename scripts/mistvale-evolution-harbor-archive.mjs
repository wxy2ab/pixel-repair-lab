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
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {id,home,book as attack} from './mistvale-evolution-harbor-games.mjs'
import {book as defense} from './mistvale-evolution-harbor-defend.mjs'
import {book as bank} from './mistvale-evolution-harbor-bank.mjs'
import {book as confirm} from './mistvale-evolution-harbor-confirm.mjs'
import {book as retry,prior} from './mistvale-evolution-harbor-retry.mjs'
import {book as hard} from './mistvale-evolution-harbor-hard-games.mjs'
import {book as addon} from './mistvale-evolution-harbor-hard-addon.mjs'
import {read,stats} from './mistvale-evolution-harbor-signals.mjs'
import {extra} from './mistvale-evolution-harbor-optimize.mjs'

const revision=version([import.meta.url,...['toll-archive','toll-compare','crossfire-index','pivot-elite',
  'harbor-optimize','harbor-signals','harbor-confirm','campaign-stats','harbor-hard-addon'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const label=(t,arm)=>id(t)+'/'+arm

// Replace the entire treatment, even if the original won or both lost.
// Do not let a historical diagnostic supply an extra winning route.
export function corrected(t,replacements){
  const r={...t,results:{...t.results},trials:{...t.trials},wins:[]}
  for(const arm of Object.keys(t.trials)){
    const alt=replacements.get(label(t,arm))
    if(alt){
      assert.deepEqual([alt.terrain,alt.results.base,alt.old],[t.terrain,t.results.base,t.results[arm]])
      r.trials[arm]=alt.trials[arm]
      r.results[arm]=alt.results[arm]
    }
    const wins=(alt??t).wins.filter(w=>w.arm===arm)
    assert.equal(wins.length,+r.results[arm].win)
    r.wins.push(...wins)
  }
  return r
}
export function run(verify=false){
  const previous=join(home,'../toll/archive',prior)
  assert.equal(digest(get(previous,'plan')),prior)
  const archive=get(previous,'summary'),games=get(previous,'games')
  let rows=get(previous,'rows')
  assert.deepEqual([digest(rows),digest(games),archive.key],[archive.hash,archive.games,prior])
  const sources=[attack(),defense(),bank(),hard(),addon(),retry()],fixed=confirm()
  const [all,standard,reserve]=['base','standard','reserve'].map(k=>read(k))
  const plan={revision,prior,previous:archive.hash,
    inputs:[...sources,fixed,all,standard,reserve].map(t=>[t.key,digest(t.summary)])}
  const key=digest(plan),dir=join(home,'archive',key)
  write(dir,'plan',plan,verify)
  const src=new Map(games.map(t=>[id(t),t])),fetch=input(),data=new Map()
  const targets=new Map(Array.from({length:10},(_,i)=>design(i+33)).flatMap(g=>g.tasks).map(t=>[id(t),t]))
  const replacements=new Map(fixed.rows.map(r=>[label(r,r.arm),r]))
  const contacts=new Map(all.rows.map(t=>[label(t,'base'),t]))
  for(const t of [...standard.rows,...reserve.rows]){
    const k=label(t,t.name)
    if(t.name==='base'){assert.deepEqual(t,contacts.get(k));continue}
    assert.ok(!contacts.has(k))
    const alt=replacements.get(k)
    if(alt)assert.equal(t.hash,alt.old.hash)
    contacts.set(k,alt?.signal?{...t,...alt.signal,hash:alt.results[t.name].hash,win:alt.results[t.name].win}:t)
  }
  const added=[],history=[],pairs=new Map(),swapped=new Set()
  for(const g of games){
    g.earlier=g.solutions
    g.contact=contacts.get(label(g,'base'))
    assert.equal(g.contact.hash,g.original.hash)
  }
  const orders=[['batch','map','seat','players','plan','scheduled','first_change','first_command','won','turns','losses','repairs','file']]
  for(const db of sources){
    const group=db.rows.map(t=>corrected(t,replacements))
    const next=add(rows,group)
    rows=next.merged
    added.push(...next.added)
    let changes=0,repairs=0,n=0
    for(const t of group){
      const k=id(t),g=src.get(k),target=targets.get(k)
      if(!data.has(k))data.set(k,baseline(target,fetch(target)).data)
      const original=data.get(k)
      for(const [arm,trial] of Object.entries(t.trials)){
        const tag=label(t,arm),replacement=replacements.has(tag)
        if(replacement)swapped.add(tag)
        const parent=replacement?fixed:db
        const file=join(parent.dir,arm,t.i+'-'+t.seat+'.json.gz')
        const {request,game,link}=packed(file)
        assert.equal(link,trial.link)
        assert.equal(link,digest([request,game]))
        assert.equal(game.data.hash,traceHash(game.data.trace))
        const q=trial.choice.q,c=card(original,game.data,t.seat,t.results[arm],arm,q.start)
        assert.deepEqual(c.first,trial.first)
        c.strategy=q
        if(extra.includes(arm)){
          c.contact=contacts.get(tag)
          assert.equal(c.contact.hash,c.hash)
          if(!pairs.has(k))pairs.set(k,{i:t.i,seat:t.seat,players:t.players,results:{base:t.results.base}})
          pairs.get(k).results[arm]=t.results[arm]
        }
        c.harbor=true
        g.cards.push(c)
        changes+=Number(!!c.first)
        repairs+=trial.repairs
        n++
        orders.push([t.index,t.i,t.seat,t.players,arm,c.planned,c.first?.round,c.first?.offset+1||'',
          +c.win,c.rounds,c.losses,trial.repairs,relative(root,file).replaceAll('\\','/')])
      }
    }
    history.push({key:db.key,n,changes,repairs,added:next.added,won:totals(rows).won})
  }
  assert.equal(swapped.size,fixed.rows.length)
  assert.equal(contacts.size,540+6*180)
  const wins=[['batch','map','seat','players','arm','rounds','losses','pareto','hash','file']]
  const seats=[['batch','map','seat','players','base','prior','now','wins','fastest','fewest_losses']]
  for(const t of rows){
    const g=src.get(id(t))
    g.solutions=t.wins.length
    seats.push([t.index,t.i,t.seat,t.players,+t.baseline.win,+!!g.earlier,+!!t.wins.length,t.wins.length,t.fastest,t.safest])
    for(const w of t.wins)wins.push([t.index,t.i,t.seat,t.players,w.arm,w.score.rounds,w.score.losses,
      +t.front.includes(w.arm),w.score.hash,w.witnessed.path])
  }
  const pending=rows.filter(t=>!t.wins.length).map(id)
  const csv=Object.fromEntries(Object.entries({wins,seats,orders}).map(([k,v])=>[k,table(dir,k,v,verify)]))
  const comparison=report([...pairs.values()],['base',...extra])
  const summary={key,hash:digest(rows),games:digest(games),pending:digest(pending),csv,history,added,all:totals(rows),
    players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))})),
    count:games.reduce((n,g)=>n+g.cards.length,0),modes:stats([...contacts.values()]),comparison}
  for(const [k,v] of Object.entries({games,rows,pending,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,added,all:summary.all,count:summary.count}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
