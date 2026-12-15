// Compare V13 releases on exactly the same jobs. Both runs face V12.4.
// Keep opposite seat swaps together when estimating the paired improvement.
import assert from 'node:assert/strict'

const pct=(v,n)=>Math.round(v*1000/n)/10||0

function summary(group){
  const maps=Object.values(Object.groupBy(group,g=>g.config.seed)).map(rows=>({
    n:rows[0].config.sides,games:rows.length,delta:rows.reduce((s,g)=>s+(+g.win)-(+g.prior),0)
  }))
  const games=group.length
  const gained=group.filter(g=>g.win&&!g.prior).length
  const lost=group.filter(g=>!g.win&&g.prior).length
  const kept=group.filter(g=>g.win&&g.prior).length
  const r={games,maps:maps.length,wins:kept+gained,previousWins:kept+lost,
    rate:pct(kept+gained,games),previousRate:pct(kept+lost,games),
    kept,gained,lost,neither:games-kept-gained-lost,gapPP:pct(gained-lost,games),gapCI:null}
  if(maps.length<6)return r
  const strata=Object.values(Object.groupBy(maps,b=>b.n)),gaps=[]
  let seed=131419
  const pick=n=>Math.floor(n*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296))
  for(let i=0;i<4000;i++){
    let delta=0,n=0
    for(const boards of strata)for(let j=0;j<boards.length;j++){
      const map=boards[pick(boards.length)]
      n+=map.games
      delta+=map.delta
    }
    gaps.push(pct(delta,n))
  }
  gaps.sort((a,b)=>a-b)
  if(gaps[99]!==gaps[3900])r.gapCI=[gaps[99],gaps[3900]]
  return r
}

export function paired(current,reference){
  assert.ok(current.length>0&&current.length===reference.length)
  const seen=new Set()
  const data=current.map((row,i)=>{
    const base=reference[i],{config,seat}=row
    for(const key of ['config','seat','i','openingHash','terrainHash'])assert.deepEqual(row[key],base[key])
    const key=config.seed+'/'+seat
    assert.ok(!seen.has(key),'Duplicate paired seat')
    seen.add(key)
    return {config,seat,race:config.races[seat],win:row.result.winner===seat,prior:base.result.winner===seat}
  })
  const flags={
    all:()=>true,duel:g=>g.config.sides===2,three:g=>g.config.sides===3,four:g=>g.config.sides===4,
    fog:g=>g.config.fog==='all',one:g=>g.config.townLimits?.actions===1,
    two:g=>g.config.townLimits?.actions===2,open:g=>!g.config.townLimits,
    categoryCaps:g=>g.config.townLimits?.train===1,
    sixBuildings:g=>g.config.buildings===6,
    war:g=>g.config.mode==='war',city:g=>g.config.mode==='city',
    leaders:g=>g.config.victory==='leaders',eliminate:g=>g.config.victory==='eliminate',
    fogOne:g=>flags.fog(g)&&flags.one(g),tide3:g=>flags.three(g)&&flags.eliminate(g)&&g.race===4,
    tide4:g=>flags.four(g)&&g.race===4,dusk4:g=>flags.four(g)&&g.race===1
  }
  for(let i=0;i<6;i++)flags['race'+i]=g=>g.race===i
  const report={}
  for(const [key,accept] of Object.entries(flags)){
    const part=data.filter(accept)
    if(part.length)report[key]=summary(part)
  }
  return report
}
