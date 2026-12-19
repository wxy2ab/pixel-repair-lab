import assert from 'node:assert/strict'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {parameters} from '../scripts/mistvale-evolution-detach-port.mjs'
import {kernel,render} from '../scripts/mistvale-evolution-concert-port.mjs'
import {interventions} from '../scripts/mistvale-evolution-concert-browser.mjs'

test('offline controller loads without modules and refuses to switch arms',()=>{
  const code=kernel()
  assert.doesNotMatch(code,/\.rng\b|\.seed\b|process\.|readFile|document\.|navigator\.|Math\.random|fetch\(/)
  const start=runInNewContext(code+'\nstartSentry',Object.create(null))
  assert.equal(typeof start,'function')
  assert.throws(()=>start(null,null,{arm:'pass'}),/fixed form/)
  assert.throws(()=>start(null,null,{intent:{}}),/fixed form/)
})

test('the campaign carries only Shared, its fixed gate and the form controller',()=>{
  const {shared,intent}=parameters()
  const {hash,html}=render({shared,intent,trace:['FORBIDDEN_FIXTURE']})
  assert.equal(hash,digest({shared,gate:true,concert:{intent,arm:'form'}}))
  assert.ok(html.includes('name="mistvale-concert-model" content="'+hash+'"'))
  assert.ok(html.includes("T('集结与冲锋实验','Regroup and charge')"))
  assert.equal(html.split(kernel()).length,2)
  assert.doesNotMatch(html,/FORBIDDEN_FIXTURE|spec\.wardpair|model\.wardpair|mistvale-wardpair-model/)
})

test('browser decisions are tied to the first sent action and all following concert orders',()=>{
  const first={kind:'move',id:8,x:2,y:3,z:0},order={kind:'order',order:'charge',id:8}
  const replaced={...order,id:9},proposal={best:{id:8,move:first}}
  const log=[{round:3,proposal,first,replaced,sent:[first,order]}]
  const events=[{offset:40,round:3,stage:'march',action:first},
    {offset:41,round:3,stage:'concert',action:first},{offset:42,round:3,stage:'concert',action:order}]
  const game={data:{events},log}
  assert.deepEqual(interventions(game),[{offset:41,round:3,proposal,first,replaced}])
  const wrong=structuredClone(game)
  wrong.data.events.at(-1).action={...order,id:7}
  assert.throws(()=>interventions(wrong))
  assert.throws(()=>interventions({...game,log:[]}))
  assert.throws(()=>interventions({...game,log:[{...log[0],first:order}]}))
})
