// Budget response curve using only prefixes actually paid on each seat.
// Solved seats retain all earlier wins, never re-enter as independent samples.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {get,home} from './mistvale-evolution-cairn-arena.mjs'
const source='f6ddcfb6ddfbe243ddaaff8404dbddfb157d54505c048b8d8c3f1eda6f83adc9'
const id=t=>t.i+'/'+t.seat
const count=(xs,f)=>xs.filter(f).length
export function curve(original,seats,limits){
  const failed=new Map(original.filter(r=>!r.best).map(t=>[id(t),t]))
  assert.deepEqual(new Set(seats.map(id)),new Set(failed.keys()))
  assert.equal(seats.length,failed.size)
  for(const s of seats){
    let win=null
    const hashes=new Set(failed.get(id(s)).choices.map(t=>t.result.hash))
    for(const [i,t] of s.current.entries()){
      assert.equal(t.n,i+1)
      assert.equal(id(s),id(t))
      assert.equal(!!t.duplicate,hashes.has(t.result.hash))
      hashes.add(t.result.hash)
      if(t.result.win)win??=t.n
    }
    assert.equal(s.first,win)
    assert.equal(s.current.length,Math.min(limits.at(-1),win?win+2:Infinity))
  }
  let previous=0
  return limits.map(limit=>{
    assert.ok(Number.isSafeInteger(limit)&&limit>previous)
    const attempts=seats.flatMap(t=>t.current.slice(previous,limit))
    const newWins=seats.filter(t=>t.first&&t.first>previous&&t.first<=limit)
    const open=seats.filter(t=>!t.first||t.first>limit)
    const still=new Set(open.map(t=>t.i))
    const row={from:previous+1,to:limit,entered:count(seats,t=>!t.first||t.first>previous),attempts:attempts.length,
      newPaths:count(attempts,t=>!t.duplicate),newSolutions:newWins.length,
      cumulative:original.length-open.length,pending:open.length,mapsComplete:new Set(original.map(t=>t.i)).size-still.size}
    previous=limit
    return row
  })
}
export function review(verify=false){
  const root=join(home,'deepen',source),p=get(root,'plan')
  assert.equal(digest(p),source)
  const prev=join(home,'resolve',p.source),original=get(prev,'rows')
  assert.equal(digest(original),get(prev,'summary').hash)
  const checkpoints=[24,64].map(max=>{
    const d=join(root,'budget-'+max),s=get(d,'summary'),seats=get(d,'seats'),games=get(d,'games')
    assert.deepEqual([s.key,s.max,s.games],[source,max,digest(games)])
    assert.equal(games.length,seats.reduce((n,t)=>n+t.current.length,0))
    for(const [i,trial] of seats.flatMap(t=>t.current).entries())assert.deepEqual(games[i],trial)
    return {s,seats}
  })
  const [first,last]=checkpoints
  for(const seat of first.seats){
    const expanded=last.seats.find(t=>id(t)===id(seat))
    assert.deepEqual(seat.current,expanded.current.slice(0,seat.current.length))
  }
  const bins=curve(original,last.seats,[3,8,16,24,32,48,64])
  for(const {s} of checkpoints){
    const row=bins.find(t=>t.to===s.max)
    assert.deepEqual([row.cumulative,row.mapsComplete],[s.totals.solved,s.completeMaps])
  }
  const plan={source,revision:version([import.meta.url]),inputs:checkpoints.map(t=>t.s.games)}
  const key=digest(plan),out=join(home,'budget',key)
  write(out,'plan',plan,verify)
  const sheet=[['本轮起点','本轮上限','起点未解席位','新增执行','新增轨迹','新增获胜席位','累计已解席位','剩余未解席位','全部席位有解的地图数'],
    ...bins.map(t=>Object.values(t))]
  const csv=table(out,'budget',sheet,verify)
  write(out,'summary',{key,bins,csv},verify)
  console.log(JSON.stringify({key,bins}))
}
if(import.meta.main)review(process.argv.includes('--verify'))
