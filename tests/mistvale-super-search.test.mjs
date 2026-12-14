import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {label} from '../scripts/mistvale-search-data.mjs'
import {search} from '../scripts/mistvale-search-teacher.mjs'
import {makeLesson} from '../scripts/mistvale-search-maps.mjs'
import '../games/mistvale/search-weights.js'
import '../games/mistvale/duel-weights.js'
import '../games/mistvale/super-duel.js'
await import('../games/mistvale/super-ai.js')
const M=globalThis.MV
const opts={super:true,style:'balanced',focus:0,heroMode:'manual'}
const file=name=>new URL('../training/mistvale/search-v1/'+name,import.meta.url)
const info=JSON.parse(readFileSync(file('metrics.json')))
test('all search splits have different seeds and regenerate their stored labels',()=>{
  const seeds=new Set()
  for(const {start,count,name} of info.splits){
    for(let i=0;i<count;i++){
      assert.ok(!seeds.has(start+i))
      seeds.add(start+i)
    }
    if(!name.endsWith('-00.jsonl.gz'))continue
    const bytes=gunzipSync(readFileSync(file(name))).toString().split('\n')
    for(const i of [0,17])assert.deepEqual(JSON.parse(JSON.stringify(label(start+i))),JSON.parse(bytes[i]))
  }
  assert.equal(seeds.size,18000)
  assert.equal(info.holdout.n,2000)
  assert.ok(info.holdout.student.meanRegret<info.holdout.greedy.meanRegret)
  assert.ok(info.byMethod['beam-response'].student.correct>info.byMethod['beam-response'].greedy.correct)
})
test('the student reads no map seed, combat stream or teacher label',()=>{
  const {s}=makeLesson(M,14100000)
  const p=search(M,s).ranked[0]
  const x=M.searchInputs(s,p)
  assert.equal(x.length,M.searchModel.width)
  assert.ok(x.every(Number.isFinite))
  const before=M.searchValue(x)
  s.seed+=25
  s.rng+=255
  p.score=-100
  assert.equal(M.searchValue(M.searchInputs(s,p)),before)
  assert.ok(Math.abs(M.searchBonus(s,p))<=M.searchModel.scale)
  assert.equal(M.searchBonus({...s,side:1},p),0)
  assert.equal(M.searchValue([0]),0)
})
test('the commander can leave an empty keep and select the best final attack',()=>{
  let tested=0,moved=0
  for(let seed=55;seed<200&&tested<12;seed++){
    const {s,meta}=makeLesson(M,seed)
    if(meta.task!=='finish')continue
    const {ranked}=search(M,s)
    if(M.abilities(ranked[0].u).some(id=>M.skills[id].kind==='attack'))continue
    const expected=ranked[0].risk.kill
    const before=structuredClone(s)
    let pick=M.superPlan(s,opts).action
    assert.deepEqual(s,before)
    if(pick.kind==='move'){
      assert.ok(M.act(s,pick))
      moved++
      pick=M.superPlan(s,opts).action
    }
    assert.equal(pick.kind,'attack')
    const u=s.units.find(w=>w.id===pick.id),v=s.units.find(w=>w.id===pick.target)
    assert.equal(v.type,'leader')
    const risk=M.exchangeOdds(u,v,M.preview(s,u.id,v.id,pick.attack))
    assert.ok(Math.abs(risk.kill-expected)<1e-8)
    assert.ok(M.act(s,pick))
    tested++
  }
  assert.ok(tested>=6&&moved>0)
})
