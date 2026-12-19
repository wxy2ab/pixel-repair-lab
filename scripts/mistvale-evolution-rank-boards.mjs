// Development maps for the search-ranking experiment. Construction depends
// on the batch number and engine, never on a player or an observed outcome.
import assert from 'node:assert/strict'
import {rng,races} from './mistvale-v138-maps.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {M,empty} from './mistvale-v13-auto-search.mjs'
import {digest,fingerprint} from './mistvale-v13-auto-jobs.mjs'

const panel='rank-dev-1',rival='v1312',count=36
const strict={actions:1,trade:1,build:1,train:1,craft:1,project:1}

function seed(batch,local){
  // Same 30-bit permutation as arena.boardSeed. Every earlier arena has
  // low 16 input bits <=49151 and campaign-dev-1 uses 49152..49175.
  // Each batch has its own high 14 bits. Only the development prefix is used.
  let x=batch*65536+49216+local
  x=Math.imul(x^(x>>>15),0x21f0aaad)&0x3fffffff
  x=Math.imul(x^(x>>>13),0x735a2d97)&0x3fffffff
  return 0x80000000+(x^(x>>>15))
}

// Columns are (mode,size,victory) packed into three bits, economy, fog,
// and richness. Binary pairs occur three times each. Every three-level
// column contains four of each level, split 2:2 on each binary factor.
// In each pair of three-level columns only the diagonal is repeated.
const design=[
  [0,0,2,0],[3,0,0,2],[5,0,1,1],[6,0,0,0],
  [1,2,0,0],[2,2,1,1],[4,1,0,1],[7,1,1,0],
  [0,1,1,2],[3,1,2,1],[5,2,2,2],[6,2,2,2]
]

function teams(n,draw){
  // Two different cyclic orbits. Each physical seat gets each race once
  // per orbit, and no two maps of this size have the same unordered team.
  const deck=draw('races').shuffle(races)
  const offsets=Array.from({length:n},(_,j)=>j)
  const rows=[]
  for(let k=0;k<2;k++){
    const seats=draw('seats',k).shuffle(offsets)
    for(const shift of races)rows.push(seats.map(j=>deck[(j+shift)%6]))
    offsets[n-1]++
  }
  return draw('teams').shuffle(rows)
}

function rules(batch,n){
  const group=n-2,shared=name=>rng([panel,batch,name])
  const draw=(...keys)=>rng([panel,batch,n,...keys])
  // Rotate the repeated diagonal across player counts. Pooled across
  // all 36 maps, each pair of economy, fog and richness occurs four times.
  const economy=shared('economy').shuffle(['strict','open','mixed'])
  const fog=shared('fog').shuffle(['off','partial','all'])
  const resources=shared('richness').shuffle([1,2,3])
  const rows=design.map(([code,e,f,r])=>({code,economy:economy[e],
    fog:fog[(f+group)%3],richness:resources[(r+2*group)%3]}))
  const hard=draw('hard').pick(rows.filter(t=>t.economy==='strict'&&t.fog==='all'))
  const victoryBit=1^(hard.code&1),sizeBit=draw('size').pick([0,1])
  // Alternate parity for the four repeated binary triples. This keeps
  // all eight combinations within one appearance of each other overall.
  const modeBit=((batch+group)&1)^victoryBit^sizeBit
  const mask=(modeBit<<2)|(sizeBit<<1)|victoryBit
  const choices=shared('projects').shuffle(['off','trade','beacon','either'])
  const projects=draw('project').shuffle([...choices,choices[2*group%4],choices[(2*group+1)%4]])
  const buildings=shared('buildings').shuffle([2,3,4,5,6])
  const cities=draw('buildings').shuffle([...buildings,buildings[group]])
  const actions=draw('actions').shuffle([1,2,3,4])
  const extras=draw('extras').shuffle(['build','train','craft','project'])
  const mixed=draw('mixed')
  let j=0
  return draw('rules').shuffle(rows).map(t=>{
    const code=t.code^mask,mode=code&4?'city':'war'
    const config={mode,size:3+((code>>1)&1),victory:code&1?'eliminate':'leaders',
      fog:t.fog,richness:t.richness}
    if(mode==='city')Object.assign(config,{project:projects.pop(),buildings:cities.pop()})
    if(t.economy==='strict')config.townLimits={...strict}
    if(t.economy==='mixed'){
      config.townLimits={actions:actions[j],trade:1+j%2,
        [extras[j]]:mixed.pick([1,2]),[extras[(j+1)%4]]:mixed.pick([1,2])}
      j++
    }
    return config
  })
}

export function boards(batch=0,{worker=false}={}){
  assert.ok(Number.isSafeInteger(batch)&&batch>=0&&batch<16384,'Invalid development batch')
  const start=batch*count,configs=[],tasks=[],champion=empty()
  for(const n of [2,3,4]){
    const teamsByMap=teams(n,(...keys)=>rng([panel,batch,n,...keys]))
    for(const [k,rule] of rules(batch,n).entries()){
      const j=3*k+n-2,team=teamsByMap[k]
      configs[j]={seed:seed(batch,j),sides:n,races:team,race:team[0],...rule}
    }
  }
  assert.equal(new Set(configs.map(c=>c.seed)).size,count)
  for(const [j,{sides:players}] of configs.entries())
    for(let seat=0;seat<players;seat++)tasks.push({i:start+j,players,seat})
  const hash=digest({panel,batch,engine:fingerprint(),champion,rival,configs,tasks})
  const terrains=new Map(),seen=new Set()
  function terrain(j){
    if(!terrains.has(j)){
      const game=open(configs[j])
      try{
        const value=digest(M.mapOf(game.view()).tiles)
        assert.ok(!seen.has(value),'Repeated ranking development terrain')
        seen.add(value)
        terrains.set(j,value)
      }finally{game.dispose()}
    }
    return terrains.get(j)
  }
  if(!worker)for(const j of configs.keys())terrain(j)
  function load({i,players,seat}){
    const j=i-start
    assert.ok(Number.isSafeInteger(i)&&j>=0&&j<count&&players===configs[j].sides&&
      Number.isSafeInteger(seat)&&seat>=0&&seat<players,'Task outside ranking development batch')
    const row={i,split:'dev',seat,rival,config:structuredClone(configs[j]),terrain:terrain(j)}
    return {row,pool:{champion:structuredClone(champion)}}
  }
  return {hash,tasks,load}
}
