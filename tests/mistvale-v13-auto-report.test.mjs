import assert from 'node:assert/strict'
import test from 'node:test'
import {render} from '../scripts/mistvale-v13-auto-report.mjs'

const snapshot={name:'Mistvale 01',phase:'search',stage:1,done:72,total:128,
  champion:0,patience:5,stale:0,reason:'running',history:[]}
const sample={stage:1,champion:1,promote:true,reason:'wins',maps:128,examples:530,
  branches:2300,improved:37,evalMaps:64,wins:[30,34],timeouts:[3,2],attacks:[2.71,2.85],delta:4/64}

test('A fresh training job starts at V13.12 and renders an offline snapshot',()=>{
  const html=render(snapshot)
  assert.match(html,/V13\.12/)
  assert.match(html,/<progress max="128" value="72"/)
  assert.match(html,/72 \/ 128/)
  assert.match(html,/搜索策略/)
  assert.match(html,/Searching for strategies/)
  assert.doesNotMatch(html,/stage-000000|<details|<script src|https?:|fetch\(|NaN|undefined/)
  const fit=render({...snapshot,phase:'fit',total:0,done:0})
  assert.doesNotMatch(fit,/<progress|0 \/ 0/)
})

test('The latest stage opens first, links the saved candidate, and keeps the previous champion',()=>{
  const status={...snapshot,stage:2,phase:'stopped',reason:'oscillating',champion:1,
    stale:1,patience:1,history:[sample,{...sample,stage:2,promote:false,reason:'more-timeouts',delta:-2/64}]}
  const before=structuredClone(status)
  const html=render(status)
  assert.deepEqual(status,before)
  assert.equal(render(status),html)
  assert.equal(html.match(/<details open>/g)?.length,1)
  assert.match(html,/<details open>[\s\S]+?−3\.13[\s\S]+?\+6\.25/)
  assert.match(html,/stage-000001\/model\.json">#1/)
  assert.match(html,/stage-000002\/summary\.json/)
  assert.match(html,/stage-000002\/model\.json/)
  assert.match(html,/持续震荡/)
  assert.match(html,/More timeouts/)
  assert.match(html,/<td>30<\/td><td>34<\/td>/)
  assert.match(html,/<td>2\.71<\/td><td>2\.85<\/td>/)
  assert.match(html,/width:25\.000%/)
})

test('Unknown messages are escaped and invalid stage numbers cannot produce links or CSS',()=>{
  const input='"><img src=x onerror=alert(1)></script>&'
  const html=render({...snapshot,name:input,champion:input,reason:input,phase:'constructor',
    history:[{...sample,reason:input,stage:input,delta:input,attacks:[input,0],wins:[input,1]}]})
  assert.match(html,/&quot;&gt;&lt;img src=x/)
  assert.doesNotMatch(html,/<img|href=|NaN|undefined|Infinity|function Object/)
  assert.equal(html.match(/<\/script>/g)?.length,1)
})

test('A tied win rate and an incomplete status have no spurious signs or percentage values',()=>{
  const html=render({...snapshot,phase:'arena',done:null,total:0,history:[
    {...sample,delta:0,reason:'score',score:[-1.2,3.5],deltaCI:[-.0125,.02]}]})
  assert.match(html,/对局得分提升通过检验/)
  assert.match(html,/<strong>0\.00<\/strong>/)
  assert.match(html,/<td>-1\.20<\/td><td>3\.50<\/td>/)
  assert.match(html,/\[−1\.25, \+2\.00\]/)
  assert.doesNotMatch(html,/<progress|NaN|undefined|Infinity/)
})
