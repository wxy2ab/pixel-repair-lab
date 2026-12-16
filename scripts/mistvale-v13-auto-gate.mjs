// Every decision compares the two frozen players on fresh maps. The fitting
// objective and best training score are deliberately absent from this API.
import assert from 'node:assert/strict'

const minMaps=12,minImproved=6,draws=4000
const total=()=>({wins:0,timeouts:0,score:0,attacks:0,turns:0})
function add(t,v){
  assert.ok(typeof v.win==='boolean'&&typeof v.timeout==='boolean'&&!(v.win&&v.timeout))
  assert.ok(Number.isFinite(v.score))
  assert.ok(Number.isSafeInteger(v.turns)&&v.turns>=0)
  assert.ok(Number.isSafeInteger(v.attacks)&&v.attacks>=0&&(v.turns||!v.attacks))
  t.wins+=+v.win
  t.timeouts+=+v.timeout
  t.score+=v.score
  t.attacks+=v.attacks
  t.turns+=v.turns
}

// Draw whole boards, including every seat, then recover the per-game mean.
// Sharing the draw across arms retains the covariance of easy and hard maps.
function intervals(boards){
  let state=130012
  const wins=[],scores=[]
  for(let i=0;i<draws;i++){
    let w=0,s=0,n=0
    for(let j=0;j<boards.length;j++){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      const b=boards[Math.floor(state*boards.length/4294967296)]
      w+=b.wins
      s+=b.score
      n+=b.games
    }
    wins.push(w/n)
    scores.push(s/n)
  }
  const ci=values=>{
    values.sort((a,b)=>a-b)
    return [values[draws*.025-1],values[draws*.975]]
  }
  return {deltaCI:ci(wins),scoreCI:ci(scores)}
}

export function evaluate(pairs){
  const games=pairs.length,base=total(),candidate=total(),grouped=new Map()
  let gained=0,lost=0,duplicate=false
  // Seat IDs disambiguate different players with identical end results.
  const key=v=>[v.win,v.timeout,v.score,v.attacks,v.turns]
  const rows=pairs.map(({seed,seat,base,candidate})=>{
    assert.ok(Number.isSafeInteger(seed))
    assert.ok(seat==null||Number.isSafeInteger(seat)&&seat>=0)
    return {seed,id:seat==null?JSON.stringify([key(base),key(candidate)]):String(seat),base,candidate}
  })
  rows.sort((a,b)=>a.seed-b.seed||(a.id<b.id?-1:a.id>b.id?1:0))
  for(const {seed,id,base:a,candidate:b} of rows){
    if(!grouped.has(seed))grouped.set(seed,{games:0,wins:0,score:0})
    const board=grouped.get(seed)
    if(board.last===id)duplicate=true
    board.last=id
    add(base,a)
    add(candidate,b)
    gained+=+(!a.win&&b.win)
    lost+=+(a.win&&!b.win)
    board.games++
    board.wins+=+b.win-+a.win
    board.score+=b.score-a.score
  }
  for(const side of [base,candidate]){
    side.score/=games||1
    side.attacksPerTurn=side.turns?side.attacks/side.turns:0
  }
  const boards=[...grouped.values()],maps=boards.length
  const delta=(gained-lost)/(games||1)
  const scoreDelta=boards.reduce((s,b)=>s+b.score,0)/(games||1)
  const winMaps=boards.filter(b=>b.wins>0).length
  const scoreMaps=boards.filter(b=>b.score>0).length
  const stats={games,maps,base,candidate,gained,lost,winMaps,scoreMaps,
    delta,scoreDelta,deltaCI:null,scoreCI:null}
  const reject=reason=>({...stats,promote:false,reason})
  if(duplicate)return reject('duplicate-pair')
  if(maps<minMaps||!base.turns||!candidate.turns)return reject('insufficient-maps')
  Object.assign(stats,intervals(boards))
  if(candidate.timeouts>base.timeouts)return reject('more-timeouts')
  if(candidate.attacksPerTurn<.97*base.attacksPerTurn)return reject('slower-attacks')
  // Require independent support in addition to the bootstrap bound. The
  // score fallback cannot trade away wins for more points.
  if(delta>0&&winMaps>=minImproved&&stats.deltaCI[0]>0)
    return {...stats,promote:true,reason:'wins'}
  if(delta>=0&&scoreDelta>0&&scoreMaps>=minImproved&&stats.scoreCI[0]>0)
    return {...stats,promote:true,reason:'score'}
  return reject('uncertain')
}

// A promotion restarts patience. A lucky but rejected trial does not. Use
// score direction to detect oscillation when the win counts have not moved.
export function stagnation(history,patience=5){
  assert.ok(Number.isSafeInteger(patience)&&patience>0)
  const stale=history.length-1-history.findLastIndex(r=>r.promote)
  const tail=history.slice(history.length-Math.min(stale,patience))
  const signs=tail.map(r=>Math.sign(r.delta||r.scoreDelta||0)).filter(Boolean)
  const reversals=signs.filter((s,i)=>i>0&&s!==signs[i-1]).length
  const stop=stale>=patience
  const reason=!stop?(history.length&&!stale?'promoted':'collecting'):
    reversals>=2?'oscillating':signs.length&&signs.every(s=>s<0)?'regressing':'plateau'
  return {stop,reason,stale,patience,reversals}
}
