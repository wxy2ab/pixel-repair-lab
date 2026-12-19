import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {choose} from '../scripts/mistvale-evolution-beacon-hard-pulse.mjs'
const home='training/mistvale/evolution/beacon-hard/'
const pulse='pulse/b4a7669daab2253cab874a608855bcfa9e61d806b188fea2781a21847adfeb40/'
const control='continuity/c1bee930b2b98d5c0edf8bfbc2cb1ff49daceb15a6f314a70fe5e20684755bb3/'
const carried='carry/61ca8ee9bb96854223f23ad227eb87c4a589646f8728216e04d4b4e1083cc8f9/'
const report='continuity-report/de21f8896028159986c1f46a6dd797f8baec45ba1f2a2a4753e3b4bcfa4344b7/'
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=f=>JSON.parse(readFileSync(home+f+'.json'))
const pack=f=>JSON.parse(gunzipSync(readFileSync(home+f+'.json.gz')))
const sealed=dir=>existsSync(home+dir+'summary.json')
test('A one-time shift retains its full turn and the ordinary campaign keeps its opening',()=>{
  const early=choose({controller:{kind:'shift',start:14},start:10})
  assert.ok(early.every(t=>t.cut===15&&t.blocks[0].start===15))
  const branch=choose({controller:{kind:'ordinary'},start:9})
  for(const t of branch){
    assert.ok(t.blocks.every(b=>b.carry&&!b.sweep))
    assert.equal(t.blocks[0].start,9)
    assert.equal(t.cut,t.blocks[0].span+9)
    if(t.blocks[1])assert.equal(t.blocks[1].start,t.cut)
  }
})
test('Post-game comparison verifies all 70 control and counterfactual fingerprints',
  {skip:!sealed(report)},()=>{
    const summary=read(report+'summary'),rows=read(report+'rows')
    assert.equal(hash(rows),summary.rows)
    assert.equal('continuity-report/'+hash(summary)+'/',report)
    assert.equal(summary.checked,20249)
    const seen=new Set()
    for(const row of rows){
      assert.equal(Object.keys(row.games).length,10)
      for(const entry of Object.values(row.games)){
        const {data,log,link}=JSON.parse(gunzipSync(readFileSync(entry.file)))
        assert.equal(entry.link,link)
        assert.equal(link,hash([entry.key,data,log]))
        assert.equal(data.hash,entry.hash)
        seen.add(data.hash)
      }
    }
    assert.equal(seen.size,summary.uniqueIncludingPrior)
  })
test('Every follow-up preserves the complete selected parent prefix and its proof',
  {skip:!sealed(pulse)},()=>{
    const summary=read(pulse+'summary'),rows=read(pulse+'rows'),plan=read(pulse+'plan')
    assert.equal(summary.key,hash(plan))
    assert.equal(summary.hash,hash(rows))
    assert.equal(rows.length,8)
    for(const [i,t] of rows.entries()){
      const base=t.controller.kind==='shift'?control:carried+'carry-sale/'
      const parent=pack(base+t.id)
      const {link,data,log}=pack(pulse+t.arm+'/'+t.id)
      assert.equal(t.parent,parent.link)
      assert.equal(t.key,hash([summary.key,plan.targets[i]]))
      assert.equal(link,hash([t.key,data,log]))
      assert.equal(t.link,link)
      assert.deepEqual(data.trace.slice(0,t.prefix.n),parent.data.trace.slice(0,t.prefix.n))
      assert.equal(hash(data.trace.slice(0,t.prefix.n)),t.prefix.hash)
      assert.equal(data.trace[t.prefix.n][1],t.start)
      if(t.actual.result.win)assert.deepEqual(read(pulse+'proof-'+t.arm+'-'+t.id),{key:t.key,link})
    }
  })
