// A single all-baseline game supplies all its reference seats. Rotations
// and combat streams share a map, so resampling any of them as independent
// observations would overstate the evidence.
import assert from 'node:assert/strict'

const draws=4000
function intervals(boards){
  if(boards.length<12)return null
  let state=0x1385d7
  const results=Array.from({length:6},()=>[])
  for(let i=0;i<draws;i++){
    let n=0,w=0,t=0,bw=0,bt=0
    for(let j=0;j<boards.length;j++){
      state=(Math.imul(state,1664525)+1013904223)>>>0
      const m=boards[Math.floor(state/4294967296*boards.length)]
      n+=m.games; w+=m.wins; t+=m.timeouts; bw+=m.baseWins; bt+=m.baseTimeouts
    }
    const row=[w/n,t/n,bw/n,bt/n,(w-bw)/n,(t-bt)/n]
    for(let j=0;j<row.length;j++)results[j].push(row[j])
  }
  return results.map(values=>{
    values.sort((a,b)=>a-b)
    return [values[draws*.025-1],values[draws*.975]]
  })
}

function describe(pairs){
  const grouped=new Map()
  for(const {seed,candidate:c,base:b} of pairs){
    if(!grouped.has(seed))grouped.set(seed,{games:0,wins:0,timeouts:0,baseWins:0,baseTimeouts:0})
    const m=grouped.get(seed)
    m.games++; m.wins+=c.win; m.timeouts+=c.timeout
    m.baseWins+=b.win; m.baseTimeouts+=b.timeout
  }
  const ci=intervals([...grouped.values()])
  const bounds=i=>({winCI:ci?.[i]??null,timeoutCI:ci?.[i+1]??null})
  const games=pairs.length
  function stats(arm){
    const rows=pairs.map(p=>p[arm])
    const sum=f=>rows.reduce((s,r)=>s+f(r),0)
    const wins=sum(r=>r.win),timeouts=sum(r=>r.timeout),turns=sum(r=>r.turns)
    const attacks=sum(r=>r.attacks),decisions=sum(r=>r.decisions)
    return {wins,timeouts,winRate:wins/games,timeoutRate:timeouts/games,
      ...bounds(arm==='base'?2:0),turns,attacks,attacksPerTurn:turns?attacks/turns:null,
      lossesPerGame:sum(r=>r.losses)/games,roundsPerWin:wins?sum(r=>r.win*r.rounds)/wins:null,
      decisions,msPerDecision:decisions?sum(r=>r.ms)/decisions:null}
  }
  const candidate=stats('candidate'),base=stats('base')
  const delta={winRate:(candidate.wins-base.wins)/games,timeoutRate:(candidate.timeouts-base.timeouts)/games,
    gained:pairs.filter(p=>p.candidate.win&&!p.base.win).length,
    lost:pairs.filter(p=>p.base.win&&!p.candidate.win).length,...bounds(4)}
  return {maps:grouped.size,games,candidate,base,delta}
}

function view({result,stats},seat){
  const {winner,reason,rounds,losses}=result
  return {win:+(winner===seat),timeout:+(reason==='timeout'),rounds,losses:losses[seat],...stats[seat]}
}
const strict=c=>['actions','build','trade','train','craft'].every(k=>c.townLimits?.[k]===1)

// Rows follow the immutable schedule, with one reference followed by all
// physical seats for each stream. A partial panel never produces a score.
export function summarize(rows,settings){
  const {maps,streams}=settings
  assert.equal(rows.length,12*maps*streams,'Incomplete arena')
  const pairs=[],terrains=new Set(),seeds=new Set()
  let offset=0
  for(let i=0;i<maps;i++)for(const sides of [2,3,4]){
    const {terrain,job:{config}}=rows[offset]
    assert.equal(config.sides,sides)
    assert.ok(!terrains.has(terrain)&&!seeds.has(config.seed),'Repeated board')
    terrains.add(terrain); seeds.add(config.seed)
    const starts=new Set()
    for(let stream=0;stream<streams;stream++){
      const ref=rows[offset]
      assert.ok(!starts.has(ref.combat),'Repeated combat stream')
      starts.add(ref.combat)
      for(let seat=-1;seat<sides;seat++){
        const row=rows[offset++]
        assert.deepEqual(row.job,{i,config,stream,seat},'Changed arena schedule')
        assert.equal(row.terrain,terrain)
        assert.equal(row.combat,ref.combat)
        if(seat<0)continue
        pairs.push({seed:config.seed,config,race:config.races[seat],
          base:view(ref,seat),candidate:view(row,seat)})
      }
    }
  }
  const group=fn=>Object.fromEntries(Object.entries(Object.groupBy(pairs,fn)).map(([k,v])=>[k,describe(v)]))
  return {simulations:rows.length,referenceGames:3*maps*streams,
    method:'All-baseline reference seats. Paired 95% percentile bootstrap of entire maps, 4000 draws. No intervals below 12 maps.',
    all:describe(pairs),bySides:group(p=>p.config.sides),byRace:group(p=>p.race),
    byMode:group(p=>p.config.mode),byVictory:group(p=>p.config.victory),bySize:group(p=>p.config.size),
    byFog:group(p=>p.config.fog),byRichness:group(p=>p.config.richness),
    byTownLimits:group(p=>strict(p.config)?'strict':'other')}
}
