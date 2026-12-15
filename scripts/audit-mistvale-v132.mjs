import {M,dir} from './mistvale-v132-runtime.mjs'
import {output,src,sha} from './mistvale-parallel.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
const url=k=>new URL(k,dir)
const json=k=>JSON.parse(src(url(k+'.json')))
const blocks=p=>src(p).trim().split('\n').map(JSON.parse)
const checked=k=>{
  const f=url(k+'.jsonl')
  assert.equal(sha(src(f)),json(k).sha)
  return blocks(f)
}
const oldSeeds=new Set(),tiles=new Set()
for(const sub of ['q-v13/arena','q-v13/macro','q-v13/economy','q-v13/siege',
  'q-v131/arena','q-v131/pilot/arena','q-v131/league','q-v131/air','q-v131/economy']){
  const base=url('../'+sub+'/')
  for(const k of readdirSync(base).filter(k=>k.endsWith('.jsonl'))){
    for(const t of blocks(new URL(k,base))){
      if(t.config)oldSeeds.add(t.config.seed)
      if(t.terrainHash)tiles.add(t.terrainHash)
    }
  }
}
function reserve(cases){
  for(const item of cases){
    const seed=item.seed??item.config.seed
    assert.ok(!oldSeeds.has(seed)&&!tiles.has(item.terrainHash),'Repeated seed or terrain')
    oldSeeds.add(seed)
    tiles.add(item.terrainHash)
  }
}
const fit=json('train/fit')
assert.equal(fit.sha,sha(src(url('../../../games/mistvale/v132-weights.js'))))
assert.deepEqual(fit.model,M.v132Weights)
for(const name of [fit.model.default,...Object.values(fit.model.cells)])assert.ok(M.v132Names.includes(name))
const prior=checked('train/prior')
reserve(prior)
for(const meta of fit.metadata){
  const k='train/'+meta.arm
  const data=checked(k)
  assert.deepEqual(meta,json(k))
  assert.equal(data.length,fit.maps)
  for(const [i,row] of data.entries()){
    for(const key of ['i','config','seat','openingHash','terrainHash'])assert.deepEqual(row[key],prior[i][key])
    assert.match(row.actionsSHA256,/^[a-f0-9]{64}$/)
    assert.ok(row.result.reason!=='playing'&&Number.isFinite(row.forecast))
    if(!row.changes)assert.equal(row.actionsSHA256,prior[i].actionsSHA256)
  }
}
const drills=[]
for(const p of ['','other-']){
  const k='drills/'+p,data=blocks(url(k+'positions.jsonl')),meta=json(k+'summary')
  assert.equal(sha(src(url(k+'positions.jsonl'))),meta.sha)
  assert.equal(data.length,meta.all.response.maps)
  reserve(data.map(t=>({...t,terrainHash:sha(JSON.stringify(t.tiles))})))
  for(const t of data)for(const v of Object.values(t.items)){
    assert.ok(v.margin.length===6&&v.margin.every(Number.isFinite))
    if(!v.moves.length)assert.deepEqual(v.margin,t.items.hold.margin)
  }
  drills.push(data.length)
}
const first=checked('test/final'),firstBase=checked('test/prior')
reserve(first.filter(t=>!t.seat))
assert.equal(json('test/final').model,sha(src(url('first/v132-weights.js'))))
assert.deepEqual(json('test/final').paired,paired(first,firstBase))
const a=checked('confirm/final'),b=checked('confirm/prior'),final=json('confirm/final'),baseline=json('confirm/prior')
assert.equal(final.model,fit.sha)
assert.deepEqual(final.paired,paired(a,b))
assert.deepEqual(final.report,evaluate(a))
assert.deepEqual(baseline.report,evaluate(b))
reserve(a.filter(t=>!t.seat))
const modes={}
for(const [i,t] of a.entries()){
  const c=t.config
  const x=M.v131Inputs({...c,race:c.races[t.seat]})
  const name=fit.model.cells[fit.model.keys.map(k=>x[k]).join('/')]??fit.model.default
  const g=modes[name]??={games:0,changed:0,orders:0,pairs:0,wins:0,prior:0}
  g.games++
  g.changed+=Number(!!t.changes)
  g.orders+=t.changes
  g.pairs+=t.pairs
  g.wins+=Number(t.result.winner===t.seat)
  g.prior+=Number(b[i].result.winner===t.seat)
  if(name==='prior')assert.equal(t.changes,0)
  if(!t.changes)assert.deepEqual(t,b[i])
}
const files=['routes','potential','value','weights','policy'].map(k=>'../../../games/mistvale/v132-'+k+'.js')
const result={training:{maps:fit.maps,games:fit.games},drills,heldOut:{maps:final.report.all.maps,games:a.length,
  sha:final.sha,reference:baseline.sha},modes,code:sha(files.map(k=>sha(src(url(k)))).join('/'))}
output(url('audit.json'),JSON.stringify(result,null,2)+'\n')
console.log(result)
