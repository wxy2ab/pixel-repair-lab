// Complete the player-only contact proposals. An earlier outcome is reusable
// only at the identical command prefix, with the same order and queue reset.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {evaluate} from './mistvale-evolution-duel-games.mjs'
import {roots} from './mistvale-evolution-duel-pursuit.mjs'
import {aliases,readTrials,summarize} from './mistvale-evolution-contact-trials.mjs'
import {dir as correction,readCorrection} from './mistvale-evolution-contact-correction.mjs'

const revision=version([import.meta.url,...['contact-correction','contact-trials','duel-games',
  'fork-chain','fork-play','runtime','rank-cache','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(correction,'retake',revision)
const tag='contact-retake/'+revision
const file=(folder,j,arm)=>join(folder,'games',j+'-'+arm+'.json.gz')
const names=['reset','one','three','five']
if(workerData===tag+'/play'||workerData===tag+'/repeat'){
  const M=runtime(),repeat=workerData===tag+'/repeat'
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,({record,point,arm,j})=>
    evaluate(M,record,[{point,arm}],file(dir,j,arm),repeat,repeat))
}

function prepare(){
  const fixed=readCorrection(),old=readTrials('hard')
  assert.equal(old.summary.hash,'ccd2488d264529204d3ef2c1e15576a5bbb2de11817eefe25b396077af608f54')
  assert.equal(digest(old.plan),fixed.plan.source.plan)
  assert.equal(digest(old.rows.map(r=>r.proposal)),fixed.plan.source.proposals)
  const records=new Map(roots().rows.map(r=>[r.id,r]))
  const tasks=[],jobs=[],rows=[]
  for(const [j,r] of old.rows.entries()){
    const {id,seat}=r,record=records.get(id),proposal=fixed.proposals[j]
    assert.deepEqual(fixed.plan.tasks[j],[id,record.base.hash])
    assert.equal(j,r.j)
    assert.equal(record.proof.row.seat,seat)
    assert.equal(record.base.terrain,r.terrain)
    assert.deepEqual(terminal(record.base,seat),r.original)
    const row={...r,proposal,links:{},results:{},sources:{}}
    rows.push(row)
    if(!proposal)continue
    const previous=r.proposal.point,{point}=proposal
    const prefix=({offset,round,original,context})=>({offset,round,original,context})
    assert.deepEqual(prefix(point),prefix(previous))
    assert.deepEqual(Object.keys(point.options),names)
    assert.deepEqual(aliases(previous),r.aliases)
    const oldByOrder=new Map()
    for(const arm of new Set(Object.values(r.aliases)))
      oldByOrder.set(digest(previous.options[arm]),arm)
    row.aliases=aliases(point)
    for(const arm of new Set(Object.values(row.aliases))){
      const order=point.options[arm],prior=oldByOrder.get(digest(order))
      assert.equal(order.length,1)
      if(prior)assert.deepEqual(previous.options[prior],order)
      const source=prior?'original':'retake'
      row.sources[arm]={source,arm:prior??arm}
      tasks.push({id,j,arm,order,source,prior:prior??null})
      if(!prior)jobs.push({record,point,arm,j})
    }
  }
  assert.deepEqual(jobs.map(t=>[t.record.id,t.arm]),[
    ['2-26','one'],['2-68','one'],['3-67','three'],['3-120','one'],['7-87','one']])
  const plan={revision,group:'hard',previous:digest(old.summary),correction:digest(fixed.summary),tasks}
  return {plan,old,rows,records,jobs}
}

// The original content link hashes the complete source menu. Keep that
// link intact and independently check the trace against the corrected menu.
function complete({plan,old,rows,records,jobs}){
  const load=(j,arm)=>{
    const row=rows[j],ref=row.sources[arm]
    const folder=ref.source==='original'?old.dir:dir
    const saved=packed(file(folder,j,ref.arm))
    assert.equal(saved.link,row.links[arm])
    assert.equal(saved.link,digest([saved.input,saved.data]))
    return saved.data
  }
  for(const r of rows){
    if(!r.proposal)continue
    const {id,j,seat,proposal:{point}}=r,record=records.get(id)
    for(const arm of names){
      const alias=r.aliases[arm],ref=r.sources[arm]=r.sources[alias]
      if(arm===alias){
        const reused=ref.source==='original',prior=old.rows[j]
        const origin=reused?prior.proposal.point:point
        const path=file(reused?old.dir:dir,j,ref.arm)
        const saved=evaluate(null,record,[{point:origin,arm:ref.arm}],path,true)
        if(reused){
          assert.equal(saved.link,prior.links[ref.arm])
          assert.deepEqual(saved.result,prior.results[ref.arm])
        }
        r.links[arm]=saved.link
        r.results[arm]=saved.result
        const data=load(j,arm)
        assert.deepEqual(validate(record.base,seat,point,arm,data),saved.result)
      }else{
        assert.deepEqual(point.options[alias],point.options[arm])
        r.links[arm]=r.links[alias]
        r.results[arm]=r.results[alias]
      }
    }
  }
  const fresh=jobs.map(({record:{id},j,arm})=>({id,j,arm,link:rows[j].links[arm],...rows[j].results[arm]}))
  const wins=names.slice(1).flatMap(arm=>rows.filter(r=>r.results[arm]?.win)
    .map(r=>({id:r.id,arm,link:r.links[arm],action:r.proposal.point.options[arm][0],...r.results[arm]})))
  const stats=summarize(rows),before=old.summary.recovered
  const summary={plan:digest(plan),hash:digest(rows),...stats,
    fresh,reused:plan.tasks.length-fresh.length,wins,
    previous:before,gained:stats.recovered.filter(id=>!before.includes(id)),
    lost:before.filter(id=>!stats.recovered.includes(id)),
    historical:[...new Set([...before,...stats.recovered])],
    confirmed:fresh.filter(r=>r.win).map(({id,arm,link})=>({id,arm,link}))}
  return {dir,plan,rows,summary,load}
}
function check(db){
  assert.deepEqual(read(join(dir,'plan.json')),db.plan)
  assert.equal(digest(packed(join(dir,'rows.json.gz'))),db.summary.hash)
  assert.deepEqual(read(join(dir,'summary.json')),db.summary)
  return db
}
export function readRetake(){
  return check(complete(prepare()))
}
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  const inputs=prepare(),locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',inputs.plan,locked)
    const pending=inputs.jobs.filter(({j,arm})=>!existsSync(file(dir,j,arm)))
    if(locked)assert.equal(pending.length,0)
    console.log(JSON.stringify({dir,pending:pending.length,threads}))
    await batch(new URL(import.meta.url),tag+'/play',pending,null,threads)
    const db=complete(inputs)
    if(!locked||repeat){
      const wins=inputs.jobs.filter(({j,arm})=>db.rows[j].results[arm].win)
      const replayed=await batch(new URL(import.meta.url),tag+'/repeat',wins,null,threads)
      for(const [i,{j,arm}] of wins.entries()){
        assert.equal(replayed[i].link,db.rows[j].links[arm])
        assert.deepEqual(replayed[i].result,db.rows[j].results[arm])
      }
    }
    const path=join(dir,'rows.json.gz')
    if(!locked&&!existsSync(path))compress(path,db.rows)
    assert.equal(digest(packed(path)),db.summary.hash)
    write(dir,'summary',db.summary,locked)
    return check(db)
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  const {summary}=await run({...values,threads:Number(values.threads??2)})
  console.log(JSON.stringify(summary))
}
