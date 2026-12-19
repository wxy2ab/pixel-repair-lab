// Append the extra map blocks only after proving the whole older catalog
// is the same prefix. Never double-count trials shared by the two catalogs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {home} from './mistvale-evolution-wardpair-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

function load(parent,key,archive=false){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,parent,key),plan=get(dir,'plan'),summary=get(dir,'summary')
  assert.equal(digest(plan),key)
  assert.equal(summary.key,key)
  const rows=get(dir,archive?'archive':'rows')
  assert.equal(digest(rows),archive?summary.archive.hash:summary.hash)
  return {plan,rows}
}
export function combine(old,next,improved){
  assert.deepEqual(next.slice(0,old.length),old)
  assert.equal(old.length,improved.length)
  for(const [i,t] of old.entries()){
    const u=improved[i]
    for(const k of ['index','i','seat','terrain','players','baseline'])assert.deepEqual(u[k],t[k])
    assert.ok(u.attempts>=t.attempts)
    assert.deepEqual(u.wins.slice(0,t.wins.length),t.wins)
  }
  const rows=improved.concat(next.slice(old.length))
  assert.equal(new Set(rows.map(t=>t.i+'/'+t.seat)).size,rows.length)
  for(const ts of Map.groupBy(rows,t=>t.terrain).values()){
    assert.equal(ts.length,ts[0].players)
    assert.equal(new Set(ts.map(t=>t.i)).size,1)
    assert.equal(new Set(ts.map(t=>t.seat)).size,ts.length)
  }
  return rows
}
function counts(rows){
  const {n,maps,won,allSeats,noSeat,witnesses,attempts,tradeoffs,several}=totals(rows)
  return {n,maps,won,allSeats,noSeat,witnesses,attempts,tradeoffs,several}
}
export function run(fit,catalog,verify=false){
  const prior=load('fit',fit,true)
  const previous=load('../pivot/catalog',prior.plan.catalog),current=load('../pivot/catalog',catalog)
  const rows=combine(previous.rows,current.rows,prior.rows)
  const plan={fit,catalog,revision:version([import.meta.url,'mistvale-evolution-pivot-elite.mjs','mistvale-evolution-fork-play.mjs'])}
  const key=digest(plan),dir=join(home,'index',key)
  const table=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file']
  for(const t of rows)for(const {arm,score:s,witnessed:w} of t.wins){
    const {link,game,request}=packed(join(root,w.path))
    assert.equal(link,w.link)
    assert.equal(link,digest([request,game]))
    assert.equal(game.data.terrain,t.terrain)
    assert.deepEqual(terminal(game.data,t.seat),s)
    assert.ok(s.win&&!s.timeout)
    table.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
      +(t.fastest===arm),+(t.safest===arm),s.hash,w.path].join(','))
  }
  const csv=table.join('\r\n')+'\r\n',file=join(dir,'wins.csv')
  const summary={key,hash:digest(rows),csv:digest(csv),...counts(rows),
    players:[2,3,4].map(players=>({players,...counts(rows.filter(t=>t.players===players))}))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)run(process.argv[2],process.argv[3],process.argv.includes('--verify'))
