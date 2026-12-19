// Reopen the original controller before changing an economic choice.
// This is a development search over past losses, never a live override.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {missing,spend} from './mistvale-evolution-entry-map-retry.mjs'
import {select} from './mistvale-evolution-entry-retry-check.mjs'

const module=new URL(import.meta.url)
const revision=version([import.meta.url,...['entry-retry-check','entry-map-retry','routing-games',
  'reactive-play','adaptive-driver'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='entry-reserve/'+revision
const modes=['hero','ranged','speed','guard','concentrate','upgrade']
export function policy(mode){
  const kind={hero:'hireHero',ranged:'army',speed:'army',guard:'army',concentrate:'axis',upgrade:'upgrade'}[mode]
  assert.ok(kind)
  let used=0
  return (family,plans)=>{
    if(family!=='edit-'+kind||used>=2||plans[0].x.turn<5)return 0
    const score=({name,x})=>mode==='hero'?x.hp*.2+x.power+2*x.reach+x.heal*4-x.price*.4:
      mode==='ranged'?x.reach*10+x.power+x.heal*3-x.cost*.3:
      name===mode?1:mode==='upgrade'&&name==='branch'?2:0
    const sorted=plans.map((p,j)=>({j,v:j?score(p):0})).filter(t=>t.v>0).sort((a,b)=>b.v-a.v)
    if(!sorted.length)return 0
    used++
    return sorted[0].j
  }
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(module,workerData,null,({proof,mode,key,file})=>{
    const data=playRules(proof,0,policy(mode)),link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{data,link})}
    return link
  })
}
export async function run({verify=false,repeat=false,threads='3'}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(+threads)&&+threads>0&&+threads<=6)
  const {folder,id}=select(true)
  const rows=read(join(folder,'rows.json')),source=digest(rows)
  assert.equal(source,read(join(folder,'summary.json')).hash)
  const panels=[20,21].map(k=>readPanel('dev',k))
  const all=missing(rows).map(group=>group.map(t=>{
    const j=rows.indexOf(t),{env,book}=panels[Math.floor(j/108)],task=env.input.tasks[j%108]
    const {row,data}=load(env,task)
    assert.deepEqual(row,book.rows[j%108])
    assert.deepEqual([t.i,t.seat,t.terrain,t.results.shared],
      [task.i,task.seat,row.terrain,terminal(data.shared??data.base,t.seat)])
    const menu=data.base.menus.find((m,k)=>data.shared?.menus[k]?.choice)
    return {i:t.i,seat:t.seat,terrain:t.terrain,proof:env.input.load(task),base:data.base,
      result:row.base,initial:menu?[menu.round,menu.kind]:null}
  }))
  const reserve=all.flatMap(g=>g.map(({i,seat,terrain,result,initial})=>({i,seat,terrain,result,initial})))
    .map((t,j)=>({...t,j,mode:'base'}))
  const seen=spend(reserve,reserve.length)
  const open=all.filter(g=>g.every(t=>!t.result.win)).flat()
  const plan={revision,id,source,modes,reserve,budget:33,sources:panels.map(t=>t.book.hash)}
  const key=digest(plan),dir=join(folder,'reserve',key)
  const jobs=modes.flatMap(mode=>open.map(t=>({...t,mode}))).map((t,j)=>({...t,j,
    file:join(dir,'games',j+'.json.gz'),key:digest([key,j,t.proof,t.mode])}))
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      return !existsSync(t.file)||repeat&&packed(t.file).data.win
    }).map(({proof,mode,key,file})=>({proof,mode,key,file}))
    console.log(JSON.stringify({key,todo:todo.length}))
    if(todo.length)await batch(module,tag+(repeat?'/repeat':'/run'),todo,null,+threads)
    const records=jobs.map(({j,i,seat,terrain,base,mode,key,file})=>{
      const {link,data}=packed(file)
      assert.equal(link,digest([key,data]))
      assert.deepEqual([data.combat,data.terrain],[base.combat,terrain])
      const choose=policy(mode),changes=[]
      for(const m of data.menus){
        assert.equal(m.choice,choose(m.kind,m.plans))
        if(!m.choice)continue
        if(!changes.length)assert.equal(traceHash(data.trace.slice(0,m.offset)),traceHash(base.trace.slice(0,m.offset)))
        changes.push({round:m.round,kind:m.kind,offset:m.offset,name:m.plans[m.choice].name,
          before:m.plans[0].plan?.actions?.[0]??null,after:m.plans[m.choice].plan?.actions?.[0]??null})
      }
      if(!changes.length)assert.equal(data.hash,base.hash)
      return {j,i,seat,terrain,mode,link,changes,result:terminal(data,seat)}
    })
    assert.ok(seen.attempts.length<=plan.budget)
    const limited=spend(records,plan.budget-seen.attempts.length)
    const summary={key,hash:digest(records),seen,limited,changed:records.filter(t=>t.changes.length).length,
      wins:records.filter(t=>t.result.win).map(t=>[t.i,t.seat,t.mode,t.j])}
    write(dir,'rows',records,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(parseArgs({options:{
  verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}}).values)
