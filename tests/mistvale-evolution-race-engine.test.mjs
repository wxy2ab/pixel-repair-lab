import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {start} from '../scripts/mistvale-evolution-race-engine.mjs'
import {home as forks} from '../scripts/mistvale-evolution-fork-panel.mjs'
import {home,setup,block} from '../scripts/mistvale-evolution-horizon-games.mjs'

function engine(t){
  const M=runtime()
  t.after(installKnownForts(M))
  return M
}
function run(t,M,proof,spec){
  const game=start(M,proof,spec)
  t.after(game.dispose)
  return game
}
const fixture={row:{seat:0,rival:'v1312',
  config:{seed:135,races:[0,2],size:3,mode:'war',fog:'all',limit:1}},
  pool:{champion:{}}}

test('pause before the first command is free, private, single-use and bounded',t=>{
  const M=engine(t),s=run(t,M,fixture,{arm:'keep'})
  for(const n of [0,1.1,-1,Infinity,NaN])assert.throws(()=>s.advance(n),/budget/)
  let visits=0
  const pause=({offset,view,round})=>{
    visits++
    assert.equal(round,1)
    assert.equal(offset,0)
    assert.equal(view.config.seed,0)
    assert.equal(view.seed,0)
    assert.equal(view.rng,undefined)
    assert.equal(view.eco.rng,undefined)
    assert.equal(view.gold[1],0)
    assert.ok(view.units.every(u=>!u.side||M.explored(view,u)))
    assert.throws(()=>s.advance(1),/already advancing/)
    view.units.length=0
    view.gold[0]=0
    return true
  }
  assert.deepEqual(s.advance(7,pause),{spent:0,offset:0,ended:false})
  assert.deepEqual(s.advance(1,pause),{spent:1,offset:1,ended:false})
  const end=s.advance(200,pause)
  assert.ok(end.ended)
  assert.equal(visits,1)
  assert.equal(end.spent+1,end.data.trace.length)
  assert.equal(end.offset,end.data.result.commands.reduce((n,x)=>n+x,0))
  assert.deepEqual(s.advance(1,pause),{...end,spent:0})
  s.dispose()
  assert.throws(()=>s.advance(1),/disposed/)
})

test('reject unknown, unbound and invalid fork programs',t=>{
  const M=engine(t)
  for(const arm of ['bad','once/other','once/hero','once/trio'])
    assert.throws(()=>start(M,fixture,{arm}),/Invalid/)
  assert.throws(()=>start(M,{...fixture,row:{...fixture.row,terrain:'bad'}},{arm:'line'}),/terrain/)
  const s=run(t,M,fixture,{arm:'keep'})
  assert.throws(()=>s.advance(1,async()=>true),/synchronous/)
  assert.throws(()=>s.advance(1),/disposed/)
})

const skip=!existsSync(join(home,'block-7.json'))&&'Training archive is optional'
let db
function records(i,seat){
  db??=setup(true)
  const j=Math.floor(i/3),task=db.plan.tasks.find(t=>t.i===i&&t.seat===seat)
  const {base,proof}=db.get(task)
  const r=block(j,db).rows.find(t=>t.i===i&&t.seat===seat)
  assert.equal(r.original.hash,base.hash)
  const prior=read(join(forks,'search-0','block-'+Math.floor(j/3)+'.json'))
  assert.equal(prior.hash,digest(prior.rows))
  const past=prior.rows.find(t=>t.i===i&&t.seat===seat)
  assert.deepEqual(past.original,r.original)
  return {base,proof,past,r}
}
function starts(trace,seat){
  const offsets=[]
  for(const [j,[actor,round]] of trace.entries()){
    const prev=trace[j-1]
    if(actor===seat&&(!prev||prev[0]!==seat||prev[2].kind==='end'))offsets.push([j,round])
  }
  return offsets
}

test('interleave controllers across seats, within a three-move fork and at exact budget boundaries',
  {skip},t=>{
    const M=engine(t),a=records(21,0),b=records(21,1)
    const {point,results}=a.past.cases.find(c=>c.results.trio)
    const trials=[
      {game:run(t,M,b.proof,{arm:'keep'}),seat:1},
      {game:run(t,M,a.proof,{arm:'once/trio',point}),seat:0},
      {game:run(t,M,b.proof,{arm:'line'}),seat:1}
    ]
    for(const trial of trials)Object.assign(trial,{offset:0,seen:[]})
    for(let j=0;trials.some(t=>!t.data);j++){
      assert.ok(j<300)
      for(const [i,trial] of trials.entries()){
        if(trial.data)continue
        const budget=i===1?1:[2,7,19,4][j%4]
        const step=trial.game.advance(budget,({offset,round,view})=>{
          assert.equal(view.seat,trial.seat)
          trial.seen.push([offset,round])
          // Mutating the observer's copy must never affect the archived log.
          view.units.length=0
          return true
        })
        assert.equal(step.offset,trial.offset+step.spent)
        assert.ok(step.spent>=0&&step.spent<=budget)
        assert.equal('data' in step,step.ended)
        trial.offset=step.offset
        if(step.ended)trial.data=step.data
      }
    }
    for(const {data,offset,seen,seat} of trials){
      assert.equal(offset,data.trace.length)
      assert.deepEqual(seen,starts(data.trace,seat))
    }
    const [keep,once,line]=trials.map(t=>t.data)
    assert.deepEqual(keep.trace,b.base.trace)
    assert.deepEqual(keep.result,b.base.result)
    assert.equal(keep.hash,b.base.hash)
    assert.equal(once.issued,results.trio.issued)
    assert.equal(once.hash,results.trio.hash)
    assert.equal(digest([results.trio.input,once]),results.trio.link)
    assert.equal(line.hash,b.r.results.line.hash)
    assert.equal(digest([b.r.results.line.input,line]),b.r.results.line.link)
  })

test('elimination keeps the original remnant controller and reports its turn starts',{skip},t=>{
  const M=engine(t),{base,proof}=records(15,0)
  const game=run(t,M,proof,{arm:'keep'})
  const seen=[]
  let result
  do{
    result=game.advance(11,({view,offset,round})=>{
      seen.push([offset,round])
      return !view.units.some(u=>!u.side&&u.type==='leader')
    })
  }while(!result.ended)
  assert.ok(base.result.remnantTurns[0]>0)
  assert.deepEqual(result.data.result,base.result)
  assert.deepEqual(result.data.trace,base.trace)
  assert.deepEqual(seen,starts(base.trace,0))
  assert.equal(result.data.hash,base.hash)
})
