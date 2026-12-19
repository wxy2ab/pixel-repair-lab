// Export the strongest verified program on each board. Report improvements
// along a real parent edge, separately from differences between parallel jobs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {better} from './mistvale-evolution-relay-learn.mjs'

const dir=join(home,'../branch')
const get=(folder,name)=>read(join(folder,name+'.json'))
const outcome=({hash,link,rounds,losses,actions,program})=>({hash,link,rounds,losses,actions,program})
export function contrast(a,b){
  for(const key of ['rounds','losses','actions'])if(a[key]!==b[key]){
    assert.ok(a[key]>b[key],'Expected strict improvement')
    return key
  }
  assert.fail('Tied results are not an improvement')
}
export function archive(id,relay,rank,branch){
  const wins=new Map(),paths=new Map(),edges=new Map()
  function add(game,arm,parent){
    const t=outcome(game)
    if(wins.has(t.link))assert.deepEqual(outcome(wins.get(t.link)),t)
    else wins.set(t.link,{...t,win:true,arm})
    const cost=[t.rounds,t.losses,t.actions]
    if(paths.has(t.hash))assert.deepEqual(paths.get(t.hash),cost)
    else paths.set(t.hash,cost)
    if(!parent)return
    const prior=wins.get(parent)
    assert.ok(prior,'Missing prior win '+id)
    const metric=contrast(prior,t)
    // Two experiments may independently replay the same before/after pair.
    const key=prior.hash+'/'+t.hash
    if(!edges.has(key))edges.set(key,{from:parent,to:t.link,metric})
  }
  let prior
  for(const g of relay){
    if(!g.win||prior&&!better(g,prior))continue
    add(g,'focus',prior?.link)
    prior=g
  }
  for(const g of rank)add(g,g.arm)
  for(const g of branch)add(g,'branch',g.improvement?g.prior:undefined)
  const candidates=[...wins.values()]
  assert.ok(candidates.length)
  let top=candidates[0]
  for(const g of candidates)if(better(g,top))top=g
  return {id,top,paths:paths.size,candidates,improvements:[...edges.values()]}
}

export function library({key,verify=false}={}){
  const records=join(dir,'inventory')
  key??=digest(get(records,'latest'))
  assert.match(key,/^[a-f0-9]{64}$/)
  const inventory=get(join(records,'history'),key)
  assert.equal(digest(inventory),key)
  const history=new Map()
  for(const {group,step,key} of inventory.archives){
    const book=get(join(home,'focus',group),'round-'+step)
    assert.equal(digest(book),key)
    for(const [index,row] of book.games.entries())history.set(row.id,{index,history:row.history})
  }
  const entries=[]
  for(const g of inventory.games){
    if(g.win||!g.solvedBy)continue
    const {id,origin,stage,i,rank,branch,confirmed}=g
    const {history:trials,index}=history.get(id)
    const end=confirmed?trials.findIndex(t=>t.link===confirmed.link):-1
    assert.ok(!confirmed||end>=0)
    const entry=archive(id,trials.slice(0,end+1),rank,branch)
    for(const t of entry.candidates){
      const {link,hash,rounds,losses,actions,arm}=t
      assert.match(link,/^[a-f0-9]{64}$/)
      if(arm==='focus'||arm==='branch'){
        const folder=arm==='focus'?join(home,'confirmed/games'):join(dir,'confirmed')
        assert.deepEqual(get(folder,link),{i:index,stage,map:i,hash,link,rounds,losses,actions})
      }else{
        assert.deepEqual(get(join(dir,'../rank/confirmed/games'),link),
          {stage,i,id,origin,arm,...outcome(t)})
      }
    }
    entries.push({stage,i,origin,...entry})
  }
  assert.equal(entries.length,inventory.total.added)
  const count=f=>entries.filter(f).length
  const edges=entries.flatMap(t=>t.improvements)
  const sums=Object.fromEntries(['rounds','losses','actions'].map(key=>
    [key,edges.filter(t=>t.metric===key).length]))
  const total={maps:entries.length,multiplePaths:count(t=>t.paths>1),
    improved:count(t=>t.improvements.length),repeated:count(t=>t.improvements.length>1),
    edges:edges.length,...sums}
  const result={key,total,entries}
  write(join(dir,'library'),key,result,verify)
  return result
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{key:{type:'string'},verify:{type:'boolean'}}})
  const {key,total}=library(v)
  console.log(JSON.stringify({key,total}))
}
