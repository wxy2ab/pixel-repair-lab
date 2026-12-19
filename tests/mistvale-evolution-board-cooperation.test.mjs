import test from 'node:test'
import assert from 'node:assert/strict'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'

const M=runtime()
// Same positions as mistvale-v139-plans.test.mjs. Neither deployed driver
// receives a plan, a forced selection or a custom scoring function.
const layouts={
  pincer:[[14,9,'infantry'],[16,11,'infantry'],'tidelance'],
  crossfire:[[14,7,'outrider'],[16,9,'rider'],'tidelance'],
  screen:[[14,7,'archer'],[16,8,'infantry'],'archer'],
  aura:[[14,7,'archer'],[17,7,'gryphon'],'tidelance'],
  volley:[[14,7,'archer'],[10,5,'archer'],'turtle']
}
function board(t,kind){
  const game=createFFA({seed:135,size:3,races:[0,4],townLimits:{actions:1,trade:1}})
  t.after(()=>game.dispose())
  const {s}=game,[one,two,target]=layouts[kind]
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,type,side=0)=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,mp:0})
  const a=add(...one),b=add(...two),foe=add(14,10,target,1)
  b.mp=kind==='volley'?4:M.stats(b).mp
  if(kind==='volley')s.commands[0].points=3
  return {game,a,b,foe}
}
function exchange(s,action){
  const at=id=>s.units.find(u=>u.id===id)
  const u=at(action.id),v=at(action.target)
  const f=M.forecast(s,u,v,M.stats(u).attacks[action.attack])
  const {dealt,taken}=M.exchangeOdds(u,v,f)
  return {...f,dealt,taken,net:dealt-taken}
}
const has=(strike,name)=>strike.tactics.some(t=>t.label.en===name)

for(const kind of Object.keys(layouts))test(kind+' is chosen by V13.12 and the empty evolution model and improves the exchange',t=>{
  const {game,a,b,foe}=board(t,kind)
  const parent=M.v1312Turn(game.view(),{...M.v1312Model,memory:{}})
  const candidate=M.v1313Turn(game.view(),{weights:empty(),memory:{}})
  assert.equal(parent.plan.name,kind)
  function next(expected){
    const action=parent.next(game.view())
    assert.deepEqual(candidate.next(game.view()),action)
    assert.equal(action.kind,expected)
    assert.ok(game.act(action))
    return action
  }
  assert.equal(next('move').id,b.id)
  if(kind==='volley')assert.equal(next('order').order,'charge')
  const shooters=kind==='volley'?[a,b]:[kind==='pincer'?b:a]
  for(const shooter of shooters){
    const s=game.view(),action=next('attack')
    assert.equal(action.id,shooter.id)
    assert.equal(action.target,foe.id)
    // Keep the same attacker, weapon, target and hexes. For a volley the
    // shared order is the treatment, so retain both shooters and remove it.
    const helper=shooter===a?b:a
    const units=kind==='volley'?s.units.map(u=>u.order==='charge'?{...u,order:undefined}:u):
      s.units.filter(u=>u.id!==helper.id)
    const solo=exchange({...s,units},action),team=exchange(s,action)
    assert.ok(team.net>solo.net)
    if(kind==='pincer'){
      assert.ok(has(team.attacker,'Pincer')&&has(team.defender,'Flanked'))
      assert.ok(team.dealt>solo.dealt&&team.taken<solo.taken)
    }
    if(kind==='screen')assert.ok(has(team.defender,'Screen')&&team.taken<solo.taken)
    if(kind==='crossfire')assert.ok(has(team.attacker,'Crossfire')&&team.dealt>solo.dealt)
    if(kind==='aura')assert.ok(M.skillEffects(s,a).damage>M.skillEffects({...s,units},a).damage)
    if(kind==='volley')assert.equal(team.attacker.base,solo.attacker.base+2)
    const pair=e=>e.dealt.toFixed(2)+'/'+e.taken.toFixed(2)
    t.diagnostic('Expected damage dealt/taken: '+pair(solo)+' -> '+pair(team))
  }
})
