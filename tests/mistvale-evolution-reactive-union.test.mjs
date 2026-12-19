import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import test from 'node:test'
import {gunzipSync} from 'node:zlib'
import {synthesize,dispatch} from '../scripts/mistvale-evolution-reactive-union.mjs'

const option=(name,x={},action)=>({name,x,plan:action?{actions:[action]}:undefined})
const axis=(x={},choice=0,name='redirect')=>({kind:'edit-axis',choice,
  plans:[option('keep'),option(name,{span:3,...x})]})
function strike(initial,targets,choice){
  const p=(name,target)=>option(name,{gain:7},{kind:'attack',id:71,target,attack:0})
  return {kind:'edit-strike',choice,plans:[p('keep',initial),...targets.map(t=>p('leader',t))]}
}
function confirm(paths){
  const policy=JSON.parse(JSON.stringify(synthesize(paths)))
  assert.ok(policy)
  for(const path of paths){
    const decide=dispatch(policy)
    for(const {kind,plans,choice} of path)assert.equal(decide(kind,plans),choice)
  }
  return policy
}

test('A shared tree handles interacting signals even when neither has marginal information gain',()=>{
  const paths=[[axis({visible:0,ready:2})],[axis({visible:0,ready:4},1)],
    [axis({visible:1,ready:2},1)],[axis({visible:1,ready:4})]]
  const before=structuredClone(paths)
  const policy=confirm(paths)
  assert.deepEqual(paths,before)
  assert.deepEqual(confirm(paths.toReversed()),policy)
  const decide=dispatch(policy)
  assert.equal(decide('edit-axis',axis({visible:1,ready:1}).plans),1)
  assert.equal(decide('edit-axis',axis({visible:1,ready:1},0,'concentrate').plans),0)
  assert.equal(decide('edit-axis',axis({visible:1}).plans),0)
  assert.equal(decide('edit-strike',strike(0,[1],0).plans),0)
  assert.equal(dispatch(confirm([[],[axis()]]))('edit-axis',axis().plans),0)
})

test('Only the target relation or within-family rank can distinguish otherwise equivalent strikes',()=>{
  const policy=confirm([[strike(431,[431,208],1)],[strike(575,[709,575],2)]])
  const decide=dispatch(policy)
  assert.equal(decide('edit-strike',strike(362,[999,362],2).plans),2)
  assert.equal(decide('edit-strike',strike(555,[780,156],0).plans),0)
  assert.ok(!/431|575|709|208/.test(JSON.stringify(policy)))
  const byRank=confirm([[strike(2,[3,4],2)]])
  const menu=strike(9,[10,11],2)
  menu.plans.splice(2,0,option('technique',{gain:7},{kind:'attack',target:8}))
  assert.equal(dispatch(byRank)(menu.kind,menu.plans),3)
})

test('Only the previous semantic intervention persists, never a step number or offer count',()=>{
  const a=axis({},1,'redirect'),b=axis({},1,'concentrate')
  const edit=strike(1,[2],1),skip=strike(1,[2],0)
  const policy=confirm([[a,edit],[b,skip]])
  const decide=dispatch(policy)
  assert.equal(decide(b.kind,b.plans),1)
  for(let i=0;i<6;i++)assert.equal(decide(skip.kind,skip.plans),0)
  assert.equal(decide(a.kind,a.plans),1)
  assert.equal(decide(edit.kind,edit.plans),1)
  assert.equal(synthesize([[a,edit],[a,a,skip]]),null)
  assert.equal(synthesize([[skip,skip,edit]]),null)
})

test('Private identifiers and numerical noise cannot resolve inconsistent labels',()=>{
  const a=axis({kill:0,near:4}),b=axis({kill:5e-8,near:4},1)
  for(const item of [a,b]){
    for(const k of ['stream','seed','rng','seat','turn','focus','x','y','id','winner','map','priority'])
      Object.defineProperty(item.plans[1].x,k,{get:()=>assert.fail('Read '+k)})
    for(const k of ['trace','offset','round'])
      Object.defineProperty(item,k,{get:()=>assert.fail('Read '+k)})
  }
  assert.equal(synthesize([[a],[b]]),null)
  assert.equal(synthesize([[axis({},2)]]),null)
  assert.throws(()=>dispatch(null),/Invalid shared policy/)
})

const folder=new URL('../training/mistvale/evolution/reactive/source/',import.meta.url)
const file=name=>new URL(name,folder)
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
test('One JSON policy reproduces the eight earlier witnesses and a second fits all 26 archived paths',t=>{
  if(!['config.json','summary.json'].every(name=>existsSync(file(name))))return t.skip('No training archive')
  const config=JSON.parse(readFileSync(file('config.json')))
  const summary=JSON.parse(readFileSync(file('summary.json')))
  const path=id=>file('games/'+id+'.json.gz')
  if(!summary.games.every(g=>existsSync(path(g.id))))return t.skip('Incomplete training archive')
  assert.equal(summary.key,digest(config))
  const paths=summary.games.map(({id,hash},i)=>{
    const entry=JSON.parse(gunzipSync(readFileSync(path(id))))
    assert.equal(entry.hash,hash)
    assert.equal(digest([summary.key,config.tasks[i],entry.data]),hash)
    return entry.data.menus
  })
  const early=paths.filter((_,i)=>[4,5].includes(config.tasks[i].stage))
  for(const [set,n,menus,edits] of [[early,8,2079,12],[paths,26,6186,33]]){
    assert.equal(set.length,n)
    assert.equal(set.flat().length,menus)
    assert.equal(set.flat().filter(m=>m.choice).length,edits)
    confirm(set)
  }
})
