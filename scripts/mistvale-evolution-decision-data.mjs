// Observe the position immediately before a real substitution is possible.
// Each offer has its own state, including purchases earlier in the same turn.
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {setup} from './mistvale-evolution-horizon-games.mjs'
import {readRows} from './mistvale-evolution-race-data.mjs'
import {state} from './mistvale-evolution-decision-state.mjs'

const revision=version([import.meta.url,...['race-view','race-detail','race-economy','race-data',
  'decision-state','fork-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/decisions',revision)
const tag='decision-data/'+revision
const file=j=>join(dir,'states',j+'.json.gz')
function readState(j,key){
  const {data,link}=packed(file(j))
  assert.equal(link,digest([key,j,data]))
  return {data,link}
}
export function collect(M,record,options){
  const needed=new Map(),data={}
  for(const {round,offset} of Object.values(options))needed.set(offset,round)
  scan(record,({round,offset,view})=>{
    if(!needed.has(offset))return
    assert.equal(round,needed.get(offset))
    data[offset]=state(M,view)
    needed.delete(offset)
  },['turn','recruit','move','economy','hireHero'])
  assert.equal(needed.size,0)
  return data
}
if(workerData?.startsWith?.(tag+'/')){
  const M=runtime(),db=setup(true)
  await batch(new URL(import.meta.url),workerData,null,({key,j,options,terrain,hash,repeat})=>{
    assert.equal(workerData,tag+'/'+key)
    const record=db.get(db.plan.tasks[j])
    assert.equal(record.base.terrain,terrain)
    assert.equal(record.base.hash,hash)
    const data=collect(M,record,options),link=digest([key,j,data])
    if(!existsSync(file(j))){
      assert.ok(!repeat)
      compress(file(j),{link,data})
    }
    assert.equal(readState(j,key).link,link)
    return link
  })
}
function inputs(){
  const {info,rows}=readRows()
  const plan={revision,source:digest(info),count:rows.length}
  return {plan,key:digest(plan),rows}
}
export function load(){
  const {key,rows,plan}=inputs(),info=read(join(dir,'summary.json'))
  assert.deepEqual(read(join(dir,'plan.json')),plan)
  assert.equal(info.key,key)
  for(const [j,row] of rows.entries()){
    const {link,data}=readState(j,key)
    assert.equal(info.links[j],link)
    row.states=data
  }
  return {rows,info}
}
export async function generate({threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=12)
  const release=verify||repeat?()=>{}:lock(dir)
  try{
    const {key,rows,plan}=inputs(),locked=verify||repeat||existsSync(join(dir,'summary.json'))
    write(dir,'plan',plan,locked)
    const jobs=[]
    for(const [j,{q,terrain}] of rows.entries()){
      if(!existsSync(file(j)))assert.ok(!locked)
      if(repeat||!existsSync(file(j)))jobs.push({j,options:q.options,terrain,hash:q.original.hash,key,repeat})
    }
    if(jobs.length)await batch(new URL(import.meta.url),tag+'/'+key,jobs,null,threads)
    let snapshots=0,offers=0,fields
    const links=rows.map(({q},j)=>{
      const {data,link}=readState(j,key)
      snapshots+=Object.keys(data).length
      for(const opt of Object.values(q.options)){
        offers++
        const keys=Object.keys(data[opt.offset]).sort()
        fields??=keys
        assert.deepEqual(fields,keys)
      }
      return link
    })
    const summary={key,snapshots,offers,fields}
    write(dir,'summary',{...summary,links},locked)
    console.log(JSON.stringify({dir,key,snapshots,offers,fields:fields.length}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await generate(v)
}
