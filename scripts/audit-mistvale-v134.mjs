import {src,output,rows,sha} from './mistvale-parallel.mjs'
import {M,dir} from './mistvale-v134-runtime.mjs'
import {schedule} from './arena-mistvale-v134.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
const url=k=>new URL(k,dir)
const json=k=>JSON.parse(src(url(k+'.json')))
const read=k=>rows(url(k+'.jsonl'))
const seeds=new Set(),terrains=new Set()
function record(t,check){
  const seed=t.config?.seed??t.seed,terrain=t.terrainHash??t.terrain
  if(check){
    assert.ok(Number.isInteger(seed)&&!seeds.has(seed),'Map seed reused '+seed)
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!terrains.has(terrain),'Map geometry reused '+seed)
  }
  if(seed!=null)seeds.add(seed)
  if(terrain)terrains.add(terrain)
}
for(const sub of ['q-v13/arena','q-v13/macro','q-v13/economy','q-v13/siege',
  'q-v131/arena','q-v131/pilot/arena','q-v131/league','q-v131/air','q-v131/economy',
  'q-v132/train','q-v132/test','q-v132/confirm','q-v133/response','q-v133/dev','q-v133/head',
  'q-v133/test','q-v134/duel']){
  const base=url('../'+sub+'/')
  for(const file of readdirSync(base).filter(k=>k.endsWith('.jsonl')))
    for(const t of rows(new URL(file,base)))record(t,false)
}
const oldCount=seeds.size,files={}
const fit=json('league/fit')
assert.deepEqual(fit.model,M.v134Weights)
assert.equal(sha(src(url('league/states.jsonl'))),fit.timing.sampleSHA)
assert.equal(read('league/states').reduce((n,t)=>n+t.obs.length,0),fit.timing.states)
const done=t=>t.result.winner===t.seat
const draw=t=>t.result.reason==='timeout'
function games(split,name,fresh=false){
  const k=split+'/'+name,records=read(k),jobs=schedule(split)
  const meta=json(k),digest=sha(src(url(k+'.jsonl')))
  assert.equal(meta.tag,k)
  assert.equal(meta.opponent,['war','dev'].includes(split)?'v124':'v131')
  assert.equal(meta.maps,new Set(records.map(t=>t.config.seed)).size)
  assert.equal(meta.games,records.length)
  assert.equal(meta.affected,records.filter(g=>g.interventions>0).length)
  assert.equal(digest,meta.sha)
  files[k]=digest
  assert.equal(records.length,jobs.length)
  assert.equal(meta.wins,records.filter(done).length)
  assert.equal(meta.timeouts,records.filter(draw).length)
  for(const [j,t] of records.entries()){
    const {config,seat,i,result:r}=t
    assert.deepEqual({i,config,seat},jobs[j])
    if(records[j-1]?.config.seed===config.seed){
      assert.equal(t.openingHash,records[j-1].openingHash)
      assert.equal(t.terrainHash,records[j-1].terrainHash)
    }else if(fresh)record(t,true)
    assert.match(t.actionsSHA256,/^[a-f0-9]{64}$/)
    assert.equal(r.winner===null,['timeout','draw'].includes(r.reason))
    if(r.winner!==null)assert.ok(r.reason==='expedition'&&r.city[r.winner].complete&&r.outAt.every((x,k)=>(x===null)===(k===r.winner)))
  }
  return records
}
for(const a of fit.names)games('league',a==='base'?'v133':a,a==='base')
for(const a of ['storm','patient'])games('dev',a)
const digest=sha(['duel','siege','weights','policy'].map(f=>src(new URL('../games/mistvale/v134-'+f+'.js',import.meta.url))).join('\n'))
const war=games('war','final',true),base=games('war','v133'),old=games('war','v131')
const head=games('head','final',true),prior=games('head','v133')
const retro=games('replay','final'),previous=read('../q-v133/head/final')
const extension=read('league/extension')
files.extension=sha(src(url('league/extension.jsonl')))
assert.equal(files.extension,json('league/extension').sha)
const extra=extension.filter(g=>g.group==='check'&&g.mode==='normal')
const jobs=schedule('check')
assert.equal(extra.length,jobs.length)
for(const [j,{i,seat,config}] of extra.entries()){
  assert.deepEqual({i,seat,config},jobs[j])
  if(!seat)record(extra[j],true)
  else assert.equal(extra[j-1].openingHash,extra[j].openingHash)
}
assert.equal(sha(src(url('../q-v133/head/final.jsonl'))),json('diagnosis/summary').source)
function transitions(a,b){
  const x=paired(a,b)
  for(const t of [...a,...b])assert.ok(t.result.winner!==null||draw(t),'Unexpected non-timeout draw')
  const count=f=>a.filter((t,i)=>f(t,b[i])).length
  const part=f=>{
    const games=count((g,h)=>f(h))
    const wins=count((g,h)=>f(h)&&done(g)),timeouts=count((g,h)=>f(h)&&draw(g))
    return {games,wins,timeouts,losses:games-wins-timeouts}
  }
  const subset=test=>({games:a.filter(test).length,...Object.fromEntries([['current',a],['prior',b]].map(
    ([key,data])=>[key,{wins:data.filter(g=>test(g)&&done(g)).length,timeouts:data.filter(g=>test(g)&&draw(g)).length}]))})
  const factions=Object.fromEntries([1,4].flatMap(r=>[2,3,4].map(n=>['race'+r+'x'+n,
    subset(t=>t.config.sides===n&&t.config.races[t.seat]===r)])))
  const siege=a.filter(t=>t.attacks>0)
  return {paired:x,factions,volleyGames:siege.length,volleyWins:siege.filter(done).length,
    wins:part(done),timeouts:part(draw),losses:part(h=>!done(h)&&!draw(h)),
    lead:part(t=>draw(t)&&t.result.hp[t.seat]===Math.max(...t.result.hp)),
    dominant:part(t=>draw(t)&&2*t.result.hp[t.seat]>t.result.hp.reduce((n,v)=>n+v,0)),
    eliminated:part(t=>draw(t)&&t.result.outAt[t.seat]!==null),
    totalTimeouts:a.filter(draw).length,meanWins:a.filter(done).reduce((n,t)=>n+t.result.rounds,0)/Math.max(1,a.filter(done).length)}
}
const vs131=games=>Object.fromEntries(Object.entries(evaluate(games)).map(([k,v])=>{
  const {v124Wins:rivalWins,v124Seats:rivalSeats,v124Rate:rivalRate,...metrics}=v
  return [k,{...metrics,rivalWins,rivalSeats,rivalRate}]
}))
const control=read('control')
files.control=sha(src(url('control.jsonl')))
assert.equal(files.control,json('control').sha)
function swap(games,name){
  const boards=control.filter(t=>t.split===name)
  const all=new Map(boards.map(t=>[t.config.seed,t]))
  assert.equal(boards.length,new Set(games.map(t=>t.config.seed)).size)
  const old=games.map(t=>{
    const {config,openingHash,terrainHash,result}=all.get(t.config.seed)
    assert.deepEqual({config,openingHash,terrainHash},{config:t.config,openingHash:t.openingHash,terrainHash:t.terrainHash})
    // The self-play outcome is shared by all seats on the same board.
    return {...t,result}
  })
  return transitions(games,old)
}
const all={oldCount,files,digest,extra:vs131(extra),combined:vs131([...head,...extra]),
  war:{report:evaluate(war),original:evaluate(old),base:evaluate(base),
  vs131:transitions(war,old),vs133:transitions(war,base)},
  head:{report:vs131(head),base:vs131(prior),control:swap(head,'head'),...transitions(head,prior)},
  replay:{report:vs131(retro),base:vs131(previous),control:swap(retro,'replay'),...transitions(retro,previous)}}
assert.equal(all.replay.timeouts.games,150)
if(import.meta.main){
  output(url('audit.json'),JSON.stringify(all,null,2)+'\n')
  console.log('V13.4',oldCount,digest,all.war.vs133.paired.all,all.head.paired.all,all.replay.timeouts)
}
export {all,transitions,vs131,record,read,json,url,swap}
