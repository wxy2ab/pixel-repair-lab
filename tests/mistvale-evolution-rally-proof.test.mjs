import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const dir='training/mistvale/evolution/rally/216ec5c3c4610c7c0b98c38e8b0e19eddf924295afbb39c27c00d82e19bbdc87/'
const skip=!existsSync(dir+'step-3.json')
const trace=(arm,id)=>JSON.parse(gunzipSync(readFileSync(dir+arm+'/'+id+'.json.gz'))).data.trace
const rows=()=>JSON.parse(readFileSync(dir+'step-3.json')).rows
test('Same public formation, only two matching item commands differ', {skip},()=>{
  const a=trace('step-3-0','6-90'),b=trace('step-3-3','6-90')
  assert.equal(b.length,269)
  for(let i=0;i<b.length;i++){
    if(i===231||i===232){
      const field=i===231?'type':'item'
      assert.equal(a[i][2][field],'trueglass')
      assert.equal(b[i][2][field],'prism')
      assert.deepEqual({...a[i][2],[field]:'prism'},b[i][2])
    }else assert.deepEqual(a[i],b[i])
  }
  const r=rows().filter(r=>r.id==='6-90')
  assert.deepEqual(r.find(t=>t.arm==='step-3-0').hits.map(h=>h.left),[39,21,0,34,14,3])
  assert.deepEqual(r.find(t=>t.arm==='step-3-3').hits.map(h=>h.left),[39,21,0,30,10,0])
})
test('Separate order changes and the combined branch agree through the first decision',{skip},()=>{
  const all=rows().filter(r=>r.id==='3-49')
  const branches=['step-1-5','step-2-0','step-2-1','step-2-2'].map(a=>all.find(r=>r.arm===a))
  assert.deepEqual(branches.map(r=>r.hits.at(-1).left),[8,1,8,0])
  assert.deepEqual(branches.map(r=>r.actual.result.win),[false,false,false,true])
  const original=trace(branches[0].arm,'3-49')
  for(const t of branches.slice(1)){
    assert.deepEqual(trace(t.arm,'3-49').slice(0,819),original.slice(0,819))
  }
})
