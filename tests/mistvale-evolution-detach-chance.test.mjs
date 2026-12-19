import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {distribution,chance} from '../scripts/mistvale-evolution-detach-chance.mjs'

test('one shot reproduces engine damage with strike interruption, misses, criticals and retaliation',()=>{
  const M=runtime(),u={hp:13},t={hp:22}
  const odds={attacker:{damage:9,crit:17,precision:5,critDamage:14,precisionDamage:18,chance:75,strikes:3},
    defender:{damage:7,chance:89,strikes:2},first:true}
  const expected=M.exchangeOdds(u,t,odds)
  const dist=distribution(M,u,t,odds)
  const result=chance(t.hp,[dist])
  assert.ok(Math.abs(result.mean-(t.hp-expected.dealt))<1e-9)
  assert.ok(Math.abs(result.kill-expected.kill)<1e-9)
  assert.ok(Math.abs(dist.reduce((n,[,p])=>n+p,0)-1)<1e-9)
})
test('equal expected damage can have different probabilities of securing the target',()=>{
  const reliable=[[5,1]],risky=[[0,.5],[10,.5]]
  assert.equal(chance(10,[reliable,reliable]).kill,1)
  assert.equal(chance(10,[risky,risky]).kill,.75)
  assert.equal(chance(10,[null]),null)
  assert.equal(distribution({},null,{gear:'phoenix'},null),null)
})
