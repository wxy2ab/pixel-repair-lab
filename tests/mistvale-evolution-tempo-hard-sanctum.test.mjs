import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import {investment} from '../scripts/mistvale-evolution-tempo-hard-shrine.mjs'
import {alternative} from '../scripts/mistvale-evolution-tempo-hard-chapel.mjs'
import {provision} from '../scripts/mistvale-evolution-tempo-hard-oil.mjs'
import {stockUp} from '../scripts/mistvale-evolution-tempo-hard-stock.mjs'
const M={ecoStock:s=>s.stock,economy:{
  rankOf:({level})=>({cost:{metal:[,,2,3,5][level],gem:1}}),siteLevel:s=>s.level,
  recipes:{daybreak:{cost:{gold:16,gem:5,crystal:6}}},
  quote:(s,a)=>s.spent?null:a.op==='buy'?{gold:-4*a.amount}:
    a.op==='craft'?(s.gold[0]>=16?{}:null):s.stock.metal>=2?{cost:{metal:2,gem:1}}:null}}
const state=()=>({stock:{metal:1,gem:10,crystal:8},gold:[45],bag:{},eco:{sites:[{branch:0,level:1,type:'sanctum',side:0}]}})
test('One missing metal and one town action rule out a same-turn purchase and upgrade',()=>{
  const s=state(),action={kind:'economy',op:'upgrade',type:'sanctum',index:0,branch:1}
  assert.equal(alternative(M,s,action),undefined)
  assert.equal(investment(M,s,true).action.amount,1)
  assert.equal(stockUp(M,s).bill,10)
  s.stock.metal++
  s.spent=true
  assert.equal(investment(M,s,false),undefined)
  s.spent=false
  assert.equal(investment(M,s,false).action.branch,2)
  s.eco.sites[0].branch=1
  assert.equal(alternative(M,s,action),undefined)
  assert.equal(provision(M,s,0),undefined)
})
test('Once level four is funded, craft only when there is no item and the offer is still valid',()=>{
  const s=state()
  s.eco.sites[0]={side:0,type:'sanctum',branch:2,level:4}
  assert.equal(provision(M,s,0).action.type,'daybreak')
  s.bag.daybreak=1
  assert.equal(provision(M,s,0),undefined)
  s.bag.daybreak=0
  s.spent=true
  assert.equal(provision(M,s,0),undefined)
})
const folder='training/mistvale/evolution/tempo-hard/sanctum/2c313a8e64eccea406898ee4e1e457f8e8590b8bfaaa7088238313e9b561d416/'
test('Keep the unchanged control separate from the seven changed games and count actual healing',
  {skip:!existsSync(folder+'summary.json')},()=>{
    const read=f=>JSON.parse(readFileSync(folder+f+'.json'))
    const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
    const plan=read('plan'),summary=read('summary'),rows=read('rows')
    assert.equal(hash(plan),summary.key)
    assert.equal(hash(rows),summary.hash)
    assert.equal(plan.dryRun.summary.changed,0)
    assert.equal(rows.slice(1).filter(t=>t.split).length,7)
    assert.ok(rows[0].frames.find(t=>t.round===18).leader>0)
    assert.ok(rows.slice(1).every(t=>!t.frames.find(x=>x.round===18).leader))
    const effective=rows.filter(t=>t.heals.length)
    assert.equal(effective.length,1)
    assert.equal(effective[0].heals[0].hp,20)
    assert.equal(effective[0].heals[0].round,17)
  })
