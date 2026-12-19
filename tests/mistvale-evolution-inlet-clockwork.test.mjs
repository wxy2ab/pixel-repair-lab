import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {M} from '../scripts/mistvale-free-for-all.mjs'
import {scope,modes} from '../scripts/mistvale-evolution-inlet-clockwork-view.mjs'
import {summarize} from '../scripts/mistvale-evolution-inlet-clockwork-bench.mjs'
import {report} from '../scripts/mistvale-evolution-inlet-clockwork-profile.mjs'

const view=()=>({side:0,ffaId:123,config:{seed:0}})
const entries=()=>[M.stats,M.heroStats,M.heroPassive,M.heroPower,M.explored]
const properties=u=>[M.stats(u),M.heroStats(u,M.baseRank(u)),M.heroPassive(u),M.heroPower(u)]
test('Only synchronous decisions see the temporary wrappers, including exception paths',()=>{
  const saved=entries(),live=view()
  for(const mode of ['ranks','compact']){
    const s=scope(M,mode)
    try{
      assert.deepEqual(entries(),saved)
      assert.throws(()=>scope(M,mode),/already installed/)
      for(const change of [{config:{seed:1}},{side:1},{ffaId:null}]){
        assert.throws(()=>s.call({...live,...change},()=>0),/Invalid protected/)
      }
      assert.throws(()=>s.call(live,()=>Promise.resolve(1)),/synchronous/)
      assert.deepEqual(entries(),saved)
      assert.throws(()=>s.call(live,()=>{
        assert.notEqual(M.stats,saved[0])
        assert.throws(()=>s.close(),/Active decision/)
        assert.throws(()=>s.call(live,()=>0),/Invalid protected/)
        throw Error('interrupted')
      }),/interrupted/)
      assert.deepEqual(entries(),saved)
      assert.equal(s.call(live,()=>3),3)
      assert.deepEqual(entries(),saved)
    }finally{s.close()}
    s.close()
    assert.deepEqual(entries(),saved)
    assert.throws(()=>s.call(live,()=>0),/Invalid protected/)
  }
})

test('Rank, variants and power agree before and after growth and equipment changes',()=>{
  const s=scope(M,'compact'),live=view()
  try{
    for(const side of [0,1]){
      const base={ffa:true,type:'archer',side,id:11,branch:0,xp:0}
      const hero={id:'ryn',origin:79,level:1,xp:0,talents:{}}
      const changes=[{}, {gear:'cloak'}, {training:{attribute:'vigor'}}, {type:'leader'},
        {hero}, {hero:{...hero,level:10,talents:{strength:1}}},
        {hero:{...hero,origin:undefined}}, {hero:{...hero,origin:132},gear:'prism'}]
      for(const change of changes){
        const u={...base,...change},expected=properties(u)
        for(let n=0;n<2;n++){
          assert.deepEqual(s.call(live,()=>properties(structuredClone(u))),expected)
        }
      }
    }
    assert.equal(s.report().bare,4)
    assert.ok(s.report().hits>0)
    assert.ok(s.report().passive>0)
  }finally{s.close()}
})

test('Fog fast path tracks the current mask and bypasses previews and other layers',()=>{
  const runtime=Object.create(M),live={...view(),fog:['010101']}
  let fallback=0,layers=[{w:3,h:2}]
  runtime.mapOf=()=>({layers})
  runtime.explored=()=>{fallback++;return 'native'}
  const s=scope(runtime,'compact')
  try{
    s.call(live,()=>{
      const p={x:0,y:1}
      assert.equal(runtime.explored(live,p),false)
      live.fog[0]='101010'
      assert.equal(runtime.explored(live,p),true)
      assert.equal(runtime.explored(live,{x:3,y:0}),false)
      assert.equal(runtime.explored(live,{x:-1,y:0}),false)
      assert.equal(runtime.explored(live,{x:0,y:2}),false)
      assert.equal(runtime.explored({...live},p),'native')
      assert.equal(runtime.explored(live,{...p,z:1}),'native')
      assert.equal(runtime.explored(live,null),'native')
    })
    layers=[...layers,{w:2,h:1}]
    const check=()=>runtime.explored(live,{x:0,y:0})
    assert.equal(s.call(live,check),'native')
    layers=[{w:2,h:1}]
    assert.equal(s.call(live,check),'native')
    delete live.fog
    assert.equal(s.call(live,check),'native')
    assert.equal(s.report().cell,5)
    assert.equal(fallback,6)
  }finally{s.close()}
})

test('Inclusive profile counts a recursive function once per stack sample',()=>{
  const callFrame={url:'file:///engine.js',functionName:'routes',lineNumber:156}
  const r=report({nodes:[{id:1,callFrame,children:[2]},{id:2,callFrame}],samples:[1,2,2]})
  assert.deepEqual(r.inclusive,[['engine.js:routes:157',3]])
  assert.deepEqual(r.inclusive,r.self)
})

function read(kind,hash){
  const file=new URL('../training/mistvale/evolution/inlet-clockwork/'+kind+'-'+hash+'.json',import.meta.url)
  const r=JSON.parse(readFileSync(file,'utf8'))
  assert.equal(createHash('sha256').update(JSON.stringify(r)).digest('hex'),hash)
  assert.equal(r.split,'search')
  return r
}
test('Pinned SEARCH evidence uses the same sealed trial for profiling and timing',()=>{
  const b=read('benchmark','574cac584baaae47fc04f2b60c7002819b628a54340b8ba2f1aa7973068c700c')
  const p=read('profile','b57db2d5425295cc5e603a1c1966a7229ab55f7428cf622bc69c88b5bfa57972')
  assert.deepEqual(summarize(b.rows),b.summary)
  assert.deepEqual(b.rows.map(t=>t.i),[7515,7420,6651,7155])
  assert.equal(b.rows[0].warmup,true)
  assert.equal(b.rows[0].passes.length,3)
  for(const key of ['i','link','seat','arm','actions'])assert.equal(p[key],b.rows[1][key])
  assert.ok(p.samples>0)
  for(const t of b.rows){
    const order=t.passes.map(a=>a.mode)
    assert.deepEqual(order.slice(0,3).sort(),modes.toSorted())
    if(!t.warmup)assert.deepEqual(order.slice(3),order.slice(0,3).reverse())
    for(const key of ['one','receipt','rng','memory','blocked'])assert.match(t.proof[key],/^[a-f0-9]{64}$/)
    for(const {mode,cache} of t.passes){
      if(mode==='native')assert.equal(cache,null)
      else {
        assert.ok(cache.hits>0)
        assert.equal(cache.cell>0,mode==='compact'&&t.fog!=='off')
      }
    }
  }
  assert.equal(b.rows.filter(t=>!t.warmup).reduce((n,t)=>n+t.actions*t.passes.length,0),7968)
})
