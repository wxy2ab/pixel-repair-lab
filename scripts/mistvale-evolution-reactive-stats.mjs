// Held-out combat streams on training maps. All three policies share each
// observation. Bootstrap the maps, keeping their streams and policies together.
import assert from 'node:assert/strict'

const policies=['baseline','recipe','learned']
const pairs=[
  ['learnedVsRecipe','learned','recipe'],
  ['recipeVsBaseline','recipe','baseline'],
  ['learnedVsBaseline','learned','baseline']
]
const byPolicy=f=>Object.fromEntries(policies.map(k=>[k,f(k)]))
const draws=10000

function intervals(maps,games){
  if(maps.length<2)return pairs.map(()=>null)
  const changes=maps.map(m=>pairs.map(([,a,b])=>m.wins[a]-m.wins[b]))
  const values=pairs.map(()=>[])
  let state=348223
  for(let k=0;k<draws;k++){
    const sums=pairs.map(()=>0)
    for(let i=0;i<maps.length;i++){
      state=(Math.imul(state,1664525)+1013904223)>>>0
      const sample=changes[Math.floor(state*maps.length/4294967296)]
      for(let j=0;j<pairs.length;j++)sums[j]+=sample[j]
    }
    for(let j=0;j<pairs.length;j++)values[j].push(100*sums[j]/games)
  }
  return values.map(xs=>{
    xs.sort((a,b)=>a-b)
    return [xs[draws*.025-1],xs[draws*.975]]
  })
}

function describe(maps,streams){
  const games=maps.length*streams
  const total=f=>maps.reduce((s,m)=>s+f(m),0)
  const changed=total(m=>m.changed),wins=byPolicy(k=>total(m=>m.wins[k]))
  const rates=byPolicy(k=>wins[k]/games),bounds=intervals(maps,games)
  const result={maps:maps.length,games,streams,changed,changeRate:changed/games,wins,rates}
  for(const [j,[name,a,b]] of pairs.entries()){
    const gained=total(m=>m.gained[j]),lost=total(m=>m.lost[j]),net=gained-lost
    assert.equal(net,wins[a]-wins[b])
    result[name]={net,gained,lost,deltaPP:100*net/games,ci95PP:bounds[j]}
  }
  return result
}

export function summarize(rows){
  assert.ok(Array.isArray(rows)&&rows.length,'Empty paired panel')
  const groups=new Map()
  let firstStream=Infinity,lastStream=0
  for(const row of rows){
    assert.ok(row&&typeof row==='object','Missing paired record')
    const {stage,i,players,stream,changed}=row
    assert.ok(Number.isSafeInteger(stage)&&stage>0&&Number.isSafeInteger(i)&&i>=0,'Invalid map identity')
    assert.ok([2,3,4].includes(players),'Invalid player count')
    assert.ok(Number.isSafeInteger(stream)&&stream>0&&stream<=0xffffffff,'Invalid held-out stream')
    for(const k of [...policies,'changed'])assert.equal(typeof row[k],'boolean','Expected boolean '+k)
    assert.ok(changed||row.recipe===row.learned,'Unchanged play has a different result')
    const key=stage+'-'+i
    if(!groups.has(key))groups.set(key,{stage,i,players,seen:new Set(),changed:0,
      wins:byPolicy(()=>0),gained:pairs.map(()=>0),lost:pairs.map(()=>0)})
    const map=groups.get(key)
    assert.equal(map.players,players,'Inconsistent player count on map '+key)
    assert.ok(!map.seen.has(stream),'Repeated stream on map '+key)
    map.seen.add(stream)
    firstStream=Math.min(firstStream,stream)
    lastStream=Math.max(lastStream,stream)
    map.changed+=Number(changed)
    for(const k of policies)map.wins[k]+=Number(row[k])
    for(const [j,[,a,b]] of pairs.entries()){
      map.gained[j]+=Number(row[a]&&!row[b])
      map.lost[j]+=Number(row[b]&&!row[a])
    }
  }
  // A held-out block may follow an earlier calibration block. Require the
  // same consecutive range on every map, with no gaps or duplicated seeds.
  const streams=lastStream-firstStream+1
  const maps=[...groups.values()].sort((a,b)=>a.stage-b.stage||a.i-b.i)
  for(const m of maps)assert.equal(m.seen.size,streams,'Incomplete streams on map '+m.stage+'-'+m.i)
  const byPlayers={}
  for(const [players,subset] of Map.groupBy(maps,m=>m.players))byPlayers[players]=describe(subset,streams)
  const method='Paired 95% percentile bootstrap with 10000 whole-map draws. Differences in percentage points. No interval for a single map.'
  return {...describe(maps,streams),firstStream,lastStream,byPlayers,method}
}
