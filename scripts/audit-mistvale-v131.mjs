import {M,dir} from './mistvale-v131-runtime.mjs'
import {src,output,sha} from './mistvale-parallel.mjs'
import {checkGames} from './arena-mistvale-v131.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const url=f=>new URL(f,dir)
const json=f=>JSON.parse(src(url(f+'.json')))
const fit=json('league/fit')
assert.equal(fit.sha,sha(src(new URL('../games/mistvale/v131-weights.js',import.meta.url))))
const pilot=json('pilot/fit'),snapshot=src(url('pilot/v131-weights.js'))
assert.equal(sha(snapshot),pilot.sha)
const frozen=JSON.parse(snapshot.split('MV.v131Weights=')[1])
for(const key of ['land','coast']){
  assert.deepEqual(fit[key],pilot[key])
  assert.deepEqual(M.v131Weights[key],frozen[key])
}
const seeds=new Set(),terrain=new Set(),training={}
const read=(root,name)=>{
  const key=root+'/'+name,meta=json(key),text=src(url(key+'.jsonl'))
  assert.equal(sha(text),meta.sha??meta.sha256)
  const data=text.trim().split('\n').map(JSON.parse)
  for(const row of data){
    assert.ok(row.result.reason!=='playing')
    assert.match(row.terrainHash,/^[a-f0-9]{64}$/)
    assert.match(row.actionsSHA256,/^[a-f0-9]{64}$/)
  }
  return data
}
for(const root of ['league','economy','air']){
  let maps=0,games=0
  for(const f of readdirSync(url(root+'/')).filter(f=>f.endsWith('.jsonl')).sort()){
    const key=f.slice(0,-6),data=read(root,key)
    games+=data.length
    for(const group of Object.values(Object.groupBy(data,t=>t.config.seed))){
      const g=group[0]
      assert.ok(!seeds.has(g.config.seed)&&g.config.seed<640000000)
      assert.ok(!terrain.has(g.terrainHash))
      seeds.add(g.config.seed)
      terrain.add(g.terrainHash)
      maps++
      for(const t of group){
        assert.deepEqual(g.config,t.config)
        assert.equal(g.seat,t.seat)
        assert.equal(g.terrainHash,t.terrainHash)
        // The unwrapped Fortress controller does not publish a strategy index.
        if(root==='league')assert.ok(t.turns.every(turn=>turn.length===7&&
          turn.every((v,i)=>Number.isFinite(v)||i===6&&t.arm==='p1'&&v===null)))
      }
    }
    if(root==='league')assert.deepEqual(fit.input.find(d=>d.b===key),json(root+'/'+key))
  }
  training[root]={maps,games}
}
assert.deepEqual(training.league,{maps:fit.maps,games:fit.games})
// Check original model maps too, including both sets of previous arena boards.
for(const folder of ['macro','economy','siege','arena']){
  const p=url('../q-v13/'+folder+'/')
  for(const f of readdirSync(p).filter(f=>f.endsWith('.jsonl'))){
    for(const row of src(new URL(f,p)).trim().split('\n').map(JSON.parse)){
      seeds.add(row.config.seed)
      if(row.terrainHash)terrain.add(row.terrainHash)
    }
  }
}
function arena(split,reference=false){
  const root='arena'+(reference?'/reference':'')
  const games=['duel','three','four'].flatMap(k=>{
    const key=split+'-'+k,panel=json(root+'/'+key),data=read(root,key)
    checkGames(data,split,k,panel.count)
    for(const t of data)if(!reference){
      assert.ok(!seeds.has(t.config.seed),'seed reused')
      assert.ok(!terrain.has(t.terrainHash),'terrain used for development')
      const x=M.v131Inputs({...t.config,race:t.config.races[t.seat]})
      assert.ok(M.v131Names.includes(M.v131Pick(x,M.v131Weights)))
    }
    return data
  })
  if(!reference)for(const g of games){seeds.add(g.config.seed);terrain.add(g.terrainHash)}
  const info=json(root+'/'+split+'-summary')
  assert.deepEqual(info.report,evaluate(games))
  assert.equal(info.sha256,sha(games.map(g=>JSON.stringify(g)+'\n').join('')))
  return {games,info}
}
// Once the pilot informed a new training curriculum, all its maps became
// development data. Their seeds and actual terrain are excluded as well.
for(const p of ['duel','three','four']){
  const old=read('pilot/arena','test-'+p)
  for(const t of old){
    assert.ok(!seeds.has(t.config.seed)&&!terrain.has(t.terrainHash))
  }
  for(const t of old){
    seeds.add(t.config.seed)
    terrain.add(t.terrainHash)
  }
}
const dev=arena('dev'),test=arena('test'),base=arena('test',true)
const previousDev=['duel','three','four'].flatMap(p=>read('pilot/arena','dev-'+p))
assert.equal(previousDev.length,dev.games.length)
for(const [i,t] of dev.games.entries()){
  const c=t.config
  if(c.sides!==2||c.mode!=='war'||c.victory!=='leaders'||!c.townLimits)assert.deepEqual(t,previousDev[i])
}
const comparison=json('arena/test-paired')
assert.equal(comparison.current,test.info.sha256)
assert.equal(comparison.reference,base.info.sha256)
assert.deepEqual(comparison.report,paired(test.games,base.games))
const challenge=read('arena','duel-challenge')
assert.equal(json('arena/duel-challenge').model,fit.sha)
for(const row of challenge)assert.ok(!seeds.has(row.config.seed)&&!terrain.has(row.terrainHash))
const summary={training,model:fit.sha,dev:dev.games.length,test:test.games.length,maps:test.info.report.all.maps,
  challenge:{maps:new Set(challenge.map(t=>t.terrainHash)).size,games:challenge.length},
  current:test.info.sha256,reference:base.info.sha256,digest:test.info.digest}
output(url('audit.json'),JSON.stringify(summary,null,2)+'\n')
console.log(summary)
