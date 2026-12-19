import test from 'node:test'
import assert from 'node:assert/strict'
import {render} from '../scripts/mistvale-evolution-report.mjs'

const diagnosis={reason:'transfer',trend:'regressing',profile:'strict',search:'focused',
  variants:2,plannerStale:4,cycle:1}
const status={name:'river',phase:'program',stage:1,reason:'running',done:64,total:128,
  champion:0,patience:3,stale:0,diagnosis,history:[]}
const stage={stage:1,champion:0,promote:false,reason:'uncertain',maps:128,examples:624,
  originalWins:38,revisedWins:57,branches:512,improved:41,evalMaps:64,wins:[24,20],
  timeouts:[4,5],attacks:[2.71,2.62],delta:-4/64,deltaCI:[-.125,.05],diagnosis,
  programAccepted:true,work:{actions:21567,turns:1150,rounds:560,branches:640},
  planner:{active:0,test:{maps:32,base:{wins:11},candidate:{wins:14},reason:'uncertain',
    work:{ceiling:1200,base:1125,candidate:1432,baseUsed:1051,candidateUsed:1154}}},
  failure:{newWins:5,lostWins:9,newTimeouts:3,resolvedTimeouts:2,cases:{'ahead-at-timeout':{count:3}}}}

test('Offline snapshots identify the active program phase and an imported baseline in both languages',()=>{
  const html=render(status)
  assert.match(html,/整局策略对照/)
  assert.match(html,/Comparing full-game strategies/)
  assert.match(html,/V13\.12/)
  assert.match(html,/<progress max="128" value="64"/)
  assert.match(html,/href="champion.json"/)
  assert.doesNotMatch(html,/stage-000000|<details|<svg|<script src|https?:|fetch\(|NaN|undefined/)
  const paused=render({...status,forked:true,phase:'paused',reason:'disk-space'})
  assert.match(paused,/Imported model/)
  assert.match(paused,/可用磁盘空间不足/)
  assert.doesNotMatch(paused,/V13\.12|<progress|disk-space/)
  assert.doesNotMatch(render({...status,phase:'fit'}),/<progress/)
})

test('Charts use only held-out wins and cumulative, all-seat search turns, ordered by stage',()=>{
  const second={...stage,stage:2,wins:[16,32],delta:.25,work:{...stage.work,turns:850}}
  const state={...status,stage:3,history:[second,stage]}
  const before=structuredClone(state),html=render(state)
  assert.deepEqual(state,before)
  assert.equal(render(state),html)
  assert.equal(html.match(/<svg /g)?.length,2)
  assert.match(html,/<figcaption id="rates">[\s\S]*?25\.0%[\s\S]*?50\.0%/)
  assert.match(html,/points="52,90 354,104"/)
  assert.match(html,/points="52,97 354,76"/)
  assert.match(html,/<figcaption id="turns">[\s\S]*?2,000[\s\S]*?points="52,67\.6 354,20"/)
  assert.match(html,/Training wins before and after replay search[\s\S]*?38 → 57/)
  assert.equal(html.match(/<details open>/g)?.length,1)
  assert.match(html,/<details open>[\s\S]*?stage-000002\/plan.json[\s\S]*?stage-000001\/plan.json/)
  for(const key of ['maps.json','model.json','summary.json','planner.json','examples.json.gz'])
    assert.ok(html.includes('href="stage-000002/'+key+'"'))
})

test('Actual and scored actions, automatic changes and failure counts remain distinguishable',()=>{
  const html=render({...status,history:[stage]})
  assert.match(html,/More wins lost than gained/)
  assert.match(html,/Strict/)
  assert.match(html,/Focused/)
  assert.match(html,/Included in the candidate/)
  assert.match(html,/21,567/)
  assert.match(html,/1,125 \/ 1,432/)
  assert.match(html,/1,051 \/ 1,154/)
  assert.match(html,/Total budget per side[\s\S]*?1,200/)
  assert.match(html,/Timeouts with a majority of HP[\s\S]*?3/)
  assert.match(html,/95% interval for win-rate change/)
  assert.doesNotMatch(html,/<polyline/)
})

test('Partial or malformed records cannot invent trends, paths or active markup',()=>{
  const unsafe='"><img src=x onerror=alert(1)></script>&'
  const incomplete=render({...status,history:[{...stage,evalMaps:0,work:undefined}]})
  assert.doesNotMatch(incomplete,/<svg|NaN|Infinity|undefined/)
  const html=render({...status,name:unsafe,diagnosis:{reason:unsafe,trend:'constructor',profile:unsafe},
    history:[{...stage,stage:unsafe,work:{actions:unsafe},failure:{cases:{[unsafe]:{count:unsafe}}}}]})
  assert.match(html,/&quot;&gt;&lt;img src=x/)
  assert.doesNotMatch(html,/<img|href="stage-|NaN|undefined|Infinity|function Object/)
  assert.equal(html.match(/<\/script>/g)?.length,1)
})
