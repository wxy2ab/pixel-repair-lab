import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
const root='training/mistvale/evolution/tempo-hard/'
const inputs=['47f471f5fa3559e5716e5b37bc8f9702c81cf19a152db8fa0a943e93565bee59','d09972c7edc5060633354e2598090dc818e20594c0706fd947feb7ca763aff29','16648cb4bd01bce17c6bfcd0d32dc2d93ee7de2d2e1dcd9aed89cc129e6f22cf']
const digest=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=f=>JSON.parse(readFileSync(f+'.json'))
const pack=f=>JSON.parse(gunzipSync(readFileSync(f+'.json.gz')))
const ready=inputs.every(t=>existsSync(root+t+'/summary.json'))
test('Every nested parent is a full archived controller prefix, with its own hash and native victory receipt',
  {skip:!ready},()=>{
    const game=new Map(),sequences=new Set()
    for(const [stage,key] of inputs.entries()){
      const dir=root+key+'/',plan=read(dir+'plan'),rows=read(dir+'rows'),summary=read(dir+'summary')
      assert.equal(digest(plan),key);assert.equal(summary.hash,digest(rows))
      assert.equal(rows.length,[8,4,4][stage])
      for(const [i,t] of rows.entries()){
        const {link,log,data}=pack(dir+t.arm+'/'+t.id)
        assert.equal(digest([key,plan.targets[i]]),t.key)
        assert.equal(digest([t.key,data,log]),link)
        assert.equal(t.link,link)
        assert.equal(digest(data.trace.slice(0,t.prefix.n)),t.prefix.hash)
        if(t.actual.result.win)assert.deepEqual(read(dir+'proof-'+t.arm+'-'+t.id),{key:t.key,link})
        if(t.id==='2-80'&&stage>0){
          const parent=game.get(t.parent)
          assert.ok(parent)
          const n=t.split?.offset??data.trace.length
          assert.equal(digest(parent.trace.slice(0,n)),digest(data.trace.slice(0,n)))
          if(t.split)assert.deepEqual([parent.trace[n],data.trace[n]],[t.split.before,t.split.after])
        }
        assert.ok(!game.has(link))
        game.set(link,data)
        sequences.add(digest(data.trace))
      }
    }
    assert.equal(game.size,16)
    assert.equal(sequences.size,16)
  })
test('The two directional probes moved the same unit at the same command with a different destination',
  {skip:!ready},()=>{
    const load=arm=>pack(root+inputs[1]+'/'+arm+'/2-80').data.trace
    const a=load('near'),b=load('strong')
    const i=a.findIndex((t,j)=>JSON.stringify(t)!==JSON.stringify(b[j]))
    const [first,second]=[a[i],b[i]]
    assert.equal(first[2].kind,'move')
    assert.deepEqual(first.slice(0,2),second.slice(0,2))
    assert.equal(first[2].id,second[2].id)
    assert.equal(second[2].kind,'move')
    assert.notDeepEqual([first[2].x,first[2].y],[second[2].x,second[2].y])
  })
