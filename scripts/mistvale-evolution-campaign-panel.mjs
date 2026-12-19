// One development task is a physical seat, shared by both controllers.
// Neither the training archive nor any evaluation results select boards.
import assert from 'node:assert/strict'
import {rng,races} from './mistvale-v138-maps.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {M,empty} from './mistvale-v13-auto-search.mjs'
import {digest,fingerprint} from './mistvale-v13-auto-jobs.mjs'

const panel='campaign-dev-1',rival='v1312'
const random=(...keys)=>rng([panel,...keys])
const deck=random('teams').shuffle(races)
const limits={actions:1,trade:1,build:1,train:1,craft:1,project:1}

function seed(i){
  // Same permutation as arena.boardSeed. Its input has low 16 bits
  // 3*index+sides-2 <= 49151 for EVERY panel. Use the unallocated tail.
  // The odd multiplies and right xor shifts are bijective in 30 bits.
  let x=49152+i
  x=Math.imul(x^(x>>>15),0x21f0aaad)&0x3fffffff
  x=Math.imul(x^(x>>>13),0x735a2d97)&0x3fffffff
  return 0x80000000+(x^(x>>>15))
}

function allocation(players){
  // Every combination of mode, size and victory once. Complementary
  // pairs keep all three factors balanced inside each economy stratum.
  const strict=players-1,free=strict^random(players,'open').pick([1,3])
  const pairs=[strict,free,...random(players,'pairs').shuffle([0,1,2,3].filter(x=>x!==strict&&x!==free))]
  const codes=pairs.flatMap(x=>[x,x^7])
  const thirds=xs=>[...xs,...xs,...xs.filter((_,j)=>j!==players-2)]
  const richness=random(players,'resources').shuffle(thirds([1,2,3]))
  const mist=random(players,'fog'),levels=thirds(['off','partial','all'])
  // Shuffle rule labels only. Each mode and each objective sees every
  // fog level. Strict elimination always includes full fog.
  let fog,attempts=0
  do{
    assert.ok(++attempts<=1024,'Cannot balance campaign fog labels')
    fog=mist.shuffle(levels)
  }while(fog[codes[0]&1?0:1]!=='all'||pairs.some((_,j)=>fog[2*j]===fog[2*j+1])||
    [1,4].some(bit=>[0,bit].some(v=>new Set(fog.filter((_,j)=>(codes[j]&bit)===v)).size!==3))||
    new Set(fog.slice(4)).size!==3)

  const projects=random(players,'projects').shuffle(['off','trade','beacon','either'])
  const buildings=random(players,'buildings').shuffle([2,3,4,5,6])
  const actions=random(players,'actions').shuffle([1,2,3,4])
  const rules=codes.map((code,j)=>{
    const mode=code&4?'city':'war',value={mode,size:3+((code>>1)&1),
      victory:code&1?'eliminate':'leaders',fog:fog[j],richness:richness[j]}
    if(mode==='city')Object.assign(value,{buildings:buildings.pop(),project:projects.pop()})
    if(j<2)value.townLimits={...limits}
    if(j>=4){
      const r=random(players,'economy',j)
      const t=value.townLimits={actions:actions[j-4],trade:r.pick([1,1,2])}
      for(const k of ['build','train','craft','project'])if(r.u()<.4)t[k]=r.pick([1,2])
    }
    return value
  })
  const seats=random(players,'seats').shuffle(races).slice(0,players)
  const shift=random(players,'rotation').shuffle(races)
  const extra=random(players,'extras').shuffle(Array.from({length:players},(_,i)=>i))
  // Six rotations give each seat every race. Across all player counts
  // the two extra rotations add exactly three appearances per race.
  const teams=shift.map(k=>seats.map(j=>deck[(j+k)%6]))
  for(let k=0;k<2;k++)teams.push(extra.map(j=>deck[((players===4?4:0)+players*k+j)%6]))
  const shuffled=random(players,'order').shuffle(teams)
  return random(players,'rules').shuffle(rules).map((rule,k)=>{
    const team=shuffled[k],i=3*k+players-2
    return {seed:seed(i),sides:players,races:team,race:team[0],...rule}
  })
}

export function campaignPanel({worker=false}={}){
  const configs=[],tasks=[],terrains=new Map(),seen=new Set()
  for(const n of [2,3,4])allocation(n).forEach((config,k)=>{configs[3*k+n-2]=config})
  assert.equal(new Set(configs.map(c=>c.seed)).size,24)
  for(const [i,{sides:players}] of configs.entries())
    for(let seat=0;seat<players;seat++)tasks.push({i,players,seat})
  const champion=empty()
  const hash=digest({panel,engine:fingerprint(),champion,rival,configs,tasks})
  // Compute initial terrain only, with no turns or policy calls. A worker
  // need only construct the maps actually assigned to it.
  function terrain(i){
    if(!terrains.has(i)){
      const game=open(configs[i])
      try{
        const value=digest(M.mapOf(game.view()).tiles)
        assert.ok(!seen.has(value),'Repeated campaign terrain')
        seen.add(value)
        terrains.set(i,value)
      }finally{game.dispose()}
    }
    return terrains.get(i)
  }
  if(!worker)for(const i of configs.keys())terrain(i)
  function load({i,players,seat}){
    assert.ok(Number.isSafeInteger(i)&&i>=0&&i<configs.length&&players===configs[i].sides&&
      Number.isSafeInteger(seat)&&seat>=0&&seat<players,'Task outside campaign development panel')
    const row={i,split:'dev',seat,rival,config:structuredClone(configs[i]),terrain:terrain(i)}
    return {row,pool:{champion:structuredClone(champion)}}
  }
  return {hash,tasks,load}
}
