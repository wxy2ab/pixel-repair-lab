import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {path} from '../scripts/mistvale-evolution-duel-games.mjs'
import {home} from '../scripts/mistvale-evolution-duel-book.mjs'
import {revision} from '../scripts/mistvale-evolution-duel-follow.mjs'
import {predict,fit,evaluate,run,frozen,revision as version} from '../scripts/mistvale-evolution-duel-value.mjs'

const row=(i,gain,y)=>({i,y,features:{attack:0,buff:1,debuff:0,gain,targetHp:25,targetMax:50,
  support:1,duration:2},board:{own:8,shooters:2,exposed:3,remaining:4}})
const sample=[row(0,1,2),row(0,4,7),row(1,0,1),row(2,3,4)]
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8)
test('the standalone estimator uses only the public fields, skips attacks and is monotone in static gain',()=>{
  const model=fit(sample),before=structuredClone(model),{features,board}=sample[0]
  const portable=Function('return ('+predict.toString()+')')()
  function strict(x){
    return new Proxy(Object.freeze({...x}),{get(t,k){
      assert.ok(Object.hasOwn(t,k),'Unexpected feature '+String(k))
      return t[k]
    }})
  }
  const value=portable(JSON.parse(JSON.stringify(model)),strict(features),strict(board))
  assert.equal(value,predict(model,features,board))
  assert.ok(predict(model,{...features,gain:6},board)>value)
  assert.equal(predict(model,{attack:1},null),null)
  assert.deepEqual(model,before)
  assert.throws(()=>predict(model,features,{}),/Missing/)
})
test('nonnegative slopes, terrain weighting, fixed shrinkage and no reliance on test labels',()=>{
  const m=fit(sample),twin=fit([...sample,sample[0],sample[1]])
  m.weights.forEach((x,j)=>close(x,twin.weights[j]))
  close(m.intercept,twin.intercept)
  const reverse=fit([row(1,0,100),row(2,20,0)])
  assert.ok(reverse.weights.every(x=>x>=0))
  assert.equal(reverse.weights[0],0)
  const one=fit([row(1,8,0)])
  assert.equal(one.weights[0],2)
  assert.equal(predict(one,sample[0].features,sample[0].board),0)
  const a=evaluate(m,[row(36,3,0)]),b=evaluate(m,[row(36,3,50)])
  assert.equal(a.rows[0].learned,b.rows[0].learned)
  assert.equal(a.rows[0].constant,b.rows[0].constant)
  assert.throws(()=>fit([]))
})
test('metrics include zero realized gains, missed opportunities and false positives',()=>{
  const model=fit([row(0,0,4),row(1,0,2)])
  const {stats}=evaluate(model,[row(36,0,5),row(36,4,0),row(37,3,3)])
  assert.deepEqual([stats.casts,stats.maps,stats.positive],[3,2,2])
  assert.equal(stats.static.mae,3)
  close(stats.static.rmse,Math.sqrt(41/3))
  assert.equal(stats.static.coverage,.5)
  assert.equal(stats.constant.falsePositives,1)
  assert.equal(stats.constant.mae,5/3)
  assert.equal(evaluate(model,[row(38,1,0)]).stats.learned.coverage,null)
  assert.equal(evaluate(model,[]).stats.static.mae,null)
  assert.throws(()=>run({group:'other'}))
})

// This check never opens a later experiment, even if one has been run.
const train=existsSync(join(home,'train','offers.json.gz'))&&path('train')
const skip=(!train||!existsSync(join(train.dir,'duration',revision,'value',version,'summary.json')))&&
  'Optional frozen training archive'
test('sealed early split and full refit reproduce from the train group only',{skip},()=>{
  const {model,summary}=frozen()
  assert.deepEqual([summary.training,summary.stats.casts,summary.casts],[37,31,68])
  assert.equal(summary.terrains.length,72)
  const result=run({verify:true})
  assert.deepEqual(result.summary,summary)
  assert.deepEqual(result.model,model)
})
