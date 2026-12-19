// A fixed training cohort. Follow the parent links of round two only.
// Reconstruct terminal accounting by executing the archived commands,
// without asking a controller for a decision or loading later searches.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {M,schedule} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

const key='dc5d719c8cd0f0f5eda0e3fb7a27bcd43abd7e2b41a2ebeb5e629da8cf9b70ab'
const home=join(root,'training/mistvale/evolution')
const river=join(home,'river')
const json=(dir,name)=>read(join(dir,name+'.json'))

function cohort(){
  const dir=join(home,'portfolio/continuation')
  const two=json(dir,'round-2'),one=json(dir,'round-1'),config=json(dir,'config')
  assert.equal(digest(two),key,'Changed portfolio cutoff')
  assert.equal(digest(one),two.parent)
  assert.equal(digest(config),one.parent)
  const branch=json(join(home,'branch/inventory/history'),config.key)
  assert.equal(digest(branch),config.key,'Changed branch inventory')
  assert.deepEqual(branch.total,config.total)
  assert.equal(branch.total.pending,0)
  assert.deepEqual(branch.games.filter(g=>!g.win).map(g=>g.id),config.initial.map(t=>t.id))
  const unresolved=branch.games.filter(g=>!g.solvedBy)
  assert.deepEqual(unresolved.map(g=>g.id),branch.remaining)
  const wins=new Set(),streams=new Map()
  for(const book of [one,two]){
    for(const t of book.trials){
      if(t.win)wins.add(t.id)
      if(streams.has(t.id))assert.equal(streams.get(t.id),t.combat)
      streams.set(t.id,t.combat)
    }
    const remaining=branch.remaining.filter(id=>!wins.has(id))
    assert.deepEqual(remaining,book.unresolved)
    assert.equal(remaining.length,book.summary.remaining)
    assert.equal(remaining.length+book.summary.won,1024)
  }
  assert.equal(two.unresolved.length,132)
  assert.equal(new Set(two.unresolved).size,132)
  return unresolved.filter(g=>!wins.has(g.id)).map(g=>{
    assert.ok(!g.win&&!g.overBudget&&!g.branch.length&&!g.rank.length)
    assert.equal(g.id,g.stage+'-'+g.i)
    return {...g,combat:streams.get(g.id)}
  })
}

function stages(){
  const settings=json(river,'config')
  assert.equal(digest(settings),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  // The same baseline held the championship for all eight stages.
  // "previous" still needs the exact candidate from the preceding round.
  const champion=settings.baseline,pools=[],jobs=[]
  let previous=champion
  for(let stage=1;stage<=8;stage++){
    pools.push({champion,previous})
    jobs.push(schedule(settings,stage+8192,'search'))
    if(stage===8)break
    const dir=stagePath(river,stage),book=json(dir,'summary')
    assert.equal(book.stage,stage)
    assert.equal(book.champion,0)
    previous=json(dir,'model')
    assert.equal(digest(previous),book.hashes.model)
  }
  assert.equal(digest(pools),'568d1fbc0288d2c1ecd50778402a1be1c4e841031e4de60e77acff726add6b22')
  return {pools,jobs}
}

function restore(row,combat){
  const {config,seat,terrain,root:outcome,trace}=row
  const game=open(config)
  try{
    game.s.rng=game.s.rng>>>0
    assert.equal(game.s.rng,combat,'Wrong combat stream')
    assert.equal(digest(M.mapOf(game.view()).tiles),terrain,'Changed terrain')
    let remnant=false
    for(const [actor,round,a] of trace){
      assert.equal(game.s.phase,'playing')
      assert.equal(game.side,actor)
      assert.equal(game.s.round,round)
      // Match play() when the lord falls midway through an elimination
      // turn. No fresh remnant order may replace a recorded command.
      if(!remnant&&!game.s.units.some(u=>!u.side&&u.type==='leader')){
        game.remnantTurns[actor]++
        remnant=true
      }
      game.act(a)
      if(a.kind==='end'||game.side!==actor)remnant=false
    }
    assert.notEqual(game.s.phase,'playing')
    const result=game.result()
    for(const field of ['rounds','winner','reason','hp','losses'])assert.deepEqual(result[field],outcome[field])
    const base={combat,terrain,trace,hash:outcome.hash,win:false,result}
    const checked=terminal(base,seat)
    assert.equal(checked.win,false)
    assert.equal(checked.timeout,outcome.timeout)
    return base
  }finally{game.dispose()}
}

export function hard(){
  const inputs=cohort(),{pools,jobs}=stages()
  const rows=inputs.map(({id,stage,i,origin,combat})=>{
    const {hash,row}=packed(join(stagePath(river,stage),'search',i+'.json.gz'))
    assert.equal(hash,origin,'Wrong training origin '+id)
    assert.equal(digest(row),origin,'Changed training row '+id)
    const job=jobs[stage-1][i]
    assert.ok(job&&job.i===i)
    for(const k of Object.keys(job))assert.deepEqual(row[k],job[k])
    assert.ok(!row.root.win&&(row.split===undefined||row.split==='search'))
    assert.equal(row.trace.length,row.rootCost.actions)
    const {config,seat,rival,terrain}=row
    const proof={row:{i,config,seat,rival,terrain},pool:structuredClone(pools[stage-1]),hash:row.root.hash}
    return {id,stage,i,origin,proof,base:restore(row,combat)}
  })
  assert.equal(new Set(rows.map(t=>t.base.terrain)).size,rows.length)
  return {key,rows}
}
