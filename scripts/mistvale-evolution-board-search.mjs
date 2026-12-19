// One map can branch repeatedly, including from a new win. Replan the
// control's queue too, so its outcome isolates the effect of the move.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {continueFrom} from './mistvale-evolution-fork-chain.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {bestIndex,pathKey} from './mistvale-evolution-fork-order.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {candidates} from './mistvale-evolution-board-lanes.mjs'

const revision=version([import.meta.url,'mistvale-evolution-board-lanes.mjs',
  ...['chain','play','order','source'].map(k=>'mistvale-evolution-fork-'+k+'.mjs')])
const dir=join(root,'training/mistvale/evolution/board/search',revision)
export function select(history,propose){
  const attempted=new Set(history.map(t=>pathKey(t.chain)))
  for(const parent of new Set([bestIndex(history),0,...history.map((_,j)=>j)])){
    const {chain}=history[parent]
    const start=chain.at(-1)?.point.offset??-2
    for(const point of propose(parent)){
      if(point.offset<start+2)continue
      if(!attempted.has(pathKey([...chain,{point,arm:'position'}])))return {parent,point}
    }
  }
}
function one(M,db,task,steps,verify){
  const {base,proof}=db.load(task),folder=join(dir,'7-'+task.i)
  const key=digest([db.key,revision,task,base.hash])
  const history=[{chain:[],result:terminal(base,task.seat),base}],pairs=[]
  const propose=j=>history[j].points??=candidates(M,{base:history[j].base,proof})
  for(let step=1;step<=steps;step++){
    const picked=select(history,propose)
    if(!picked)break
    const {parent,point}=picked,prior=history[parent],pair={parent,point}
    for(const arm of ['control','position']){
      const chain=[...prior.chain,{point,arm}],record={proof,base:prior.base}
      const id=digest([key,prior.result.hash,chain]),file=join(folder,id+'.json.gz')
      const cached=existsSync(file)
      if(verify)assert.ok(cached,'Missing trial '+file)
      let data
      if(!cached||verify){
        const restore=installKnownForts(M)
        try{data=continueFrom(M,record,chain)}finally{restore()}
        if(!cached)compress(file,{id,hash:digest(data),data})
      }
      const saved=packed(file)
      assert.equal(saved.id,id)
      assert.equal(saved.hash,digest(saved.data))
      if(data)assert.equal(saved.hash,digest(data))
      data=saved.data
      const result=validate(prior.base,task.seat,point,arm,data)
      assert.ok(result.complete)
      pair[arm]={...result,id}
      if(arm==='position')history.push({chain,result,base:{...data,win:result.win}})
    }
    pairs.push(pair)
    write(folder,'pair-'+step,{key,step,...pair},verify)
  }
  const best=bestIndex(history)
  const result={task,key,original:history[0].result,pairs,best,retained:history[best].result}
  write(folder,'through-'+steps,result,verify)
  return result
}
export function search({ids,steps=2,verify=false}){
  const M=runtime(),db=source('7')
  assert.ok(ids.length&&new Set(ids).size===ids.length&&ids.every(i=>Number.isSafeInteger(i)&&db.tasks[i]?.i===i))
  assert.ok(Number.isSafeInteger(steps)&&steps>0)
  const rows=[]
  for(const i of ids){
    const row=one(M,db,db.tasks[i],steps,verify)
    const pairs=row.pairs.map(t=>[t.point.offset,t.control.win,t.position.win])
    console.log(JSON.stringify({i,original:row.original.win,pairs,best:row.best,retained:row.retained.win}))
    rows.push(row)
  }
  const all=rows.flatMap(t=>t.pairs)
  const total={maps:rows.length,eligible:rows.filter(t=>t.pairs.length).length,trials:all.length,
    control:all.filter(t=>t.control.win).length,position:all.filter(t=>t.position.win).length,
    gained:all.filter(t=>!t.control.win&&t.position.win).length,lost:all.filter(t=>t.control.win&&!t.position.win).length,
    original:rows.filter(t=>t.original.win).length,retained:rows.filter(t=>t.retained.win).length}
  write(dir,'batch-'+digest([revision,ids,steps]),{revision,ids,steps,total,rows},verify)
  return total
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{ids:{type:'string'},steps:{type:'string'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(search({ids:(v.ids??'4').split(',').map(Number),steps:Number(v.steps??2),verify:v.verify})))
}
