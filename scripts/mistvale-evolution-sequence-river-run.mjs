// No support for changing weights, seeds, opponents or the stopping rule.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {registered,freeze,smoke} from './mistvale-evolution-sequence-river-plan.mjs'
import {environment,playArm,validateArm,pair} from './mistvale-evolution-sequence-river-game.mjs'
import {complete} from './mistvale-evolution-sequence-river-report.mjs'

const url=new URL(import.meta.url),tag='sequence-river/'
const arms=['control','candidate']
const path=(db,i,arm)=>join(db.folder,'games',i+'-'+arm+'.json.gz')
function jobs(db,pilot=false){
  return db.plan.pairs.flatMap((t,i)=>pilot&&!smoke(t)?[]:arms.map(arm=>({i,arm})))
}
function get(M,db,i,arm,replay=false){
  const record=packed(path(db,i,arm))
  assert.equal(record.key,db.key)
  assert.equal(record.hash,digest([db.key,i,arm,record.row]))
  validateArm(M,db.plan,db.plan.pairs[i],arm,record.row,replay)
  return record.row
}
if(workerData?.startsWith?.(tag)){
  const db=registered()
  assert.equal(workerData,tag+db.key)
  const {M}=environment(true)
  await batch(url,workerData,null,({i,arm})=>{
    const task=db.plan.pairs[i],file=path(db,i,arm)
    assert.ok(task&&arms.includes(arm)&&!existsSync(file))
    const row=JSON.parse(JSON.stringify(playArm(M,db.plan,task,arm)))
    validateArm(M,db.plan,task,arm,row,true)
    const hash=digest([db.key,i,arm,row])
    compress(file,{key:db.key,hash,row})
    return hash
  })
}
export function status(db){
  const files=join(db.folder,'games')
  const seen=existsSync(files)?new Set(readdirSync(files)):new Set()
  const count=pilot=>jobs(db,pilot).filter(t=>seen.has(t.i+'-'+t.arm+'.json.gz')).length
  return {key:db.key,folder:db.folder,maps:db.plan.maps.length,total:db.plan.pairs.length*2,
    saved:count(false),pilot:count(true),smokeSealed:existsSync(join(db.folder,'smoke.json')),
    nativeSmoke:existsSync(join(db.folder,'native-smoke.json')),
    sealed:existsSync(join(db.folder,'summary.json')),locked:existsSync(join(db.folder,'trainer.pid'))}
}
export function inspect(db,{pilot,verify=false,native=false}){
  const {M,restore}=environment()
  try{
    const rows=[]
    for(const [i,task] of db.plan.pairs.entries()){
      if(pilot&&!smoke(task))continue
      const games=arms.map(arm=>{
        const r=get(M,db,i,arm,verify||pilot)
        if(native){
          const fresh=playArm(M,db.plan,task,arm)
          assert.equal(digest(fresh),digest(r),'Native controller divergence at '+i+'/'+arm)
        }
        return r
      })
      rows.push(pair(db.plan,task,...games))
    }
    if(pilot){
      assert.equal(rows.length,6)
      const proof={key:db.key,maps:1,games:12,pairs:6,records:digest(rows),commands:rows.reduce(
        (n,r)=>n+r.base.decisions+r.candidate.decisions,0),changed:rows.filter(t=>t.first).length,
        repairs:rows.reduce((n,r)=>n+r.base.repairs+r.candidate.repairs,0),inference:false}
      write(db.folder,'smoke',proof,verify||native)
      if(native)write(db.folder,'native-smoke',proof,verify)
      return proof
    }
    const summary=complete(db.plan,rows)
    write(db.folder,'rows',rows,verify)
    write(db.folder,'summary',summary,verify)
    return summary
  }finally{restore()}
}
export async function run(db,{threads=1,pilot=false,verify=false,native=false}={}){
  assert.ok([1,2].includes(threads))
  if(native)assert.ok(pilot&&!process.execArgv.length&&!process.env.NODE_OPTIONS,'Use native Node for --native-smoke')
  if(verify)return inspect(db,{pilot,verify,native})
  const unlock=lock(db.folder)
  try{
    if(native)return inspect(db,{pilot:true,native:true})
    if(!pilot){
      assert.ok(existsSync(join(db.folder,'native-smoke.json')),'Native smoke check required before full dispatch')
      const pilotProof=inspect(db,{pilot:true,verify:true})
      write(db.folder,'native-smoke',pilotProof,true)
    }
    const pending=[]
    const {M,restore}=environment()
    try{
      for(const t of jobs(db,pilot)){
        if(existsSync(path(db,t.i,t.arm)))get(M,db,t.i,t.arm)
        else pending.push(t)
      }
    }finally{restore()}
    const sealed=existsSync(join(db.folder,pilot?'smoke.json':'summary.json'))
    if(sealed)assert.equal(pending.length,0,'Damaged completed panel')
    if(pending.length)await batch(url,tag+db.key,pending,null,threads)
    return inspect(db,{pilot,verify:sealed})
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{freeze:{type:'boolean'},status:{type:'boolean'},threads:{type:'string'},
    run:{type:'boolean'},smoke:{type:'boolean'},'native-smoke':{type:'boolean'},verify:{type:'boolean'}}})
  assert.equal([v.freeze,v.status,v.run,v.smoke,v['native-smoke']].filter(Boolean).length,1)
  const db=v.freeze?freeze():registered()
  if(v.freeze||v.status)console.log(JSON.stringify(status(db)))
  else console.log(JSON.stringify(await run(db,{pilot:!!(v.smoke||v['native-smoke']),native:!!v['native-smoke'],
    threads:Number(v.threads??1),verify:!!v.verify})))
}
