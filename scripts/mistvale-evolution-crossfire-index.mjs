// Each seat has a single immutable baseline. Merge every new legal win
// by command hash; duplicated winning continuations are counted once.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {elite,totals} from './mistvale-evolution-pivot-elite.mjs'
import {home} from './mistvale-evolution-crossfire-source.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {book as first} from './mistvale-evolution-crossfire-games.mjs'
import {book as late} from './mistvale-evolution-crossfire-late.mjs'
const revision=version([import.meta.url,...['crossfire-games','crossfire-late','crossfire-source',
  'pivot-elite','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
function counts(rows){
  const {n,maps,won,noSeat,allSeats,witnesses,attempts,several,tradeoffs,reworked}=totals(rows)
  return {n,maps,won,noSeat,allSeats,witnesses,attempts,several,tradeoffs,reworked}
}
export function add(rows,extra){
  const seen=new Map(extra.map(t=>[id(t),t]))
  assert.equal(seen.size,extra.length)
  const added=[]
  const merged=rows.map(t=>{
    const r=seen.get(id(t))
    if(!r)return t
    seen.delete(id(t))
    assert.deepEqual([r.index,r.terrain,r.players,r.results.base],[t.index,t.terrain,t.players,t.baseline])
    const group=elite([...t.wins,...r.wins])
    if(group.wins.length&&!t.wins.length)added.push([id(t),group.wins.map(w=>w.arm)])
    return {...t,attempts:t.attempts+Object.keys(r.trials).length,...group}
  })
  assert.equal(seen.size,0)
  return {merged,added}
}
export function run(prior,end,last,verify=false){
  assert.match(prior,/^[a-f0-9]{64}$/)
  assert.ok(Number.isInteger(end)&&Number.isInteger(last)&&end>=33&&end<=42&&last<=end&&last>=32)
  const base=join(home,'../wardpair/index',prior),original=get(base,'summary')
  let rows=get(base,'rows')
  assert.equal(prior,digest(get(base,'plan')))
  assert.equal(original.key,prior)
  assert.equal(original.hash,digest(rows))
  const links=[],history=[]
  for(const [mode,load,n] of [['first',first,end],['late',late,last]])for(let j=33;j<=n;j++){
    const db=load(j)
    const {merged,added}=add(rows,db.rows)
    rows=merged
    links.push([mode,j,db.key,digest(db.summary)])
    history.push({mode,j,added,won:counts(rows).won})
  }
  const plan={revision,prior,end,last,links},key=digest(plan),dir=join(home,'index',key)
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
  const summary={key,hash:digest(rows),csv:digest(csv),history,...counts(rows),
    players:[2,3,4].map(players=>({players,...counts(rows.filter(t=>t.players===players))}))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)run(process.argv[2],Number(process.argv[3]),Number(process.argv[4]),process.argv.includes('--verify'))
