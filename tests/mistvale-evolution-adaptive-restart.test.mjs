import assert from 'node:assert/strict'
import test from 'node:test'
import {choose,estimate,learn} from '../scripts/mistvale-evolution-adaptive-planner.mjs'
import {exploration} from '../scripts/mistvale-evolution-adaptive-restart.mjs'

const common={depth:0,length:40,cost:{actions:40},outcome:{win:false,score:-.85},
  signals:{turns:8,repeat:0,developed:0,attacks:4}}
const option=(at,family='branch',detail='market',context=family+'/start/multi/limited')=>
  ({at,from:0,choice:1,family,detail,context,hint:.5})
function fixture(){
  const options=[option(0),option(1),option(2,'branch','hall'),option(3,'hireHero')]
  return [{...common,options},{...common,parent:0,depth:1,move:options[0],options:[]}]
}

test('Coverage preference is largest for untried families and decreases on use',()=>{
  const records=fixture(),{options}=records[0]
  const before=learn(records),table=exploration(records)
  assert.ok(estimate(options[3],table)>estimate(options[2],table))
  assert.ok(estimate(options[2],table)>estimate(options[1],table))
  assert.deepEqual(learn(records),before)
  assert.equal(before.branch.wins,0)
  assert.equal(before.hireHero,undefined)
  const next=choose(records,table)
  assert.equal(next.move.family,'hireHero')
  records.push({...common,...next,depth:1,options:[]})
  assert.ok(estimate(options[3],exploration(records))<estimate(options[3],table))
  assert.equal(learn(records).hireHero.wins,0)
  assert.notEqual(choose(records,exploration(records)).move.family,'hireHero')
})
test('A new public context can be explored without conditioning on map identity or seed',()=>{
  const records=fixture(),original=records[0].options[0],other=option(4,'branch','market','branch/contact/multi/open')
  records[0].options.push(other)
  const table=exploration(records)
  assert.ok(estimate(other,table)>estimate(original,table))
  const clone=structuredClone(records)
  clone[0].seed=947
  clone[1].outcome.hash='new'
  assert.deepEqual(exploration(clone),table)
})
