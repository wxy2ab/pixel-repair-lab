// A training cohort for sparse duel-only interventions. Play both seats
// against the same V13.12 opponent. Requiring the two controls to agree on
// every order tests baseline parity and the deterministic combat stream.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {schedule,empty,M} from './mistvale-v13-auto-search.mjs'
import {rng,races} from './mistvale-v138-maps.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {forkSeed} from './mistvale-evolution-panels.mjs'
import {extendedBatch,simulation} from './mistvale-evolution-workers.mjs'
import {validatePlayer} from './mistvale-evolution-runtime.mjs'

const base=join(root,'training/mistvale/evolution')
export function duels({maps,cohort}){
  assert.ok(Number.isSafeInteger(maps)&&maps>=6&&maps<=1536&&maps%6===0)
  assert.ok(Number.isSafeInteger(cohort)&&cohort>=1&&cohort<=10000)
  const seed=forkSeed(digest(['training-fog-duel',cohort]))
  const jobs=[]
  for(const {config:c} of schedule({seed,maps:maps*3},1,'search')){
    if(c.sides!==2)continue
    const i=jobs.length,k=i%6
    const random=rng(['duel',seed,Math.floor(i/6)])
    const deck=random.shuffle(races),offset=random.pick([1,2,3,4,5])
    const team=[deck[k],deck[(k+offset)%6]]
    const config={...c,races:team,race:team[0],fog:'all'}
    assert.ok(config.seed>0&&config.seed<0x80000000)
    jobs.push({i,config,rival:'v1312'})
  }
  assert.equal(jobs.length,maps)
  return jobs
}
function disjoint(jobs){
  const seeds=new Set(jobs.map(t=>t.config.seed))
  assert.equal(seeds.size,jobs.length)
  function check(settings,stage,split){
    for(const t of schedule(settings,stage,split))assert.ok(!seeds.has(t.config.seed),'Reused seed')
  }
  for(const [dir,n,offset] of [['../q-v13-auto/main',5,0],['river',5,8192]]){
    const config=read(join(base,dir,'config.json'))
    for(let k=1;k<=n;k++)for(const split of ['search','arena'])check(config,k+offset,split)
  }
  check(read(join(base,'replication/river-3-128/config.json')),1,'search')
}
export function describe(jobs,rows){
  const pairs=[],terrain=new Set()
  assert.equal(rows.length,jobs.length*4)
  const initiative={base:0,candidate:0,noStrikeBase:0,noStrikeCandidate:0}
  for(const {i,config} of jobs){
    const [left,a,right,b]=rows.slice(4*i,4*i+4)
    assert.equal(left.outcome.hash,right.outcome.hash,'Control traces differ by seat')
    assert.equal(left.result.winner,right.result.winner)
    assert.ok(!terrain.has(left.terrain),'Duplicate terrain')
    terrain.add(left.terrain)
    for(const [seat,base,candidate] of [[0,left,a],[1,right,b]]){
      for(const [key,t] of [['base',base],['candidate',candidate]]){
        assert.equal(t.terrain,left.terrain)
        assert.equal(t.seat,seat)
        assert.deepEqual(t.config,config)
        assert.equal(t.outcome.win,t.result.winner===seat)
        assert.equal(t.outcome.hash,digest(t.trace.map(o=>JSON.stringify(o)+'\n').join('')))
        assert.equal(t.trace.length,t.result.commands.reduce((s,n)=>s+n,0))
        const first=t.trace.find(([, ,action])=>M.v1311Strike(action))
        if(first?.[0]===seat)initiative[key]++
        if(!first)initiative[key==='base'?'noStrikeBase':'noStrikeCandidate']++
      }
      pairs.push({seed:config.seed,seat,base:base.outcome,candidate:candidate.outcome})
    }
  }
  return {pairs,initiative,gate:evaluate(pairs),changed:pairs.filter(t=>t.base.hash!==t.candidate.hash).length}
}
export async function duel({maps=72,threads=4,cohort=1,radius=8,verify=false}={}){
  const jobs=duels({maps,cohort})
  disjoint(jobs)
  const model=validatePlayer({...empty(),stage:1,scout:{radius}})
  const dir=join(base,'duels','fog-'+[cohort,maps,radius].join('-'))
  const source=digest([simulation(),version(['mistvale-evolution-duel.mjs','mistvale-v13-auto-gate.mjs',
    'mistvale-v13-auto-jobs.mjs','mistvale-evolution-panels.mjs'])])
  const config={maps,cohort,source,model,jobs:digest(jobs)}
  const unlock=verify?()=>{}:lock(dir)
  const sealed=verify||existsSync(join(dir,'summary.json'))
  function record(name,value){
    const path=join(dir,name+'.json')
    if(sealed||existsSync(path))assert.equal(digest(read(path)),digest(value),'Changed '+path)
    else save(path,value)
  }
  try{
    record('config',config)
    record('model',model)
    const tasks=jobs.flatMap(job=>[0,1].flatMap(seat=>[empty(),model].map((weights,k)=>({
      type:'play',weights,job:{...job,seat},file:join(dir,'games',[job.i,seat,k].join('-')+'.json.gz')
    }))))
    const rows=await extendedBatch({tasks,pool:{champion:empty(),previous:empty()},
      threads,source:digest(config),verify:sealed,progress:(n,total)=>{
        if(!verify&&n%4===0)console.log(n+'/'+total)
      }})
    const {pairs,...report}=describe(jobs,rows)
    const result={complete:true,key:digest(config),games:digest(rows),pairs:digest(pairs),...report}
    record('pairs',pairs)
    record('summary',result)
    return result
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{maps:{type:'string'},cohort:{type:'string'},
    threads:{type:'string'},radius:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['maps','threads','cohort','radius'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await duel(v))
}
