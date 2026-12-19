// Reconcile completed tactical search pages with the full grid. Store
// only the changed rows in each supplement. Reject unverifiable links.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {run as coverage,summarize} from './mistvale-evolution-inlet-coverage.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {grid} from './mistvale-evolution-inlet-purse-data.mjs'

const ids={
  'uncovered-team':'7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0',
  'team-flow':'658671fd86aca157f8692d9c3faf8f2bf68a3f1f400489c298cdab8978ca8e0f',
  'contact-series':'4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7',
  'burst-matches':'25664d1c7a5ac0526a0c785ce76610fb3e925ed69fa7e920397f2b2432d6ebee'
}
const directory=k=>join(home,k,ids[k])
const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
export const root=join(home,'..','inlet-contact-index',revision)
const page=(stream,j)=>(stream==='team-flow'?'visit-':'map-')+j
function count(stream){
  let n=0
  while(existsSync(join(directory(stream),page(stream,n+1)+'.json')))n++
  return n
}

export function combine(row,more){
  const attempts=row.attempts.map(({hash,weight,...source})=>({...source,y:row.traces.find(t=>t.hash===hash)}))
  for(const t of more)assert.equal(t.y.win,t.y.winner===row.seat)
  return {i:row.i,seat:row.seat,...indexSeat([...attempts,...more])}
}
function supplement(records,counts){
  const bySeat=new Map(records.map(t=>[t.i+'/'+t.seat,t]))
  const extras=new Map(),seals={}
  for(const stream of Object.keys(ids)){
    const dir=directory(stream),spec=get(dir,'plan')
    assert.deepEqual([spec.revision,spec.split],[ids[stream],'search'])
    assert.ok(Number.isInteger(counts[stream])&&counts[stream]>=0&&counts[stream]<=spec.jobs.length)
    let chain=digest(spec)
    for(let j=0;j<counts[stream];j++){
      const name=page(stream,j+1),p=get(dir,name),job=spec.jobs[j]
      const i=job.map?.i??job.i,d=join(dir,String(i)),meta=get(d,'plan'),key=digest(meta)
      assert.deepEqual([meta.split,meta.chain,p.chain,p.key],['search',chain,chain,key])
      if(meta.job)assert.deepEqual(meta.job,job)
      const team=stream==='team-flow'
      const map=team?get(join(grid,String(job.index),job.grid),'plan').maps.find(m=>m.i===i):job.map??meta.map
      assert.deepEqual([map.i,team?p.job.i:p.i],[i,i])
      function add(seat,label,y,link){
        const row=bySeat.get(i+'/'+seat)
        assert.ok(row)
        const {one,link:actual}=verified(d,key,map,seat,label)
        assert.deepEqual([actual,terminal(one.data,seat),one.data.repairs],[link,y,[]])
        if(!extras.has(row))extras.set(row,[])
        extras.get(row).push({stream,page:name,label,link,y})
      }
      if(stream==='uncovered-team'||team){
        const trials=team?p.trials:p.labels.map(k=>get(d,k))
        if(!team)assert.equal(digest(trials),p.hash)
        for(const t of trials){
          assert.equal(t.i,i)
          if(team)assert.equal(t.seat,job.seat)
          add(t.seat,t.label,t.after,t.link)
        }
      }else{
        const burst=stream==='burst-matches',rows=burst?p.rows:get(d,'rows')
        if(!burst)assert.equal(digest(rows),p.hash)
        assert.deepEqual(rows.map(t=>t.seat),burst?job.seats:map.seats)
        for(const t of rows){
          assert.equal(t.i,i)
          const old=bySeat.get(i+'/'+t.seat)
          assert.ok(old.attempts.some(v=>v.hash===t.results.base.hash&&v.link===t.links.base&&v.label==='base'))
          // Exposure aliases were already counted. Only real games enter.
          for(const [arm,result] of Object.entries(t.results)){
            if(arm==='base'||t.alias?.[arm])continue
            const {early,out,...y}=result
            add(t.seat,arm,y,t.links[arm])
          }
        }
      }
      chain=digest(p)
    }
    seals[stream]=chain
  }
  const patch=records.filter(r=>extras.has(r)).map(r=>combine(r,extras.get(r)))
  return {seals,patch}
}
export function applyRows(records,patch){
  const changed=new Map(patch.map(t=>[t.i+'/'+t.seat,t]))
  assert.equal(changed.size,patch.length)
  const merged=records.map(t=>{
    const key=t.i+'/'+t.seat
    const r=changed.get(key)
    if(!r)return t
    assert.deepEqual(r.attempts.slice(0,t.attempts.length),t.attempts)
    changed.delete(key)
    return r
  })
  assert.equal(changed.size,0)
  return merged
}
export function readIndex(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(root,key),plan=get(dir,'plan'),summary=get(dir,'summary')
  const source=get(join(home,'..','inlet-coverage',plan.parent),'records')
  const changes=get(dir,'patch'),pending=get(dir,'pending')
  assert.deepEqual([digest(plan),plan.split,summary.key,digest(source),digest(changes),digest(pending)],
    [key,'search',key,plan.source,summary.patch,summary.pending])
  const records=applyRows(source,changes)
  assert.equal(digest(records),summary.records)
  return records
}
export function build(verifyKey){
  if(verifyKey)assert.match(verifyKey,/^[a-f0-9]{64}$/)
  const prior=verifyKey?get(join(root,verifyKey),'plan'):null
  const parent=coverage(prior?.parent),source=get(join(home,'..','inlet-coverage',parent.key),'records')
  assert.equal(digest(source),parent.records)
  const counts=prior?.counts??Object.fromEntries(Object.keys(ids).map(k=>[k,count(k)]))
  const {seals,patch}=supplement(source,counts)
  const plan={revision,ids,split:'search',usage:'offline-only',parent:parent.key,source:parent.records,counts,seals}
  const key=digest(plan),dir=join(root,key)
  if(verifyKey)assert.equal(key,verifyKey)
  const records=applyRows(source,patch),stats=summarize(records)
  const pending=records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const summary={key,counts,baseCounts:parent.baseCounts,patch:digest(patch),records:digest(records),
    pending:digest(pending),stats}
  for(const [k,t] of Object.entries({plan,patch,pending,summary}))save(dir,k,t,!!verifyKey)
  assert.deepEqual(summarize(readIndex(key)),stats)
  return summary
}
async function follow(){
  const done=lock(root)
  try{
    let last=''
    for(;;){
      const counts=Object.fromEntries(Object.keys(ids).map(k=>[k,count(k)]))
      const series=counts['contact-series'],team=counts['team-flow'],duels=counts['burst-matches']
      const checkpoint=[Math.floor(series/18),Math.floor(team/24),duels===26,series===323].join('-')
      if(checkpoint!==last){
        const file='checkpoint-'+checkpoint
        const result=existsSync(join(root,file+'.json'))?get(root,file):build()
        save(root,file,result)
        console.log(JSON.stringify({checkpoint,...result}))
        last=checkpoint
      }
      if(team===72&&duels===26&&series===323)return
      if(!['team-flow','contact-series','burst-matches'].some(k=>alive(directory(k))))return
      await wait(30000)
    }
  }finally{done()}
}
if(import.meta.main){
  if(process.argv[2]==='--follow')await follow()
  else console.log(JSON.stringify(build(process.argv[2])))
}
