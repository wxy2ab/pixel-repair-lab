import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {id} from './mistvale-evolution-ledger-union.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

import {catalog} from './mistvale-evolution-ledger-catalog.mjs'
const revision=version([import.meta.url,...['ledger-catalog','ledger-reference','ledger-expand','ledger-union',
  'crossfire-index','pivot-elite','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const fixed='187d2bc3ea42d89758d5bbd42f4ca2311790790090f2c44493ad33cc39db6d24'
const action=a=>a.kind+'-'+(a.hero??a.type)
function table(dir,name,lines,verify){
  const text=lines.map(row=>row.join(',')).join('\r\n')+'\r\n'
  assert.ok(lines.every(row=>row.length===lines[0].length&&row.every(x=>!/[",\r\n]/.test(x))))
  const path=join(dir,name+'.csv')
  if(existsSync(path)||verify)assert.equal(readFileSync(path,'utf8'),text)
  else writeFileSync(path,text,{flag:'wx'})
  return digest(text)
}
export function final(n,verify=false){
  const {dir:previous,summary:first}=catalog(n,true)
  const db=join(home,'reference',fixed),other=get(db,'summary')
  assert.equal(digest(get(db,'plan')),fixed)
  const prior=get(previous,'rows'),probes=get(db,'probes'),pending=get(previous,'pending')
  const decisions=get(db,'rows')
  assert.equal(digest(probes),other.games)
  assert.equal(digest(decisions),other.hash)
  assert.equal(first.hash,digest(prior))
  assert.equal(first.pending,digest(pending))
  const bySeat=new Map(decisions.map(t=>[id(t),t]))
  const names=new Map()
  for(const t of probes){
    const {link,pick}=t.trials.next
    const packedTrial=packed(join(db,'next',t.i+'-'+t.seat+'.json.gz'))
    assert.equal(link,packedTrial.link)
    assert.equal(link,digest([packedTrial.request,packedTrial.game]))
    assert.deepEqual(terminal(packedTrial.game.data,t.seat),t.results.next)
    assert.deepEqual(packedTrial.game.log[0].action,pick.order)
    assert.deepEqual(bySeat.get(id(t)).static,t.results.next)
    names.set(id(t),action(pick.order))
  }
  const {merged:rows,added}=add(prior,probes)
  const remaining=pending.filter(t=>!bySeat.get(t.id)?.static.win)
    .map(t=>({...t,remaining:t.remaining.filter(o=>action(o)!==names.get(t.id))}))
  assert.deepEqual(rows.filter(t=>!t.wins.length).map(id),remaining.map(t=>t.id))
  const plan={revision,n,source:first.key,hash:first.hash,fixed,reference:digest(other)}
  const key=digest(plan),dir=join(home,'final',key)
  write(dir,'plan',plan,verify)
  const original=readFileSync(join(previous,'seats.csv'),'utf8')
  assert.equal(digest(original),first.csv.seats)
  const [header,...data]=original.trim().split('\r\n').map(t=>t.split(','))
  const old=new Map(data.map(t=>[t[1]+'/'+t[2],t.slice(0,-3)]))
  const seats=[[...header.slice(0,-3),'fixed_order','fixed_result',...header.slice(-3)]]
  const wins=[['batch','map','seat','players','route','rounds','losses','pareto','fastest','safest','trace_hash','file']]
  for(const t of rows){
    const k=id(t),q=bySeat.get(k)
    seats.push([...old.get(k),q?.reused?'same-as-buy-1':names.get(k),!q?'':q.static.win?'win':q.static.timeout?'timeout':'loss',
      t.wins.length,t.safest,t.fastest])
    for(const {arm,score:s,witnessed:w} of t.wins){
      wins.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
        +(t.fastest===arm),+(t.safest===arm),s.hash,w.path])
    }
  }
  const csv={seats:table(dir,'seats',seats,verify),wins:table(dir,'wins',wins,verify)}
  const summary={key,hash:digest(rows),pending:digest(remaining),all:totals(rows),added,csv,history:first.history,
    candidates:remaining.filter(t=>t.remaining.length).length,orders:remaining.flatMap(t=>t.remaining).length,
    players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  for(const [k,v] of Object.entries({rows,pending:remaining,summary}))write(dir,k,v,verify)
  return summary
}
if(import.meta.main){
  const s=final(Number(process.argv[2]),process.argv.includes('--verify'))
  console.log(JSON.stringify({key:s.key,all:s.all,added:s.added,orders:s.orders,candidates:s.candidates}))
}
