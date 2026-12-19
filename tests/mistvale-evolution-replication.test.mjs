import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,rmSync,mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {runInNewContext} from 'node:vm'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {compress} from '../scripts/mistvale-evolution-jobs.mjs'
import {strategyMenu} from '../scripts/mistvale-evolution-support.mjs'
import {replicate,compileRule} from '../scripts/mistvale-evolution-replication.mjs'
import {alternative,reference} from '../scripts/mistvale-evolution-alternates.mjs'
import {exportOffline} from '../scripts/mistvale-v13-auto-export.mjs'

const context={round:5,left:29,slot:6,troops:4,threats:0,heroes:0,shooters:2,hall:0,
  contact:0,risk:0,pressure:0,foes:1,army:1,local:.5,promoted:0,eliminate:1,cash:.4}
const rule={from:'levy',to:'guard',hall:false}
const menu=strategyMenu(context),choice=menu.findIndex(t=>t.name===rule.to)
function archive(){
  return [0,1,2,3].map(n=>({name:n<2?'main':'river',stage:1+n%2,rows:Array.from({length:6},
    (_,i)=>({kind:'strategy',rooted:true,naturalIndex:0,seed:1+i+6*n,seat:0,at:0,
      a:menu[choice].x,b:menu[0].x,choice,gain:+!i,swing:+!i}))}))
}
test('Initial decisions must replicate across both archives and multiple stages',()=>{
  const batches=archive()
  assert.deepEqual(replicate(batches).rule,rule)
  const [first]=batches[0].rows
  batches[0].rows.push(first)
  assert.equal(replicate(batches).tested[0].main.maps,12)
  for(const patch of [{at:1},{rooted:false},{kind:'assist'},{naturalIndex:1},{gain:-1,swing:-1}]){
    const t=archive()
    Object.assign(t[3].rows[0],patch)
    assert.equal(replicate(t).rule,null)
  }
  assert.equal(replicate(batches.slice(0,2)).rule,null)
  assert.equal(replicate([]).rule,null)
})
test('Exclude benchmark seeds, cross-set overlap, damaged alternatives and conflicting labels',()=>{
  for(const patch of [{seed:0},{seed:0x80000000},{seed:0xc0000000},{seed:2},{choice:0},{a:{}},{gain:NaN}]){
    const data=archive()
    Object.assign(data[2].rows[1],patch)
    assert.throws(()=>replicate(data))
  }
  const data=archive()
  data[0].rows.push({...data[0].rows[0],gain:0})
  assert.throws(()=>replicate(data),/Conflicting/)
})
test('One directional switch applies to a legal menu with the right hall state only',()=>{
  const config={through:3,rule,tested:[{rule,accepted:true}]}
  assert.throws(()=>alternative(config,'second'))
  const weights=compileRule(rule,3)
  assert.equal(weights.strategyLimit,1)
  assert.equal(M.v13AutoPick('strategy',menu,weights),choice)
  assert.equal(M.v13AutoPick('strategy',strategyMenu({...context,hall:1}),weights),0)
  assert.equal(M.v13AutoPick('strategy',menu.filter((_,i)=>i!==choice),weights),0)
  assert.equal(M.v13AutoPick('strategy',menu.toReversed(),weights),0)
  const next={...rule,to:'battery'}
  config.tested.push({rule:next,accepted:true})
  assert.deepEqual(alternative(config,'second'),compileRule(next,3))
  assert.throws(()=>alternative(config,'unknown'))
})
function scratch(t){
  const path=mkdtempSync(join(tmpdir(),'mistvale-branch-'))
  t.after(()=>rmSync(path,{recursive:true,force:true}))
  return path
}
test('A shared control binds its schedule and frozen players to the exact source experiment',t=>{
  const path=join(scratch(t),'base.gz'),config={seed:4},pool={champion:empty(),previous:empty()}
  const row={config:{seed:12},seat:0,rival:'v1312',i:0}
  const id=digest({source:digest(config),pool})
  const key=digest([id,'play',row,empty(),undefined])
  compress(path,{key,row,hash:digest(row)})
  assert.deepEqual(reference(path,config,row),row)
  assert.throws(()=>reference(path,{seed:3},row))
  assert.throws(()=>reference(path,config,{...row,seat:1}))
  compress(path,{key,row,hash:'broken'})
  assert.throws(()=>reference(path,config,row))
})
test('The offline export embeds the same bounded reposition controller',t=>{
  const file=join(scratch(t),'position.html')
  const model=alternative({through:3},'position')
  assert.ok(exportOffline(model,file))
  const html=readFileSync(file,'utf8'),start=html.indexOf('<script>globalThis.MV.v1313Model=')
  assert.ok(start>=0)
  const MV={v1313Turn:()=>17}
  const script=html.slice(start+8,html.indexOf('</script>',start))
  assert.match(script,/installPosition/)
  runInNewContext(script,{MV})
  assert.deepEqual(JSON.parse(JSON.stringify(MV.v1313Model.weights)),model)
  assert.equal(MV.v1313Turn({},{weights:empty()}),17)
  for(const margin of [undefined,-1,Infinity,NaN,'4']){
    assert.throws(()=>exportOffline({...model,position:{margin}},file),/Invalid position/)
  }
})
