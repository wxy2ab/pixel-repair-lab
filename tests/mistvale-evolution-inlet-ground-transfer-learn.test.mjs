import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {names,choose,example,timing,make,fixed,crossed} from '../scripts/mistvale-evolution-inlet-ground-transfer-learn.mjs'
import {assignments,assess,setup} from '../scripts/mistvale-evolution-inlet-ground-transfer-play.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {checked} from '../scripts/mistvale-evolution-beacon-orders.mjs'

const x={players:3,limited:false,size:4,fog:'all',richness:2,walls:2,shots:0,healers:1,
  slots:1,obstacles:1,cover:1,attack:0,income:7}
const rows=hits=>names.map(arm=>({arm,y:{win:hits.includes(arm),hash:arm,losses:4,rounds:11}}))
test('open and limited windows differ but both programmes share a release rule',()=>{
  for(const limited of [false,true]){
    for(const k of ['picket','release']){
      const a=timing('guild-'+k,limited),b=timing('line-'+k,limited)
      assert.deepEqual({...a,program:'line'},b)
      assert.equal(a.start,limited?5:4)
      assert.equal(a.until,limited?k==='release'?10:16:k==='release'?7:12)
      assert.equal(typeof make('line-'+k,limited),'function')
    }
  }
})
test('live, paired and fixed search use separate budgets and prior maps only',()=>{
  const first=choose([],x)
  assert.equal(first.live,'base')
  assert.deepEqual(first.search.slice(0,2),fixed)
  const model=[example(x,rows([crossed[0]])),example(x,rows([crossed[1]]))]
  const pick=choose(model,x)
  assert.equal(pick.live,crossed[0])
  assert.deepEqual(pick.search.slice(0,2),crossed)
  assert.equal(pick.duos.length,6)
  assert.equal(pick.duos[0].wins,2)
  const other=choose(model,{...x,limited:true})
  assert.equal(other.support,0)
  assert.equal(other.live,'base')
  assert.deepEqual(other.search.slice(0,2),fixed)
  const stats=assess([{rows:rows([crossed[0]]),pick:first},{rows:rows([crossed[0]]),pick}])
  assert.deepEqual([stats.maps,stats.live,stats.fixed,stats.search,stats.crossed],[2,1,0,1,2])
})
test('aliasing cannot turn one successful map into two positive labels',()=>{
  const dup=rows(fixed)
  dup[3].y.hash=dup[1].y.hash
  const e=example(x,dup)
  assert.equal(e.paths.length,4)
  assert.equal(e.paths.filter(t=>t.win).length,1)
  const pick=choose([e],x)
  assert.equal(Math.max(...pick.duos.map(t=>t.wins)),1)
  dup[3].y.win=false
  assert.throws(()=>example(x,dup))
  assert.throws(()=>example(x,dup.slice(1)))
})
test('the real frame rejects an order with no remaining recipients',()=>{
  const prior={kind:'order',order:'march',id:7},action={kind:'move',id:7,x:3,y:2}
  const live={round:6,commands:[{points:2,used:false}],side:0}
  const M={commandTypes:{march:{cost:2}},recipients:()=>[]}
  const fallback=()=>({next:v=>{assert.equal(v,live);return action}})
  const events=[]
  const turn=checked(M,{fallback},()=>({next:()=>prior}),e=>events.push(e))(live)
  assert.equal(turn.next(live),action)
  assert.deepEqual(events,[{round:6,prior,action}])
})
test('precommitted 48 fixed SEARCH seats form two complete rounds, resumption preserves plan',()=>{
  const {dir,key,plan}=setup()
  assert.equal(digest(get(dir,'plan')),key)
  assert.equal(plan.schedule.length,48)
  for(const rep of [1,2]){
    const group=plan.schedule.filter(t=>t.rep===rep)
    assert.equal(new Set(group.map(t=>t.group)).size,24)
    assert.equal(group.filter(t=>t.group.includes('/open/')).length,12)
  }
  for(const t of plan.schedule)assert.equal(plan.maps.find(m=>m.i===t.i).seat,t.seat)
  assert.throws(()=>assignments([...plan.maps.slice(1),plan.maps[1]]))
  assert.throws(()=>assignments(plan.maps.map((t,i)=>i?t:{...t,seat:t.players})))
  if(existsSync(join(dir,'pick-1.json'))){
    const first=get(dir,'pick-1')
    assert.equal(first.chain,key)
    assert.deepEqual(first.pick,choose([],first.x))
    assert.equal(first.before,digest([]))
  }
  const previous=join(dir,'..','ea6841d62c340da047e8d11c7636716c7828a9e2b9b113bfe45a9a44512485d3')
  const old=get(previous,'plan')
  assert.deepEqual({...old,revision:plan.revision},plan)
  const map=plan.maps.find(m=>m.i===plan.schedule[0].i)
  for(const id of names){
    const stamp='trial-1-'+id
    if(!existsSync(join(dir,stamp+'.json')))continue
    const {one,receipt,link}=verified(dir,key,map,map.seat,id)
    const row=get(dir,stamp).row
    assert.deepEqual([row.link,receipt.hash,receipt.repairs],[link,row.y.hash,0])
    if(existsSync(join(previous,stamp+'.json'))){
      const original=verified(previous,digest(old),map,map.seat,id)
      assert.equal(digest(one),digest(original.one))
    }
    for(const {offset,value} of one.observations.filter(e=>e.value.reason==='order')){
      assert.equal(value.prior.kind,'order')
      assert.deepEqual(one.data.trace[offset],[map.seat,value.round,value.action])
    }
  }
  if(existsSync(join(dir,'pick-2.json'))){
    const previousSeal=get(dir,'sealed-1'),model=get(dir,'model-1'),second=get(dir,'pick-2')
    assert.equal(second.chain,digest(previousSeal))
    assert.deepEqual([second.before,previousSeal.page.after],[digest(model),digest(model)])
    assert.deepEqual(model,[example(previousSeal.page.x,previousSeal.page.rows)])
    assert.deepEqual(second.pick,choose(model,second.x))
    assert.equal(second.pick.trained,1)
    assert.equal(model.some(e=>'i' in e.x||'seat' in e.x||'seed' in e.x),false)
  }
})
