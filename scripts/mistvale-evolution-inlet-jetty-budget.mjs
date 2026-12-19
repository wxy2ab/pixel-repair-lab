// Accounting benchmark on executed SEARCH games. No changes to game
// state, no base trace credit, no comparison against unseen game scores.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,digest,save,get,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {original} from './mistvale-evolution-inlet-jetty-source.mjs'
import {root as trial,read,has} from './mistvale-evolution-inlet-jetty-series.mjs'
import {root as sprint} from './mistvale-evolution-inlet-jetty-sprint.mjs'
import {bank,rank,schedule} from './mistvale-evolution-inlet-jetty-chain.mjs'

const revision=version([...sources('mistvale-evolution-inlet-jetty-budget.mjs')])
export const root=join(home,'jetty-budget',revision)
const eq=assert.deepEqual
const sourcesByType={trial,sprint}
const protocols={trial:['screen','bait','staff','stores','staff-screen','staff-bait','stores-screen','stores-bait'],
  sprint:['column','hold','sprint','delay','east','west']}
const sum=(ts,f)=>ts.reduce((s,t)=>s+f(t),0)
export function reader(data){
  let i=0,over=false
  return {next(){
    assert.ok(!over)
    const command=data.trace[i++]
    over=i===data.trace.length
    return {done:false,value:{command,final:over}}
  },outcome(){
    assert.ok(over)
    return data.result
  }}
}
function score(rows){
  const s={n:rows.length,empty:sum(rows,t=>+t.empty),cap:sum(rows,t=>t.actions*2)}
  for(const k of ['plain','cache','ordered','learn']){
    const f=g=>sum(rows,t=>g(t[k],t))
    s[k]={hit:f(a=>+!!a.best.length),rescued:f((a,t)=>+(!t.context.won&&!!a.best.length)),
      new:f((a,t)=>+(t.empty&&!!a.best.length)),again:f(a=>Math.max(0,a.best.length-1)),
      paid:f(a=>a.spent),finished:f(a=>a.log.filter(t=>t.reason!=='cap').length),
      shared:f(a=>sum(a.log,t=>t.total-t.paid))}
  }
  return s
}
function evaluate(kind,plan,key,j,row,history){
  const {i,seat,terrain,empty}=row,m=plan.maps.find(m=>m.i===i),task=plan.tasks[j]
  eq([task.i,task.seat,task.empty,m.terrain],[i,seat,empty,terrain])
  const ref=kind==='trial'?plan.rows.find(t=>t.i===i&&t.seat===seat):task
  const {saved,t}=original(m,ref),b=t.results.base
  eq([b,t.links.base],[row.results.base,row.links.base])
  const context={terrain,players:m.players,goal:m.config.victory,limited:!!m.config.townLimits?.actions,won:b.win,rounds:b.rounds}
  const fixed=protocols[kind],learned=rank(history,context,fixed)
  const files=new Map()
  function tape(k){
    if(!files.has(k)){
      const {one,link}=verified(sourcesByType[kind],key,m,seat,k),d=one.data
      eq([link,d.combat,d.repairs,terminal(d,seat)],[row.links[k],saved.one.data.combat,[],row.results[k]])
      files.set(k,{trace:d.trace,result:row.results[k]})
    }
    return reader(files.get(k))
  }
  const run=(sequence,reuse)=>schedule(b,sequence,bank(tape,reuse))
  const plain=run(fixed,false),cache=run(fixed,true),ordered=run(learned,false),learn=run(learned,true)
  eq(cache.best.slice(0,plain.best.length),plain.best)
  eq(learn.best.slice(0,ordered.best.length),ordered.best)
  return {j,i,seat,empty,terrain,context,actions:b.actions,learned,plain,cache,ordered,learn}
}
export async function run(mode){
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  assert.ok(verify||mode==='follow'||mode==='run')
  try{
    console.log(root)
    const jobs=Object.entries(sourcesByType).map(([kind,src])=>{
      const plan=get(src,'plan'),key=digest(plan)
      eq(plan.split,'search')
      const arms=kind==='trial'?plan.actions.slice(1):Object.keys(plan.plans)
      eq(arms.sort(),protocols[kind].slice().sort())
      return {kind,src,plan,key,rows:[],dir:join(root,kind),pilot:new Set(plan.tasks.slice(0,kind==='trial'?6:5).map(t=>t.i))}
    })
    const plan={revision,split:'search',protocols,parents:jobs.map(t=>t.key),unit:'one per distinct ordered prefix per seat, every side, no initial prefix credit'}
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(const job of jobs)job.chain=digest(plan)
    let finished=false
    while(!finished){
      finished=true
      for(const job of jobs){
        const {kind,src,plan,key,rows,dir,pilot}=job
        while(rows.length<plan.tasks.length){
          if(stop())return
          const j=rows.length
          if(!has(src,(kind==='trial'?'done-':'seat-')+j)){
            finished=false
            assert.ok(!verify&&alive(src),'Resume jetty '+kind)
            break
          }
          const row=kind==='trial'?read(plan,key,j):get(src,'seat-'+j)
          if(kind==='sprint')eq([row.j,row.key],[j,key])
          const item=evaluate(kind,plan,key,j,row,rows)
          rows.push(item)
          const label='record-'+j
          const output={chain:job.chain,source:digest(row),item,totals:score(rows),
            otherMaps:score(rows.filter(t=>!pilot.has(t.i)))}
          save(dir,label,output,verify||has(dir,label))
          job.chain=digest(output)
          if(j%5===0)console.log(kind,j+1,output.totals.learn.new)
        }
      }
      if(!finished){
        if(mode==='run')return
        await wait(15000)
      }
    }
    save(root,'summary',jobs.map(t=>({kind:t.kind,chain:t.chain,totals:score(t.rows)})),verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
