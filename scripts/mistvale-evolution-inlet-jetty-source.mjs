// Fixed historical SEARCH census. All 648 physical seats eventually play
// every variant. Only the six-map smoke test is sorted by reference length.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {menu} from './mistvale-evolution-inlet-grid.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
const eq=assert.deepEqual
const variety='07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc'
const proof='384a556630835628143b34b2499b704ed6553f039c105fd881a5e67641d10e89'
const source=join(home,'variety',variety),gap=join(home,'harbor-pair-gap',proof)
const id=t=>t.i+'/'+t.seat
export function schedule(maps,rows){
  const bySeat=new Map(rows.map(t=>[id(t),t])),byMap=new Map(maps.map(m=>[m.i,m]))
  eq([bySeat.size,byMap.size],[648,216])
  const pilots=[],chosen=new Set()
  for(const n of [2,3,4]){
    const short=rows.filter(t=>t.empty&&byMap.get(t.i).players===n).sort((a,b)=>a.actions-b.actions||a.i-b.i||a.seat-b.seat)
    for(const r of short){
      if(chosen.has(r.i))continue
      chosen.add(r.i);pilots.push([r.i,r.seat])
      if(chosen.size===2*(n-1))break
    }
  }
  eq(chosen.size,6)
  const buckets=[2,3,4].map(n=>maps.filter(m=>!chosen.has(m.i)&&m.players===n).map(m=>m.i))
  const batches=[[...chosen]]
  for(let j=0;j<70;j+=2)batches.push(buckets.flatMap(a=>a.slice(j,j+2)))
  const tasks=[]
  for(const [b,ids] of batches.entries()){
    const seats=ids.flatMap(i=>byMap.get(i).seats.map(seat=>[i,seat]))
    const priority=([i,s])=>!b&&pilots.some(([m,n])=>i===m&&s===n)?0:bySeat.get(i+'/'+s).empty?1:2
    seats.sort((a,b)=>priority(a)-priority(b))
    eq(seats.length,18)
    for(const [i,seat] of seats)tasks.push({b,i,seat,empty:bySeat.get(i+'/'+seat).empty})
  }
  eq(new Set(tasks.map(id)).size,648)
  return {batches,tasks,pilots}
}
export function census(){
  const summary=get(gap,'summary'),table=get(gap,'rows'),spec=get(source,'plan')
  eq([digest(summary),digest(table),spec.revision,spec.split,table.length],[proof,summary.rows,variety,'search',648])
  const maps=[],rows=[]
  let chain=digest(spec)
  const labels=new Map(table.map(t=>[id(t),t]))
  for(let j=0;j<216;j++){
    const receipt=get(source,'map-'+(j+1)),dir=join(source,String(receipt.i))
    const p=get(dir,'plan'),data=get(dir,'rows'),m=p.map
    eq([receipt.j,receipt.i,receipt.chain,p.chain,p.split,p.group,digest(p),digest(data)],
      [j,m.i,chain,chain,'search',domain(m.config),receipt.key,receipt.hash])
    eq(data.map(t=>t.seat),m.seats)
    maps.push(m)
    for(const t of data){
      const {seat,results}=t,q=labels.get(m.i+'/'+seat),b=results.base
      eq(Object.keys(results).sort(),menu(p.group).sort())
      const empty=Object.values(results).every(y=>!y.win)
      eq([q.terrain,q.players,q.cap,q.won,!q.won&&q.reason==='empty'],[m.terrain,m.players,2*b.actions,b.win,empty])
      rows.push({i:m.i,seat,empty,actions:b.actions,folder:receipt.key,original:digest(t)})
    }
    chain=digest(receipt)
  }
  validate(maps,'search')
  eq(rows.filter(t=>t.empty).length,230)
  const {tasks,pilots,batches}=schedule(maps,rows)
  return {proof,variety,chain,maps,rows,tasks,pilots,batches}
}
export function original(m,r){
  const d=join(source,String(m.i)),t=get(d,'rows')[r.seat]
  eq([m.i,digest(t),t.seat],[r.i,r.original,r.seat])
  const saved=verified(d,r.folder,m,null,'base'),y=terminal(saved.one.data,t.seat)
  eq([saved.link,y,saved.one.data.repairs,saved.one.data.hash],[t.links.base,t.results.base,[],saved.receipt.hash])
  return {t,saved}
}
