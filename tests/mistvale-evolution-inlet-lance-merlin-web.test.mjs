// No page generation, browser, gameplay or training. Use a synthetic driver
// in memory to test the same bundle boundary before a model is selected.
import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {parent,sha} from '../scripts/mistvale-evolution-inlet-harbor-pair-web.mjs'
import {sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {compile,embed,publicPolicy} from '../scripts/mistvale-evolution-inlet-lance-merlin-web.mjs'

const eq=assert.deepEqual
const live='./mistvale-evolution-inlet-lance-merlin-live.mjs'
const local={
  [live]:"import {step} from './step.mjs'\n"+
    'export function driver(build,policy){return (M,ctx,base,record)=>{'+
    'const turn=build(M,ctx,base,record);return v=>{const t=turn(v);'+
    'return {next(s){return step(t.next(s),policy)}}}}}',
  './step.mjs':'export const step=(a,p)=>a+(p.bias++)+p.offset;export function unused(){return "trainingRows"}'
}
const sample=()=>compile(path=>local[path])

test('live bundle links named exports, delegates the same seat and isolates policy state',async()=>{
  const a=await sample(),b=await sample()
  eq(a,b)
  eq(a.sources,Object.fromEntries(Object.entries(local).map(([k,v])=>[k,sha(v)])))
  assert.doesNotMatch(a.code,/trainingRows/)
  const {start}=sandbox(a.code+'\nglobalThis.testLive=merlinLive','testLive')
  const policy={bias:2,offset:4},args=[{}, {}, ()=>{}, ()=>{}],weights={},group='leaders/open/2'
  let sessions=0
  function launch(...values){
    sessions++
    eq(values,[...args,weights,group])
    return v=>({next:s=>s.x+v.round})
  }
  const create=()=>start(...args,launch,weights,group,policy)
  const one=create(),two=create()
  eq(one({round:1}).next({x:7}),14)
  eq(one({round:2}).next({x:7}),16)
  eq(two({round:2}).next({x:7}),15)
  eq([sessions,policy],[2,{bias:2,offset:4}])
})
test('browser bundle rejects server imports, dynamic modules and runtime requests',async()=>{
  const code=src=>compile(()=>src+'\nexport function driver(){return 1}')
  for(const src of ["import 'node:fs'","import '../data.mjs'","import('./later.mjs')",
    "fetch('/archive')","const href=globalThis.later;import(href)"]){
    await assert.rejects(code(src))
  }
})
test('only a JSON object that can round-trip is accepted',()=>{
  const model={heads:['fire'],w:[1.2,-3],switch:null}
  eq(publicPolicy(model),model)
  assert.notEqual(publicPolicy(model).w,model.w)
  for(const p of [[],false,'',null,{w:Infinity},{w:undefined},{w:()=>3}])
    assert.throws(()=>publicPolicy(p))
})
test('in-memory Merlin kernel uses the signed SEARCH shell and keeps the parent weights',async()=>{
  const d=join(home,'..','inlet-shoal-web',parent)
  const m=get(d,'manifest'),base=readFileSync(join(d,'shoal.js'),'utf8')
  eq([m.split,digest(m),sha(base)],['search',parent,m.js])
  const {code}=await compile(()=>`
    export function driver(build,p){
      return (M,ctx,base,record)=>{
        record({stage:'routing',arm:'merlin'})
        return live=>({next:view=>({kind:'end',token:p.bias++,note:p.note,source:p.__proto__.b,seat:view.seat})})
      }
    }
  `)
  const policy=JSON.parse('{"bias":0,"offset":1,"note":"</SCRIPT><script>","__proto__":{"b":0}}')
  const {js,model}=embed(base,code,policy)
  eq(model,policy)
  assert.doesNotMatch(js,/<\/script|globalThis\.MistvaleShoal\./i)
  const host={v1312Turn(){throw Error('unexpected fallback')},v1312Model:{},
    v7Supported:()=>true,townLimits:()=>({actions:0}),mapOf:()=>({}),
    scenarioMap:()=>({}),moves:()=>[],wildUnits:()=>[],wildAt:()=>undefined}
  const module=sandbox(js,'MistvaleLanceMerlin')
  module.install(host)
  eq([typeof module.driver,typeof host.v1313Turn,host.v1313Model.version],['function','function','Merlin tactical trial'])
  eq(digest(host.v1313Model.weights.campaign),m.hash)
  // Two synthetic local sessions through the real shell and its stale-turn guard.
  const a={ffaId:'mock',round:1,config:{sides:2,victory:'leaders'},side:0,phase:'playing',seat:0}
  const first=host.v1313Turn(a),other=host.v1313Turn({...a,seat:1})
  eq(first.route,'merlin')
  eq(JSON.parse(JSON.stringify(first.next())),{kind:'end',token:0,note:policy.note,source:0,seat:0})
  eq([first.next().token,other.next().token,first.next({...a,seat:1})],[1,0,null])
  a.round++
  eq([host.v1313Turn(a).next().token,first.next()],[2,null])
  assert.throws(()=>embed('missing',code,policy))
  assert.throws(()=>embed(base+base,code,policy))
})
