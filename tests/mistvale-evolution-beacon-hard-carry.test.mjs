import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {input,different} from '../scripts/mistvale-evolution-beacon-hard-continuity.mjs'
import {block,guarded} from '../scripts/mistvale-evolution-beacon-hard-carry.mjs'

const home='training/mistvale/evolution/beacon-hard/'
const original='5314e1a084e328caaaf6249e54afcc74e27aa7f995e73dd7bdcc14ffc4593bf6/'
const reference='continuity/c1bee930b2b98d5c0edf8bfbc2cb1ff49daceb15a6f314a70fe5e20684755bb3/'
const carry='carry/61ca8ee9bb96854223f23ad227eb87c4a589646f8728216e04d4b4e1083cc8f9/'
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=f=>JSON.parse(readFileSync(home+f+'.json'))
const pack=f=>JSON.parse(gunzipSync(readFileSync(home+f+'.json.gz')))
const sealed=x=>existsSync(home+x+'summary.json')
test('Worker receives policy parameters and fresh game proof without the previous trace',()=>{
  const proof={row:{seat:0},pool:{}}
  const task={controller:{kind:'branch'},blocks:[block(7,'carry-sale')],parent:'opaque',trace:['secret']}
  const job={proof,base:{trace:['secret']}}
  const t=input({job,task,key:'h',file:'archive'})
  assert.deepEqual(t,{proof,controller:task.controller,blocks:task.blocks,key:'h',file:'archive'})
  assert.equal(JSON.stringify(t).includes('secret'),false)
  for(const setting of ['sale','line']){
    const {carry,...rest}=block(7,'carry-'+setting)
    assert.equal(carry,true)
    assert.equal(rest.sweep,undefined)
    assert.deepEqual(block(7,'cut-'+setting),{...rest,carry:false})
  }
})
test('Prefix comparison includes later seats, long suffixes and the full action',()=>{
  const same=[0,1,{kind:'end'}],x=[1,1,{kind:'attack',id:7,target:4}],y=[1,1,{kind:'attack',id:7,target:6}]
  assert.deepEqual(different([same,x],[same,y]),{offset:1,before:x,after:y})
  assert.deepEqual(different([same],[same,x]),{offset:1,before:null,after:x})
  assert.equal(different([same,x],structuredClone([same,x])),null)
})
test('Only a conditional refill failure releases the rest of its turn',()=>{
  let resets=0
  const ctx={fallback:()=>{resets++;return {next:()=>({kind:'end'})}}}
  const log=[],controller={kind:'shift',start:6}
  const base=v=>({next(){throw Error(v.round===6?'Lost public opportunity':'unexpected')}})
  const start=guarded(ctx,base,controller,log),driver=start({round:6})
  assert.equal(driver.next().kind,'end')
  assert.equal(driver.next().kind,'end')
  assert.equal(resets,1)
  assert.deepEqual(log,[{round:6,reason:'Lost public opportunity'}])
  assert.throws(()=>start({round:7}).next(),/unexpected/)
  assert.throws(()=>guarded(ctx,()=>({next(){throw Error('bad state')}}),controller,log)({round:6}).next(),/bad state/)
})
test('All seven no-op games reproduce the archived trace hash, terminal and exact prefix',{skip:!sealed(reference)},()=>{
  const plan=read(reference+'plan'),rows=read(reference+'rows'),s=read(reference+'summary')
  assert.equal(hash(plan),s.key)
  assert.equal(hash(rows),s.hash)
  assert.equal(rows.length,7)
  assert.deepEqual(s.discrepancies,[])
  for(const [i,t] of plan.targets.entries()){
    const row=rows[i],{data,log,link}=pack(reference+t.id)
    assert.equal(row.key,hash([s.key,t]))
    assert.equal(link,hash([row.key,data,log]))
    assert.equal(row.link,link)
    assert.equal(log.length,0)
    assert.equal(hash(data.trace.slice(0,t.prefix.n)),t.prefix.hash)
    const commands=createHash('sha256')
    for(const entry of data.trace)commands.update(JSON.stringify(entry)+'\n')
    assert.equal(commands.digest('hex'),t.actual.result.hash)
    assert.deepEqual(row.actual,t.actual)
    assert.equal(row.equal,true)
  }
})
test('5-50 cuts the attack pair despite issuing zero additional economy commands',{skip:!sealed(carry)},()=>{
  const root=pack(reference+'5-50'),old=pack(original+'sale/5-50')
  const a=pack(carry+'cut-none/5-50'),b=pack(carry+'cut-sale/5-50')
  const c=pack(carry+'carry-sale/5-50')
  for(const r of [a,b,old]){
    assert.equal(r.log.length,0)
    assert.deepEqual(r.data.trace,old.data.trace)
    assert.deepEqual(r.data.result,old.data.result)
    assert.equal(r.data.result.outAt[0],13)
  }
  assert.equal(root.data.result.outAt[0],20)
  const split=different(root.data.trace,old.data.trace)
  assert.equal(split.offset,648)
  assert.deepEqual(split.before,[0,9,{kind:'move',id:6,x:21,y:3,z:0}])
  assert.equal(root.data.trace[649][2].target,12)
  assert.equal(split.after[2].kind,'bond')
  assert.equal(different(root.data.trace,c.data.trace).after[1],17)
  assert.equal(c.log[0].action.op,'sell')
})
test('Paired comparisons are backed by signed commands and keep the pre-intervention parent',{skip:!sealed(carry)},()=>{
  const plan=read(carry+'plan'),rows=read(carry+'rows'),s=read(carry+'summary')
  assert.equal(hash(plan),s.key)
  assert.equal(hash(rows),s.hash)
  assert.equal(rows.length,35)
  const seen=new Set()
  for(const t of rows){
    const task={...plan.targets.find(x=>x.id===t.id),arm:t.arm,blocks:t.blocks}
    const {data,log,link,releases}=pack(carry+t.arm+'/'+t.id)
    assert.ok(!seen.has(t.arm+'/'+t.id))
    seen.add(t.arm+'/'+t.id)
    assert.equal(t.key,hash([s.key,task]))
    assert.equal(link,hash([t.key,data,log]))
    assert.equal(t.link,link)
    assert.deepEqual(t.releases,releases)
    assert.equal(hash(data.trace.slice(0,t.prefix.n)),t.prefix.hash)
    const root=pack(reference+t.id).data
    if(t.arm.startsWith('carry-')){
      const n=t.first??data.trace.length
      assert.deepEqual(data.trace.slice(0,n),root.trace.slice(0,n))
    }
    if(t.actual.result.win)assert.deepEqual(read(carry+'proof-'+t.arm+'-'+t.id),{key:t.key,link})
  }
})
