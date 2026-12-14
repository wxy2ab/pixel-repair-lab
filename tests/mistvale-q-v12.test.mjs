import test from 'node:test'
import assert from 'node:assert/strict'
import {M,dir} from '../scripts/mistvale-v12-runtime.mjs'
import {sha,src,rows} from '../scripts/mistvale-parallel.mjs'

const file=name=>new URL(name,dir)
const digest=value=>sha(JSON.stringify(value))
const start=(extra={})=>M.createExpedition({seed:87451234,race:2,sides:2,length:1,
  mode:'war',victory:'leaders',neutral:'off',frontier:'off',difficulty:2,
  richness:2,fog:'all',size:3,...extra})

test('V12 reproduces option selection from all paired games with no draw counted as a win',()=>{
  const fit=JSON.parse(src(file('fit.json'))),maps=new Set()
  assert.equal(fit.modelSHA256,digest(M.v12Model))
  for(const [pool,n] of [['open',72],['capped',36]]){
    const data=rows(file(pool+'.jsonl')),m=M.v12Model[pool],info=fit[pool]
    assert.equal(info.sha256,sha(src(file(pool+'.jsonl'))))
    assert.equal(data.length,n*8)
    assert.equal(m.units.length,n*2)
    let wins=0
    const choices=[0,0,0,0]
    for(let i=0;i<n;i++){
      const group=data.slice(i*8,i*8+8),r=group[0]
      assert.ok(!maps.has(r.config.seed))
      maps.add(r.config.seed)
      assert.deepEqual(group.map(g=>g.side),[0,0,0,0,1,1,1,1])
      for(const [j,g] of group.entries()){
        assert.equal(g.openingHash,r.openingHash)
        assert.deepEqual(g.config,r.config)
        assert.equal(g.k,j%4)
        assert.equal(g.x[3],Number(g.config.fog==='all'))
        assert.equal(g.x[4],Number(g.config.fog==='partial'))
        assert.equal(g.winner===null,g.reason==='timeout')
        assert.equal(g.actionsSHA256.length,64)
        assert.deepEqual(g.x,m.units[i*2+g.side][0])
        if(g.k)continue
        const q=M.v12Values(g.x,m)
        assert.equal(q.length,4)
        assert.ok(q.every(Number.isFinite))
        const k=q.indexOf(Math.max(...q))
        choices[k]++
        wins+=Number(group[j+k].winner===g.side)
      }
    }
    assert.equal(info.training.wins,wins)
    assert.deepEqual(info.training.choices,choices)
    assert.equal(info.tuning.wins,Math.max(...info.candidates.map(c=>c.wins)))
  }
  assert.equal(maps.size,108)
})

test('V12 opening choice does not use changing fog, hidden enemy army, private treasury or RNG',()=>{
  const s=start(),other=structuredClone(s)
  assert.ok(M.v12Eligible(s))
  const before=digest(s),a=M.v12Turn(s)
  other.seed=999
  other.gold[1]=250
  for(const u of other.units)if(u.side&&!M.explored(other,u))u.hp=1
  assert.deepEqual(M.v12Features(s),M.v12Features(other))
  const b=M.v12Turn(other)
  assert.equal(a.index,b.index)
  assert.deepEqual(a.next(s),b.next(other))
  assert.equal(digest(s),before)
  assert.equal(a.plan.name,M.v12Names[a.index])
  assert.ok(a.index>=M.v11Names.length)
})

test('V12 distinguishes area fog from whole-board fog without exposing individual tiles',()=>{
  for(const [fog,bits] of [['off',[0,0]],['all',[1,0]],['partial',[0,1]]]){
    assert.deepEqual(M.v12Features(start({fog})).slice(3,5),bits)
  }
})

test('V12 keeps V11 for multiple armies, economy objectives and elimination',()=>{
  for(const extra of [{sides:3},{sides:4},{mode:'city'},{victory:'eliminate'}]){
    const s=start(extra)
    assert.ok(!M.v12Eligible(s))
    const a=M.v12Turn(s),b=M.v11Turn(s)
    assert.equal(a.index,b.index)
    assert.equal(M.v12Names[a.index],b.plan.name)
    assert.deepEqual(a.next(s),b.next(s))
  }
  const small=start({size:2})
  assert.ok(!M.v12Eligible(small))
  assert.equal(M.v12Turn(small),null)
})

test('V12 can cancel and replay both the supply convoy and quota search without mutating the input',async()=>{
  for(const limits of [undefined,{actions:2,trade:1}]){
    const s=start(limits?{townLimits:limits}:{}),before=digest(s)
    const stopped=await M.v12Turn(s,M.v12Model,true,()=>false)
    assert.equal(stopped,null)
    const a=M.v12Turn(s)
    const b=await M.v12Turn(s,M.v12Model,true,()=>true)
    assert.equal(digest(s),before)
    assert.equal(a.index,b.index)
    assert.equal(a.plan.name,M.v12Names[a.index])
    assert.ok(a.index>=M.v11Names.length+(limits?4:0))
    const copy=structuredClone(s)
    for(let i=0;;i++){
      assert.ok(i<200)
      const u=a.next(s),v=b.next(copy)
      assert.deepEqual(u,v)
      assert.ok(M.act(s,u)&&M.act(copy,v))
      if(u.kind==='end')break
    }
    assert.deepEqual(s,copy)
    assert.ok(M.valid(s))
    assert.equal(a.next(s),null)
  }
})
