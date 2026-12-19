import test from 'node:test'
import assert from 'node:assert/strict'
import {recorder} from '../scripts/mistvale-evolution-inlet-lookout-web-runtime.mjs'
import {embed,original,sandbox} from '../scripts/mistvale-evolution-inlet-lookout-web.mjs'

const make=round=>({round,side:0,phase:'playing',config:{sides:3,victory:'eliminate'}})
const T=(zh,en)=>en
function setup(){
  const seen=[]
  const api=recorder({
    gates:[4,7,10],observe:(M,v)=>{seen.push(v.round);return {round:v.round}},
    trajectory:()=>{let prior;return x=>{const old=prior;prior=x.round;return old}},
    predict:(m,x)=>x===undefined?.25:.44
  },{})
  return {...api,seen}
}
test('each driver gets its own history at distinct supported public gates',()=>{
  const {driver,seen}=setup()
  const a=driver(),b=driver()
  for(const r of [1,4,4,5,7,4,7])a.sample(make(r))
  b.sample(make(7))
  assert.deepEqual(seen,[4,7,7])
  assert.deepEqual(a.scores(),[{round:4,p:.25},{round:7,p:.44}])
  b.scores()[0].p=1
  assert.deepEqual(b.scores(),[{round:7,p:.25}])
})
test('nonacting, unsupported and completed boards are ignored',()=>{
  const {driver,seen}=setup(),d=driver()
  for(const change of [{side:1},{config:null},{config:{...make(4).config,stages:[1]}},
    {phase:'lost'},{config:{victory:'leaders',sides:5}},{config:{victory:'quest',sides:2}}])
    d.sample({...make(4),...change})
  assert.deepEqual(seen,[])
})
test('no mid-turn sample on restore or second action, no review before terminal or from another seat',()=>{
  const {driver,seen,ui}=setup()
  const a=make(4)
  ui.open(a)
  const watch=v=>{const d=driver();d.bind(v);d.sample(v);assert.deepEqual(d.scores(),[])}
  watch(a)
  const b=make(7),c=make(7),d=make(10),e={...d,phase:'lost'}
  ui.carry(a,b);watch(b);watch(b)
  ui.carry(b,c);watch(c)
  ui.carry(c,d);watch(d)
  assert.equal(ui.summary(d,T),'')
  ui.carry(d,e)
  assert.deepEqual(seen,[7,10])
  assert.match(ui.summary(e,T),/25\.0%.*44\.0%/)
  assert.equal(ui.summary({...e},T),'')
  const f={...e,ffaId:7}
  ui.carry(d,f)
  assert.equal(ui.summary(f,T),'')
  ui.open(e)
  assert.equal(ui.summary(e,T),'')
})
test('an invalid diagnostic never returns an order or aborts the caller',()=>{
  const {driver}=recorder({gates:[4],observe(){throw Error('Unknown')},trajectory:()=>()=>{}})
  const d=driver()
  assert.equal(d.sample(make(4)),undefined)
  assert.deepEqual(d.scores(),[{round:4,p:null}])
})
test('signed shell keeps the original dispatcher and publishes only a postgame view',()=>{
  const base=original()
  const bundle='const lookoutFactory={load:model=>('+recorder.toString()+')({gates:[]},model)};'
  const {js,html}=embed(base,bundle,{})
  const installed=sandbox(js),old=sandbox(base.kernel)
  assert.equal(old.decide.toString(),installed.decide.toString())
  assert.deepEqual(Object.keys(installed.review),['open','carry','summary'])
  assert.equal(html.split('globalThis.MistvaleShoal.review.summary(s,T)').length,3)
  assert.throws(()=>embed(base,bundle,{trace:[]}))
})
