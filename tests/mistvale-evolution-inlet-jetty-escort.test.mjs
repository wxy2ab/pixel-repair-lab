import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {escort} from '../scripts/mistvale-evolution-inlet-jetty-escort.mjs'
import {get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {M} from '../scripts/mistvale-v136-forks.mjs'
import {game} from '../scripts/mistvale-evolution-estuary-series.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const undo=installKnownForts(M),mask=protectedView(M)
after(()=>{mask.close();undo()})
const eq=assert.deepEqual
function fixture(fog,fn){
  const g=open({seed:1381,sides:2,races:[0,0],fog})
  try{
    // Detach the sandbox from the overlay for the real, original army.
    const v=g.view()
    v.config={...v.config,seed:0}
    const at=(j,x,y,mp=0)=>({...v.units[j],x,y,mp})
    fn(v,at)
  }finally{g.dispose()}
}
function probe(s,style){
  const events=[]
  const fallback=()=>({next:()=>({kind:'end'})})
  const controller=escort(style)(M,{notify:e=>events.push(e)},fallback)
  const turn=mask.wrap(controller)(s)
  const action=turn.next(s)
  if(events.length)eq(events[0].action,action)
  if(action.kind==='move'){
    const options=M.moves(s,action.id,false)
    assert.ok(options.some(p=>p.x===action.x&&p.y===action.y&&p.cost>0))
  }
  return {action,why:events[0]?.why,turn,events}
}
test('one covered advance can lure a lone enemy, never a second attacker or an unsupported approach',()=>{
  fixture('off',(v,at)=>{
    const lord=at(0,1,0),bow=at(2,2,2),rider=at(4,2,1,3),foe=at(7,2,6)
    const units=[lord,bow,rider,foe]
    const original=structuredClone(units)
    const bait=probe({...v,units},'bait')
    eq([bait.why,bait.action.id],['bait',rider.id])
    assert.ok(M.distance(bait.action,foe)<M.distance(rider,foe))
    for(const group of [[...units,at(10,4,6)],[lord,rider,foe],[lord,bow,{...rider,hp:1},foe]]){
      eq(probe({...v,units:group},'bait').action.kind,'end')
    }
    eq(probe({...v,units},'screen').action.kind,'end')
    eq(units,original)
  })
})
test('the guard goes between an exposed lord and bow, reducing real expected damage',()=>{
  fixture('off',(v,at)=>{
    const lord=at(0,2,1),guard=at(1,1,1,2),archer=at(8,2,4)
    const before={...v,units:[lord,guard,archer]}
    const result=probe(before,'screen'),{x,y,id}=result.action
    eq([result.why,id],['shield',guard.id])
    const held={...guard,x,y}
    const next={...v,units:[lord,held,archer]}
    assert.ok(M.canScreen(archer,lord,held))
    const weapon=M.stats(archer).attacks.find(w=>w.reach>=3)
    const damage=s=>M.expected(M.forecast(s,archer,lord,weapon).attacker)
    assert.ok(damage(next)<damage(before))
    eq(result.turn.next({...v,units:[lord,held]}),{kind:'end'})
  })
})
test('revalidate the shooter after moving and stop if its target disappears',()=>{
  fixture('off',(v,at)=>{
    const lord=at(0,1,0),bow=at(2,2,2,3),foe=at(7,2,6)
    const s={...v,units:[lord,bow,foe]}
    const hit=probe(s,'screen')
    eq(hit.why,'aim')
    const {x,y}=hit.action
    const moved={...bow,x,y,mp:0}
    const next={...v,units:[lord,moved,foe]}
    const a=hit.turn.next(next)
    eq([a.kind,a.id,a.target],['attack',bow.id,foe.id])
    assert.ok(M.preview(next,bow.id,foe.id,a.attack))
    const other=probe(s,'screen')
    eq(other.turn.next({...v,units:[lord,moved]}),{kind:'end'})
    eq(other.events.length,1)
  })
})
test('hidden targets and private fields cannot trigger a new order',()=>{
  assert.throws(()=>escort('invalid'))
  fixture('all',v=>{
    const p=M.mapOf(v).spawns.find(u=>u.side===1&&u.type==='leader')
    assert.ok(!M.explored(v,p))
    v.units.push({...p,get hp(){throw Error('Hidden hostile')}})
    for(const [obj,k] of [[v,'seed'],[v,'rng'],[v.config,'seed'],[v,'hired']]){
      Object.defineProperty(obj,k,{get(){throw Error('Private '+k)}})
    }
    for(const style of ['screen','bait'])eq(probe(v,style).action.kind,'end')
  })
})
const archive='training/mistvale/evolution/inlet-ferry-economy/714c825564178d663b46361b6d98eb6ccf618a022a57d1f0e51c6c59be82a6e1'
test('SEARCH 7254 executes both styles as distinct legal games with the same random start',
  {skip:!existsSync(archive+'/plan.json')},()=>{
    const plan=get(archive,'plan')
    eq(plan.split,'search')
    const {map}=plan.jobs.find(j=>j.map.i===7254)
    const results=['screen','bait'].map(k=>game(M,mask,map,1,escort(k)))
    eq(results[0].data.combat,results[1].data.combat)
    assert.notEqual(results[0].data.hash,results[1].data.hash)
    for(const t of results){
      eq(t.data.repairs,[])
      assert.ok(t.orders[1].some(e=>e.why==='fire'))
      for(const e of t.orders[1])eq(t.data.trace[e.offset],[1,e.round,e.action])
    }
    assert.ok(results[0].orders[1].some(e=>e.why==='shield'))
  })
