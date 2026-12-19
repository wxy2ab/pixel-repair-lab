import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {readFileSync} from 'node:fs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {choices,renderJS} from '../scripts/mistvale-evolution-delta-port-core.mjs'
import {scripts} from '../scripts/mistvale-evolution-delta-policy.mjs'

function build(selector,factory=null,model={}){
  const mean=[.2,.3,.5]
  const intent=Array.from({length:3},()=>({mean,n:43,trees:Array(24).fill(mean)}))
  const source=renderJS({intent,model},selector,factory)
  return new Script(source+'\n;MistvaleDelta').runInNewContext({})
}
function exercise(task){
  const M=native(),g=open({seed:2126972152,sides:2,races:[2,1],race:2,mode:'war',size:4,
    victory:'leaders',fog:'all',richness:3})
  try{
    const v=g.view()
    v.config.seed=0
    const start=(api,select)=>{
      const decisions=[]
      const play=api.driver(M,{fallback:()=>({next:()=>null}),notify:()=>{}},undefined,
        r=>decisions.push(r.name),select)
      return round=>{play({...v,round});return decisions.at(-1)}
    }
    task(start)
  }finally{g.dispose()}
}
test('isolated entry accepts each arm, rejects unknown outputs and never selects before round four',()=>{
  const api=build('function select(x,m){return m.arm}',null,{arm:'spear'})
  assert.deepEqual(choices,['base',...Object.keys(scripts)])
  exercise(start=>{
    assert.equal(start(api)(3),undefined)
    assert.equal(start(api)(4),'spear')
    for(const arm of choices)assert.equal(start(api,()=>arm)(4),arm)
    assert.throws(()=>start(api,()=>'not-a-route')(4),/Unknown Delta route/)
  })
})
test('history persists across rounds but belongs to a single controller',()=>{
  const api=build('function makeSelect(m){let count=0;return x=>count++?m.second:m.first}',
    'makeSelect',{first:'ward',second:'pair'})
  exercise(start=>{
    const a=start(api),b=start(api)
    assert.equal(a(4),'ward')
    assert.equal(a(5),'pair')
    assert.equal(b(4),'ward')
    assert.equal(b(5),'pair')
    assert.equal(start(api)(4),'ward')
  })
})
test('the learned selector source can switch to a compatible arm on round five',()=>{
  const selector=readFileSync(new URL('../scripts/mistvale-evolution-delta-select.mjs',import.meta.url),'utf8')
    .replace(/^export /gm,'')
  const arms=['spear','funded']
  const api=build(selector,'makeSelect',{floor:0,threshold:0,start:{arms,bias:[1,0]},
    continue:[{arms,bias:[0,1]}]})
  exercise(start=>{
    const run=start(api)
    assert.equal(run(4),'spear')
    assert.equal(run(5),'funded')
    assert.equal(run(6),'funded')
    assert.equal(start(api)(4),'spear')
  })
})
test('selector packaging rejects Node dependencies and invalid factory names',()=>{
  assert.throws(()=>build('function select(){return process.env.ARM}'))
  assert.throws(()=>build('function makeSelect(){}','makeSelect()'))
})
