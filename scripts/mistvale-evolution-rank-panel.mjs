import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {idOf} from './mistvale-evolution-campaign-variants.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {search,seed} from './mistvale-evolution-relay-driver.mjs'
import {sample} from './mistvale-evolution-relay-solve.mjs'
import {relayInput} from './mistvale-evolution-relay-input.mjs'
import {train} from './mistvale-evolution-relay-focus.mjs'
import {slate} from './mistvale-evolution-rank-candidates.mjs'
import {dir,isolated} from './mistvale-evolution-rank-games.mjs'

export const cohorts=['7','8','123']
const cut={
  '7':'b6764e1f030e644e4fbf9c7eab90f1242cb2231e7f65273cadf4778f8dca3f35',
  '8':'f6433e685d1afe0913ab704fd57a6b98b69852ce4008565a87d5e3c0de83ef0e',
  '123':'dbf483c4666e6bd345513eb809620d3814edd450781594cbdcb9237085e081cd'
}
const salt='mistvale/random-rank/first-wide-generation/v1'
export function draw(moves,origin){
  assert.ok(moves.length>0)
  const options=moves.map((m,i)=>({key:idOf(m.program),i}))
  options.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)
  assert.equal(new Set(options.map(t=>t.key)).size,options.length)
  const limit=Math.floor(2**32/moves.length)*moves.length
  for(let k=0;;k++){
    const x=parseInt(digest([salt,origin,k]).slice(0,8),16)
    if(x<limit)return options[x%moves.length].i
  }
}
export const compact=({events,...g})=>g

export async function prepare(group,pilot){
  assert.ok(cohorts.includes(group))
  const frozen=await search({group,until:3,pilot,verify:true})
  assert.equal(frozen.key,cut[group])
  const {db,rows,last}=frozen
  const source=relayInput(group,{worker:true})
  assert.deepEqual(db.tasks,source.tasks)
  const model=train([...pilot.samples,...sample(db,rows)])
  // Read the public plan solely to check the reconstruction. Exclude all
  // fourth-round outcomes and do not condition on which arm won.
  const actual=read(join(home,'focus',group,'plan-4.json'))
  assert.equal(actual.parent,frozen.key)
  assert.equal(digest(model),digest(actual.model))
  const entries=[],excluded=[]
  for(const [index,task] of db.tasks.entries()){
    const id=label(task),row=rows[index]
    if(!last.unresolved.includes(id))continue
    assert.ok(row.length&&row.every(t=>!t.win))
    const config=db.proofs[index].row.config
    const moves=slate(row,model,config,4,index)
    if(!moves.length){excluded.push(id);continue}
    assert.deepEqual(actual.moves[index],moves[0])
    const {row:original}=source.load(task)
    assert.equal(original.root.hash,db.proofs[index].hash)
    const info={id,stage:task.stage,i:task.i,index,players:config.sides,
      rootActions:original.trace.length,origin:task.origin,count:moves.length,menu:digest(moves)}
    entries.push({info,moves,row,config})
  }
  assert.equal(entries.length+excluded.length,last.remaining)
  return {group,db,entries,excluded,key:frozen.key}
}

export async function pair(inputs,{threads=6,verify=false}={}){
  const {group,entries,excluded,key}=inputs,db=isolated(inputs.db,{threads,verify})
  const folder=join(dir,'paired',group)
  const unlock=verify?()=>{}:lock(folder)
  try{
    const schedule=entries.map(({info,moves})=>{
      const random=draw(moves,info.origin)
      return {...info,draw:random,ranked:moves[0],random:moves[random]}
    })
    const plan={source:version([import.meta.url,'mistvale-evolution-rank-candidates.mjs']),
      cohort:group,salt,key,engine:db.identity,excluded,schedule}
    write(folder,'plan',plan,verify)
    const jobs=schedule.flatMap(t=>[t.ranked,t.random].map(m=>({
      job:db.job(t.index,m.program),cost:t.rootActions
    })))
    const games=await db.run(jobs,existsSync(join(folder,'outcomes.json')))
    const rows=schedule.map(({ranked,random,...info},j)=>{
      const a=games[2*j],b=games[2*j+1]
      assert.deepEqual(a.program,ranked.program)
      assert.deepEqual(b.program,random.program)
      assert.equal(a.combat,b.combat)
      assert.equal(a.seat,b.seat)
      assert.equal(a.stream,0)
      assert.equal(b.stream,0)
      assert.equal(label(a),info.id)
      assert.equal(label(b),info.id)
      return {...info,ranked:[compact(a)],random:[compact(b)]}
    })
    const report={key:digest(plan),rows}
    write(folder,'outcomes',report,verify)
    const wins=k=>rows.filter(t=>t[k][0].win).map(t=>t.id)
    console.log(JSON.stringify({group,maps:rows.length,excluded,candidates:rows.reduce((a,t)=>a+t.count,0),
      ranked:wins('ranked'),random:wins('random'),same:rows.filter(t=>t.ranked[0].hash===t.random[0].hash).length}))
    return {db,report,plan}
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  const pilot=await seed()
  for(const group of v.group?.split(',')??cohorts)await pair(await prepare(group,pilot),v)
}
