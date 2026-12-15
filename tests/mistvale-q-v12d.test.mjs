import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {M,dir} from '../scripts/mistvale-v12d-runtime.mjs'
import {schedule,faction} from '../scripts/mistvale-v12d-maps.mjs'
import {rows,src,sha} from '../scripts/mistvale-parallel.mjs'
const file=f=>new URL(f,dir)
const json=name=>JSON.parse(src(file(name+'.json')))
const start=cfg=>M.createExpedition(M.scenario({
  seed:49312213,race:4,difficulty:2,neutral:'off',frontier:'off',sides:2,
  mode:'war',victory:'leaders',size:3,fog:'all',richness:2,length:1,...cfg
}))
const limits=n=>n?{townLimits:{actions:n,trade:n===3?2:1}}:{}
function firstTurn(state,driver){
  const trace=[]
  while(state.phase==='playing'&&!state.side&&state.round===1){
    const a=driver.next(state)
    assert.ok(a&&trace.length<160&&M.act(state,a))
    trace.push(a)
    const caps=M.townLimits(state),used=M.townCounts(state)
    if(caps.trade)assert.ok(used.trade<=caps.trade)
    if(caps.actions)assert.ok(used.actions<=caps.actions)
  }
  assert.ok(trace.length&&M.valid(state))
  return trace
}

test('Duel choices require Tidekin, full fog and a supported action cap',()=>{
  const model=M.v12dModel
  assert.deepEqual(model.duel,{full:[1,2],other:[]})
  for(const actions of [1,2,3,0])for(const fog of ['all','partial','off'])for(const race of [0,1,2,3,4,5]){
    const s=start({fog,race,...limits(actions)})
    const column=race===4&&fog==='all'&&[1,2].includes(actions)
    assert.equal(M.v12dPick(s),column?'column':'v12b')
    assert.equal(M.v12dPick(s,{duel:model.duel}),M.v12dPick(s))
  }
  for(const cfg of [{},{mode:'city'},{victory:'eliminate'},{race:2,...limits(3)},{...limits(1)},{...limits(2)}]){
    const s=start(cfg),b=structuredClone(s)
    const expected=M.v12dPick(s)==='v12b'?M.v12bTurn(b):M.v12cOption(b,'column')
    assert.deepEqual(firstTurn(s,M.v12dTurn(s)),firstTurn(b,expected))
  }
})

test('Production controllers support cancellation, obey caps and use stable public openings',async()=>{
  for(const [sides,race,victory,group] of [[3,4,'eliminate','tide3'],[3,4,'leaders','unchanged'],
    [4,4,'leaders','tide4'],[4,4,'eliminate','tide4'],[4,1,'eliminate','dusk4'],
    [4,1,'leaders','dusk4'],[4,5,'eliminate','unchanged']]){
    const s=start({sides,race,victory,mode:'city',project:'trade',...limits(1)})
    assert.equal(M.v12dGroup(s),group)
    const plan=M.v12dPick(s)
    const copy=structuredClone(s)
    for(const u of copy.units)if(u.side&&!M.explored(copy,u))u.hp=1
    copy.gold[1]+=5000
    assert.equal(M.v12dPick(copy),plan)
    assert.equal(await M.v12dTurn(s,M.v12dModel,true,()=>false),null)
    const a=M.v12dTurn(s),b=await M.v12dTurn(copy,M.v12dModel,true,()=>true)
    assert.equal(a.index,b.index)
    assert.equal(a.plan.name,M.v12dNames[a.index])
    assert.deepEqual(a.next(s),b.next(copy))
    const clean=structuredClone(s)
    const full=firstTurn(s,M.v12dTurn(s))
    if(group==='unchanged')assert.deepEqual(full,firstTurn(clean,M.v12cTurn(clean)))
    assert.equal(M.v12dPick(s),plan)
    assert.equal(a.next(s),null)
  }
  assert.equal(M.v12dTurn(start({size:2})),null)
})

test('Training records reproduce all model weights without the test files',()=>{
  const script=fileURLToPath(new URL('../scripts/train-mistvale-v12d.mjs',import.meta.url))
  execFileSync(process.execPath,[script,'--verify'])
  const fit=json('fit')
  assert.equal(fit.modelSHA256,sha(JSON.stringify(M.v12dModel)))
  for(const name of Object.keys(fit.hashes))assert.doesNotMatch(name,/test|baseline|diagnosis/)
  assert.equal(fit.stats.duel.before,85)
  assert.equal(fit.stats.duel.wins,98)
  for(const [group,plans] of Object.entries(M.v12dPlans)){
    const m=M.v12dModel[group],report=fit.stats[group]
    assert.equal(report.count,72)
    assert.deepEqual(plans,m.plans)
    assert.ok(report.training.wins>=report.fixed[0].wins)
    for(const values of [m.mean,...Object.values(m.cells)]){
      assert.equal(values.length,plans.length)
      assert.ok(values.every(Number.isFinite))
    }
  }
})

test('Each seat, terrain and command digest is covered by an independent audit',()=>{
  const script=fileURLToPath(new URL('../scripts/audit-mistvale-v12d.mjs',import.meta.url))
  execFileSync(process.execPath,[script,'--verify'])
  const train=schedule('train'),test=schedule('test')
  const live=rows(file('test.jsonl')),previous=rows(file('baseline.jsonl'))
  assert.equal(new Set(train.map(r=>r.config.seed)).size,168)
  assert.equal(new Set(live.map(r=>r.terrainHash)).size,224)
  assert.equal(live.length,664)
  assert.equal(test.length,live.length)
  assert.equal(previous.length,live.length)
  for(const [i,g] of live.entries()){
    assert.equal(g.seat,test[i].seat)
    assert.deepEqual(g.config,test[i].config)
    assert.equal(g.x[20],faction(g.config,g.seat))
    if(g.group==='unchanged'){
      assert.equal(previous[i].reused,true)
      assert.equal(previous[i].actionsSHA256,g.actionsSHA256)
    }else assert.ok(!previous[i].reused)
  }
  const history=json('regression')
  assert.equal(history.stress[0].games,20)
  assert.equal(history.stress[0].lost+history.stress[0].gained,0)
  for(const item of [history.main,history.followup])assert.ok(item.after>=item.before)
  for(const name of ['tide3','tide4','dusk4']){
    const q=live.filter(r=>r.group===name)
    assert.ok(q.length>=48&&q.some(r=>r.config.mode==='city'&&r.config.fog==='all'))
    assert.ok(q.some(r=>r.config.townLimits?.actions===1))
    assert.equal(new Set(q.map(r=>r.seat)).size,q[0].config.sides)
  }
})
