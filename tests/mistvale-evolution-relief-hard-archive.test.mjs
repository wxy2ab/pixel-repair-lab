import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
const root='training/mistvale/evolution/relief-hard/'
const pack=f=>JSON.parse(gunzipSync(readFileSync(root+f+'/2-80.json.gz')))
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const pose='4381fa931a223d6775d613f0a7c736a79e26a4a74d9d3e79229fda713fbf455f',focus='13d838e34ce8dfa9051862a1d87a2447b29ccba4111c7dd3bec7fbc5d7b30529',rush='b29a4bae1e82d4859e5f81fba9bc71195de09a94e0c2309763375c8052f84f54',split='fbb816776a9a33148b6c1614f1a2338b160e8b716fd45297069b5f0e9ca9c8a2'
test('Compare an isolated insertion between the same four shooters and all later guard positions',
  {skip:!existsSync(root+pose+'/summary.json')},()=>{
    const a=pack(pose+'/volley').data,b=pack(pose+'/wall').data
    const shields=b.events.filter(t=>t.reason==='shield')
    const first=shields[0],n=first.offset
    assert.deepEqual(a.trace.slice(0,n),b.trace.slice(0,n))
    assert.deepEqual(a.trace.slice(n,n+5),b.trace.slice(n+1,n+6))
    for(const e of shields){
      const [seat,round,cmd]=b.trace[e.offset-1]
      assert.equal(cmd.kind,'attack');assert.equal(cmd.id,e.protect);assert.equal(e.round,round)
      assert.equal(e.action.kind,'move');assert.notEqual(e.action.id,e.protect)
      assert.deepEqual(b.trace[e.offset],[seat,round,e.action])
      assert.ok(!b.trace.slice(e.offset+1).some(([k,r,a])=>k===seat&&r===round&&a.kind==='move'&&
        (a.id===cmd.id||a.id===e.action.id)))
    }
    assert.equal(shields.length,8)
  })
test('The changed attack order and the original six attacks share the same prefix before the first change',
  {skip:!existsSync(root+focus+'/summary.json')},()=>{
    const a=pack(rush+'/direct').data,b=pack(focus+'/angle').data
    const changed=b.trace.findIndex((t,i)=>JSON.stringify(t)!==JSON.stringify(a.trace[i]))
    assert.equal(changed,2930)
    const attacks=data=>data.trace.filter(([k,r,t])=>k===3&&r===36&&t.kind==='attack'&&t.target===7)
    assert.deepEqual([attacks(a).length,attacks(b).length],[6,5])
    assert.ok(a.result.lordHP[1]>0);assert.equal(b.result.lordHP[1],0)
  })
test('The second detachment uses only legal prefixes from the retained two-phase controller',
  {skip:!existsSync(root+split+'/summary.json')},()=>{
    const parent=pack(focus+'/burst'),dir=root+split+'/'
    const read=f=>JSON.parse(readFileSync(dir+f+'.json'))
    const plan=read('plan'),rows=read('rows')
    assert.equal(hash(plan),split);assert.equal(hash(rows),read('summary').hash)
    for(const [i,r]of rows.entries()){
      const {link,data,log}=pack(split+'/'+r.arm)
      assert.equal(r.parent,parent.link);assert.equal(hash([split,plan.targets[i]]),r.key)
      assert.equal(hash([r.key,data,log]),link)
      assert.deepEqual(data.trace.slice(0,r.split.offset),parent.data.trace.slice(0,r.split.offset))
    }
  })
