import test from 'node:test'
import assert from 'node:assert/strict'
import {M,lesson} from '../scripts/mistvale-ehp-runtime.mjs'
for(const file of ['ehp-weights','ehp-model','ehp-network','ehp-six','strategy-weights','strategy-pilot'])
  await import('../games/mistvale/'+file+'.js')
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b)

test('the EHP comparison observes private-stream isolation, actual costs and both armies on either turn',()=>{
  const {s}=lesson(110000)
  const original=structuredClone(s)
  const action=M.strategyShortlist(s)[0].action
  const copy=structuredClone(s)
  assert.ok(M.act(copy,action))
  const x=M.ehpProject(s,action,1)
  assert.deepEqual(s,original)
  assert.ok(x.before[0].reserve!==x.after[0].reserve)
  const view=M.ehpSnapshot(copy)
  assert.ok(view.canEstimate)
  for(const [i,t] of view.teams.entries()){
    close(x.after[i].hp,t.hp)
    close(x.after[i].next,view.next[i])
    close(x.after[i].forecast,t.forecast)
    close(x.delta[i].threat,t.threat-x.before[i].threat)
    assert.ok(x.after[i].next>=0)
  }
  close(x.change,M.ehpValue(copy)-M.ehpValue(s))
  for(const [o,k] of [[s,'rng'],[s,'seed'],[s.eco,'rng']])
    Object.defineProperty(o,k,{get(){throw Error('Read private dice')}})
  assert.deepEqual(x,M.ehpProject(s,action,1))
  assert.equal(M.ehpProject(s,{kind:'invalid'}),null)
  const end=M.ehpProject(s,{kind:'end'},1)
  assert.ok(end.after.every(t=>Number.isFinite(t.hp)&&Number.isFinite(t.next)))
  assert.ok(M.ehpSearch(s,{depth:2,width:3,samples:1}).ranked.length)
})

test('true damage uses an exact hit/miss mixture even at a sampling budget of one',()=>{
  const s=M.newGame(0,2026),[,a,,,,b]=s.units
  Object.assign(b,{x:5,y:6,hp:7})
  a.learned=['piercingtip']
  const act={kind:'skill',skill:'piercingtip',id:a.id,target:b.id}
  const p=M.skillPreview(s,a.id,act.skill,b.id)
  assert.ok(p.killChance>0&&p.killChance<1)
  const before=structuredClone(s)
  const result=M.ehpProject(s,act,1)
  assert.ok(result.binary)
  assert.deepEqual(result,M.ehpProject(s,act,128))
  const branch=[]
  for(let i=1;!branch[0]||!branch[1];i++){
    assert.ok(i<=512)
    const copy=M.strategyFork(s,i),events=M.act(copy,act)
    branch[Number(!!events[0].damage)]??=M.ehpSnapshot(copy)
  }
  for(const [i,t] of result.after.entries())for(const k of ['hp','forecast','threat','commandRisk'])
    close(t[k],branch[0].teams[i][k]*(1-p.killChance)+branch[1].teams[i][k]*p.killChance)
  assert.deepEqual(s,before)
})

test('extra deployable funds never decrease an otherwise identical evaluation',()=>{
  for(let i=0;i<18;i++){
    const {s}=lesson(110000+i),view=M.ehpSnapshot(s)
    s.gold[0]+=30
    const better=M.ehpSnapshot(s)
    assert.ok(better.teams[0].economy>=view.teams[0].economy)
    if(better.parts[6]===view.parts[6])assert.ok(better.estimate>=view.estimate)
    assert.deepEqual(better.teams.map(t=>t.hp),view.teams.map(t=>t.hp))
    assert.ok(Math.abs(better.estimate)<1)
  }
})

test('bounded EHP search keeps exhaustive root values and honors terminal states and fog',()=>{
  const {s}=lesson(110000)
  const opts={width:3,depth:3,samples:1}
  const a=M.ehpSearch(s,opts)
  assert.deepEqual(a.ranked,M.ehpSearch(s,{...opts,prune:false}).ranked)
  assert.ok(a.ranked.every(r=>Number.isFinite(r.score)&&M.act(structuredClone(s),r.plan.action)))
  assert.equal(M.ehpValue({...s,phase:'won'}),1)
  assert.equal(M.ehpValue({...s,phase:'lost'}),-1)
  const fog=M.createExpedition({seed:707,mode:'mixed',size:2,sides:3,fog:'partial',frontier:'all'})
  assert.equal(M.ehpSnapshot(fog).estimate,undefined)
  assert.equal(M.ehpSearch(fog,opts),null)
  assert.equal(M.ehpProject(fog,{kind:'end'}),null)
})
test('the six combat values use the same projection for every search leaf and ignore private rolls',()=>{
  const {s}=lesson(110000),opts={width:3,depth:3,samples:1}
  const board=M.ehpBoard(s)
  assert.equal(board.teams.length,2)
  for(const row of board.teams)assert.deepEqual(Object.keys(row),['hp','actual','potential'])
  const copy=structuredClone(s)
  const a=M.ehpSixSearch(s,opts)
  assert.deepEqual(a.ranked,M.ehpSixSearch(s,{...opts,prune:false}).ranked)
  const act=a.ranked[0].plan.action
  const expected=M.ehpAction(s,act,1)
  assert.deepEqual(copy,s)
  assert.ok(M.act(copy,act))
  close(expected.change,M.ehpSixValue(copy)-M.ehpSixScore(board))
  for(const [o,k] of [[s,'rng'],[s,'seed'],[s.eco,'rng']])
    Object.defineProperty(o,k,{get(){throw Error('Read live random stream')}})
  assert.deepEqual(M.ehpAction(s,act,1),expected)
  assert.equal(M.ehpSixScore({...board,phase:'lost'}),-1)
  assert.equal(M.ehpSixScore({...board,phase:'won'}),1)
})
