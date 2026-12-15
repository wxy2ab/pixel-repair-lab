// Check that saved training data, the independent arena and offline inference
// artifacts belong together. Exact replay is also available from the samplers.
import {M,dir} from './mistvale-v13-runtime.mjs'
import {src,rows,sha,output} from './mistvale-parallel.mjs'
import {checkGames,evaluate} from './mistvale-v13-arena-metrics.mjs'
import {gunzipSync} from 'node:zlib'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const path=name=>new URL(name,dir)
const json=name=>JSON.parse(src(path(name+'.json')))
const seeds=new Set(),terrains=new Set(),league={}
for(const stage of ['plain','terrain','squad']){
  const key='micro/'+stage
  const text=gunzipSync(readFileSync(path(key+'.jsonl.gz'))).toString()
  assert.equal(sha(text),json(key).sha)
  for(const row of text.trim().split('\n')){
    const [seed]=JSON.parse(row)
    assert.ok(!seeds.has(seed))
    seeds.add(seed)
  }
}
const boards=seeds.size
for(const folder of ['macro','economy','siege']){
  for(const f of readdirSync(path(folder+'/')).filter(f=>f.endsWith('.jsonl')).sort()){
    const name=folder+'/'+f.slice(0,-6),meta=json(name)
    const text=src(path(folder+'/'+f))
    assert.equal(sha(text),meta.sha??meta.sha256)
    const data=text.trim().split('\n').map(JSON.parse)
    league[name]=data.length
    for(const {config,terrainHash,actionsSHA256,result,steps=[]} of data){
      assert.ok(config.seed<480000000)
      assert.match(actionsSHA256,/^[0-9a-f]{64}$/)
      assert.ok(result.reason!=='playing')
      seeds.add(config.seed)
      if(terrainHash)terrains.add(terrainHash)
      for(const step of steps)assert.ok((step.x??step).every(Number.isFinite))
    }
  }
}
assert.equal(sha(JSON.stringify(M.v13Council)),json('macro/control').sha)
assert.deepEqual(M.v13Model.policy,json('macro/release'))
assert.deepEqual(M.v13Model.combat,json('micro/squad-weights'))
const trained=seeds.size-boards
const arena=split=>['duel','three','four'].flatMap(pool=>{
  const key='arena/'+split+'-'+pool,meta=json(key),data=rows(path(key+'.jsonl'))
  assert.equal(sha(src(path(key+'.jsonl'))),meta.sha256)
  checkGames(data,split,pool,meta.count)
  for(const row of data){
    assert.ok(!seeds.has(row.config.seed),'Seed reused across splits')
    assert.ok(!terrains.has(row.terrainHash),'Terrain reused across splits')
  }
  for(const row of data){seeds.add(row.config.seed);terrains.add(row.terrainHash)}
  return data
})
const dev=arena('dev'),test=arena('test')
const summary=json('arena/test-summary')
assert.deepEqual(summary.report,evaluate(test))
const info={micro:boards,league,generatedTrainingMaps:trained,devGames:dev.length,
  testGames:test.length,testMaps:new Set(test.map(t=>t.config.seed)).size,
  digest:summary.digest,resultsSHA256:summary.sha256}
output(path('audit.json'),JSON.stringify(info,null,2)+'\n')
console.log(info)
