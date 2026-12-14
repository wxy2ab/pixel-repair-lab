import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {M,dir} from '../scripts/mistvale-v11-runtime.mjs'

// No evaluation reports or league fixtures. Rebuild the training value table
// independently from the paired runs and check the model the game imports.
const read=name=>readFileSync(new URL(name,dir),'utf8').replaceAll('\r\n','\n')
const hash=text=>createHash('sha256').update(text).digest('hex')
const digest=value=>hash(JSON.stringify(value))
const samples=read('openings.jsonl')
const rows=samples.trim().split('\n').map(JSON.parse)
const options=[[1,3,5,6],[1,3,5,6],[2,4,5,8]]
const start=(group,extra={})=>M.createExpedition({...rows.find(r=>r.group===group).config,...extra})

test('V11 weights reproduce 36 matched openings and all 144 terminal returns',()=>{
  const fit=JSON.parse(read('fit.json'))
  assert.equal(fit.samples,hash(samples))
  assert.equal(fit.digest,digest(M.v11Model))
  assert.deepEqual(fit.model,M.v11Model)
  assert.equal(M.v11Model.version,11)
  assert.equal(M.v11Model.prior,digest(M.v10Model))
  assert.equal(rows.length,144)
  const unique=new Set()
  const table=options.map((keys,group)=>{
    const totals=new Map(keys.map(k=>[k,{k,n:0,wins:0,q:0}]))
    for(let i=0;i<12;i++){
      const seed=812110000+100*group+i
      const paired=rows.filter(r=>r.config.seed===seed)
      assert.deepEqual(paired.map(r=>r.k).sort((a,b)=>a-b),keys)
      const s=M.createExpedition(paired[0].config),opening=digest(s)
      unique.add(opening)
      assert.ok(M.valid(s))
      for(const r of paired){
        assert.equal(r.group,group)
        assert.deepEqual(r.config,paired[0].config)
        assert.equal(r.opening,opening)
        assert.equal(r.limit,M.mapOf(s).limit)
        assert.ok(r.rounds>0&&r.rounds<=r.limit)
        assert.equal(r.log.length,r.rounds)
        assert.ok(r.log.every(([n,lost],i)=>n>0&&lost>=(r.log[i-1]?.[1]??0)&&lost<=r.lost))
        assert.equal(r.won,r.reason==='expedition')
        const t=totals.get(r.k)
        t.n++
        t.wins+=Number(r.won)
        t.q+=r.won?1-.35*r.rounds/r.limit-.45*Math.min(1,r.lost/60):-2
      }
    }
    return [...totals.values()].map(t=>({...t,q:+(t.q/t.n).toFixed(6)}))
      .sort((a,b)=>b.wins-a.wins||b.q-a.q)
  })
  assert.equal(unique.size,36)
  assert.deepEqual(table,M.v11Model.table)
})

function masked(s){
  const copy=structuredClone(s)
  function hide(obj,key){
    Object.defineProperty(obj,key,{get(){assert.fail('Private input read: '+key)}})
  }
  hide(copy,'seed')
  hide(copy,'rng')
  hide(copy.eco,'rng')
  for(const u of copy.units)if(u.side&&!M.explored(copy,u)){
    for(const key of ['type','hp','branch','training','gear','mp','xp'])hide(u,key)
  }
  return copy
}

test('V11 chooses the fitted plan under fog and rechecks legal orders and town budgets',async()=>{
  for(const group of [0,1,2]){
    let s=start(group)
    const limits=M.townLimits(s)
    assert.ok(s.units.some(u=>u.side&&!M.explored(s,u)))
    assert.ok(M.v11Changed(masked(s)))
    const {k}=M.v11Model.table[group][0]
    const turn=await M.v11Turn(masked(s),M.v11Model,true,()=>true)
    const guide=M.v10Guide(s,k)
    assert.equal(turn.index,k)
    assert.equal(turn.plan.name,M.v11Names[k])
    const sample=rows.find(r=>r.config.seed===s.config.seed&&r.k===k)
    for(let i=0;i<sample.log[0][0];i++){
      const a=turn.next(masked(s))
      assert.deepEqual(a,guide.next(s))
      if(a.kind==='economy')assert.ok(M.economy.quote(s,a))
      s=structuredClone(s)
      assert.ok(M.act(s,a))
      assert.ok(M.valid(s))
      const used=M.townCounts(s)
      assert.ok(used.actions<=limits.actions&&used.trade<=limits.trade)
    }
    assert.equal(s.side,1)
    assert.equal(turn.next(s),null)
  }
})

test('V11 preserves the prior outside trained profiles and supports cancellation',async()=>{
  for(const [group,override] of [[0,{sides:3}],[0,{fog:'partial'}],[0,{fog:'off'}],
    [1,{townLimits:{actions:2,trade:1}}],[2,{richness:3}],[2,{victory:'leaders'}]]){
    const s=start(group,override)
    assert.equal(M.v11Changed(s),false)
    const turn=M.v11Turn(s),prior=M.v10Turn(s)
    assert.equal(turn.index,prior.index)
    assert.deepEqual(turn.next(s),prior.next(s))
  }
  const s=start(0)
  assert.equal(M.v11Turn(s,null),null)
  assert.equal(await M.v11Turn(s,M.v11Model,true,()=>false),null)
  assert.equal(M.v11Turn(s,M.v11Model,false).index,M.v10Turn(s,M.v10Model,false).index)
  for(const unsupported of [start(0,{size:2}),{...s,side:1},{...s,phase:'won'}]){
    assert.equal(M.v11Changed(unsupported),false)
    assert.equal(M.v11Turn(unsupported),null)
  }
})

test('V11 two-side finish waits for sight, closes range and stops on victory',async()=>{
  const s=start(0,{sides:2})
  const lord=s.units.find(u=>u.side&&u.type==='leader')
  assert.ok(!M.explored(s,lord))
  assert.equal(M.v11Orders.checkmate(masked(s),.72),undefined)
  // The clear hex next to the keep on this training seed is in sight.
  Object.assign(lord,{x:30,y:14,hp:1})
  assert.ok(M.valid(s)&&M.explored(s,lord))
  const turn=await M.v11Turn(masked(s),M.v11Model,true,()=>true)
  const move=turn.next(masked(s))
  assert.equal(move.kind,'move')
  assert.ok(M.act(s,move))
  const shot=turn.next(masked(s))
  assert.equal(shot.kind,'attack')
  assert.equal(shot.target,lord.id)
  assert.ok(M.act(s,shot))
  assert.ok(M.valid(s))
  assert.equal(s.phase,'won')
  assert.equal(turn.next(s),null)
})
