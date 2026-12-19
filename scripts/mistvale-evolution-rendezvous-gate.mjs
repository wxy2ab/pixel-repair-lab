// Retrospective rule selected on search 0..2 and dev 1..9. Freeze it
// separately before opening a subsequent complete development panel.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {home,readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

// These two declarations can be pasted into the campaign browser adapter.
// Only public menu type, player count and the selected option's city flag
// are policy inputs. No preference can change after the first disagreement.
export function mode(players,kind,plans,index){
  if(!Number.isInteger(index)||index<=0||!plans[index])return false
  const x=plans[index].x
  const sides=players??x?.sides
  if(![2,3,4].includes(sides)||x?.sides!=null&&x.sides!==sides)return false
  if(kind==='edit-strike')return false
  return sides===4||kind==='edit-upgrade'||kind==='edit-army'||kind==='edit-promote'||
    kind==='edit-axis'&&(x?.city===0||x?.city===false)
}
export function gate(sharedSelect,players){
  let use
  return (kind,plans,natural=0)=>{
    if(natural!==0)throw Error('Expected a natural choice at index zero')
    if(use===false)return natural
    const index=sharedSelect(kind,plans,natural)
    if(!Number.isInteger(index)||index<0||index>=plans.length)throw Error('Invalid shared menu choice')
    if(index===natural)return natural
    if(use===undefined)use=mode(players,kind,plans,index)
    return use?index:natural
  }
}

const revision=version([import.meta.url,...['routing-games','campaign-stats','adaptive-driver',
  'reactive-play','reactive-format','reactive-union','campaign-export'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/rendezvous',revision)
const names=['base','shared','gate']
const history={search:[0,1,2],dev:[1,2,3,4,5,6,7,8,9]}
const json=(folder,key)=>read(join(folder,key+'.json'))
function policy(){
  const {shared,source}=core()
  assert.equal(digest(shared),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
  return {source,shared,gate:{revision,version:1,mode:mode.toString(),gate:gate.toString()}}
}

// This proof works only for a single irrevocable decision. load() checks
// both streams, terrains, command hashes, every shared decision, and all
// commands/menus before the first nonzero ballot. Then run the actual gate
// on *every* menu in the chosen continuation, including the rejected path.
function inspect(env,task,expected){
  const {row,data}=load(env,task)
  assert.equal(digest(row),digest(expected))
  const {base}=data,other=data.shared??base
  const k=other.menus.findIndex(m=>m.choice!==0)
  assert.equal(k>=0,!!row.menu)
  let first=null,use=false
  if(k>=0){
    const m=other.menus[k],x=m.plans[m.choice].x
    assert.equal(x.sides,task.players)
    assert.equal(x.city,Number(row.mode==='city'))
    use=mode(task.players,m.kind,m.plans,m.choice)
    first={index:k,offset:m.offset,round:m.round,kind:m.kind,choice:m.choice,city:x.city,
      prefix:traceHash(base.trace.slice(0,m.offset))}
    assert.equal(first.prefix,traceHash(other.trace.slice(0,m.offset)))
  }
  const decide=gate(shared(env.config.policy),task.players)
  const played=use?other:base
  for(const m of played.menus)assert.equal(decide(m.kind,m.plans),m.choice)
  const result=use?row.shared:row.base
  assert.equal(traceHash(played.trace),result.hash)
  assert.equal(played.result.winner===task.seat,result.win)
  assert.equal(played.trace.length,result.actions)
  return {id:row.id,...task,terrain:row.terrain,group:row.group,link:row.link,first,
    selected:use?'shared':'base',menus:played.menus.length,results:{base:row.base,shared:row.shared,gate:result}}
}
function panel(split,index,model){
  const {env,book}=readPanel(split,index)
  assert.equal(env.config.source,model.source)
  assert.equal(digest(env.config.policy),digest(model.shared))
  assert.equal(book.rows.length,108)
  const rows=env.input.tasks.map((task,j)=>inspect(env,task,book.rows[j]))
  return {source:{split,index,key:env.key,hash:book.hash},rows}
}
function describe(rows){
  const wins=group=>Object.fromEntries(names.map(k=>[k,group.filter(r=>r.results[k].win).length]))
  const batches=Object.entries(Object.groupBy(rows,r=>r.group)).map(([group,items])=>
    ({group,seats:items.length,wins:wins(items),shared:items.filter(r=>r.selected==='shared').length}))
  const decisions=Object.entries(Object.groupBy(rows,r=>r.first?.kind??'same')).map(([kind,items])=>
    ({kind,seats:items.length,wins:wins(items),shared:items.filter(r=>r.selected==='shared').length}))
  return {...report(rows,names),batches,decisions,checkedMenus:rows.reduce((n,r)=>n+r.menus,0),
    first:rows.filter(r=>r.first).length,accepted:rows.filter(r=>r.selected==='shared').length}
}
function output(index){
  if(index==null)return join(dir,'history')
  assert.ok(Number.isSafeInteger(index)&&index>=10,'Expected an incremental dev batch >= 10')
  return join(dir,'dev-'+index)
}
function snapshot(index,model,sources,rows,previous=null){
  const split=index==null?history:{dev:[index]}
  assert.deepEqual(sources.map(t=>[t.split,t.index]),
    Object.entries(split).flatMap(([k,indices])=>indices.map(i=>[k,i])))
  const terrains=new Set(previous?.rows.map(t=>t.terrain)??[])
  const groups=Object.groupBy(rows,r=>r.group)
  assert.equal(Object.keys(groups).length,sources.length)
  for(const s of sources){
    const items=groups[s.split+'-'+s.index]
    assert.equal(items.length,108)
    const maps=Object.groupBy(items,t=>t.i)
    assert.equal(Object.keys(maps).length,36)
    for(const seats of Object.values(maps)){
      const terrain=seats[0].terrain
      assert.ok(seats.every(t=>t.terrain===terrain))
      assert.ok(!terrains.has(terrain),'Overlapping terrain')
      terrains.add(terrain)
    }
  }
  const plan={revision,model:digest(model),index:index??null,sources,
    retrospective:index==null,prior:previous?digest(previous.summary):null}
  const summary={plan:digest(plan),hash:digest(rows),retrospective:index==null}
  // The panels have independent map numbering, so never pool search and dev.
  for(const key of Object.keys(split))
    summary[key]=describe(rows.filter(t=>t.group.startsWith(key+'-')))
  return {dir:output(index),model,plan,rows,summary}
}
export function readEvidence(index=null){
  const folder=output(index),model=policy()
  assert.deepEqual(json(dir,'model'),model)
  const plan=json(folder,'plan'),rows=json(folder,'rows')
  const result=snapshot(index,model,plan.sources,rows,index==null?null:readEvidence())
  assert.deepEqual(result.plan,plan)
  assert.deepEqual(json(folder,'summary'),result.summary)
  return result
}
export function run({index=null,verify=false}={}){
  const folder=output(index),model=policy()
  const previous=index==null?null:readEvidence()
  const locked=verify||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(dir,'model',model,locked||index!=null)
    const sources=[],rows=[]
    for(const [split,indices] of Object.entries(index==null?history:{dev:[index]})){
      for(const i of indices){
        assert.ok(existsSync(join(home,split,'batch-'+i,'outcomes.json')),'Waiting for sealed control batch')
        const result=panel(split,i,model)
        sources.push(result.source)
        rows.push(...result.rows)
        console.log(split+'-'+i,rows.length)
      }
    }
    const result=snapshot(index,model,sources,rows,previous)
    for(const key of ['plan','rows','summary'])write(folder,key,result[key],locked)
    return readEvidence(index)
  }finally{release()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  const db=run({index:values.index===undefined?null:Number(values.index),verify:values.verify})
  console.log(JSON.stringify({dir:db.dir,retrospective:db.plan.retrospective,
    search:db.summary.search?.all,dev:db.summary.dev.all}))
}
