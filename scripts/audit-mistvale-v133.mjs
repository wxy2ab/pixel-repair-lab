import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {src,sha,rows,output} from './mistvale-parallel.mjs'
import {M,dir} from './mistvale-v133-runtime.mjs'
import {schedule} from './arena-mistvale-v133.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
const file=k=>new URL(k,dir)
const json=k=>JSON.parse(src(file(k+'.json')))
const seeds=new Set(),tiles=new Set()
function mark(r,unique){
  const seed=r.config?.seed??r.seed,terrain=r.terrainHash??r.terrain
  if(unique){
    assert.ok(Number.isInteger(seed)&&!seeds.has(seed),'Repeated seed '+seed)
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!tiles.has(terrain),'Repeated map '+seed)
  }
  if(seed!=null)seeds.add(seed)
  if(terrain)tiles.add(terrain)
}
// Only evaluation panels are new. The value fit intentionally replays
// historical training games. Include all previous arena and selection maps.
for(const sub of ['q-v13/arena','q-v13/macro','q-v13/economy','q-v13/siege',
  'q-v131/arena','q-v131/pilot/arena','q-v131/league','q-v131/air','q-v131/economy',
  'q-v132/train','q-v132/test','q-v132/confirm']){
  const base=file('../'+sub+'/')
  for(const f of readdirSync(base).filter(k=>k.endsWith('.jsonl')))
    for(const t of rows(new URL(f,base)))mark(t,false)
}
const oldMaps=seeds.size
const tournament=src(file('test/controller.js'))
const published=src(new URL('../games/mistvale/v133-policy.js',import.meta.url))
const call='M.v133Potential(s.side?{...s,side:0}:s,options)'
assert.equal(tournament.replace('=>'+call,'=>({value:'+call+'})'),published)
const response=json('response/metrics')
for(const split of ['train','validation']){
  const p=file('response/'+split+'.jsonl')
  assert.equal(sha(src(p)),response[split].sha)
  for(const row of rows(p))mark(row,true)
}
const fit=json('train/fit'),selection=json('dev/selection')
assert.deepEqual(fit.model,M.v133Weights)
assert.equal(fit.responseSHA256,sha(JSON.stringify(M.v133ResponseWeights)))
assert.deepEqual(selection.cells,M.v133Selection)
for(const row of rows(file('dev/prior.jsonl')))if(!row.seat)mark(row,true)
const data={}
for(const [key,count] of [['test/prior',72],['test/final',72],['head/final',36]]){
  const meta=json(key),path=file(key+'.jsonl'),split=key.split('/')[0]
  const games=rows(path),jobs=schedule(split,count)
  assert.equal(meta.sha,sha(src(path)))
  assert.equal(jobs.length,games.length)
  for(const [j,t] of games.entries()){
    const {seat,config,i,result:r}=t
    assert.deepEqual({i,config,seat},jobs[j])
    assert.match(t.actionsSHA256,/^[a-f0-9]{64}$/)
    if(!seat&&key!=='test/prior')mark(t,true)
    assert.equal(games[j-seat].openingHash,t.openingHash)
    assert.equal(r.winner===null,['draw','timeout'].includes(r.reason))
    if(r.winner!==null)assert.ok(r.city[r.winner].complete&&r.outAt.every((v,k)=>(k===r.winner)===(v===null)))
  }
  data[key]=games
}
const test=json('test/final'),head=json('head/final')
assert.equal(test.model,head.model)
assert.deepEqual(test.paired,paired(data['test/final'],data['test/prior']))
assert.deepEqual(test.report,evaluate(data['test/final']))
// The older metric helper labels opposing seats V12.4. This panel uses
// V13.1 exclusively, so store the fields under generic rival names.
const direct=Object.fromEntries(Object.entries(evaluate(data['head/final'])).map(([k,r])=>{
  const {v124Seats:rivalSeats,v124Wins:rivalWins,v124Rate:rivalRate,...metrics}=r
  return [k,{...metrics,rivalSeats,rivalWins,rivalRate}]
}))
const digest={oldMaps,code:test.model,publishedPolicy:sha(published),prior:json('test/prior').sha,heldOut:test.sha,versus131:head.sha,
  changed:data['test/final'].filter((g,i)=>g.actionsSHA256!==data['test/prior'][i].actionsSHA256).length,
  direct}
output(file('audit.json'),JSON.stringify(digest,null,2)+'\n')
console.log(JSON.stringify({oldMaps,changed:digest.changed,paired:test.paired.all,direct:direct.all}))
