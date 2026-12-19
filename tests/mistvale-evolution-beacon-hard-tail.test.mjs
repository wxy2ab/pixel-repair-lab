import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {postpone} from '../scripts/mistvale-evolution-beacon-hard-tail.mjs'
const home='training/mistvale/evolution/beacon-hard/'
const control='continuity/c1bee930b2b98d5c0edf8bfbc2cb1ff49daceb15a6f314a70fe5e20684755bb3/'
const folder='tail/118ac888ea04a54d458f41d9ca72fad48307d41a8a3a1ac0da969798be65a70e/'
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=f=>JSON.parse(readFileSync(home+f+'.json'))
const pack=f=>JSON.parse(gunzipSync(readFileSync(home+f+'.json.gz')))

test('Postpone the economic tail until the original end command, then forward that same end',()=>{
  const original=[{kind:'move'},{kind:'attack'},{kind:'end'}]
  let i=0,j=0
  const resume=postpone({next:()=>original[i++]},(live,end)=>{
    assert.deepEqual(live,{step:2,gold:5})
    assert.equal(end,original[2])
    return {next:v=>j++?end:{kind:'economy',gold:v.gold}}
  })
  assert.equal(resume.next({step:0}),original[0])
  assert.equal(resume.next({step:1}),original[1])
  assert.equal(j,0)
  assert.deepEqual(resume.next({step:2,gold:5}),{kind:'economy',gold:5})
  assert.equal(resume.next({step:3}),original[2])
  assert.equal(i,3)
  assert.equal(j,2)
})
test('Additional orders are contiguous before the real end of each turn',
  {skip:!existsSync(home+folder+'summary.json')},()=>{
    const plan=read(folder+'plan'),rows=read(folder+'rows'),summary=read(folder+'summary')
    assert.equal(hash(plan),summary.key)
    assert.equal(hash(rows),summary.hash)
    assert.equal(rows.length,14)
    for(const t of rows){
      const {data,log,link}=pack(folder+t.arm+'/'+t.id)
      const ref=pack(control+t.id).data
      assert.equal(link,t.link)
      assert.equal(link,hash([t.key,data,log]))
      const n=t.first??data.trace.length
      assert.deepEqual(data.trace.slice(0,n),ref.trace.slice(0,n))
      if(t.first!==null)assert.equal(ref.trace[n][2].kind,'end')
      const controlled=new Set(data.events.filter(e=>e.stage==='beacon').map(e=>e.offset))
      for(const index of controlled){
        const a=data.trace[index],b=data.trace[index+1]
        assert.equal(a[0],b[0])
        assert.equal(a[1],b[1])
        assert.ok(controlled.has(index+1)||b[2].kind==='end')
      }
      if(t.controller.kind==='shift'){
        const first=ref.trace.findIndex(([k,r,a])=>r===t.controller.start&&k===ref.trace[t.prefix.n][0]&&a.kind==='end')
        assert.ok(first>t.prefix.n&&first<=n)
      }
      if(t.actual.result.win)assert.deepEqual(read(folder+'proof-'+t.arm+'-'+t.id),{key:t.key,link})
    }
  })
