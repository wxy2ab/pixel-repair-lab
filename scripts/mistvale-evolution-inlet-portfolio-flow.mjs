// One frozen decision per twelve complete search maps. A block is
// marked forward only when NONE of its upstream games has started.
// Retrospective blocks influence learning, never the forward counters.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as pivot,checked} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {root as source} from './mistvale-evolution-inlet-supply-flow.mjs'
import {read} from './mistvale-evolution-inlet-supply-fit.mjs'
import {players} from './mistvale-evolution-inlet-supply-train.mjs'
import {searchModel} from './mistvale-evolution-inlet-pivot-train.mjs'
import {distinct,saveBlock} from './mistvale-evolution-inlet-portfolio-fit.mjs'
import {train} from './mistvale-evolution-inlet-portfolio-train.mjs'
import {chooseMethods} from './mistvale-evolution-inlet-portfolio-evaluate.mjs'
import {measure,result} from './mistvale-evolution-inlet-portfolio-control.mjs'

const revision=version([...sources('mistvale-evolution-inlet-portfolio-flow.mjs')])
export const root=join(home,'portfolio-flow',revision)
const exists=(dir,k)=>existsSync(join(dir,k+'.json'))
export function select(history){
  const past=history.slice(-8)
  const live=chooseMethods(past.map(t=>t.report.results)).live
  const selection={live,polish:'previous',rescue:'previous',diagnosis:[]}
  if(live!=='base'&&past.length>=3&&past.slice(-3).every(t=>{
    const a=t.report.results.live
    return a[live].wins<=a.base.wins
  })){
    selection.live='base';selection.diagnosis.push('live:stalled')
  }
  // Retain one pass over every task before returning to a failed one.
  for(const k of ['polish','rescue']){
    const recent=past.map(t=>t.budget.stats[k])
    let best=0
    for(const m of ['reorder','alternate']){
      const delta=recent.map(t=>t[m].two-t.previous.two)
      const noise=Math.sqrt(delta.reduce((x,y)=>x+y*y,0))
      const score=delta.reduce((x,y)=>x+y,0)-noise*.5
      if(delta.filter(x=>x>0).length>=2&&score>best){best=score;selection[k]=m}
    }
    if(recent.length>=3&&selection[k]!=='previous'&&
      recent.slice(-3).every(t=>t[selection[k]].two<=t.previous.two)){
      selection.diagnosis.push(k+':stalled');selection[k]='previous'
    }
  }
  return selection
}
function add(t,report,budget){
  const {selection:s,stats}=budget
  const live=report.results.live,v={maps:report.results.maps,seats:report.results.n,
    base:live.base.wins,player:live[s.live].wins,playerTimeout:live[s.live].timeouts,baseTimeout:live.base.timeouts}
  for(const k of ['polish','rescue']){
    const old=stats[k].previous,next=stats[k][s[k]]
    v[k]={baseline:old.two,chosen:next.two,baselineSpent:old.spent,spent:next.spent,
      attempted:next.attempted,cases:next.n}
    for(const [j,n] of Object.entries(v[k]))v[k+'_'+j]=n
    delete v[k]
  }
  for(const [k,n] of Object.entries(v))t[k]=(t[k]??0)+n
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=60)
  assert.ok(['--verify','--run','--follow'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  try{
    const history=read(),stream=inputs(),parent=get(source,'plan'),index=get(pivot,'plan')
    assert.deepEqual([parent.split,parent.seed,parent.source,index.provenance,index.size,index.positions.length],
      ['search',history.seal,digest(index),stream.provenance,12,720])
    const plan={revision,split:'search',source:digest(parent),usage:'shadow',input:history.seal}
    console.log(root)
    save(root,'plan',plan,verify)
    const past=[],training=history.block(184,210)
    const totals={retrospective:{},forward:{}}
    let chain=digest(plan),upstream=plan.source
    for(let b=1;b<=limit;b++){
      const dir=join(root,'block-'+b),from=join(source,'block-'+b),name='closed-'+b
      const check=verify||exists(root,name),ticketed=exists(dir,'plan')
      const jobs=index.positions.slice(12*(b-1),12*b)
      const models={...train(training),old:searchModel(training),quote:players(training).quote}
      const selection=select(past)
      save(dir,'heads',models,ticketed||check)
      const panel=ticketed?get(dir,'plan').panel:jobs.some(j=>stream.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(totals,panel))
      const ticket={chain,b,upstream,jobs,panel,training:training.length,selection,heads:digest(models)}
      save(dir,'plan',ticket,ticketed||check)
      if(!check)console.log(JSON.stringify({b,selection,panel,frozen:digest(ticket)}))
      while(!exists(source,name)){
        assert.ok(!check)
        if(mode!=='--follow'||!alive(source)||existsSync(join(root,'STOP')))return
        await wait(20000)
      }
      const receipt=get(source,name),src=get(from,'plan'),rows=checked(get(from,'rows'))
      assert.deepEqual([src.jobs,src.split,src.b,src.chain,receipt.key,receipt.rows,receipt.errors],
        [jobs,'search',b,upstream,digest(src),digest(rows),[]])
      assert.deepEqual(rows.map(t=>[t.i,t.terrain,t.seat]),jobs.flatMap(j=>{
        const m=stream.queue[j]
        return m.seats.map(s=>[m.i,m.terrain,s])
      }))
      distinct(training,rows)
      const report=saveBlock(dir,rows,models,selection,check)
      const data=measure(rows,models)
      const budget=result(data,selection)
      for(const k of ['rescue','polish'])assert.deepEqual(budget.stats[k].previous,report.results[k].previous.equal)
      save(dir,'cost',data,check)
      add(totals[panel],report,budget)
      upstream=digest(receipt)
      const page={key:digest(ticket),upstream,report,budget,totals}
      save(root,name,page,check)
      chain=digest(page);training.push(...rows);past.push(page)
      if(!check||b===limit)console.log(JSON.stringify({b,totals,chain}))
    }
    if(limit===60)save(root,'summary',{chain,totals},verify)
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??60),process.argv[3]??'--run')
