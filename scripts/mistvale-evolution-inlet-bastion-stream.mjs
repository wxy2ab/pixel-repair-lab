// Rolling SEARCH comparison. Ingest paired outcomes only after both
// upstream receipts match the predeclared maps. DEV has no path here.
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
import {root as policy} from './mistvale-evolution-inlet-portfolio-flow.mjs'
import {distinct} from './mistvale-evolution-inlet-portfolio-fit.mjs'
import {inputs as original} from './mistvale-evolution-inlet-bastion-economic.mjs'
import {incumbent,equivalent} from './mistvale-evolution-inlet-bastion-bank.mjs'
import {learn,measure,tasks} from './mistvale-evolution-inlet-bastion-budget.mjs'
import {extend,select,add} from './mistvale-evolution-inlet-bastion-extra.mjs'
import {searchModel} from './mistvale-evolution-inlet-pivot-train.mjs'

const revision=version([...sources('mistvale-evolution-inlet-bastion-stream.mjs')])
export const root=join(home,'bastion-stream',revision)
const exists=(dir,k)=>existsSync(join(dir,k+'.json'))
const eq=assert.deepEqual
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=60)
  assert.ok(['--verify','--run','--follow'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  try{
    const history=original(),stream=inputs(),parent=get(source,'plan'),index=get(pivot,'plan')
    const control=get(policy,'plan')
    eq([control.split,control.source,parent.split,parent.source,index.provenance,index.size,index.positions.length],
      ['search',digest(parent),'search',digest(index),stream.provenance,12,720])
    const plan={revision,split:'search',source:digest(parent),control:digest(control),usage:'shadow',input:history.source}
    console.log(root)
    save(root,'plan',plan,verify)
    const past=[],training=[...history.train,...history.cal,...history.test]
    const totals={retrospective:{},forward:{}}
    let chain=digest(plan),upstream=plan.source,prev=plan.control
    for(let b=1;b<=limit;b++){
      const dir=join(root,'block-'+b),from=join(source,'block-'+b),ref=join(policy,'block-'+b),name='closed-'+b
      const check=verify||exists(root,name),ticketed=exists(dir,'plan')
      const jobs=index.positions.slice(12*(b-1),12*b)
      const models={...learn(training),old:searchModel(training)},selection=select(past)
      save(dir,'heads',models,ticketed||check)
      const panel=ticketed?get(dir,'plan').panel:jobs.some(j=>stream.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(totals,panel))
      const ticket={chain,b,upstream,prev,jobs,panel,training:training.length,selection,heads:digest(models)}
      save(dir,'plan',ticket,ticketed||check)
      if(!check)console.log(JSON.stringify({b,selection,panel,frozen:digest(ticket)}))
      for(const d of [source,policy])while(!exists(d,name)){
        assert.ok(!check)
        if(mode!=='--follow'||!alive(d)||existsSync(join(root,'STOP')))return
        await wait(20000)
      }
      const receipt=get(source,name),src=get(from,'plan'),rows=checked(get(from,'rows'))
      eq([src.jobs,src.split,src.b,src.chain,receipt.key,receipt.rows,receipt.errors],
        [jobs,'search',b,upstream,digest(src),digest(rows),[]])
      eq(rows.map(t=>[t.i,t.terrain,t.seat]),jobs.flatMap(j=>{
        const m=stream.queue[j]
        return m.seats.map(s=>[m.i,m.terrain,s])
      }))
      distinct(training,rows)
      const prior=get(policy,name),meta=get(ref,'plan'),cost=get(ref,'cost')
      eq([meta.jobs,meta.b,meta.chain,meta.upstream,meta.selection,prior.key,prior.upstream,prior.budget.traces,prior.budget.stats],
        [jobs,b,prev,upstream,prior.budget.selection,digest(meta),digest(receipt),digest(cost.traces),cost.stats])
      const {events,stats}=measure(models,rows,incumbent(models.old))
      for(const k of tasks){
        const group=rows.filter(t=>t.results.base.win===(k==='polish'))
        equivalent(stats[k].previous,cost.stats[k].previous)
        const base=meta.selection[k],p=cost.stats[k][base]
        const clean=group.map(({i,seat,rule,race,invest,results})=>({i,seat,rule,race,invest,base:results.base}))
        const extra=extend(models.search,clean,cost.traces[k][base],(j,arm)=>group[j].results[arm],p.budget)
        eq([extra.stats.initial,extra.stats.spent-extra.stats.extra],[p.two,p.spent])
        events[k].extend=extra.events;stats[k].extend=extra.stats
      }
      save(dir,'events',events,check)
      add(totals[panel],stats,selection)
      upstream=digest(receipt);prev=digest(prior)
      const page={key:digest(ticket),upstream,prev,events:digest(events),selection,stats,totals}
      save(root,name,page,check)
      chain=digest(page);training.push(...rows);past.push(stats)
      if(!check||b===limit)console.log(JSON.stringify({b,totals,chain}))
    }
    if(limit===60)save(root,'summary',{chain,totals},verify)
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??60),process.argv[3]??'--run')
