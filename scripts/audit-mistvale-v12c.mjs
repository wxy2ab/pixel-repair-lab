// Validate cohorts before computing results. Pair controllers by board and
// physical seat, and resample whole maps for descriptive uncertainty bands.
import assert from 'node:assert/strict'
import {dir,schedule,faction} from './mistvale-v12c-maps.mjs'
import {M} from './mistvale-v12c-runtime.mjs'
import {src,rows,sha,output} from './mistvale-parallel.mjs'

const file=f=>new URL(f,dir)
const json=f=>JSON.parse(src(file(f+'.json')))
const pools=['duel','triad','wide'],bySeed=new Map(),terrain=new Map()
// Recompute the sampling stamp from the shipped files. The baseline
// shares the balance patch but never loads the challenger or its weights.
function samplingDigest(split,pool){
  const adapter=pool==='duel'?'mistvale-league':'mistvale-free-for-all'
  const deps=['units','engine','economy','v11-command','v11-policy','v11-weights','v12b-policy',
    'v12-league','v12-fortress','v12-fronts','v12-league-weights','v12-balance',
    ...split==='baseline'?[]:['v12-tide','v12-triad','v12-marshal'],
    ...split==='test'?['v12-marshal-weights','v12c-policy']:[]]
  const files=['league-mistvale-v12c.mjs','mistvale-v12c-maps.mjs',adapter+'.mjs',
    ...deps.map(n=>'../games/mistvale/'+n+'.js')]
  return sha(files.map(f=>sha(src(new URL(f,import.meta.url)))).join('-'))
}
const fit=json('fit')
assert.equal(fit.modelSHA256,sha(JSON.stringify(M.v12MarshalModel)))
const reserves=file('train-reserves.jsonl')
assert.equal(fit.dataSHA256.reserves,sha(src(reserves)))
const extra=rows(reserves)
const arms=M.v12cPlans.tide.slice(M.v12Plans.tide.length)
const matched=rows(file('train-duel.jsonl')).filter(t=>t.plan==='standard'&&t.x[20]===4)
assert.equal(extra.length,arms.length*matched.length)
for(const [i,r] of extra.entries()){
  const t=matched[Math.floor(i/arms.length)]
  assert.deepEqual([r.pool,r.config,r.seat,r.x,r.openingHash],[t.pool,t.config,t.seat,t.x,t.openingHash])
  assert.equal(r.plan,arms[i%arms.length])
  assert.ok(r.turns.every(n=>n>0))
  assert.match(r.actionsSHA256,/^[a-f0-9]{64}$/)
}
for(const split of ['train','baseline','test']){
  const records=[]
  for(const pool of pools){
    const stem=split+'-'+pool,meta=json(stem)
    const input=file(stem+'.jsonl'),data=rows(input)
    assert.equal(meta.digest,samplingDigest(split,pool),'Sampling code changed: '+stem)
    assert.equal(meta.sha256,sha(src(input)))
    const train=split==='train'
    if(train)assert.equal(fit.dataSHA256[pool],meta.sha256)
    const games=schedule(split).filter(g=>g.pool===pool)
    const jobs=train?games.flatMap(g=>M.v12MarshalOptions(pool,faction(g.config,g.seat))
      .map(plan=>({...g,plan}))):games
    assert.equal(data.length,jobs.length)
    for(const [i,row] of data.entries()){
      const job=jobs[i],{config,seat,result,plan,x,openingHash,terrainHash,turns}=row
      assert.deepEqual([row.pool,row.i,config,seat],[pool,job.i,job.config,job.seat])
      const n=config.sides??2
      const {winner,reason,outAt,city,commands}=result
      assert.ok(turns.length===n&&turns.every(t=>t>0))
      assert.ok(commands.length===n&&commands.every(t=>t>0))
      assert.equal(winner===null,reason==='draw'||reason==='timeout')
      if(winner!==null){
        assert.ok(Number.isInteger(winner)&&winner>=0&&winner<n)
        if(n>2){
          assert.ok(city[winner].complete)
          assert.ok(outAt.every((t,j)=>(t===null)===(j===winner)))
        }
      }
      const race=faction(config,seat),head=pool==='duel'&&race===4?'tide':pool
      if(train)assert.equal(plan,job.plan)
      if(split==='test'){
        assert.equal(x[20],race)
        assert.equal(M.v12MarshalPick(x,head,M.v12MarshalModel[head]),plan)
      }
      const {seed}=config
      for(const h of [terrainHash,openingHash,row.actionsSHA256])assert.match(h,/^[a-f0-9]{64}$/)
      const item=[train,openingHash,terrainHash]
      if(bySeed.has(seed))assert.deepEqual(bySeed.get(seed),item)
      else{
        assert.ok(!terrain.has(terrainHash),'Terrain repeated across openings: '+seed)
        bySeed.set(seed,item)
        terrain.set(terrainHash,seed)
      }
      if(!train)records.push(row)
    }
  }
  if(split!=='train')output(file(split+'.jsonl'),records.map(r=>JSON.stringify(r)).join('\n')+'\n')
}
const baseline=rows(file('baseline.jsonl')),tests=rows(file('test.jsonl'))
assert.equal(baseline.length,tests.length)
const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
const pct=x=>Math.round(x*1000)/10
const won=(r,j)=>+(r.winner===j)
const boards=[]
for(let i=0;i<tests.length;){
  const {config,pool}=tests[i],n=config.sides??2
  const matches=tests.slice(i,i+n)
  for(const [j,t] of matches.entries()){
    const b=baseline[i+j]
    assert.deepEqual([t.config,t.seat,t.openingHash],[b.config,b.seat,b.openingHash])
    assert.equal(t.seat,j)
    if(t.plan==='standard')assert.equal(t.actionsSHA256,b.actionsSHA256)
    t.old=b
  }
  boards.push({config,pool,matches,n})
  i+=n
}
function compare(sub,race=null){
  const b=sub.filter(g=>race===null||g.matches.some(t=>faction(t.config,t.seat)===race))
  const all=b.flatMap(g=>g.matches)
  const players=all.filter(t=>race===null||faction(t.config,t.seat)===race)
  const opponents=all.flatMap(t=>t.turns.flatMap((_,j)=>j!==t.seat&&
    (race===null||faction(t.config,j)===race)?[won(t.result,j)]:[]))
  const flags=players.map(t=>won(t.result,t.seat)),wins=flags.filter(Boolean).length
  const ties=players.filter(t=>t.result.winner===null).length
  const previous=players.map(t=>won(t.old.result,t.seat))
  const deaths=players.map(t=>t.result.lordHP[t.seat]===0?1:0)
  const battle=(games)=>{
    const effects=games.map(t=>t.effect[t.seat])
    const total=k=>effects.reduce((n,f)=>n+f[k],0)
    return {attacks:total('attack'),water:total('water'),shore:total('shore'),
      screen:total('screen'),hires:total('hire'),wind:total('wind'),
      losses:games.reduce((n,t)=>n+t.result.losses[t.seat],0)}
  }
  const entry={maps:b.length,games:players.length,wins,draws:ties,losses:players.length-wins-ties,
    timeouts:players.filter(t=>t.result.reason==='timeout').length,
    v12cPct:pct(avg(flags)),v11Pct:pct(avg(opponents)),v12bPct:pct(avg(previous)),
    v11Seats:opponents.length,v11Wins:opponents.filter(Boolean).length,
    v12bWins:previous.filter(Boolean).length,v12bDraws:players.filter(t=>t.old.result.winner===null).length,
    newWins:flags.filter((v,j)=>v&&!previous[j]).length,lostWins:flags.filter((v,j)=>!v&&previous[j]).length,
    lostLordPct:pct(avg(deaths)),previousLostLordPct:pct(avg(players.map(t=>+!t.old.result.lordHP[t.seat]))),
    current:battle(players),previous:battle(players.map(t=>t.old))}
  // Stratify by army count. On a racial subset every board contributes
  // one challenger and n-1 V11 entries with exactly the same faction.
  if(b.every(g=>g.n===b[0].n)){
    const groups=b.map(g=>{
      let challenger=0,v11=0,prior=0
      for(const t of g.matches){
        if(race===null||faction(t.config,t.seat)===race){
          challenger+=won(t.result,t.seat)
          prior+=won(t.old.result,t.seat)
        }
        if(t.result.winner!==null&&t.result.winner!==t.seat&&
            (race===null||faction(t.config,t.result.winner)===race))v11++
      }
      const count=race===null?g.n:1
      return [(challenger-v11/(g.n-1))/count,(challenger-prior)/count]
    })
    let state=849221
    const next=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
    const ci=[[],[]]
    for(let i=0;i<5000;i++){
      const sum=[0,0]
      for(let j=0;j<b.length;j++){
        const diff=groups[Math.floor(next()*b.length)]
        sum[0]+=diff[0];sum[1]+=diff[1]
      }
      ci.forEach((a,k)=>a.push(pct(sum[k]/b.length)))
    }
    ;[entry.gap11,entry.gap12b]=ci.map(a=>{a.sort((x,y)=>x-y);return [a[125],a[4874]]})
  }
  return entry
}
const report={}
const one=g=>g.config.townLimits?.actions===1
const fog=g=>g.config.fog==='all'
const city=g=>g.config.mode==='city'
for(const [name,pick] of Object.entries({
  duel:g=>g.n===2,triad:g=>g.pool==='triad',three:g=>g.n===3,
  four:g=>g.n===4,threeLeaders:g=>g.n===3&&g.pool==='wide',
  fourSweep:g=>g.n===4&&g.config.victory==='eliminate'
})){
  const sub=boards.filter(pick)
  const groups={all:()=>true,one,fog,city,fogOne:g=>fog(g)&&one(g),fogCity:g=>fog(g)&&city(g)}
  const summary=report[name]={}
  for(const [key,p] of Object.entries(groups)){
    const set=sub.filter(p)
    if(set.length)summary[key]=compare(set)
  }
  summary.race=Array.from({length:6},(_,race)=>compare(sub,race))
  const r=summary.all
  console.log(name,r.wins,r.draws,r.losses,r.v12cPct,r.v11Pct,r.v12bPct,r.gap11)
}
output(file('evaluation.json'),JSON.stringify(report,null,2)+'\n')

// Same contender, same physical seat, same full-strength V11 opponents.
// The additional runs revert the unit stats for everyone simultaneously.
const factors={}
const summarize=g=>({games:g.length,wins:g.filter(t=>t.result.winner===t.seat).length,
  draws:g.filter(t=>t.result.winner===null).length})
const delta=(first,second)=>{
  const win=t=>t.seat===t.result.winner
  return {gained:second.filter((r,i)=>win(r)&&!win(first[i])).length,
    lost:second.filter((r,i)=>!win(r)&&win(first[i])).length}
}
for(const pool of pools){
  const old=rows(file('old-'+pool+'.jsonl'))
  const sea=tests.filter(r=>r.pool===pool&&faction(r.config,r.seat)===4)
  assert.equal(old.length,sea.length*2)
  for(const [j,t] of old.entries()){
    const g=sea[Math.floor(j/2)]
    assert.equal(t.version,j%2?'test':'baseline')
    assert.deepEqual([t.pool,t.config,t.seat,t.terrainHash,t.openingHash],
      [pool,g.config,g.seat,g.terrainHash,g.openingHash])
    assert.ok(t.turns.every(n=>n>0))
    assert.match(t.actionsSHA256,/^[a-f0-9]{64}$/)
    assert.equal(t.result.winner===null,['timeout','draw'].includes(t.result.reason))
  }
  const a=old.filter(t=>t.version==='baseline'),b=old.filter(t=>t.version==='test')
  const c=sea.map(t=>t.old)
  factors[pool]={old12b:summarize(a),old12c:summarize(b),new12b:summarize(c),new12c:summarize(sea),
    rules12b:delta(a,c),rules12c:delta(b,sea),policyOld:delta(a,b),policyNew:delta(c,sea)}
}
output(file('tidekin.json'),JSON.stringify(factors,null,2)+'\n')

// The first 40 Tidekin test fixtures motivated a follow-up study. Report
// the fresh cohort separately, without counting those earlier seats twice.
const coastTrain=file('coast-train.jsonl')
assert.equal(sha(src(coastTrain)),fit.dataSHA256.coast)
const coast=rows(file('coast-test.jsonl'))
assert.equal(coast.length,160)
for(const [sample,arms,lo] of [[rows(coastTrain),4,210000000],[coast,2,240000000]]){
  for(let i=0;i<sample.length;i+=arms){
    const t=sample[i],{config,seat,terrainHash,openingHash,x}=t
    assert.equal(faction(config,seat),4)
    assert.ok(config.seed>=lo&&config.seed<lo+17000000)
    assert.ok(!bySeed.has(config.seed)&&!terrain.has(terrainHash))
    terrain.set(terrainHash,config.seed)
    bySeed.set(config.seed,true)
    for(const g of sample.slice(i,i+arms)){
      assert.deepEqual([g.config,g.seat,g.terrainHash,g.openingHash,g.x],[config,seat,terrainHash,openingHash,x])
      assert.ok(g.turns.every(n=>n>0))
      assert.match(g.actionsSHA256,/^[a-f0-9]{64}$/)
    }
    if(arms===2){
      const next=sample[i+1]
      assert.deepEqual([t.plan,next.plan],['standard','release'])
      assert.equal(next.selected,M.v12MarshalPick(x,'tide',M.v12MarshalModel.tide))
      if(next.selected==='standard')assert.equal(t.actionsSHA256,next.actionsSHA256)
    }
  }
}
const followup={}
for(const [key,filter] of Object.entries({
  all:()=>true,one:g=>g.config.townLimits?.actions===1,full:g=>g.config.fog==='all',
  fullOne:g=>g.config.fog==='all'&&g.config.townLimits?.actions===1,
  ...Object.fromEntries([0,1,2,3,5].map(r=>['vs'+r,g=>faction(g.config,1-g.seat)===r]))
})){
  const pairs=coast.filter(filter)
  const a=pairs.filter(t=>t.plan==='standard'),b=pairs.filter(t=>t.plan==='release')
  const score=summarize(b)
  if(key.startsWith('vs'))assert.equal(b.length,16)
  followup[key]={v12b:summarize(a),v12c:score,v11Wins:b.length-score.wins-score.draws,...delta(a,b)}
}
output(file('coast.json'),JSON.stringify(followup,null,2)+'\n')
