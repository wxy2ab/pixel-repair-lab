// Replicate the first training observation on disjoint map batches.
// The player can only condition on the public number of sides. The
// retry queue estimates success per command among previous losses.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,dependencies} from './mistvale-evolution-compass-games.mjs'
import {folder} from './mistvale-evolution-compass-cycle.mjs'
import {run} from './mistvale-evolution-compass-muster-games.mjs'

const revision=version([import.meta.url,...[...dependencies,'compass-games','compass-muster','compass-muster-games',
  'compass-zones','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const sequence=[12,8,9,10,11,13]
export const location=join(home,'muster-series',revision)
const names=['staged','muster','multiplayer','updated']
export function update(rows){
  return Object.fromEntries([2,3,4].map(n=>{
    const all=rows.filter(t=>t.players===n)
    const edits=all.filter(t=>t.before.hash!==t.after.hash)
    const gained=edits.filter(t=>!t.before.win&&t.after.win).length
    const lost=edits.filter(t=>t.before.win&&!t.after.win).length
    const attempts=all.filter(t=>!t.before.win)
    const actions=attempts.reduce((s,t)=>s+t.after.actions,0)
    // Shrink small samples by two 2000-command attempts.
    return [n,{n:all.length,edits:edits.length,gained,lost,actions,attempts:attempts.length,
      use:edits.length>=10&&gained>lost,rate:(gained+.5)/(actions+4000)}]
  }))
}
export function label(rows,policy){
  return rows.map(({players,seat,i,terrain,before,after})=>({players,seat,i,terrain,results:{
    staged:before,muster:after,multiplayer:players>2?after:before,updated:policy[players].use?after:before}}))
}
export function retry(rows,model,budget,mode){
  assert.ok(Number.isSafeInteger(budget)&&budget>0&&['queue','short','updated'].includes(mode))
  const tasks=rows.filter(t=>!t.before.win).map(({i,seat,players,before})=>({
    i,seat,score:mode==='queue'?0:mode==='short'?1/before.actions:model[players].rate}))
  tasks.sort((a,b)=>b.score-a.score)
  const log=[]
  let used=0,wins=0
  for(const t of tasks){
    if(used===budget)break
    const {after}=rows.find(a=>a.i===t.i&&a.seat===t.seat)
    const finished=used+after.actions<=budget
    used=Math.min(budget,used+after.actions)
    if(finished&&after.win)wins++
    log.push({...t,used,finished,win:finished&&after.win})
  }
  return {mode,budget,used,wins,log}
}
export function disjoint(rows,history){
  const seen=new Set(history.map(t=>t.terrain))
  assert.equal(new Set(rows.map(t=>t.terrain)).size,36)
  assert.ok(rows.every(t=>!seen.has(t.terrain)),'Overlapping replication maps')
}
export async function series({count=1,verify=false,threads=2}={}){
  assert.ok(Number.isInteger(count)&&count>0&&count<=sequence.length)
  const history=[],forward=[],sources=[]
  const end=Date.now()+86400000
  for(const index of sequence.slice(0,count)){
    const dir=join(location,String(index))
    const sealed=verify||existsSync(join(dir,'seal.json'))
    const policy=update(history)
    write(dir,'plan',{revision,index,sequence,sources:sources.slice(),policy,primary:'musterVsStaged',
      secondary:'multiplayerVsStaged',dynamic:'updatedVsStaged',budget:25000},sealed)
    if(index===13)while(!existsSync(join(folder,'13','seal.json'))){
      assert.ok(!sealed&&Date.now()<end,'Batch 13 not ready')
      await delay(30000)
    }
    const result=await run({index,threads,verify:sealed||index===12})
    const {summary}=result
    const receipt=join(result.dir,'verified.json')
    if(!existsSync(receipt)){
      assert.ok(!sealed&&index!==12)
      await run({index,threads,repeat:true})
    }
    const proof=read(receipt),rows=read(join(result.dir,'rows.json'))
    assert.equal(proof.hash,digest(summary))
    assert.equal(proof.links.length,summary.gained+summary.lost)
    assert.equal(digest(rows),summary.hash)
    disjoint(rows,history)
    const actual=label(rows,policy)
    const budget=history.length?['queue','short','updated'].map(mode=>retry(rows,policy,25000,mode)):[]
    if(history.length)forward.push(...actual)
    history.push(...rows)
    const next=update(history)
    const metrics={source:digest(summary),proof:digest(proof),key:summary.key,policy,next,
      batch:report(actual,names),forward:forward.length?report(forward,names):null,
      trials:budget.map(({log,...s})=>s),schedule:digest(budget)}
    write(dir,'schedule',budget,sealed)
    write(dir,'summary',metrics,sealed)
    const key=digest(metrics)
    write(dir,'seal',{key},sealed)
    sources.push(key)
    console.log(JSON.stringify({dir,index,key,policy:next,batch:metrics.batch.all.arms,forward:metrics.forward?.all.arms}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  await series({...v,count:Number(v.count??1),threads:Number(v.threads??2)})
}
