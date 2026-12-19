// A training archive is expanded in successive layers. First retain the
// initial routes, then direction trials, then revisit all seats of the
// boards skipped by the first two layers. Never feed wins into live play.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {home,get,design} from './mistvale-evolution-pivot-source.mjs'
import {elite,totals} from './mistvale-evolution-pivot-elite.mjs'
import {blanks} from './mistvale-evolution-pivot-zero.mjs'
import {run as direction} from './mistvale-evolution-pivot-direction.mjs'
import {run as loop} from './mistvale-evolution-pivot-loop.mjs'
import {book} from './mistvale-evolution-pivot-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

const url=new URL('./mistvale-evolution-pivot-zero.mjs',import.meta.url)
const revision=version([import.meta.url,url.href,...['pivot-elite','pivot-direction','pivot-source','pivot-games',
  'pivot-loop','sentry-atlas','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const anchor='ca52cdd6851ae79c713358127fd26f74bb84259c2bbfa4e7613631c8b74fae06'
const extra=['early','deploy','local','shared']
const bySeat=t=>t.i+'/'+t.seat
function source(folder,key){
  const dir=join(home,folder,key)
  const plan=get(dir,'plan'),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(key,digest(plan))
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  return {plan,summary,rows}
}
export function append(rows,trials){
  const grouped=Map.groupBy(trials,bySeat)
  const merged=rows.map(t=>{
    const id=bySeat(t),tail=grouped.get(id)??[]
    grouped.delete(id)
    assert.equal(new Set(tail.map(r=>r.arm)).size,tail.length)
    const records=[...t.wins]
    for(const r of tail){
      assert.equal(!!r.win,r.score.win)
      if(!r.win)continue
      assert.deepEqual(r.win.score,r.score)
      records.push(r.win)
    }
    return {...t,attempts:t.attempts+tail.length,...elite(records)}
  })
  assert.equal(grouped.size,0)
  return merged
}
function block(n){
  const {cycle}=design(n).plan
  const previous=join(home,'../detach/cycle',cycle)
  const rows=get(previous,'rows'),original=get(previous,'summary')
  assert.equal(original.hash,digest(rows))
  const games=['reinforce','drive'].map(arm=>book(n,'staged',arm))
  let j=0
  const data=rows.map((t,k)=>{
    const {i,seat,index,players,terrain}=t
    const u=games[0].db.rows[k]
    assert.deepEqual([u.i,u.seat,u.terrain],[i,seat,terrain])
    const wins=['staged','pressure','flank'].flatMap(key=>t.wins[key]?[t.wins[key]]:[])
    if(u.point){
      for(const db of games){
        assert.equal(db.db.key,games[0].db.key)
        if(db.rows[j].win)wins.push(db.rows[j].win)
      }
      j++
    }
    return {i,seat,index,players,terrain,baseline:t.results.staged,attempts:t.order.length+(u.point?2:0),...elite(wins)}
  })
  for(const g of games)assert.equal(j,g.rows.length)
  return {cycle,data,inputs:[original,...games.map(g=>g.summary)].map(t=>digest(t))}
}
function check(rows){
  const fetch=input()
  for(const t of rows){
    const {proof}=fetch(t)
    for(const w of t.wins){
      const file=join(root,w.witnessed.path)
      const {game,link,request}=packed(file)
      assert.equal(digest([request,game]),link)
      assert.deepEqual(w,evidence(t,proof,w.arm,file,link,game.data,terminal(game.data,t.seat)))
    }
  }
}
function counts(rows){
  const {n,maps,won,witnesses,attempts,allSeats,noSeat,several,reworked,tradeoffs}=totals(rows)
  return {n,maps,won,witnesses,attempts,allSeats,noSeat,several,reworked,tradeoffs}
}
function output(plan,rows,verify){
  const key=digest(plan),dir=join(home,'catalog',key)
  const seen=new Set()
  for(const group of Map.groupBy(rows,t=>t.i).values()){
    const {terrain,players}=group[0]
    assert.ok(group.every(t=>t.terrain===terrain&&t.players===players))
    assert.ok(!seen.has(terrain))
    seen.add(terrain)
  }
  assert.equal(rows.length,54*(plan.through-32))
  const gaps=[...new Set(blanks(rows).map(t=>t.i))]
  const report={key,hash:digest(rows),...counts(rows),gaps,
    players:[2,3,4].map(players=>({players,...counts(rows.filter(t=>t.players===players))}))}
  if(verify)check(rows)
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',report,verify)
  const csv=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file',
    ...rows.flatMap(t=>t.wins.map(({arm,score:s,witnessed:w})=>[t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,
      +t.front.includes(arm),+(t.fastest===arm),+(t.safest===arm),s.hash,w.path].join(',')))].join('\r\n')+'\r\n'
  const file=join(dir,'wins.csv')
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  console.log(JSON.stringify(report))
}
async function advance(index,basis,threads,verify){
  const {cycle,inputs,data}=block(index)
  // Each batch has a separate ledger so that a resumed search does not rerun
  // previous blank boards after another generation has been collected.
  if(!verify)await direction(index,index)
  const folder=join(home,'direction')
  const keys=readdirSync(folder).filter(key=>{
    const dir=join(folder,key)
    if(!existsSync(join(dir,'summary.json')))return false
    const p=get(dir,'plan')
    return p.prior===anchor&&p.blocks.length===1&&p.blocks[0].cycle===cycle
  })
  assert.equal(keys.length,1)
  const trial=source('direction',keys[0]),samples=get(join(folder,keys[0]),'trials')
  assert.equal(digest(samples),trial.summary.trials)
  const added=append(data,samples)
  const tasks=blanks(added)
  const plan={revision,index,cycle,inputs,anchor,extra,direction:digest(trial.summary),
    tasks:tasks.map(bySeat)}
  const key=digest(plan),dir=join(home,'cleanup',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const jobs=tasks.flatMap(t=>extra.map(arm=>({t,dir,key,verify,cycle,arm})))
    const trials=jobs.length?await batch(url,'pivot-zero/'+basis.revision,jobs,null,threads):[]
    const rows=append(added,trials)
    const summary={key,hash:digest(rows),trials:digest(trials),first:counts(data),
      direction:counts(added),final:counts(rows),repairs:trials.reduce((s,t)=>s+t.repairs,0)}
    write(dir,'trials',trials,verify)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
    return {rows,entry:{index,key,hash:digest(summary)}}
  }finally{release()}
}
export async function run(through,{verify=false,collect=false,threads=3}={}){
  assert.ok(Number.isInteger(through)&&through>=38&&through<16384)
  assert.ok(!(collect&&verify))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  if(collect)await loop(through,{collect:true,threads})
  const first=source('zero',anchor)
  assert.equal(first.plan.intent,frozen().seal.key)
  const rows=first.rows.slice(),entries=[]
  for(let n=39;n<=through;n++){
    const next=await advance(n,first.plan,threads,verify)
    rows.push(...next.rows)
    entries.push(next.entry)
  }
  output({revision,anchor,prior:digest(first.summary),through,entries},rows,verify)
}
if(import.meta.main)await run(Number(process.argv[2]),{verify:process.argv.includes('--verify'),
  collect:process.argv.includes('--collect'),threads:Number(process.env.PIVOT_WORKERS||3)})
