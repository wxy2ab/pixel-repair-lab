import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {existsSync,mkdtempSync,readdirSync,readFileSync,realpathSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import test from 'node:test'
import {parentPort,Worker,workerData} from 'node:worker_threads'
import {reserveFinal} from '../scripts/mistvale-evolution-seal.mjs'

function registry(t){
  const root=realpathSync(tmpdir())
  const dir=mkdtempSync(join(root,'mistvale-seal-test-'))
  t.after(()=>{
    assert.equal(dirname(realpathSync(dir)),root)
    rmSync(dir,{recursive:true})
  })
  return join(dir,'registry')
}
const fixture=()=>({settings:{split:'final',seed:0,maps:42,streams:2},
  source:'simulated-engine',candidate:{stage:7,heads:{example:[1,2,3]}},baseline:'mock-baseline'})
const verify={verify:true}

if(workerData?.type==='mock-panel-race'){
  const {gate,dir,name,frozen}=workerData
  // Release both competing writers and their identical retries together.
  if(Atomics.add(gate,0,1)===3){
    Atomics.store(gate,1,1)
    Atomics.notify(gate,1)
  }else assert.notEqual(Atomics.wait(gate,1,0,15000),'timed-out')
  try{parentPort.postMessage({name,entry:reserveFinal(dir,frozen,name)})}
  catch(err){parentPort.postMessage({name,error:err.message})}
}else{
  test('Development panels never create a registry, including in verification mode',t=>{
    const dir=registry(t),frozen=fixture()
    frozen.settings.split='dev'
    reserveFinal(dir,frozen,'first')
    reserveFinal(dir,frozen,'another',verify)
    assert.equal(existsSync(dir),false)
  })

  test('Final verification requires an existing exact binding and never repairs it',t=>{
    const dir=registry(t),frozen=fixture()
    assert.throws(()=>reserveFinal(dir,frozen,'sample',verify),{code:'ENOENT'})
    assert.equal(existsSync(dir),false)
    const entry=reserveFinal(dir,frozen,'sample')
    const path=join(dir,'seed-0.json')
    const digest=createHash('sha256').update(JSON.stringify(frozen)).digest('hex')
    assert.deepEqual(entry,{seed:0,panelName:'sample',digest})
    const previous=statSync(path,{bigint:true})
    assert.deepEqual(reserveFinal(dir,structuredClone(frozen),'sample'),entry)
    assert.deepEqual(reserveFinal(dir,frozen,'sample',verify),entry)
    assert.equal(statSync(path,{bigint:true}).mtimeNs,previous.mtimeNs)
    assert.deepEqual(readdirSync(dir),['seed-0.json'])
    for(const bad of ['{',JSON.stringify({...entry,seed:5})]){
      writeFileSync(path,bad)
      assert.throws(()=>reserveFinal(dir,frozen,'sample',verify))
      assert.throws(()=>reserveFinal(dir,frozen,'sample'))
      assert.equal(readFileSync(path,'utf8'),bad)
    }
  })

  test('Each seed binds the name, policies, engine and full panel settings',t=>{
    const dir=registry(t),frozen=fixture()
    const original=reserveFinal(dir,frozen,'sample')
    for(const change of [
      f=>{f.candidate.heads.example[0]++},f=>{f.source='another engine'},
      f=>{f.settings.maps++},f=>{f.settings.streams++},f=>{f.baseline='other'}
    ]){
      const copy=structuredClone(frozen)
      change(copy)
      for(const opts of [{},verify])assert.throws(()=>reserveFinal(dir,copy,'sample',opts),/already reserved/)
    }
    assert.throws(()=>reserveFinal(dir,frozen,'another'),/already reserved/)
    assert.deepEqual(reserveFinal(dir,frozen,'sample',verify),original)
    const other=fixture()
    other.settings.seed=16383
    assert.equal(reserveFinal(dir,other,'another').seed,16383)
    assert.equal(readdirSync(dir).length,2)
  })

  test('Concurrent reservations publish a single complete record without overwrite',async t=>{
    const dir=registry(t),gate=new Int32Array(new SharedArrayBuffer(8))
    const results=await Promise.all(['A','B','A','B'].map(async name=>{
      const frozen=fixture()
      frozen.candidate.label=name
      const w=new Worker(new URL(import.meta.url),{execArgv:[],
        workerData:{type:'mock-panel-race',dir,gate,name,frozen}})
      try{return (await once(w,'message'))[0]}finally{await w.terminate()}
    }))
    assert.deepEqual(readdirSync(dir),['seed-0.json'])
    const saved=JSON.parse(readFileSync(join(dir,'seed-0.json'),'utf8'))
    assert.equal(results.filter(r=>r.entry).length,2)
    for(const r of results){
      if(r.name===saved.panelName)assert.deepEqual(r.entry,saved)
      else assert.match(r.error,/already reserved/)
    }
    const expected=fixture()
    expected.candidate.label=saved.panelName
    assert.deepEqual(reserveFinal(dir,expected,saved.panelName,verify),saved)
  })
}
