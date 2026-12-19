import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {healing} from '../scripts/mistvale-evolution-sentry-hard-account.mjs'

const home='training/mistvale/evolution/sentry-hard/'
const opening=home+'cbeae7886f975479c144c7b9e7db44a4acf22c97a80933aa70bf212e799e2d06/'
const late=home+'38bb2a55e8f5f17ad8b412f4f040af7c46a318aef4955b6df478274a8ad9e739/'
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=f=>JSON.parse(readFileSync(f+'.json'))
const pack=f=>JSON.parse(gunzipSync(readFileSync(f+'.json.gz')))
test('Record only actual HP regained on the same unit, not births or full-health users',()=>{
  const a=[{id:1,hp:10},{id:2,hp:17},{id:3,hp:20}]
  const b=[{id:1,hp:23},{id:2,hp:17},{id:3,hp:19},{id:4,hp:50}]
  assert.deepEqual(healing(a,b),{units:1,hp:13,delta:[{id:1,amount:13}]})
})
test('A continuation preserves the exact three-stage opening and has a native win receipt',
  {skip:!existsSync(late+'summary.json')},()=>{
    const rows=read(late+'rows'),plan=read(late+'plan'),s=read(late+'summary')
    assert.equal(hash(plan),s.key)
    assert.equal(hash(rows),s.hash)
    assert.equal(rows.length,8)
    const mother=pack(opening+'salvo/8-92')
    for(const [i,t] of rows.entries()){
      const r=pack(late+t.arm+'/'+t.id)
      assert.equal(hash([s.key,plan.targets[i]]),t.key)
      assert.equal(hash([t.key,r.data,r.log]),r.link)
      assert.equal(t.link,r.link)
      assert.equal(hash(r.data.trace.slice(0,t.prefix.n)),t.prefix.hash)
      if(t.id==='8-92'){
        assert.equal(t.parent,mother.link)
        assert.deepEqual(r.data.trace.slice(0,t.prefix.n),mother.data.trace.slice(0,t.prefix.n))
      }
      if(t.actual.result.win)assert.deepEqual(read(late+'proof-'+t.arm+'-'+t.id),{key:t.key,link:t.link})
    }
    const win=rows.find(t=>t.arm==='recover'&&t.id==='8-92')
    const data=pack(late+'recover/8-92').data
    assert.equal(win.split.offset,2608)
    assert.deepEqual(win.split.after,[1,34,{kind:'order',order:'ward',id:176}])
    assert.equal(mother.data.result.winner,0)
    assert.equal(data.result.winner,1)
    assert.equal(data.result.survivors[1],30)
    assert.deepEqual(data.trace.filter(([k,n,a])=>k===1&&n>=34&&a.kind==='use'&&a.item==='daybreak')
      .map(t=>t[1]),[35,37,41,44])
  })
