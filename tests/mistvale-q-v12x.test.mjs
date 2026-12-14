import {M,dir} from '../scripts/mistvale-v12x-runtime.mjs'
import {sha,src,rows} from '../scripts/mistvale-parallel.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'

const url=f=>new URL(f,dir)
const digest=x=>sha(JSON.stringify(x))
const start=(changes={})=>M.createExpedition({
  seed:88371015,race:2,sides:2,length:1,fog:'all',size:3,richness:2,
  difficulty:2,mode:'war',victory:'leaders',neutral:'off',frontier:'off',...changes})
const capped={townLimits:{actions:1,trade:1}}

test('V12.1 uses four paired plans per seat and a disjoint opening per training group',()=>{
  const file=url('budget.jsonl'),fit=JSON.parse(src(url('budget-fit.json')))
  const log=rows(file),m=M.v12BudgetModel,training=fit.training
  assert.equal(fit.sha256,sha(src(file)))
  assert.equal(fit.modelSHA256,digest(m))
  assert.equal(fit.trainerSHA256,sha(src(new URL('../scripts/train-mistvale-v12-budget.mjs',import.meta.url))))
  const meta=JSON.parse(src(url('budget.json')))
  const files=['sample-mistvale-v12-budget','mistvale-league'].map(n=>'scripts/'+n+'.mjs')
  for(const n of ['v12-budget','v12-command','v12-policy','v11-command','v11-policy','v11-weights'])
    files.push('games/mistvale/'+n+'.js')
  assert.equal(meta.digest,sha(files.map(f=>sha(src(new URL('../'+f,import.meta.url)))).join('-')))
  assert.equal(meta.sha256,fit.sha256)
  assert.equal(log.length,768)
  const groups=Object.values(Object.groupBy(log,r=>r.openingHash))
  assert.equal(groups.length,96)
  assert.equal(m.units.length,192)
  const choices=[0,0,0,0]
  let wins=0
  for(const [i,group] of groups.entries()){
    assert.equal(group.length,8)
    for(const [j,r] of group.entries()){
      assert.equal(r.config.seed,88200000+i)
      assert.equal(r.k,j%4)
      assert.equal(r.side,j>>2)
      assert.equal(r.winner===null,r.reason==='timeout')
      assert.equal(r.x[3],+(r.config.fog==='all'))
      assert.equal(r.x[13],+(r.config.townLimits.actions===1))
      assert.equal(r.x[14],+!r.config.townLimits.actions)
      assert.deepEqual(r.x,m.units[2*i+r.side][0])
      assert.ok(r.effect.trade<=r.rounds*r.config.townLimits.trade)
      if(r.k)continue
      const q=M.v12Values(r.x,m)
      assert.equal(q.length,4)
      assert.ok(q.every(Number.isFinite))
      const k=q.indexOf(Math.max(...q))
      choices[k]++
      wins+=Number(group[j+k].winner===r.side)
    }
  }
  assert.deepEqual(choices,training.choices)
  assert.equal(wins,training.wins)
  assert.equal(fit.tuning.wins,Math.max(...fit.candidates.map(q=>q.wins)))
})

test('Open duels retain V12. Limited duels and the wide objectives use separate heads',async()=>{
  const open=start(),classic=M.v12Turn(open),driver=M.v12xTurn(open)
  assert.equal(driver.index,classic.index)
  assert.deepEqual(driver.next(open),classic.next(open))
  assert.equal(M.v12xTurn(start({size:2})),null)
  for(const rules of [capped,{townLimits:{trade:1}},{townLimits:{actions:2}},
    {sides:3},{sides:4,...capped},{mode:'city'},{victory:'eliminate'},
    {mode:'city',sides:4,victory:'eliminate',...capped}]){
    const s=start(rules),before=digest(s)
    const a=M.v12xTurn(s),b=await M.v12xTurn(s,undefined,true,()=>true)
    assert.equal(a.index,b.index)
    assert.equal(a.plan.name,M.v12xNames[a.index])
    const names=M.v12Eligible(s)?M.v12BudgetNames:M.v12WideNames
    assert.ok(names.includes(a.plan.name))
    assert.deepEqual(a.next(s),b.next(s))
    assert.equal(digest(s),before)
    assert.equal(await M.v12xTurn(s,undefined,true,()=>false),null)
  }
})

test('Budget selection is independent of hidden armies, enemy funds, future draws and exploration',()=>{
  const s=start(capped),other=structuredClone(s)
  other.seed=789
  other.gold[1]+=600
  for(const u of other.units)if(u.side&&!M.explored(other,u))u.hp=1
  assert.deepEqual(M.v12BudgetInputs(s),M.v12BudgetInputs(other))
  assert.equal(M.v12xTurn(s).index,M.v12xTurn(other).index)
  assert.deepEqual(M.v12xTurn(s).next(s),M.v12xTurn(other).next(other))
  const x=M.v12BudgetInputs(s)
  for(let i=0;i<4;i++){
    const state=structuredClone(s),t=M.v12BudgetOption(state,i)
    const first=t.next(state)
    assert.ok(first&&M.act(state,first))
    assert.deepEqual(M.v12BudgetInputs(state),x)
    assert.equal(t.next({...state,side:1}),null)
    assert.equal(t.next({...state,round:state.round+1}),null)
    assert.equal(t.next({...state,phase:'lost'}),null)
  }
})

test('One action towns cannot buy a missing input and spend it in the same turn',()=>{
  for(const townLimits of [{actions:1,trade:1},{actions:2,trade:1},{actions:3,trade:2},{trade:1}]){
    for(const k of [0,1,2,3]){
      const s=start({townLimits}),t=M.v12BudgetOption(s,k)
      let count=0
      while(s.side===0&&s.phase==='playing'){
        const a=t.next(s)
        assert.ok(++count<150&&a&&M.act(s,a))
        if(a.kind==='end')break
        const usage=M.townCounts(s)
        assert.ok(usage.trade<=townLimits.trade)
        if(townLimits.actions)assert.ok(usage.actions<=townLimits.actions)
      }
    }
  }
})

test('Eligible old saves may lack a capital array until the first capital upgrade',()=>{
  const s=start({seed:88120001,richness:3,townLimits:{actions:3,trade:1}})
  delete s.eco.capitals
  assert.ok(M.valid(s)&&M.v12Eligible(s))
  for(let i=0;i<M.v12BudgetNames.length;i++){
    const live=structuredClone(s),turn=M.v12BudgetOption(live,i)
    let actions=0
    while(live.side===0&&live.phase==='playing'){
      const cmd=turn.next(live)
      assert.ok(++actions<40&&cmd&&M.act(live,cmd))
      if(cmd.kind==='end')break
    }
    assert.ok(actions>=3)
    assert.ok(M.valid(live))
  }
})
