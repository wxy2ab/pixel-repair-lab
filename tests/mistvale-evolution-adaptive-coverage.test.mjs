import test from 'node:test'
import assert from 'node:assert/strict'
import {coverage,combine} from '../scripts/mistvale-evolution-adaptive-coverage.mjs'

test('Count unexplored proposals separately across different parents and boards',()=>{
  const a={family:'branch',at:1,choice:2},b={...a,family:'strike',choice:3}
  const first=coverage([{options:[a,b]},{parent:0,move:a,options:[b]},{parent:1,move:b,options:[]}])
  assert.equal(first.remaining,1)
  const second=coverage([{options:[b]}])
  const groups=combine([first,second])
  assert.deepEqual(groups.strike,{maps:2,skipped:1,offers:3,considered:1,lateOnly:0})
  assert.deepEqual(groups.branch,{maps:1,skipped:0,offers:1,considered:1,lateOnly:0})
  const child={parent:0,move:a,options:[]}
  assert.throws(()=>coverage([{options:[a]},child,child]))
  assert.throws(()=>coverage([{options:[a,a]}]))
  assert.throws(()=>coverage([{options:[b]},child]))
})
test('Only the second tranche reaches a previously untried family',()=>{
  const options=Array.from({length:7},(_,at)=>({family:at<6?'capital':'army',at,choice:1}))
  const record=coverage([{options},...options.map(move=>({move,parent:0,options:[]}))])
  assert.equal(record.remaining,0)
  assert.equal(combine([record]).army.lateOnly,1)
  assert.equal(combine([record]).capital.lateOnly,0)
})
