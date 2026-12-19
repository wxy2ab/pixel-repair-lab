import assert from 'node:assert/strict'
import {test} from 'node:test'
import {ledger,coverage} from '../scripts/mistvale-evolution-toll-hard-coverage.mjs'

test('a repeated assignment, unknown assignment or omitted loss cannot increase coverage',()=>{
 const start=()=>ledger(['1-1','1-2','2-1'])
 assert.throws(()=>start().append('a',['1-1','1-1'],['1-2','2-1'],1))
 assert.throws(()=>start().append('a',['1-1'],['2-1'],1))
 assert.throws(()=>start().append('a',['1-7'],['1-2','2-1'],1))
 const l=start()
 l.append('a',['1-2'],['1-1','2-1'],1)
 assert.throws(()=>l.append('b',['1-2'],['1-1','2-1'],1))
})
test('sealed fixed training coverage is cumulative and counted once per id',()=>{
 const report=coverage(true)
 assert.deepEqual(report.map(t=>t[2]),[883,892,932,935,946,951,953,955,1021,1024])
 assert.equal(report.reduce((total,t)=>total+t[1],0),1024)
})
