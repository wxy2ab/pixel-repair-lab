// Public decision-time features and interruption points for archived
// training trajectories. Keep paired control information separate from
// continuations. The scheduler must request each continuation explicitly.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {home as forks,setup as once} from './mistvale-evolution-fork-panel.mjs'
import {terminal,validate as single} from './mistvale-evolution-fork-play.mjs'
import {setup,block,home,arms,validate as multi} from './mistvale-evolution-horizon-games.mjs'
import {measure} from './mistvale-evolution-race-view.mjs'

const revision=version([import.meta.url,'mistvale-evolution-race-view.mjs','mistvale-evolution-horizon-games.mjs',
  'mistvale-evolution-fork-panel.mjs','mistvale-evolution-fork-source.mjs'])
export const dir=join(root,'training/mistvale/evolution/racing',revision)
const tag='race-data/'+revision
const file=t=>join(dir,'rows',t.i+'-'+t.seat+'.json.gz')
const load=(folder,input,link)=>{
  const record=packed(join(folder,'games',input+'.json.gz'))
  assert.equal(record.link,link)
  assert.equal(link,digest([input,record.data]))
  return record.data
}

// The first legal offer, its action and price come entirely from the
// original game. Never pass a later edit, future outcome or trace length.
export function menu(points,offers){
  const options={}
  for(const p of points){
    for(const name of Object.keys(p.options)){
      const {offset,round}=p
      const features=p.kind==='purchase'?p.features[name]:p.features.features
      assert.ok(!options['once/'+name])
      options['once/'+name]={round,offset,features}
    }
  }
  for(const arm of arms){
    const o=offers[arm]
    if(o)options[arm]={round:o.round,offset:o.offset,features:o.features}
  }
  return options
}

export function frames(M,proof,data,after=0){
  const out=[],seat=proof.row.seat
  const base={...data,win:data.result.winner===seat}
  scan({proof,base},({round,offset,view})=>{
    if(round<=after)return
    assert.ok(!out.length||out.at(-1).round<round)
    const x=measure(M,view)
    assert.ok(Number.isFinite(x.score)&&Object.values(x).every(Number.isFinite))
    out.push({round,offset,x})
  },['turn'])
  return out
}
function env(){
  const db=setup(true),singles=[0,1].map(j=>once('search-'+j,true))
  const past=[],sources=[],tasks=[],old=[]
  for(let j=0;j<24;j++){
    const b=block(j,db),index=Math.floor(j/12),n=Math.floor(j/3)%4
    const s=singles[index]
    assert.equal(s.config.input,db.plan.sources[index])
    if(j%3===0){
      const prev=read(join(s.dir,'block-'+n+'.json'))
      assert.equal(prev.key,s.key)
      assert.equal(prev.hash,digest(prev.rows))
      assert.equal(n,prev.block)
      old.push(prev.hash)
      past.push(...prev.rows)
    }
    sources.push(b.hash)
    tasks.push(...b.rows)
  }
  assert.equal(tasks.length,216)
  assert.deepEqual(tasks.map(({i,players,seat})=>({i,players,seat})),db.plan.tasks)
  const plan={revision,manifest:db.key,sources,old,previous:singles.map(t=>t.key)}
  return {db,plan,key:digest(plan),tasks,past,singles}
}

function extract(M,e,j){
  const row=e.tasks[j],task=e.db.plan.tasks[j],prev=e.past[j]
  const {i,players,seat}=task,{proof,base}=e.db.get(task)
  assert.deepEqual([prev.i,prev.players,prev.seat,prev.rival],[i,players,seat,'v1312'])
  assert.equal(proof.row.split,'search')
  const original=terminal(base,seat)
  assert.deepEqual(original,row.original)
  assert.deepEqual(prev.original,original)
  const trials={},offers={}
  for(const arm of arms){
    const edit=row.results[arm].changes[0]
    if(!edit)continue
    const {arm:name,kind,...offer}=edit
    assert.equal(name,arm)
    assert.equal(kind,'edit')
    offers[arm]=offer
  }
  const points=prev.cases.map(t=>t.point)
  const {terrain,id,first}=row
  const control=frames(M,proof,base)
  const q={players,original,first,control,options:menu(points,offers)}
  function record(arm,data){
    const {round,offset}=q.options[arm]
    const result=terminal(data,seat)
    assert.ok(result.actions>offset)
    assert.equal(data.terrain,terrain)
    assert.equal(data.combat,base.combat)
    assert.ok(offset<original.actions&&base.trace[offset][1]===round)
    const turns=frames(M,proof,data,round)
    assert.ok(turns.every(t=>t.offset>offset&&t.offset<result.actions))
    trials[arm]={result,turns}
  }
  const source=e.singles[Math.floor(i/36)]
  for(const {point,results} of prev.cases){
    assert.deepEqual(results.original,original)
    for(const name of Object.keys(point.options)){
      const {input,link,...stats}=results[name]
      assert.equal(input,digest([source.key,task,base.hash,point,name]))
      const data=load(source.dir,input,link)
      assert.deepEqual(single(base,seat,point,name,data),stats)
      record('once/'+name,data)
    }
  }
  for(const arm of arms){
    if(!offers[arm]){
      assert.deepEqual(row.results[arm],{...original,changes:[]})
      continue
    }
    const {input,link,...stats}=row.results[arm]
    assert.equal(input,digest([e.db.key,task,base.hash,arm]))
    const data=load(home,input,link)
    assert.deepEqual(multi(base,seat,arm,{first,offers},data),stats)
    record(arm,data)
  }
  assert.deepEqual(Object.keys(q.options),Object.keys(trials))
  return {id,seat,terrain,q,trials}
}
function readRow(key,j,task){
  const {data,link}=packed(file(task))
  assert.equal(link,digest([key,j,data]))
  assert.deepEqual([data.id,data.seat,data.q.players],['train-'+task.i,task.seat,task.players])
  return {data,link}
}

if(workerData?.startsWith?.(tag+'/')){
  const db=env(),M=runtime()
  assert.equal(workerData,tag+'/'+db.key)
  await batch(new URL(import.meta.url),workerData,null,({j,verify})=>{
    const data=extract(M,db,j),task=db.tasks[j],link=digest([db.key,j,data])
    if(!existsSync(file(task))){
      assert.ok(!verify)
      compress(file(task),{data,link})
    }
    assert.equal(readRow(db.key,j,task).link,link)
    return link
  })
}
export function readRows(){
  const db=env(),info=read(join(dir,'summary.json'))
  assert.equal(info.key,db.key)
  assert.deepEqual(read(join(dir,'plan.json')),db.plan)
  const rows=db.tasks.map((task,j)=>{
    const {data,link}=readRow(db.key,j,task)
    assert.equal(info.links[j],link)
    return data
  })
  assert.equal(info.links.length,rows.length)
  assert.equal(info.maps,new Set(rows.map(t=>t.terrain)).size)
  return {info,rows}
}
export async function generate({threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=12)
  const db=env(),locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=verify||repeat?()=>{}:lock(dir)
  try{
    write(dir,'plan',db.plan,locked)
    const jobs=[]
    for(const [j,t] of db.tasks.entries()){
      if(!existsSync(file(t)))assert.ok(!locked,'Missing sealed observations')
      if(!existsSync(file(t))||repeat)jobs.push({j,verify:locked})
    }
    console.log(JSON.stringify({dir,todo:jobs.length}))
    if(jobs.length)await batch(new URL(import.meta.url),tag+'/'+db.key,jobs,null,threads)
    let seats=0,trials=0,frames=0,losses=0
    const terrains=new Set(),links=db.tasks.map((t,j)=>{
      const {data,link}=readRow(db.key,j,t)
      terrains.add(data.terrain)
      seats++
      losses+=Number(!data.q.original.win)
      trials+=Object.keys(data.trials).length
      frames+=data.q.control.length+Object.values(data.trials).reduce((n,g)=>n+g.turns.length,0)
      return link
    })
    const summary={key:db.key,maps:terrains.size,seats,trials,frames,losses}
    assert.deepEqual([terrains.size,seats,losses],[72,216,150])
    write(dir,'summary',{...summary,links},locked)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await generate(v)
}
