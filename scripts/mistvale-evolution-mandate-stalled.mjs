// Recover training failures where five nominal policies produced one and
// the same trajectory. Use a legal early decision if an encounter never
// triggered. After finding a win, change only a strictly later order.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {M} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {dir as home,panel} from './mistvale-evolution-mandate-data.mjs'
import {mutations} from './mistvale-evolution-mandate-reopen.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['mandate-reopen','mandate-data','routing-games','adaptive-driver',
  'reactive-play','known-forts','rank-cache','joint-compare','fork-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='mandate-stalled/'+revision+'/'
export function stalled(row){
  return row.games.length===5&&row.games.every(g=>!g.win&&g.hash===row.games[0].hash)
}
export function option(menus,tried){
  const anchor=Math.max(-1,...menus.filter(t=>t.choice).map(t=>t.offset))
  for(const t of mutations(menus)){
    const m=menus[t.j]
    if(m.offset<=anchor)continue
    const choices=menus.slice(0,t.j).map(t=>t.choice).concat(t.k)
    const id=digest(choices)
    if(!tried.has(id))return {id,choices,offset:m.offset,round:m.round,kind:m.kind,proposal:m.plans[t.k].name}
  }
}
function play(proof,menus,choices){
  let j=0
  const data=playRules(proof,0,(kind,plans)=>{
    if(j>=choices.length)return 0
    assert.equal(digest([kind,plans]),digest([menus[j].kind,menus[j].plans]))
    return choices[j++]
  })
  assert.equal(j,choices.length)
  return data
}
export function solve(job,mode){
  const {proof,base,key,dir,id,cap}=job
  const {seat}=proof.row,tried=new Set(),attempts=[]
  let parent=base,best=terminal(base,seat)
  for(let i=0;i<cap;i++){
    const edit=option(parent.menus,tried)
    if(!edit)break
    tried.add(edit.id)
    const path=join(dir,'games',id+'-'+i+'.json.gz')
    const token=digest([key,best,edit])
    if(mode==='run'&&!existsSync(path)){
      const data=play(proof,parent.menus,edit.choices)
      compress(path,{data,link:digest([token,data])})
    }
    const {data,link}=packed(path)
    assert.equal(digest([token,data]),link)
    assert.equal(data.combat,base.combat)
    assert.equal(data.terrain,base.terrain)
    assert.equal(data.hash,traceHash(data.trace))
    assert.deepEqual(data.menus.slice(0,edit.choices.length).map(t=>t.choice),edit.choices)
    assert.equal(data.menus[edit.choices.length-1].offset,edit.offset)
    assert.deepEqual(data.trace.slice(0,edit.offset),parent.trace.slice(0,edit.offset))
    const result=terminal(data,seat)
    if(mode==='repeat'&&result.win)assert.equal(digest([token,play(proof,parent.menus,edit.choices)]),link)
    const accepted=preferred(best,result)===result
    attempts.push({link,edit,parent:best.hash,before:parent.trace[edit.offset][2],
      after:data.trace[edit.offset][2],result,accepted})
    if(accepted){parent=data;best=result}
  }
  return {id,attempts,best}
}
if(workerData?.startsWith?.(tag)){
  const mode=workerData.slice(tag.length)
  installKnownForts(M)
  if(mode!=='repeat')installRankCache(M)
  await batch(url,workerData,null,job=>digest(solve(job,mode)))
}
export async function run({through=4,cap=2,threads=3,verify=false,repeat=false}={}){
  assert.ok([through,threads,cap].every(Number.isSafeInteger))
  assert.ok(through>=0&&through<16384&&cap>=1&&cap<=32&&threads>=1&&threads<=6)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const blocks=Array.from({length:through+1},(_,k)=>panel(k))
  const tasks=blocks.flatMap(t=>t.rows.filter(stalled))
  const plan={revision,through,cap,sources:blocks.map(t=>t.summary.hash),
    tasks:tasks.map(({index,i,j,seat,key})=>({index,i,j,seat,key}))}
  const key=digest(plan),dir=join(home,'stalled',key)
  const panels=new Map()
  const jobs=tasks.map(r=>{
    if(!panels.has(r.index))panels.set(r.index,readPanel('search',r.index).env)
    const env=panels.get(r.index),task=env.input.tasks[r.j],proof=env.input.load(task)
    const {data:{base}}=load(env,task)
    assert.deepEqual(terminal(base,r.seat),r.games[3])
    assert.equal(base.terrain,r.key)
    const id=r.i+'-'+r.seat
    return {dir,id,cap,key:digest([key,id,r.games[3],proof]),base,proof}
  })
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=repeat?jobs.filter(t=>solve(t,'verify').best.win):sealed?[]:jobs
    console.log(JSON.stringify({key,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'repeat':'run'),todo,null,threads)
    const rows=jobs.map(t=>solve(t,'verify'))
    const attempts=rows.flatMap(t=>t.attempts)
    const summary={key,hash:digest(rows),seats:rows.length,tried:attempts.length,
      missing:rows.filter(t=>!t.attempts.length).map(t=>t.id),
      distinct:attempts.filter(t=>t.result.hash!==t.parent).length,
      first:rows.filter(t=>t.attempts[0]?.result.win).length,
      improved:rows.filter(t=>t.attempts.filter(a=>a.accepted).length>1).length,
      wins:rows.filter(t=>t.best.win).map(t=>t.id)}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {dir,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{through:{type:'string'},threads:{type:'string'},cap:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,through:Number(v.through??4),cap:Number(v.cap??2),threads:Number(v.threads??3)})
}
