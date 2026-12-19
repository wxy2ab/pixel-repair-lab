import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,renameSync,rmSync,rmdirSync,utimesSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {setImmediate as tick,setTimeout as wait} from 'node:timers/promises'
import {reader,release,stats,readSource} from '../scripts/mistvale-evolution-input-cache.mjs'

function scratch(t,capacity){
  const dir=mkdtempSync(join(tmpdir(),'mistvale-input-test-'))
  const url=pathToFileURL(dir+sep),readerForTest=reader(url,capacity)
  const a=new URL('mistvale-probe.mjs',url),b=new URL('mistvale-next.mjs',url)
  t.after(()=>{
    readerForTest.clear()
    for(const f of [a,b])rmSync(f,{force:true})
    rmdirSync(dir)
  })
  return {...readerForTest,a,b,url}
}
test('fresh bytes after identical size and mtime, truncation, rename and deletion',async t=>{
  const {a,b,url}=scratch(t)
  const when=new Date('2020-03-04T12:00:00Z')
  writeFileSync(a,'甲\r\nabc')
  writeFileSync(b,'丙\r\nabc')
  for(const f of [a,b])utimesSync(f,when,when)
  await wait(3200)
  const {read,stats}=reader(url)
  const check=()=>assert.equal(read(a,'utf8'),readFileSync(a,'utf8'))
  check()
  check()
  assert.equal(stats().reused,1)
  const replaceProbe=reader(url)
  replaceProbe.read(a,'utf8')
  for(const text of ['乙\r\nabc','戊\r\nabc','','x'.repeat(70000)+'🚢']){
    writeFileSync(a,text)
    utimesSync(a,when,when)
    check()
  }
  assert.equal(stats().evicted,1)
  assert.equal(stats().volatile,4)
  renameSync(b,a)
  check()
  assert.equal(replaceProbe.read(a,'utf8'),'丙\r\nabc')
  assert.equal(replaceProbe.stats().evicted,1)
  rmSync(a)
  assert.throws(()=>read(a,'utf8'),{code:'ENOENT'})
  assert.equal(stats().active,0)
  writeFileSync(a,'recreated')
  check()
})
test('buffer reads, other encodings and non-URL paths bypass text reuse',t=>{
  const {a,read,stats}=scratch(t)
  writeFileSync(a,'🛶')
  assert.deepEqual(read(a),readFileSync(a))
  assert.equal(read(a,'hex'),readFileSync(a,'hex'))
  assert.equal(read(a,{encoding:'utf8'}),'🛶')
  assert.equal(read(fileURLToPath(a),'utf8'),'🛶')
  assert.equal(stats().active,0)
  const filename=new URL('./mistvale-evolution-input-cache.test.mjs',import.meta.url)
  assert.equal(read(filename,'utf8'),readFileSync(filename,'utf8'))
  assert.equal(stats().active,0)
})
test('capacity is bounded and text is released on the next loop turn',async()=>{
  const {read,stats}=reader(new URL('../scripts/',import.meta.url),1)
  for(const name of ['jobs','toll-eval-control']){
    const url=new URL('../scripts/mistvale-evolution-'+name+'.mjs',import.meta.url)
    assert.equal(read(url,'utf8'),readFileSync(url,'utf8'))
  }
  assert.equal(stats().peak,1)
  await tick()
  assert.equal(stats().active,0)
})
test('jobs.version still hashes the original ordered text and node:fs remains unpatched',async()=>{
  const {version}=await import('../scripts/mistvale-evolution-jobs.mjs')
  const names=['mistvale-evolution-inlet-grid.mjs','mistvale-evolution-jobs.mjs',
    '../games/mistvale/engine.js','mistvale-evolution-inlet-grid.mjs']
  const expected=createHash('sha256').update(JSON.stringify(names.map(name=>
    readFileSync(new URL('../scripts/'+name,import.meta.url),'utf8').replaceAll('\r\n','\n')))).digest('hex')
  const before=stats()
  assert.equal(version(names),expected)
  assert.equal(stats().reads-before.reads,3)
  assert.equal(stats().bypassed-before.bypassed,1)
  assert.notEqual((await import('node:fs')).readFileSync,readSource)
  release()
})
