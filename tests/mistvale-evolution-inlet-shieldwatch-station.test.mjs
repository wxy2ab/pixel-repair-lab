import test from 'node:test'
import assert from 'node:assert/strict'
import {assigned} from '../scripts/mistvale-evolution-inlet-shieldwatch-station-policy.mjs'

test('The assigned guard keeps its attack, while friendly and enemy movement stays untouched',()=>{
  const v={round:8,units:[{id:15,side:0,mp:3,acted:false,hp:30},{id:16,side:0,mp:5,hp:33},{id:20,side:1,mp:4,hp:10}]}
  const clean=structuredClone(v)
  const planned=assigned(v,15)
  assert.deepEqual(planned.units[0],{...v.units[0],mp:0})
  assert.deepEqual(planned.units.slice(1),v.units.slice(1))
  assert.deepEqual(v,clean)
  assert.equal(assigned(v,20),v)
  assert.equal(assigned(v),v)
})
