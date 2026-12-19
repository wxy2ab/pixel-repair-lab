// Test whether nominally distinct rivals actually change a reachable
// trajectory. Old training inputs and labels only, no arena or validation.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {setup} from './mistvale-evolution-routing-games.mjs'
import {home,design,pairs} from './mistvale-evolution-harbor-river-games.mjs'
const source=version([import.meta.url,'mistvale-evolution-harbor-river-games.mjs',
  'mistvale-evolution-routing-games.mjs','mistvale-evolution-rescue.mjs'])
const count=(items,f)=>items.filter(f).length
const unique=(items,f)=>new Set(items.map(f)).size
function checkTrace(t){
  assert.equal(t.hash,traceHash(t.trace))
  assert.equal(t.combat,t.combat>>>0)
}
function old(){
  const summary=[],batches=[],seen=new Set()
  for(let n=0;n<=13;n++){
    const db=setup('search',n,true),book=read(join(db.folder,'outcomes.json'))
    write(db.folder,'config',db.config,true)
    assert.equal(book.key,db.key)
    assert.equal(digest(book.rows),book.hash)
    assert.deepEqual(book.rows.map(({i,seat,players})=>({i,players,seat})),db.input.tasks)
    batches.push({index:n,key:db.key,labels:book.hash})
    for(const [i,group] of Map.groupBy(book.rows,t=>t.i)){
      const {terrain,players}=group[0]
      assert.equal(group.length,players)
      assert.ok(!seen.has(terrain))
      seen.add(terrain)
      const rows=[]
      for(const [seat,meta] of group.entries()){
        const task={i,players,seat}
        const {data,link}=packed(db.file(task)),{base}=data
        assert.equal(link,meta.link)
        assert.equal(link,digest([db.key,task,data]))
        assert.equal(meta.terrain,terrain)
        assert.equal(base.terrain,terrain)
        assert.equal(base.hash,meta.base.hash)
        checkTrace(base)
        assert.equal(base.trace.length,meta.base.actions)
        assert.equal(base.result.reason==='timeout',meta.base.timeout)
        assert.equal(base.result.winner===seat,meta.base.win)
        assert.ok(base.menus.every(m=>m.choice===0))
        rows.push({seat,hash:base.hash,combat:base.combat,result:digest(base.result),
          timeout:meta.base.timeout,length:base.trace.length})
      }
      const same=unique(rows,t=>t.hash)===1
      assert.equal(unique(rows,t=>t.combat),1)
      if(same)assert.equal(unique(rows,t=>t.result),1)
      summary.push({n,i,terrain,players,same,rows})
    }
  }
  const measure=items=>({maps:items.length,identical:count(items,t=>t.same),
    traces:items.reduce((s,t)=>s+t.rows.length,0),timeouts:count(items,t=>t.same&&t.rows[0].timeout),
    instructions:items.flatMap(t=>t.rows).reduce((s,t)=>s+t.length,0)})
  return {source,weights:digest(empty()),rival:'v1312',split:'search',batches,all:measure(summary),
    byPlayers:Object.fromEntries([2,3,4].map(n=>[n,measure(summary.filter(t=>t.players===n))])),summary}
}
export function divergence(a,b,seat){
  assert.equal(a.combat,b.combat)
  assert.equal(a.terrain,b.terrain)
  if(a.hash===b.hash){
    assert.deepEqual(a.result,b.result)
    return null
  }
  let i=0
  while(i<Math.min(a.trace.length,b.trace.length)&&JSON.stringify(a.trace[i])===JSON.stringify(b.trace[i]))i++
  const x=a.trace[i],y=b.trace[i]
  assert.ok(x&&y,'One trajectory truncates another')
  assert.deepEqual([x[0],x[1]],[seat,y[1]],'Different actor before crossover')
  assert.equal(y[0],seat)
  return {offset:i,round:x[1],from:x[2],to:y[2]}
}
function transfer(index){
  const db=design(index),{plan,dir,key}=db
  const scores=read(join(dir,'scores.json'))
  const rows=pairs(db,scores)
  write(dir,'plan',plan,true)
  write(dir,'summary',{key,n:db.jobs.length,maps:plan.maps.length,seats:rows.length,
    hash:digest(rows),scores:digest(scores)},true)
  write(dir,'rows',rows,true)
  const data=new Map()
  for(const [k,job] of db.jobs.entries()){
    const {i,seat,arm}=job,s=scores[k],map=plan.maps.find(t=>t.i===i)
    const {one,request,receipt,link}=packed(join(dir,'games',[i,seat??'all',arm].join('-')+'.json.gz'))
    assert.equal(request,digest([key,map,job]))
    assert.equal(link,digest([request,one,receipt]))
    assert.equal(link,s.link)
    checkTrace(one.data)
    assert.equal(one.data.terrain,map.terrain)
    assert.equal(one.data.hash,s.hash)
    assert.equal(one.data.result.winner,s.winner)
    assert.equal(one.data.result.reason==='timeout',s.timeout)
    assert.equal(one.data.combat,s.combat)
    assert.equal(one.data.trace.length,s.orders)
    data.set([i,seat,arm].join('/'),one.data)
  }
  const trials=rows.map(({i,terrain,seat,players})=>{
    const a=data.get([i,seat,'base'].join('/')),b=data.get([i,seat,'shared'].join('/'))
    const c=data.get([i,null,'staged'].join('/'))
    return {i,terrain,seat,players,baseShared:divergence(a,b,seat),baseStaged:divergence(a,c,seat),
      sharedStaged:divergence(b,c,seat)}
  })
  const unique=items=>Object.fromEntries(['baseShared','baseStaged','sharedStaged'].map(k=>[k,
    {seats:items.length,changed:count(items,t=>t[k]),first6:count(items,t=>t[k]?.round<=6)}]))
  return {source,key,index,arms:unique(trials),trials}
}
export function signals({index=0,verify=false}={}){
  const data=index===0?old():transfer(index),key=digest(data)
  write(join(home,'signals',key),'result',data,verify)
  return {key,result:data.all??data.arms}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string',default:'0'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(signals({...v,index:Number(v.index)})))
}
