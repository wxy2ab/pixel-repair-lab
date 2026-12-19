// Freeze only a completed search model. No development panel is imported.
// A change of branch label and a change of the actual trajectory are
// different properties. Record both, keeping every unavailable stratum.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,control,check as replay} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {where,read,inspect} from './mistvale-evolution-delta-games.mjs'
import {policy,scripts} from './mistvale-evolution-delta-policy.mjs'
import {makeSelect} from './mistvale-evolution-delta-select.mjs'
import {choose,groups,shared,recipes,fit} from './mistvale-evolution-delta-fit.mjs'
import {book,inputs} from './mistvale-evolution-delta-train.mjs'
import {exportTrial} from './mistvale-evolution-delta-port-core.mjs'
import {check} from './mistvale-evolution-delta-port-browser.mjs'

const revision=version([import.meta.url,...['delta-train','delta-select','delta-policy','delta-fit',
  'delta-games','delta-port-core','delta-port-browser','bay-data','toll-eval-control','fork-play']
  .map(n=>'mistvale-evolution-'+n+'.mjs')])
const sizes=[2,3,4]

export async function follow(last=63){
  const panels=Array.from({length:last-42},(_,j)=>join(where(j+43).dir,'summary.json'))
  let count=-1
  for(;;){
    const n=panels.filter(file=>existsSync(file)).length
    if(n!==count){console.log('completed search panels',n,panels.length);count=n}
    if(n===panels.length)break
    await wait(6000)
  }
  const {dir}=inputs(last)
  while(!existsSync(join(dir,'summary.json')))await wait(6000)
  console.log('sealed model',dir)
}
export function describe(t,model){
  const {first,final}=choose(t,model)
  const switched=first!==final
  if(switched){
    const group=groups.find(arms=>arms.includes(first))
    assert.ok(group.includes(final))
    const x=shared(t,group)
    assert.equal(x.round,5)
  }
  const changed=switched&&t.results[first].hash!==t.results[final].hash
  return {row:t,first,final,switched,changed}
}
export function sample(rows,model){
  const summary=[],selected=[]
  for(const players of sizes){
    const group=rows.filter(t=>t.players===players).map(t=>describe(t,model))
    const switches=group.filter(t=>t.switched)
    const changed=switches.filter(t=>t.changed)
    const active=group.filter(t=>t.final!=='base')
    summary.push({players,seats:group.length,active:active.length,switches:switches.length,changed:changed.length})
    if(!group.length)continue
    const cases=changed.length?changed:switches.length?switches:active.length?active:group
    // Earliest examples. Prefer a second, distinct transition on a second
    // map. Never read the winner, casualties, duration or utility here.
    const first=cases[0]
    selected.push(first)
    if(!first.switched)continue
    const other=cases.filter(t=>t.row.i!==first.row.i)
    const second=other.find(t=>t.first!==first.first||t.final!==first.final)??other[0]
    if(second)selected.push(second)
  }
  return {summary,selected}
}

export function frozen(db,probe){
  assert.equal(db.plan.split,'search')
  const recipe=probe?recipes.find(t=>t.name===probe):db.summary.recipe
  assert.ok(recipe?.penalty>0,'Expected a conditional recipe')
  const model=probe?fit(db.rows,recipe,db.plan.last+1):db.models.dynamic
  if(!probe)assert.deepEqual(model,fit(db.rows,recipe,db.plan.last+1))
  const weights=get(where(db.plan.first).dir,'weights')
  assert.equal(db.plan.weights,digest(weights))
  const selector=readFileSync(new URL('./mistvale-evolution-delta-select.mjs',import.meta.url),'utf8')
    .replace(/^export /gm,'')
  const source={kind:probe?'mechanism-probe':'dynamic',key:db.key,last:db.plan.last,
    recipe:recipe.name,models:db.summary.models}
  return {weights:{...weights,model},source,selector,factory:'makeSelect'}
}
function proveStatic(entry,map,db,archive){
  const {row:t,first,final}=entry,{i,seat}=t
  const base=archive.load(map,null,'base')
  assert.equal(base.link,t.links.base)
  const {combat,trace}=base.one.data
  const n=trace.findIndex(([p,r])=>p===seat&&r>=4)
  const offset=n<0?trace.length:n,prefix=digest(trace.slice(0,offset))
  function branch(arm){
    if(arm==='base')return base
    const request={i,seat,arm,combat,offset,prefix}
    const item=read(db.dir,db.key,request,map)
    assert.equal(item.link,t.links[arm])
    assert.deepEqual(inspect(item.one,seat),t.reports[arm])
    assert.deepEqual(terminal(item.one.data,seat),t.results[arm])
    return item
  }
  const old=branch(first),target=first===final?old:branch(final)
  if(entry.switched){
    assert.equal(scripts[first].spread,scripts[final].spread)
    const {offset:cut,prefix:root}=t.reports[first].plans[1]
    for(const item of [old,target]){
      const a=item.one.data.trace
      assert.deepEqual(a[cut].slice(0,2),[seat,5])
      assert.equal(digest(a.slice(0,cut)),root)
    }
  }
  return {old,target}
}
export function rerun(M,entry,weights,dir,key,verify){
  const {row:t,first,final,switched,changed}=entry,{i,index,players,seat}=t
  const db=where(index),archive=data(index),map=archive.maps.find(t=>t.i===i)
  assert.deepEqual([map.terrain,map.config.sides,archive.weights],[t.terrain,players,db.plan.weights])
  const {old,target}=proveStatic(entry,map,db,archive)
  const {shared,intent,model}=weights
  assert.equal(digest({intent,shared}),db.plan.weights)
  const run=game(M,{intent,shared},map,seat,(P,ctx,spec,record)=>
    policy(P,ctx,control(P,ctx,spec),record,makeSelect(model)))
  const {trace,hash}=run.data
  assert.deepEqual(run.data.repairs,[])
  assert.equal(hash,target.one.data.hash)
  assert.deepEqual(trace,target.one.data.trace)
  assert.deepEqual(terminal(run.data,seat),t.results[final])
  const choices=run.observations.map(({offset,value:{x,name,go}})=>[offset,x.round,name,go])
  assert.equal(choices[0]?.[2]??'base',first)
  for(const [at,r,name] of choices){
    assert.deepEqual(trace[at].slice(0,2),[seat,r])
    assert.equal(name,r===4?first:final)
  }
  if(switched){
    assert.deepEqual(choices.slice(0,2).map(t=>t[1]),[4,5])
    assert.equal(choices[1][0],t.reports[first].plans[1].offset)
  }
  const receipt=replay(M,map,run,seat)
  const request=digest([key,map,seat,old.link,target.link])
  const link=digest([request,run,receipt])
  const file=join(dir,'game-'+i+'-'+seat+'.json.gz')
  if(!verify&&!existsSync(file))compress(file,{request,one:run,receipt,link})
  const saved=packed(file)
  assert.equal(link,saved.link)
  assert.equal(request,saved.request)
  assert.equal(link,digest([request,saved.one,saved.receipt]))
  const result={i,index,players,seat,first,final,switched,changed,choices,hash,link,
    original:old.one.data.hash,static:target.one.data.hash,target:target.link}
  return {result,test:{map,seat,key,link,game:saved.one}}
}

export async function run(last=63,{verify=false,probe}={}){
  const db=book(last),spec=frozen(db,probe)
  const pack=exportTrial(spec,verify)
  const {summary,selected}=sample(db.rows,pack.weights.model)
  const plan={revision,pack:pack.key,source:spec.source,selection:'search only; earliest diverse changes, else unchanged',
    summary,examples:selected.map(({row,first,final})=>[row.index,row.i,row.seat,first,final])}
  const key=digest(plan),dir=join(pack.folder,'learn-'+key)
  console.log(JSON.stringify({folder:pack.folder,key,source:spec.source,summary,examples:plan.examples}))
  write(dir,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),games=[]
  try{
    for(const entry of selected){
      const played=rerun(M,entry,pack.weights,dir,key,verify)
      games.push(played)
      console.log('validated',entry.row.i,entry.row.seat,entry.first,entry.final,played.result.hash)
    }
  }finally{undo()}
  const cases=games.map(t=>t.result)
  write(dir,'cases',cases,verify)
  const report=await check(pack,games.map(t=>t.test),makeSelect,verify)
  const count=field=>report.rows.reduce((n,row)=>n+Number(row[field].first===null),0)
  const result={key,pack:pack.key,source:spec.source,summary,cases:digest(cases),browser:digest(report),
    examples:cases.length,switched:cases.filter(t=>t.switched).length,changed:cases.filter(t=>t.changed).length,
    commands:report.rows.reduce((n,t)=>n+t.commands,0),decisions:report.rows.reduce((n,t)=>n+t.decisions,0),
    native:count('native'),neutral:count('neutral'),requests:report.requests,promotion:false}
  write(dir,'summary',result,verify)
  console.log(JSON.stringify(result))
  return result
}
if(import.meta.main){
  const {values,positionals}=parseArgs({allowPositionals:true,options:{follow:{type:'boolean'},
    verify:{type:'boolean'},probe:{type:'string'}}})
  assert.ok(positionals.length<=1)
  const last=Number(positionals[0]??63)
  assert.ok(Number.isSafeInteger(last)&&last>=54&&last<=63&&last%3===0)
  if(values.follow)await follow(last)
  const out=await run(last,values)
  if(out.native!==out.examples||out.neutral!==out.examples)process.exitCode=1
}
