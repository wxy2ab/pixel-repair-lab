// One observation per physical seat. For a pooled comparison the observed
// seat mix is fixed by resampling whole maps within each player count.
import assert from 'node:assert/strict'

const draws=10000
function group(rows,names){
  assert.ok(Array.isArray(rows)&&rows.length,'Empty development panel')
  const maps=new Map()
  for(const row of rows){
    assert.ok(row&&typeof row==='object','Missing development row')
    const {i,players,seat,results}=row
    assert.ok(Number.isSafeInteger(i)&&i>=0&&[2,3,4].includes(players),'Invalid map')
    assert.ok(Number.isSafeInteger(seat)&&seat>=0&&seat<players,'Invalid seat')
    if(!maps.has(i))maps.set(i,{i,players,seats:new Map()})
    const map=maps.get(i)
    assert.equal(map.players,players,'Changed player count on map '+i)
    assert.ok(!map.seats.has(seat),'Repeated seat on map '+i)
    const seen=new Map()
    for(const name of names){
      assert.ok(results&&Object.hasOwn(results,name)&&results[name],'Missing result '+name)
      const {win,timeout,hash}=results[name]
      assert.ok(typeof win==='boolean'&&typeof timeout==='boolean'&&!(win&&timeout),'Invalid outcome '+name)
      assert.ok(typeof hash==='string'&&hash.length,'Missing command hash '+name)
      if(seen.has(hash))assert.deepEqual(seen.get(hash),{win,timeout},'Identical commands with different outcomes')
      seen.set(hash,{win,timeout})
    }
    map.seats.set(seat,results)
  }
  const sorted=[...maps.values()].sort((a,b)=>a.players-b.players||a.i-b.i)
  return [...Map.groupBy(sorted,m=>m.players)].map(([players,boards])=>({
    players,boards:boards.map(m=>{
      assert.equal(m.seats.size,players,'Incomplete seat rotation on map '+m.i)
      return [...m.seats.values()]
    })
  }))
}

// Each vector contains paired win and timeout differences on one map.
// Use the same sampled maps for every contrast in a given report.
function intervals(strata,games,width){
  if(strata.every(s=>s.length===1))return Array(width).fill(null)
  const values=Array.from({length:width},()=>[])
  let state=348223
  for(let k=0;k<draws;k++){
    const sums=Array(width).fill(0)
    for(const boards of strata)for(let i=0;i<boards.length;i++){
      state=(Math.imul(state,1664525)+1013904223)>>>0
      const sample=boards[Math.floor(state*boards.length/4294967296)]
      for(let j=0;j<width;j++)sums[j]+=sample[j]
    }
    for(let j=0;j<width;j++)values[j].push(100*sums[j]/games)
  }
  return values.map(xs=>{
    xs.sort((a,b)=>a-b)
    return [xs[draws*.025-1],xs[draws*.975]]
  })
}

function describe(groups,names,contrasts){
  const boards=groups.flatMap(g=>g.boards),rows=boards.flat(),games=rows.length
  const arms=Object.fromEntries(names.map(name=>{
    const wins=rows.filter(r=>r[name].win).length,timeouts=rows.filter(r=>r[name].timeout).length
    return [name,{wins,winRate:wins/games,timeouts,timeoutRate:timeouts/games}]
  }))
  const strata=groups.map(g=>g.boards.map(board=>contrasts.flatMap(({a,b})=>
    ['win','timeout'].map(k=>board.reduce((sum,r)=>sum+Number(r[a][k])-Number(r[b][k]),0)))))
  const bounds=intervals(strata,games,contrasts.length*2)
  const pairs=Object.fromEntries(contrasts.map(({key,a,b},j)=>{
    const gained=rows.filter(r=>r[a].win&&!r[b].win).length
    const lost=rows.filter(r=>!r[a].win&&r[b].win).length
    const changed=rows.filter(r=>r[a].hash!==r[b].hash).length
    const net=gained-lost
    return [key,{gained,lost,changed,changeRate:changed/games,net,deltaPP:100*net/games,ci95PP:bounds[2*j],
      timeoutDeltaPP:100*(arms[a].timeouts-arms[b].timeouts)/games,timeoutCI95PP:bounds[2*j+1]}]
  }))
  return {maps:boards.length,games,arms,pairs}
}

export function report(rows,arms=['base','shared','learned']){
  assert.ok(Array.isArray(arms)&&arms.length>=2&&new Set(arms).size===arms.length&&
    [...arms].every(a=>typeof a==='string'&&a.trim()),'Expected distinct policy names')
  const contrasts=arms.flatMap((a,j)=>arms.slice(0,j).map(b=>({a,b,key:a+'Vs'+b[0].toUpperCase()+b.slice(1)})))
  assert.equal(new Set(contrasts.map(p=>p.key)).size,contrasts.length,'Ambiguous comparison names')
  const groups=group(rows,arms)
  const byPlayers=Object.fromEntries(groups.map(g=>[g.players,describe([g],arms,contrasts)]))
  const method='Paired 95% percentile bootstrap in percentage points, 10000 whole-map draws stratified by player count. No interval when every stratum has a single map.'
  return {all:describe(groups,arms,contrasts),byPlayers,method}
}
