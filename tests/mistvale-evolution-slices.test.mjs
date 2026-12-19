import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,realpathSync,rmSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import test from 'node:test'
import {gzipSync} from 'node:zlib'
import {schedule} from '../scripts/mistvale-evolution-arena.mjs'
import {summarize} from '../scripts/mistvale-evolution-arena-stats.mjs'
import {slices} from '../scripts/mistvale-evolution-slices.mjs'
import {digest,read,save} from '../scripts/mistvale-v13-auto-jobs.mjs'

const name='mock-dev'
function temporary(t){
  const parent=realpathSync(tmpdir())
  const root=mkdtempSync(join(parent,'mistvale-slices-'))
  t.after(()=>{
    assert.equal(dirname(realpathSync(root)),parent)
    rmSync(root,{recursive:true})
  })
  return root
}

// Derive only jobs from the scheduler. Outcomes and orders are synthetic.
function game(job){
  const {config,seat,stream,i}=job
  const timeout=config.sides===3&&(seat===-1||seat===0&&stream===0)
  const winner=timeout?null:seat===-1||i%2?0:seat
  const list=f=>config.races.map((_,k)=>f(k))
  const result={winner,reason:timeout?'timeout':'expedition',rounds:timeout?100:10,
    hp:list(k=>timeout?(k===0?60:k===1?40:0):k===winner?80:0),
    outAt:list(k=>(timeout?k<2:k===winner)?null:9),losses:list(()=>1),commands:list(()=>1)}
  return {job,terrain:digest([config.seed]),combat:stream+1,result,
    stats:list(()=>({attacks:1,turns:2,decisions:1,ms:3})),orders:list(k=>[k,1,{kind:'end'}])}
}
function fixture(t,maps=1,streams=1){
  const root=temporary(t),dir=join(root,'evolution-arena',name)
  const settings={maps,streams,seed:2,split:'dev'}
  const frozen={settings,source:digest('mock'),candidate:'v1311',baseline:'v1312'}
  const key=digest(frozen),rows=schedule(settings).map(game)
  const file=i=>join(dir,'games',String(i).padStart(7,'0')+'.json.gz')
  const write=(i,record)=>save(file(i),gzipSync(JSON.stringify(record)))
  save(join(dir,'frozen.json'),frozen)
  const hashes=rows.map((row,i)=>{
    const hash=digest(row)
    write(i,{key,hash,row})
    return hash
  })
  const summary={complete:true,key,settings,candidateHash:digest(frozen.candidate),
    baselineHash:digest(frozen.baseline),records:digest(hashes),...summarize(rows,settings)}
  save(join(dir,'summary.json'),summary)
  return {root,dir,key,rows,file,write,summary,path:join(root,'evolution','slices',name+'.json')}
}

test('slices preserve complete map clusters and same-seat reference endings',t=>{
  const {root,path,summary,rows}=fixture(t,12,2)
  assert.throws(()=>slices(name,{root,verify:true}),{code:'ENOENT'})
  assert.equal(existsSync(dirname(path)),false)
  const report=slices(name,{root})
  assert.deepEqual(read(path),report)
  assert.equal(report.records,summary.records)
  assert.equal(report.all.maps,36)
  assert.equal(report.all.games,216)
  assert.equal(report.referenceGames,72)
  assert.deepEqual(report.all.delta,summary.all.delta)
  assert.deepEqual(report.fullFog.delta,summary.byFog.all.delta)
  assert.equal(report.fullFog.delta.winCI.length,2)
  assert.deepEqual(report.strictEconomy.delta,summary.byTownLimits.strict.delta)
  for(const n of [2,3,4]){
    const group=report.bySides[n]
    assert.equal(group.maps,12)
    assert.equal(group.games,24*n)
    assert.deepEqual(group.delta,summary.bySides[n].delta)
    assert.equal(group.fullFog.maps,4)
    assert.equal(group.fullFog.games,8*n)
    assert.equal(group.fullFog.delta.winCI,null)
    const selected=rows.filter(r=>r.job.config.sides===n&&r.job.config.fog==='all'&&r.job.seat>=0)
    assert.equal(group.fullFog.candidate.wins,selected.filter(r=>r.job.seat===r.result.winner).length)
    assert.equal(group.fullFog.base.wins,n===3?0:8)
    assert.equal(group.strictEconomy.base.timeoutCI,null)
    assert.equal(group.eliminate.games,group.eliminate.maps*2*n)
  }
  const {candidate,base,timeoutReduction}=report.bySides[3]
  assert.deepEqual([base.timeouts,base.activeTimeouts,base.majorityTimeouts],[72,48,24])
  assert.deepEqual([candidate.timeouts,candidate.activeTimeouts,candidate.majorityTimeouts],[12,12,12])
  assert.equal(timeoutReduction,1-12/72)
  assert.equal(report.bySides[2].timeoutReduction,null)
  assert.equal(report.bySides[3].strictCity,null)
  assert.equal(report.bySides[4].fullFogStrict.maps,2)
  assert.deepEqual(slices(name,{root,verify:true}),report)
})

test('changed records, replaced hashes, wrong seats and missing games fail before publication',t=>{
  const {root,key,rows,file,write,path}=fixture(t)
  const row=structuredClone(rows[0]),hash=digest(row)
  const reject=error=>{
    assert.throws(()=>slices(name,{root}),error)
    assert.equal(existsSync(path),false)
  }
  write(0,{key:'mismatched',hash,row})
  reject(/Wrong panel/)
  row.orders[0][2].kind='move'
  write(0,{key,hash,row})
  reject(/Changed game in/)
  write(0,{key,hash:digest(row),row})
  reject(/Changed game manifest/)
  row.orders[0][0]=1
  write(0,{key,hash:digest(row),row})
  reject(/Wrong command counts/)
  row.job.seat=0
  write(0,{key,hash:digest(row),row})
  reject(/Wrong schedule/)
  unlinkSync(file(0))
  reject(/Unexpected game count/)
})

test('recomputation rejects drift in the panel or the derived report without overwriting either',t=>{
  const {dir,root,path,summary}=fixture(t)
  slices(name,{root})
  save(path,{...read(path),records:'tampered'})
  const original=readFileSync(path,'utf8')
  for(const verify of [true,false])assert.throws(()=>slices(name,{root,verify}),/Changed slice report/)
  assert.equal(readFileSync(path,'utf8'),original)
  const file=join(dir,'summary.json')
  summary.all.candidate.wins++
  save(file,summary)
  assert.throws(()=>slices(name,{root,verify:true}),/Changed arena summary/)
  assert.deepEqual(read(file),summary)
  save(file,{...summary,complete:false})
  assert.throws(()=>slices(name,{root}),/Incomplete panel/)
  save(file,summary)
  const frozen=join(dir,'frozen.json')
  save(frozen,{...read(frozen),baseline:'v1310'})
  assert.throws(()=>slices(name,{root}),/Changed frozen panel/)
})

test('reject invalid paths and non-development metadata before opening any games',t=>{
  const root=temporary(t)
  assert.throws(()=>slices('../outside',{root}),assert.AssertionError)
  save(join(root,'evolution-arena',name,'frozen.json'),{settings:{split:'train'}})
  assert.throws(()=>slices(name,{root}),/Only development panels/)
  assert.equal(existsSync(join(root,'evolution')),false)
})
