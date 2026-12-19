import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {home,report} from '../scripts/mistvale-evolution-role-effect-study.mjs'
import {activeEffects,effectMenu,effectVector,roleEffect} from '../scripts/mistvale-evolution-role-effects.mjs'
import {matrix} from '../scripts/mistvale-evolution-role-matrix.mjs'
import {load} from '../scripts/mistvale-evolution-role-study.mjs'
import {inputs,annotate} from '../scripts/mistvale-evolution-role-export.mjs'
import {merged} from '../scripts/mistvale-evolution-role-plan-export.mjs'
import {home as planHome} from '../scripts/mistvale-evolution-role-plans.mjs'
const M=runtime()
function board(t){
  const g=open({seed:135,size:3,races:[0,4]})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,type,side)=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,mp:1})
  const a=add(14,7,'archer',0),b=add(14,9,'archer',1),c=add(13,8,'sunwing',0)
  return {g,a,b,c}
}
const cast=(a,b,skill)=>({kind:'skill',id:a.id,target:b.id,skill})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8)
test('a timed status preview matches a real cast, keeps the live game intact and charges only once',t=>{
  const {g,a,b,c}=board(t)
  for(const action of [cast(c,a,'aim'),cast(a,b,'mark')]){
    const v=g.view(),original=structuredClone(v),snapshot=g.snapshot()
    const r=roleEffect(M,v,action)
    assert.ok(r)
    assert.deepEqual(v,original)
    assert.deepEqual(g.snapshot(),snapshot)
    assert.equal(r.spCost,2)
    close(r.total.net,r.gain.net+r.cost.net)
    close(r.total.net,r.total.offense+r.total.prevented)
    const menu=effectMenu(M,v,action.id)
    assert.ok(menu[0].delta>=0)
    assert.equal(menu.filter(t=>!t.action).length,1)
    assert.equal(menu.find(t=>t.action?.target===action.target).score,r.after.score)
    assert.ok(g.act(action))
    assert.deepEqual(matrix(M,g.view()),r.after.matrix)
    const item=activeEffects(M,g.view()).find(e=>e.source===action.id)
    assert.equal(item.skill,action.skill)
    close(item.net,r.gain.net)
    assert.equal(roleEffect(M,g.view(),action),null)
    g.restore(snapshot)
  }
})
test('SP, timing, same-group rules and missing terrain block unlawful status forecasts',t=>{
  const {g,a,b}=board(t)
  const action=cast(a,b,'mark')
  a.sp=1
  assert.equal(roleEffect(M,g.view(),action),null)
  a.sp=2
  b.effects=[{skill:'mark',source:a.id,until:18}]
  assert.equal(roleEffect(M,g.view(),action),null)
  b.effects[0].until=16
  assert.deepEqual(activeEffects(M,g.view()),[])
  assert.ok(roleEffect(M,g.view(),action))
  const v=g.view(),m=M.mapOf(v).layers[0],mask=Array(m.w*m.h).fill('0')
  mask[8*m.w+14]='1'
  const checker={...M,skillPreview:()=>assert.fail('cannot establish a public ray')}
  assert.equal(roleEffect(checker,{...v,fog:[mask.join('')]},action),null)
  assert.equal(roleEffect(M,v,cast(a,b,'art_sethi')),null)
})
test('allied penalties and opposing bonuses are evaluated from our perspective',t=>{
  const {g,a,b}=board(t)
  a.effects=[{skill:'weaken',source:b.id,until:18}]
  b.effects=[{skill:'rally',source:b.id,until:18}]
  const effects=activeEffects(M,g.view())
  assert.equal(effects.length,2)
  for(const x of effects)assert.ok(x.net<0)
  assert.ok(effects.some(x=>x.power<0)&&effects.some(x=>x.power>0))
})
const skip=!existsSync(join(home,'summary.json'))&&'Optional training snapshot'
test('training projections keep kill odds, status and action values distinct from trial labels',{skip},()=>{
  const {cases}=report()
  assert.equal(cases.length,9)
  for(const r of cases){
    close(r.total.net,r.cost.net+r.gain.net)
    const clean={...r,get resultText(){throw Error('used future data')}}
    assert.equal(effectVector(clean).length,14)
    assert.deepEqual(effectVector(clean),effectVector(r))
  }
  const rally=cases.find(t=>t.id==='7-89')
  assert.ok(rally.gain.net>5&&rally.total.net< -4)
  const kill=x=>x.matrix.pairs.find(t=>t.a===81&&t.b===69).forward.kill
  assert.ok(kill(rally.before)<.85&&kill(rally.after)>.99)
  const mark=cases.find(t=>t.id==='7-34')
  assert.ok(mark.power<0&&mark.total.net>4)
  assert.ok(cases.some(t=>!t.total.net))
})
test('continuation text and forced attack outcomes never enter exported move features',{skip},()=>{
  const data=load(),before=inputs(data),after=annotate(data)
  assert.deepEqual(inputs(after),before)
  assert.equal(before.cases.flatMap(t=>t.options).length,367)
  assert.equal(after.cases.flatMap(t=>t.moves).filter(t=>t.followup.includes('另试')).length,9)
  assert.ok(!/outcome|resultText|followup|victory|losses|timeout/.test(JSON.stringify(before)))
})
test('compare both placements with their best optional cast, leaving event tiles unresolved',
  {skip:!existsSync(join(planHome,'summary.json'))},()=>{
    const scenes=merged()
    let evaluated=0,casts=0
    for(const s of scenes){
      const base=s.choices[0].menu[0].score
      for(const r of s.choices){
        if(r.special){
          assert.equal(r.menu.length,0)
          assert.equal(r.planDelta,undefined)
          continue
        }
        evaluated++
        casts+=r.menu.length-1
        close(r.planDelta,r.menu[0].score-base)
        assert.ok(r.menu[0].delta>=0)
        assert.equal(r.menu.filter(t=>t.spCost===0).length,1)
        for(const t of r.menu){
          assert.ok(t.score<=r.menu[0].score)
          close(t.delta,t.gain+t.cost)
          close(t.score,r.score+t.delta)
          close(t.gain,t.offense+t.prevented)
        }
      }
    }
    assert.deepEqual([evaluated,casts],[349,3611])
  })
