import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v12b-runtime.mjs'
await import('../games/mistvale/v12-balance.js')
await import('../games/mistvale/v12-tide.js')

const start=(extra={})=>M.createExpedition({
  seed:141000007,race:4,sides:2,length:1,mode:'war',victory:'leaders',
  neutral:'off',frontier:'off',difficulty:2,richness:2,fog:'all',size:3,
  townLimits:{actions:1,trade:1},...extra
})

function play(s,k){
  const before=structuredClone(s),turn=M.v12Tide(s,k),log=[]
  assert.equal(turn.next({...s,round:s.round+1}),null)
  assert.equal(turn.next({...s,phase:'lost'}),null)
  while(!s.side&&s.phase==='playing'){
    const a=turn.next(s)
    if(!log.length)assert.deepEqual(s,before)
    if(a.kind==='recruit')assert.ok(M.stats({side:0,type:a.type}).cost<=s.gold[0])
    assert.ok(log.length<140&&M.act(s,a),JSON.stringify(a))
    log.push(a)
    const usage=M.townCounts(s)
    assert.ok(usage.actions<=1&&usage.trade<=1)
  }
  assert.equal(turn.next(s),null)
  assert.ok(M.valid(s))
  return log
}

test('Both Tidekin openings ignore invisible armies and private enemy funds',()=>{
  for(const k of [0,1]){
    const s=start(),other=structuredClone(s)
    const hidden=other.units.filter(u=>u.side&&!M.explored(other,u))
    assert.ok(hidden.length)
    for(const u of hidden)u.hp=1
    other.gold[1]+=1000
    other.eco.stocks[1].gem+=20
    const log=play(s,k)
    assert.deepEqual(log,play(other,k))
    assert.equal(log[0].type,'academy')
    assert.ok(log.some(a=>a.kind==='recruit'&&a.type==='turtle'))
    assert.ok(log.some(a=>a.kind==='move'))
  }
})

test('A gem shortage uses one trade and defers construction until the next turn',()=>{
  const s=start()
  M.ecoStock(s).gem=0
  const log=play(s,1)
  assert.equal(log[0].op,'buy')
  assert.equal(log[0].type,'gem')
  assert.equal(log.filter(a=>a.kind==='economy').length,1)
  assert.ok(M.act(s,{kind:'end'}))
  assert.equal(play(s,1)[0].type,'academy')
})

test('A capped three-sided town buys a shooter with cash when a shellback costs too much',()=>{
  const s=start({sides:3})
  s.gold[0]=M.stats({side:0,type:'reefbow'}).cost
  const log=play(s,1)
  assert.deepEqual(log.filter(a=>a.kind==='recruit').map(a=>a.type),['reefbow'])
  assert.equal(s.gold[0],0)
  assert.throws(()=>M.v12Tide(s,2),/Invalid Tidekin/)
})

test('A reef archer steps into the river before shooting an exposed land unit',()=>{
  const s=start({fog:'off'})
  const archer=s.units.find(u=>u.type==='archer'),target=s.units.find(u=>u.type==='groveblade')
  Object.assign(archer,{type:'reefbow',x:20,y:10})
  const {hp,mp}=M.stats(archer)
  Object.assign(archer,{hp,mp})
  Object.assign(target,{x:15,y:10})
  s.gold[0]=0
  assert.ok(M.valid(s))
  const log=play(s,1).filter(a=>a.id===archer.id)
  assert.equal(log[0].kind,'move')
  assert.equal(M.mapOf(s).tiles[log[0].y][log[0].x],'w')
  assert.equal(log[1].kind,'attack')
  assert.equal(log[1].target,target.id)
})
