import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {M,empty,schedule} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {match} from '../scripts/mistvale-evolution-jobs.mjs'
import {installRankCache} from '../scripts/mistvale-evolution-rank-cache.mjs'

const trained=()=>({id:52,type:'archer',side:0,ffa:true,branch:0,xp:0,
  hero:{id:'ryn',origin:79,level:1,xp:0,talents:{}}})
const jobs=schedule({seed:1313,maps:128},1,'search')

test('Explicit installation and removal preserve both entry points and bound retained variants',()=>{
  const {stats,heroStats}=M
  assert.throws(()=>installRankCache(M,{capacity:0}),/capacity/)
  const cache=installRankCache(M,{capacity:2})
  try{
    assert.throws(()=>installRankCache(M),/already installed/)
    const u=trained(),rank=M.stats(u)
    assert.equal(M.stats(structuredClone(u)),rank)
    assert.equal(cache.report().hits,1)
    // Calls through a stats reference captured before installation use
    // the same cached base, including gear-independent hero bonuses.
    assert.deepEqual(stats(u),rank)
    assert.ok(cache.report().heroHits>0)
    const custom={...M.baseRank(u),hp:120}
    assert.deepEqual(M.heroStats(u,custom),heroStats(u,custom))
    for(let i=0;i<48;i++){
      u.id=i
      u.hero.origin=i
      M.stats(u)
    }
    assert.equal(cache.report().size,2)
    cache.clear()
    assert.equal(cache.report().size,0)
    assert.equal(cache.report().hits,0)
    M.stats({type:'archer',side:0})
    M.stats({...u,bookLord:'grove'})
    assert.equal(cache.report().size,0)
  }finally{cache.uninstall()}
  cache.uninstall()
  assert.equal(M.stats,stats)
  assert.equal(M.heroStats,heroStats)
  assert.equal(cache.report().enabled,false)
})

test('In-place growth, donor roster, FFA identity, training and equipment match uncached ranks',()=>{
  const changes=[
    u=>{u.xp=8},u=>{u.hero.xp=11},u=>{u.branch=2},u=>{u.hero.level=20},
    u=>{u.hero.origin=4294967295},u=>{u.hero.id='corven'},
    u=>{u.hero.talents.strength=1},u=>{u.hero.talents.strength=2},
    u=>{delete u.hero.talents.strength},u=>{u.hero.talents.corven0=1},
    u=>{u.hero.talents={farshot:1}},u=>{u.hero.bond={type:'archer',branch:0}},
    u=>{u.hero.bond.branch=1},u=>{u.hero.bond.twilight=true},u=>{u.hero.bond.type='mage'},
    u=>{delete u.hero.bond},u=>{u.training={}},u=>{u.training.attribute='vigor'},
    u=>{u.training.skill='flurry'},u=>{u.training.mastery='pursuit'},
    u=>{u.gear='prism'},u=>{u.training.temper=true},u=>{u.gear='keenlens'},
    u=>{u.gear='lamellar'},u=>{u.training.temper=false},u=>{delete u.gear},
    u=>{u.training.discipline='ironhide'},u=>{u.training.drill='exploit'},
    u=>{u.training.legacy='standard'},u=>{delete u.training},
    u=>{u.side=1},u=>{u.twilight=true},u=>{u.ffa=false},u=>{u.ffa=true},
    u=>{delete u.hero}
  ]
  const reference=trained()
  const expected=changes.map(change=>{change(reference);return M.stats(reference)})
  const captured=M.stats,unit=trained()
  const cache=installRankCache(M,{capacity:1})
  try{
    M.stats(unit)
    for(const [i,change] of changes.entries()){
      change(unit)
      const n=cache.report().misses
      assert.deepEqual(M.stats(unit),expected[i],'mutation '+i)
      assert.equal(cache.report().misses,n+Number(!!unit.hero),'invalidation '+i)
      assert.deepEqual(captured(unit),expected[i])
      assert.deepEqual(M.stats(structuredClone(unit)),expected[i])
    }
  }finally{cache.uninstall()}
})

test('Hot-seat rotation and restoring a prior game snapshot do not retain stale bonuses',()=>{
  const game=open({...jobs[2].config,fog:'off'})
  try{
    for(const u of game.s.units.filter(u=>u.type==='leader')){
      u.hero={id:'regent',level:8,xp:3,talents:{strength:1},bond:{type:'archer',branch:1}}
      u.gear='cloak'
    }
    const start=game.snapshot()
    function rotate(){
      const ranks=[]
      for(let i=0;i<4;i++){
        ranks.push(game.view().units.filter(u=>u.hero).map(u=>[u.id,u.side,M.stats(u)]))
        game.act({kind:'end'})
      }
      return ranks
    }
    const expected=rotate()
    const cache=installRankCache(M)
    try{
      game.restore(start)
      assert.deepEqual(rotate(),expected)
      for(const u of game.s.units.filter(u=>u.hero)){
        u.hero.level=30
        u.gear='prism'
        M.stats(u)
      }
      game.restore(start)
      assert.deepEqual(rotate(),expected)
    }finally{cache.uninstall()}
  }finally{game.dispose()}
})

const run=job=>match(job,{champion:empty(),previous:empty()},empty())
test('Full controllers produce the same commands during live short matches',()=>{
  for(const job of [jobs[3],jobs[2]]){
    const trial={...job,config:{...job.config,limit:4}}
    const expected=run(trial)
    const cache=installRankCache(M)
    try{assert.deepEqual(run(trial),expected)}finally{cache.uninstall()}
  }
})

// Opt in to full-length games when measuring the optimizer. Compare both
// orders of execution, and check each complete trace against training data.
test('Replay two archived V13 matches with both runtimes',{skip:process.env.MISTVALE_RANK_BENCH!=='1'},t=>{
  const totals={original:{ms:0,cpu:0},cached:{ms:0,cpu:0}}
  for(const [i,first] of [[24,true],[3,false]]){
    const url=new URL('../training/mistvale/q-v13-auto/main/stage-000001/search/'+
      String(i).padStart(5,'0')+'.json.gz',import.meta.url)
    const {row}=JSON.parse(gunzipSync(readFileSync(url)))
    let reference
    for(const enabled of [first,!first]){
      const mode=enabled?'cached':'original',cache=enabled?installRankCache(M):null
      try{
        const start=performance.now(),cpu=process.cpuUsage()
        const result=run(jobs[i])
        const {user,system}=process.cpuUsage(cpu)
        const ms=Math.round(performance.now()-start)
        totals[mode].ms+=ms
        totals[mode].cpu+=Math.round((user+system)/1000)
        t.diagnostic(JSON.stringify({i,mode,ms,actions:result.trace.length,cache:cache?.report()}))
        assert.deepEqual(result.outcome,row.root)
        if(reference)assert.deepEqual(result,reference)
        reference=result
      }finally{cache?.uninstall()}
    }
  }
  t.diagnostic(JSON.stringify(totals))
})
