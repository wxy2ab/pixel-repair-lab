import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {interventions,compare,stats} from '../scripts/mistvale-evolution-concert-eval-audit.mjs'

const t={i:42,seat:1,players:2,terrain:'map'}
const end={kind:'end'},move={kind:'move',id:2,x:5,y:3,z:0},order={kind:'order',order:'charge',id:2}
const shot={kind:'attack',id:2,target:6,attack:1}
const at=(round,offset,action)=>({round,offset,action,stage:'concert'})
const prefix=[[0,3,end],[1,3,move]]
function data(suffix,events=[]){
  const trace=[...prefix,...suffix]
  return {trace,events,terrain:t.terrain,combat:123,hash:digest(trace),result:{winner:0}}
}
const old=data([[1,3,end],[0,4,end],[1,4,end]])
const check=game=>compare(t,old,game.data,interventions(t,old,game))
function record(round,sent,replaced=end){
  return {round,sent,first:sent[0],replaced,proposal:{round}}
}
test('any game without a real concert window retains the entire control path',()=>{
  assert.equal(check({data:old,log:[]}),null)
  assert.throws(()=>check({data:data([[1,3,shot]]),log:[]}))
  assert.throws(()=>check({data:{...old,result:{winner:1}},log:[]}))
  assert.throws(()=>check({data:{...old,combat:124},log:[]}))
})
test('binding the first displaced control order and all later suborders survives multiple rounds',()=>{
  const trace=data([[1,3,order],[1,3,shot],[1,3,end],[0,4,end],[1,4,move],[1,4,end]],
    [at(3,2,order),at(3,3,shot),at(4,6,move)])
  const game={data:trace,log:[record(3,[order,shot]),record(4,[move])]}
  const first=check(game)
  assert.equal(first.offset,2)
  assert.equal(first.firstEquivalent,false)
  assert.equal(first.prefix,digest(prefix))
  for(const corrupt of [
    x=>x.log[0].replaced=move,x=>x.log[0].first=shot,x=>x.log[0].sent.pop(),
    x=>x.log[1].round=3,x=>x.data.events[1].offset=2,x=>x.data.events[1].action=end,
    x=>x.data.trace[0]=[0,3,shot],x=>x.log.pop(),x=>x.log[0].proposal=null
  ]){
    const copy=structuredClone(game)
    corrupt(copy)
    assert.throws(()=>check(copy))
  }
})
test('matching commands do not count as changed and a later divergence is dated precisely',()=>{
  const game={data:{...old,events:[at(3,1,move)]},log:[record(3,[move],move)]}
  assert.equal(check(game),null)
  game.data=data([[1,3,shot],[1,3,end]],[at(3,1,move)])
  assert.equal(check(game).offset,2)
  assert.equal(check(game).firstEquivalent,true)
})
test('rotation and same-map paired estimates include unchanged seats and distinguish windows from orders',()=>{
  const score=(win,hash)=>({win,timeout:false,hash})
  const rows=[41,42].flatMap(i=>[0,1].map(seat=>({
    i,seat,players:2,orders:seat?[at(3,2,order),at(3,3,shot),at(4,5,move)]:[],
    change:seat?{firstEquivalent:false}:null,repairs:0,controlRepairs:0,
    results:{staged:score(false,'a'),form:seat?score(i===42,'b'):score(false,'a')}
  })))
  const s=stats(rows)
  assert.equal(s.play.all.games,4)
  assert.equal(s.play.all.maps,2)
  assert.deepEqual(s.gained,['42/1'])
  assert.deepEqual([s.active,s.issued,s.windows,s.sustained],[2,6,4,2])
  assert.throws(()=>stats(rows.slice(1)))
})
