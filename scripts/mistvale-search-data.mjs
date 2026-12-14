// Run the generator and teacher in isolated registries. Each result is a
// complete state and all ordinary-attack candidates, in a reproducible order.
import {parentPort, workerData} from 'node:worker_threads'
import {gzipSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import {makeLesson} from './mistvale-search-maps.mjs'
import {search} from './mistvale-search-teacher.mjs'
for(const name of ['campaign','units','creatures','abilities','heroes','studies','items','tactics','engine','super-search'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const round=x=>Math.round(x*10000)/10000
export function label(seed){
  const {s,map,meta}=makeLesson(M,seed)
  const initial=JSON.stringify(s)
  const {ranked,method,nodes}=search(M,s)
  if(JSON.stringify(s)!==initial)throw Error('Teacher mutated board '+seed)
  const rows=ranked.map(p=>{
    const {u,a,v,i,risk:r,terrain:t,score}=p
    const x=M.searchInputs(s,p)
    if(!x.every(Number.isFinite)||!Number.isFinite(score)||!Number.isInteger(i))throw Error('Invalid features '+seed+' '+JSON.stringify(p))
    // Fixed one-ply comparator cannot see the teacher's evaluation.
    const simple=r.dealt+18*r.kill-.8*r.taken-26*r.loss+t*.21+(v.type==='leader'?r.kill*120:0)
    return [[u.id,a.x,a.y,v.id,i],round(score),round(simple),x.map(round)]
  })
  // Sort by action, so neither the training file nor ties reveal search order.
  rows.sort(([a],[b])=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3]||a[4]-b[4])
  const units=s.units.map(({id,side,type,x,y,z,hp,mp,acted,branch,gear,twilight,bookLord,tideLord,sp})=>
    ({id,side,type,x,y,z,hp,mp,acted,branch,gear,twilight,bookLord,tideLord,sp}))
  return {seed,meta,method,nodes,board:{tiles:map.tiles,units,round:s.round,limit:map.limit},rows}
}
if(parentPort&&workerData?.training){
  for(const {name,start,count} of workerData.jobs){
    const lines=Array.from({length:count},(_,i)=>JSON.stringify(label(start+i)))
    writeFileSync(new URL(name,workerData.dir),gzipSync(lines.join('\n')+'\n',{level:4}))
    parentPort.postMessage(count)
  }
}
