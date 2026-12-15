// Audit complete rollouts before creating paired panels or aggregating rates.
import assert from 'node:assert/strict'
import {dir,schedule,faction} from './mistvale-v12d-maps.mjs'
import {M} from './mistvale-v12d-runtime.mjs'
import {rows,sha,src,output} from './mistvale-parallel.mjs'
const file=f=>new URL(f,dir),json=key=>JSON.parse(src(file(key+'.json')))
const fit=json('fit')
assert.equal(fit.modelSHA256,sha(JSON.stringify(M.v12dModel)))
assert.equal(fit.trainerSHA256,sha(src(new URL('train-mistvale-v12d.mjs',import.meta.url))))
for(const [name,digest] of Object.entries(fit.hashes)){
  assert.equal(digest,sha(src(file(name+'.jsonl'))),name+' training data')
}
const boards=new Map(),terrain=new Set(),sets={}
const key=t=>[t.config.seed,t.seat].join('/')
const fixtures=Object.fromEntries(['train','test'].map(tag=>[tag,new Map(schedule(tag).map(t=>[key(t),t]))]))
function signature(tag,pool){
  const files=['units','economy','engine','v11-command','v11-weights','v11-policy','v12-budget',
    'v12-fronts','v12b-policy','v12-balance','v12-marshal','v12-marshal-weights','v12c-policy','v12-triad']
  if(tag==='learn')files.push(pool==='sea'?'v12-shoal':'v12-dusk')
  if(tag==='test')files.push('v12-shoal','v12-dusk','v12d-weights','v12d-policy')
  const adapter=pool==='duel'?'mistvale-league.mjs':'mistvale-free-for-all.mjs'
  return sha(['league-mistvale-v12d.mjs','mistvale-v12d-maps.mjs',adapter,...files.map(n=>'../games/mistvale/'+n+'.js')]
    .map(f=>sha(src(new URL(f,import.meta.url)))).join('-'))
}
for(const name of ['core-multi','learn-sea','learn-dusk','baseline-duel','baseline-multi','test-duel','test-multi']){
  const [stage,pool]=name.split('-'),train=stage==='core'||stage==='learn',meta=json(name)
  const tag=train?'train':'test'
  const source=file(name+'.jsonl'),data=rows(source)
  assert.equal(sha(src(source)),meta.sha256)
  assert.equal(signature(stage,pool),meta.digest,name+' code stamp')
  if(train)assert.equal(fit.hashes[name],meta.sha256)
  assert.equal(data.length,meta.count)
  const lookup=sets[name]=new Map()
  for(const r of data){
    const {config,i,label,group,seat,turns,openingHash,terrainHash,actionsSHA256,result,x,plan}=r
    const id=key(r),fixture=fixtures[tag].get(id)
    assert.deepEqual({label,i,config,seat,group},fixture)
    for(const h of [openingHash,terrainHash,actionsSHA256])assert.match(h,/^[0-9a-f]{64}$/)
    if(!boards.has(config.seed)){
      assert.ok(!terrain.has(terrainHash),'Overlapping terrain')
      terrain.add(terrainHash)
      boards.set(config.seed,[tag,openingHash,terrainHash])
    }
    assert.deepEqual(boards.get(config.seed),[tag,openingHash,terrainHash])
    const n=config.sides??2
    assert.ok(turns.length===n&&turns.every(t=>t>0)&&result.commands.every(k=>k>0))
    assert.ok(x.length===21&&x.every(Number.isFinite)&&x[20]===faction(config,seat))
    const w=result.winner
    assert.equal(w===null,['draw','timeout'].includes(result.reason))
    if(w!==null){
      assert.ok(Number.isInteger(w)&&w>=0&&w<n)
      if(n>2){
        assert.ok(result.city[w].complete)
        assert.ok(result.outAt.every((v,j)=>(v===null)===(j===w)))
      }
    }
    assert.ok(!lookup.has(id+'/'+plan))
    lookup.set(id+'/'+plan,r)
  }
}
const test=[],baseline=[],older=[]
for(const fixture of schedule('test')){
  const duel=fixture.group==='duel',id=key(fixture),pool=duel?'duel':'multi'
  const live=sets['test-'+pool].get(id+'/release')
  const prior=sets['baseline-'+pool].get(id+'/prior')
  const expected=fixture.group==='unchanged'?'prior':duel?
    (live.x[20]===4&&M.v12dModel.duel[live.x[3]?'full':'other'].includes(fixture.config.townLimits?.actions||0)?'column':'v12b'):
    M.v12dChoice(live.x,M.v12dModel[fixture.group])
  assert.equal(live.selected,expected)
  const b=duel?sets['baseline-duel'].get(id+'/v12b'):prior
  if(fixture.group==='unchanged')assert.equal(prior,undefined)
  else{
    assert.deepEqual(live.x,prior.x)
    assert.deepEqual(live.x,b.x)
    if(live.selected==='prior'||live.selected==='v12b')assert.equal(live.actionsSHA256,b.actionsSHA256)
  }
  test.push(live)
  baseline.push(b??{...live,plan:'prior',reused:true})
  older.push(prior??live)
}
assert.equal(sets['baseline-duel'].size,2*test.filter(t=>t.group==='duel').length)
assert.equal(sets['baseline-multi'].size,test.filter(t=>M.v12dPlans[t.group]).length)
assert.equal(test.length,sets['test-duel'].size+sets['test-multi'].size)
for(const [name,records] of [['test',test],['baseline',baseline]]){
  output(file(name+'.jsonl'),records.map(r=>JSON.stringify(r)).join('\n')+'\n')
}
// Resample by whole map, preserving correlation between physical seats.
const pct=(x,n)=>Math.round(1000*x/n)/10
const won=t=>+(t.seat===t.result.winner)
const opponents=new Map()
const reversed=(t,j)=>t.config.seed+'/'+j
for(const t of test)for(let j=0;j<t.turns.length;j++)if(j!==t.seat){
  const id=reversed(t,j)
  opponents.set(id,(opponents.get(id)??0)+Number(t.result.winner===j))
}
const a=test.map((t,i)=>({
  t,base:baseline[i],c:older[i],n:t.turns.length,r:faction(t.config,t.seat),cfg:t.config
}))
function summarize(part){
  const total=f=>part.reduce((n,r)=>n+Number(f(r)),0)
  const wins=total(g=>won(g.t)),draws=total(g=>g.t.result.winner===null)
  const games=part.length,ref=total(g=>won(g.base)),v11Wins=total(g=>opponents.get(key(g.t)))
  const v11Seats=total(g=>g.n-1)
  const buckets=Object.values(Object.groupBy(part,g=>g.cfg.seed)).map(gs=>[
    gs.length,gs.reduce((n,g)=>n+won(g.t)-won(g.base),0)])
  let seed=862314
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const intervals=[]
  for(let rep=0;rep<3000;rep++){
    let n=0,d=0
    for(let j=0;j<buckets.length;j++){
      const b=buckets[Math.floor(random()*buckets.length)]
      n+=b[0];d+=b[1]
    }
    intervals.push(pct(d,n))
  }
  intervals.sort((a,b)=>a-b)
  return {games,maps:buckets.length,wins,draws,losses:games-wins-draws,
    timeouts:total(g=>g.t.result.reason==='timeout'),rate:pct(wins,games),
    baseWins:ref,baseRate:pct(ref,games),old12cWins:total(g=>won(g.c)),
    gained:total(g=>won(g.t)&&!won(g.base)),lost:total(g=>!won(g.t)&&won(g.base)),
    baseDraws:total(g=>g.base.result.winner===null),gapCI:[intervals[75],intervals[2924]],
    v11Wins,v11Seats,v11Rate:pct(v11Wins,v11Seats),
    deadLord:total(g=>!g.t.result.lordHP[g.t.seat]),baseDeadLord:total(g=>!g.base.result.lordHP[g.t.seat]),
    earlyExits:total(g=>(g.t.result.outAt?.[g.t.seat]??Infinity)<=12),
    baseEarlyExits:total(g=>(g.base.result.outAt?.[g.t.seat]??Infinity)<=12),
    choices:Object.fromEntries(Object.entries(Object.groupBy(part,g=>g.t.selected)).map(([k,v])=>[k,v.length]))}
}
const groups={
  duel:g=>g.n===2,seaDuel:g=>g.n===2&&g.r===4,
  tide3:g=>g.t.group==='tide3',tide4:g=>g.t.group==='tide4',dusk4:g=>g.t.group==='dusk4',
  three:g=>g.n===3,triad:g=>g.n===3&&g.cfg.victory==='eliminate',four:g=>g.n===4,
  changed:g=>!!M.v12dPlans[g.t.group],same:g=>g.t.group==='unchanged'
}
const report={}
for(const [name,filter] of Object.entries(groups)){
  const selected=a.filter(filter)
  const by=report[name]={}
  const one=g=>g.cfg.townLimits?.actions===1,fog=g=>g.cfg.fog==='all'
  for(const [label,f] of Object.entries({
    all:()=>true,one,two:g=>g.cfg.townLimits?.actions===2,open:g=>!g.cfg.townLimits,
    fog,clear:g=>!fog(g),fogOne:g=>fog(g)&&one(g),city:g=>g.cfg.mode==='city',war:g=>g.cfg.mode!=='city',
    leaders:g=>g.cfg.victory==='leaders',eliminate:g=>g.cfg.victory==='eliminate',
    solo:g=>g.t.label==='shoal'||g.t.label==='dusk',cross:g=>g.t.label==='cross',
    ...Object.fromEntries(Array.from({length:6},(_,i)=>['race'+i,g=>g.r===i]))
  })){
    const subset=selected.filter(f)
    if(subset.length)by[label]=summarize(subset)
  }
  const s=by.all
  console.log(name,s.games,s.wins,s.draws,s.baseWins,s.v11Rate,s.gapCI)
}
output(file('evaluation.json'),JSON.stringify(report,null,2)+'\n')

// A separate pressure test holds the Tidekin army fixed. Unlimited maps
// must preserve the full V12.2 command stream, not just the winner.
assert.deepEqual(json('duel-fit').model,M.v12dModel.duel)
const stress=rows(file('stress.jsonl'))
assert.equal(stress.length,100)
for(const {config,baseline:b,test:t,seat,cap} of stress){
  assert.equal(faction(config,seat),4)
  assert.equal(config.fog,'all')
  assert.deepEqual(config.townLimits,cap?{actions:cap,trade:1}:undefined)
  assert.ok([0,1,2].includes(cap))
  assert.ok(!boards.has(config.seed)&&!terrain.has(t.terrain))
  boards.set(config.seed,'stress')
  terrain.add(t.terrain)
  assert.deepEqual([b.terrain,b.opening],[t.terrain,t.opening])
  if(!config.townLimits)assert.deepEqual(b,t)
}
function compare(pairs){
  const flag=(j,f)=>pairs.filter(p=>f(p[j])).length
  return {games:pairs.length,before:flag(0,won),after:flag(1,won),
    draws:flag(1,r=>r.result.winner===null),
    gained:pairs.filter(([a,b])=>won(b)>won(a)).length,lost:pairs.filter(([a,b])=>won(b)<won(a)).length}
}
const caps={}
for(const [k,g] of Object.entries(Object.groupBy(stress,r=>r.cap))){
  assert.equal(g.length,k==='0'?20:40)
  caps[k]=compare(g.map(({seat,baseline,test})=>[{seat,...baseline},{seat,...test}]))
}
// Backtest on archived matched games. The only non-incumbent duel
// branch is the original column driver. No historical game is counted
// as a new test. Guard against any unobserved substitution.
const archived=name=>rows(file('../q-v12c/'+name+'.jsonl'))
const old=archived('baseline-duel'),coast=archived('coast-test')
function backtest(pairs){
  const choices=pairs.map(([b,c])=>{
    assert.deepEqual([b.config,b.seat,b.openingHash],[c.config,c.seat,c.openingHash])
    const {config,seat}=b
    const key=config.fog==='all'?'full':'other'
    const use=faction(config,seat)===4&&M.v12dModel.duel[key].includes(config.townLimits?.actions||0)
    if(use)assert.equal(c.selected??c.plan,'column')
    return [b,use?c:b]
  })
  return {...compare(choices),v12cWins:compare(pairs).after}
}
const regression={
  main:backtest(archived('test-duel').map((c,i)=>[old[i],c])),
  followup:backtest(coast.filter((_,i)=>i%2).map((c,i)=>[coast[i*2],c])),
  stress:caps}
output(file('regression.json'),JSON.stringify(regression,null,2)+'\n')
